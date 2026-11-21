#!/usr/bin/env node
// VXBES Hub: läuft im Heimnetz und spricht mit allen Geräten. Das Handy öffnet
// die App über diesen Hub (http://<adresse>:8787). Keine Cloud, kein Konto.
//
// Zugriffsschutz: Wer im WLAN ist, soll nicht automatisch den Fernseher steuern
// dürfen (Gäste, Nachbarn mit WLAN-Passwort). Ein Handy wird einmal mit der
// sechsstelligen PIN freigeschaltet, die der Hub beim Start anzeigt.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store, defaultDataDir } from './lib/store.js';
import { Hub } from './lib/hub.js';
import { discover } from './lib/discovery.js';
import { localIPv4 } from './lib/util.js';

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../app');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4',
};

export function createServer({ dataDir = defaultDataDir(), auth = process.env.VXBES_NO_AUTH !== '1', log = console.log, pollInterval } = {}) {
  const store = new Store(dataDir);
  const hub = new Hub(store, { log, pollInterval });
  const pinAttempts = new Map();
  const clients = new Set();

  hub.on('event', (ev) => {
    const line = `data: ${JSON.stringify(ev)}\n\n`;
    for (const res of clients) res.write(line);
  });

  const send = (res, status, body) => {
    const data = JSON.stringify(body);
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(data);
  };

  const MAX_BODY = 256 * 1024;
  const readBody = (req) => new Promise((resolve, reject) => {
    const tooLarge = () => Object.assign(new Error('Anfrage zu groß'), { status: 413 });
    // Ist die Größe angekündigt, gar nicht erst lesen.
    if (Number(req.headers['content-length']) > MAX_BODY) return reject(tooLarge());
    let size = 0;
    let over = false;
    const chunks = [];
    req.on('data', (c) => {
      if (over) return;
      size += c.length;
      // Nicht req.destroy(): Das schlösse auch die Antwort, und die App bekäme statt
      // "413" nur einen Verbindungsabbruch. Den Rest verwirft Node nach der Antwort.
      if (size > MAX_BODY) { over = true; chunks.length = 0; reject(tooLarge()); return; }
      chunks.push(c);
    });
    // Bricht das Handy die Anfrage ab, sonst bliebe das Promise für immer offen.
    req.on('error', reject);
    req.on('end', () => {
      if (over) return;
      if (!chunks.length) return resolve({});
      let data;
      try { data = JSON.parse(Buffer.concat(chunks).toString()); } catch { return reject(Object.assign(new Error('Ungültige Daten'), { status: 400 })); }
      // Alle Routen erwarten ein Objekt; "null" oder eine Liste führten sonst zu
      // einem TypeError (500) statt einer verständlichen Meldung.
      if (!data || typeof data !== 'object' || Array.isArray(data)) return reject(Object.assign(new Error('Ungültige Daten'), { status: 400 }));
      resolve(data);
    });
  });

  const tokenOf = (req, url) => (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || url.searchParams.get('token');
  const authed = (req, url) => !auth || store.hasClient(tokenOf(req, url));

  function serveStatic(req, res, url) {
    let rel;
    // Kaputte %-Kodierung ("/%E0%A4%A") ist ein Fehler des Aufrufers, kein Serverfehler.
    try { rel = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
    if (rel === '/' || !path.extname(rel)) rel = '/index.html';
    const file = path.resolve(APP_DIR, '.' + rel);
    if (!file.startsWith(APP_DIR + path.sep)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Nicht gefunden'); }
      res.writeHead(200, {
        'content-type': MIME[path.extname(file)] || 'application/octet-stream',
        'cache-control': rel === '/sw.js' || rel === '/index.html' ? 'no-cache' : 'public, max-age=300',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
      });
      res.end(data);
    });
  }

  async function api(req, res, url) {
    const parts = url.pathname.split('/').filter(Boolean).slice(1); // ohne "api"
    const m = req.method;

    // Ohne Freischaltung erreichbar: Info und Kopplung
    if (parts[0] === 'hello' && m === 'GET') return send(res, 200, { name: 'VXBES Hub', version: hub.info().version, needsPin: auth && !authed(req, url) });
    if (parts[0] === 'pair' && m === 'POST') {
      const ip = req.socket.remoteAddress;
      const now = Date.now();
      const tries = (pinAttempts.get(ip) || []).filter((t) => now - t < 60000);
      if (pinAttempts.size > 1000) for (const [k, v] of pinAttempts) if (!v.some((t) => now - t < 60000)) pinAttempts.delete(k);
      if (tries.length >= 5) return send(res, 429, { error: 'Zu viele Versuche. Eine Minute warten.' });
      tries.push(now);
      pinAttempts.set(ip, tries);
      const body = await readBody(req);
      if (String(body.pin || '') !== store.pin) return send(res, 401, { error: 'PIN falsch. Die PIN steht im Fenster des Hubs.' });
      pinAttempts.delete(ip);
      return send(res, 200, { token: store.addClient(body.name || req.headers['user-agent']?.slice(0, 40)) });
    }

    if (!authed(req, url)) return send(res, 401, { error: 'Dieses Handy ist noch nicht freigeschaltet', code: 'pin' });

    if (parts[0] === 'events' && m === 'GET') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(`data: ${JSON.stringify({ type: 'hello' })}\n\n`);
      clients.add(res);
      const ping = setInterval(() => res.write(': ping\n\n'), 25000);
      req.on('close', () => { clients.delete(res); clearInterval(ping); });
      return;
    }
    if (parts[0] === 'info' && m === 'GET') return send(res, 200, hub.info());
    if (parts[0] === 'license' && m === 'POST') { const b = await readBody(req); return send(res, 200, hub.setLicense(b.key)); }
    if (parts[0] === 'discover' && m === 'GET') {
      const known = new Set(store.devices().map((d) => `${d.type}|${d.host}`));
      const found = await discover({ timeout: Math.min(Number(url.searchParams.get('timeout')) || 3000, 10000), scanPorts: url.searchParams.get('ports') !== '0' });
      return send(res, 200, { found: found.map((f) => ({ ...f, known: known.has(`${f.type}|${f.host}`) })) });
    }
    if (parts[0] === 'clients') {
      if (m === 'GET') return send(res, 200, { clients: store.clients() });
      if (m === 'DELETE' && parts[1]) { store.removeClient(parts[1]); return send(res, 200, { ok: true }); }
      if (m === 'POST' && parts[1] === 'new-pin') return send(res, 200, { pin: store.newPin() });
    }
    if (parts[0] === 'pin' && m === 'GET') return send(res, 200, { pin: store.pin });

    if (parts[0] === 'devices') {
      const id = parts[1];
      if (!id && m === 'GET') return send(res, 200, { devices: hub.devices() });
      if (!id && m === 'POST') return send(res, 201, hub.addDevice(await readBody(req)));
      if (id && !parts[2] && m === 'PATCH') return send(res, 200, hub.updateDevice(id, await readBody(req)));
      if (id && !parts[2] && m === 'DELETE') { await hub.removeDevice(id); return send(res, 200, { ok: true }); }
      if (id && parts[2] === 'connect' && m === 'POST') return send(res, 200, await hub.connect(id));
      if (id && parts[2] === 'status' && m === 'GET') return send(res, 200, await hub.refresh(id));
      if (id && parts[2] === 'command' && m === 'POST') {
        const b = await readBody(req);
        return send(res, 200, await hub.command(id, String(b.cmd || ''), b.args || {}));
      }
    }
    if (parts[0] === 'scenes') {
      const id = parts[1];
      if (!id && m === 'GET') return send(res, 200, { scenes: hub.scenes() });
      if (!id && m === 'POST') return send(res, 201, hub.saveScene(await readBody(req)));
      if (id && !parts[2] && m === 'PUT') return send(res, 200, hub.saveScene({ ...(await readBody(req)), id }));
      if (id && !parts[2] && m === 'DELETE') { hub.removeScene(id); return send(res, 200, { ok: true }); }
      if (id && parts[2] === 'run' && m === 'POST') return send(res, 200, await hub.runScene(id));
    }
    return send(res, 404, { error: 'Unbekannte Adresse' });
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://hub');
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
      return serveStatic(req, res, url);
    } catch (err) {
      const status = err.status || (err.code ? 400 : 500);
      if (status >= 500) log('Fehler:', err);
      if (status === 413) res.setHeader('connection', 'close'); // Rest des Riesen-Bodys nicht mehr annehmen
      if (!res.headersSent) send(res, status, { error: err.message || 'Fehler', code: err.code });
    }
  });

  server.on('close', () => { for (const c of clients) c.end(); hub.close(); });
  return { server, hub, store };
}

// Direkt gestartet (nicht im Test): Hub hochfahren und Adresse + PIN anzeigen.
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const port = Number(process.env.PORT) || 8787;
  const { server, hub, store } = createServer();
  server.listen(port, '0.0.0.0', () => {
    const ips = localIPv4().map((i) => i.address);
    const line = '─'.repeat(52);
    console.log(`\n  ${line}\n   VXBES Hub läuft\n  ${line}`);
    console.log('   Am Handy im Browser öffnen:');
    for (const ip of ips) console.log(`     http://${ip}:${port}`);
    console.log(`\n   PIN zum Freischalten:  ${store.pin.slice(0, 3)} ${store.pin.slice(3)}`);
    console.log(`  ${line}\n   Fenster offen lassen. Beenden mit Ctrl+C.\n`);
    hub.startPolling();
  });
  const stop = () => { server.close(); server.closeAllConnections?.(); setTimeout(() => process.exit(0), 300); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
