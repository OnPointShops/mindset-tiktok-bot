// Kleine Helfer, die mehrere Treiber brauchen.
import dgram from 'node:dgram';
import net from 'node:net';
import os from 'node:os';
import http from 'node:http';
import https from 'node:https';
import { execFile } from 'node:child_process';
import fs from 'node:fs';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function withTimeout(promise, ms, message = 'Zeitüberschreitung') {
  let t;
  return Promise.race([
    promise.finally(() => clearTimeout(t)),
    new Promise((_, rej) => { t = setTimeout(() => rej(new Error(message)), ms); }),
  ]);
}

/** Fehler, der dem Kunden direkt angezeigt werden darf. */
export class UserError extends Error {
  constructor(message, code = 'user') {
    super(message);
    this.code = code;
    this.status = 400;
  }
}

/**
 * HTTP(S)-Anfrage ohne Zusatzbibliothek. Lokale Geräte (Hue, Fernseher) haben
 * selbst signierte Zertifikate; im Heimnetz akzeptieren wir die bewusst, weil
 * es keine öffentliche Zertifizierungsstelle für eine Lampe im Wohnzimmer gibt.
 */
export function request(url, { method = 'GET', headers = {}, body, timeout = 5000, json = true } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const lib = u.protocol === 'https:' ? https : http;
    let payload = body;
    if (body !== undefined && typeof body !== 'string' && !Buffer.isBuffer(body)) {
      payload = JSON.stringify(body);
      headers = { 'content-type': 'application/json', ...headers };
    }
    const req = lib.request(u, {
      method,
      headers: { ...headers, ...(payload ? { 'content-length': Buffer.byteLength(payload) } : {}) },
      timeout,
      rejectUnauthorized: false,
    }, (res) => {
      const chunks = [];
      // Bricht das Gerät mitten in der Antwort ab (Neustart, WLAN weg), kommt nie
      // ein 'end'. Ohne diesen Handler bliebe die Anfrage für immer offen.
      res.on('error', reject);
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString();
        let data = text;
        if (json) { try { data = JSON.parse(text); } catch { /* kein JSON */ } }
        resolve({ status: res.statusCode, headers: res.headers, data, text });
      });
    });
    req.on('timeout', () => req.destroy(new Error(`Keine Antwort von ${u.host}`)));
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

/** Wake-on-LAN: weckt Fernseher und PCs, die per Netzwerk eingeschaltet werden dürfen. */
export function wakeOnLan(mac, { address = '255.255.255.255', port = 9, repeat = 3 } = {}) {
  const clean = String(mac || '').replace(/[^0-9a-f]/gi, '');
  if (clean.length !== 12) throw new UserError('MAC-Adresse fehlt oder ist ungültig (Format AA:BB:CC:DD:EE:FF)');
  const macBuf = Buffer.from(clean, 'hex');
  const packet = Buffer.concat([Buffer.alloc(6, 0xff), ...Array(16).fill(macBuf)]);
  const targets = new Set([address, ...broadcastAddresses()]);
  return new Promise((resolve) => {
    const sock = dgram.createSocket('udp4');
    sock.on('error', () => { sock.close(); resolve(false); });
    sock.bind(() => {
      sock.setBroadcast(true);
      let pending = 0;
      for (let i = 0; i < repeat; i++) {
        for (const t of targets) {
          for (const p of new Set([port, 9, 7])) {
            pending++;
            sock.send(packet, p, t, () => { if (--pending === 0) { sock.close(); resolve(true); } });
          }
        }
      }
    });
  });
}

export function localIPv4() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) {
      if (i.family === 'IPv4' && !i.internal) out.push(i);
    }
  }
  return out;
}

export function broadcastAddresses() {
  return localIPv4().map((i) => {
    const a = i.address.split('.').map(Number);
    const m = i.netmask.split('.').map(Number);
    return a.map((v, k) => (v & m[k]) | (~m[k] & 255)).join('.');
  });
}

/** MAC-Adresse aus der ARP-Tabelle (nach einer Verbindung steht das Gerät drin). */
export async function macForIp(ip) {
  try {
    const arp = fs.readFileSync('/proc/net/arp', 'utf8');
    for (const line of arp.split('\n')) {
      const cols = line.trim().split(/\s+/);
      if (cols[0] === ip && /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(cols[3]) && cols[3] !== '00:00:00:00:00:00') return cols[3];
    }
  } catch { /* kein Linux */ }
  return new Promise((resolve) => {
    execFile('arp', ['-n', ip], { timeout: 2000 }, (err, stdout) => {
      if (err) return resolve(null);
      const m = stdout.match(/(([0-9a-f]{1,2}[:-]){5}[0-9a-f]{1,2})/i);
      if (!m) return resolve(null);
      // macOS kürzt führende Nullen ("a:b:..."), wir normalisieren
      resolve(m[1].split(/[:-]/).map((p) => p.padStart(2, '0')).join(':').toLowerCase());
    });
  });
}

/** Prüft, ob ein TCP-Port offen ist. */
export function probePort(host, port, timeout = 400) {
  return new Promise((resolve) => {
    const s = net.createConnection({ host, port });
    const done = (ok) => { s.destroy(); resolve(ok); };
    s.setTimeout(timeout, () => done(false));
    s.on('connect', () => done(true));
    s.on('error', () => done(false));
  });
}

/** Einmal eine Zeile über TCP senden und die Antwort lesen (PJLink, Yeelight). */
export function udpRequest({ host, port, message, timeout = 1500, broadcast = false, multi = false, bindPort = 0 }) {
  return new Promise((resolve) => {
    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    const replies = [];
    const finish = () => { try { sock.close(); } catch { /* schon zu */ } resolve(multi ? replies : replies[0] || null); };
    const timer = setTimeout(finish, timeout);
    sock.on('message', (msg, rinfo) => {
      replies.push({ data: msg.toString(), address: rinfo.address, port: rinfo.port });
      if (!multi) { clearTimeout(timer); finish(); }
    });
    sock.on('error', () => { clearTimeout(timer); finish(); });
    sock.bind(bindPort, () => {
      if (broadcast) sock.setBroadcast(true);
      const buf = Buffer.isBuffer(message) ? message : Buffer.from(message);
      sock.send(buf, port, host, (err) => { if (err) { clearTimeout(timer); finish(); } });
    });
  });
}

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, Number(v)));
}

/** Farbumrechnung für Lampen, die Hue/Sättigung wollen (Hue, Yeelight). */
export function rgbToHsv({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

export function hexToRgb(hex) {
  const m = String(hex).replace('#', '').match(/^([0-9a-f]{6})$/i);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
