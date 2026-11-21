// Minimaler ADB-Client über TCP (Android Debug Bridge), ohne das adb-Programm.
//
// Warum selbst gebaut: Fire TV und Android TV lassen sich im Heimnetz nur über
// ADB zuverlässig fernsteuern. Das offizielle adb-Werkzeug müsste der Kunde erst
// installieren (Android Platform Tools) – das ist für eine Fernbedienungs-App eine
// Hürde, an der viele aussteigen. Das Protokoll ist klein: Verbinden, mit einem
// RSA-Schlüssel ausweisen, Shell-Befehle wie "input keyevent 19" senden.
//
// Ablauf beim ersten Mal: Wir senden CNXN, das Gerät schickt ein Zufalls-Token,
// wir signieren es. Kennt das Gerät unseren Schlüssel noch nicht, schicken wir
// den öffentlichen Schlüssel; am Fernseher erscheint "USB-Debugging zulassen?".
// Mit "Immer zulassen" klappt es ab dann ohne Nachfrage.

import net from 'node:net';
import crypto from 'node:crypto';
import os from 'node:os';

const CMD = {
  CNXN: 0x4e584e43,
  AUTH: 0x48545541,
  OPEN: 0x4e45504f,
  OKAY: 0x59414b4f,
  CLSE: 0x45534c43,
  WRTE: 0x45545257,
};
const NAMES = Object.fromEntries(Object.entries(CMD).map(([k, v]) => [v, k]));
const A_VERSION = 0x01000000; // alte Version: Gerät erwartet Prüfsumme, die wir liefern
const MAX_DATA = 256 * 1024;
const AUTH_TOKEN = 1;
const AUTH_SIGNATURE = 2;
const AUTH_RSAPUBLICKEY = 3;
// DigestInfo-Präfix für SHA-1: adbd prüft mit RSA_verify(NID_sha1, token, ...)
const SHA1_PREFIX = Buffer.from('3021300906052b0e03021a05000414', 'hex');

export { CMD };

/** Prüfsumme der älteren ADB-Version: Summe aller Bytes. */
function checksum(buf) {
  let s = 0;
  for (const b of buf) s = (s + b) >>> 0;
  return s;
}

export function packMessage(command, arg0, arg1, data = Buffer.alloc(0)) {
  const head = Buffer.alloc(24);
  head.writeUInt32LE(command, 0);
  head.writeUInt32LE(arg0 >>> 0, 4);
  head.writeUInt32LE(arg1 >>> 0, 8);
  head.writeUInt32LE(data.length, 12);
  head.writeUInt32LE(checksum(data), 16);
  head.writeUInt32LE((command ^ 0xffffffff) >>> 0, 20);
  return Buffer.concat([head, data]);
}

/** Zerlegt einen Byte-Strom in ADB-Nachrichten. Gibt Rest zurück. */
export function parseMessages(buf, onMessage) {
  let off = 0;
  while (buf.length - off >= 24) {
    const len = buf.readUInt32LE(off + 12);
    if (buf.length - off < 24 + len) break;
    const msg = {
      command: buf.readUInt32LE(off),
      arg0: buf.readUInt32LE(off + 4),
      arg1: buf.readUInt32LE(off + 8),
      data: buf.subarray(off + 24, off + 24 + len),
    };
    msg.name = NAMES[msg.command] || 'UNKNOWN';
    off += 24 + len;
    onMessage(msg);
  }
  return buf.subarray(off);
}

function b64urlToBigInt(s) {
  return BigInt('0x' + Buffer.from(s, 'base64url').toString('hex'));
}

function bigIntToLE(n, bytes) {
  const out = Buffer.alloc(bytes);
  for (let i = 0; i < bytes; i++) {
    out[i] = Number(n & 0xffn);
    n >>= 8n;
  }
  return out;
}

/**
 * Öffentlicher Schlüssel im Android-Format (mincrypt RSAPublicKey):
 * Wortanzahl, n0inv, Modulus (LE), R² mod n (LE), Exponent – base64 + Name.
 */
export function androidPublicKey(privateKeyPem, name = `vxbes@${os.hostname()}`) {
  const jwk = crypto.createPublicKey(privateKeyPem).export({ format: 'jwk' });
  const n = b64urlToBigInt(jwk.n);
  const e = Number(b64urlToBigInt(jwk.e));
  const words = 64; // 2048 Bit
  const n0 = n & 0xffffffffn;
  // n0inv = -(n^-1) mod 2^32
  let inv = 1n;
  for (let i = 0; i < 32; i++) inv = (inv * (2n - n0 * inv)) & 0xffffffffn;
  const n0inv = (0x100000000n - inv) & 0xffffffffn;
  const rr = (1n << 4096n) % n;
  const buf = Buffer.alloc(4 + 4 + 256 + 256 + 4);
  buf.writeUInt32LE(words, 0);
  buf.writeUInt32LE(Number(n0inv), 4);
  bigIntToLE(n, 256).copy(buf, 8);
  bigIntToLE(rr, 256).copy(buf, 264);
  buf.writeUInt32LE(e, 520);
  return Buffer.from(buf.toString('base64') + ` ${name}\0`);
}

/** Liest einen Android-Schlüssel zurück (für den Test-Simulator). */
export function parseAndroidPublicKey(data) {
  const b64 = data.toString().replace(/\0$/, '').split(' ')[0];
  const buf = Buffer.from(b64, 'base64');
  const nLE = buf.subarray(8, 264);
  const n = Buffer.from(nLE).reverse();
  const e = buf.readUInt32LE(520);
  const eBuf = Buffer.alloc(3);
  eBuf.writeUIntBE(e, 0, 3);
  return crypto.createPublicKey({
    key: { kty: 'RSA', n: n.toString('base64url'), e: eBuf.toString('base64url') },
    format: 'jwk',
  });
}

export function generateKey() {
  const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, publicExponent: 65537 });
  return privateKey.export({ type: 'pkcs8', format: 'pem' });
}

export function signToken(privateKeyPem, token) {
  return crypto.privateEncrypt(
    { key: privateKeyPem, padding: crypto.constants.RSA_PKCS1_PADDING },
    Buffer.concat([SHA1_PREFIX, token]),
  );
}

/**
 * Eine dauerhafte Verbindung zu einem Gerät. Jeder Befehl öffnet einen eigenen
 * Shell-Kanal; die TCP-Verbindung bleibt offen, damit Tastendrücke schnell sind.
 */
export class AdbClient {
  constructor({ host, port = 5555, privateKey, timeout = 8000, authTimeout = 45000, onAuthPrompt }) {
    this.host = host;
    this.port = port;
    this.privateKey = privateKey;
    this.timeout = timeout;
    this.authTimeout = authTimeout; // so lange darf der Kunde am TV "Zulassen" drücken
    this.onAuthPrompt = onAuthPrompt;
    this.socket = null;
    this.ready = null;
    this.streams = new Map();
    this.nextId = 1;
    this.banner = '';
  }

  get connected() {
    return !!this.socket && !this.socket.destroyed && this._online;
  }

  connect() {
    if (this.ready) return this.ready;
    this.ready = new Promise((resolve, reject) => {
      let rest = Buffer.alloc(0);
      let sentSignature = false;
      let settled = false;
      const sock = net.createConnection({ host: this.host, port: this.port });
      this.socket = sock;
      sock.setNoDelay(true);
      sock.setKeepAlive(true, 15000);
      let timer = setTimeout(() => fail(new Error(`Keine Antwort von ${this.host}:${this.port}`)), this.timeout);
      const fail = (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this._reset();
        sock.destroy();
        reject(err);
      };
      sock.on('connect', () => {
        sock.write(packMessage(CMD.CNXN, A_VERSION, MAX_DATA, Buffer.from('host::vxbes\0')));
      });
      sock.on('data', (chunk) => {
        rest = parseMessages(Buffer.concat([rest, chunk]), (msg) => {
          if (!settled) {
            if (msg.command === CMD.AUTH && msg.arg0 === AUTH_TOKEN) {
              if (!sentSignature) {
                sentSignature = true;
                sock.write(packMessage(CMD.AUTH, AUTH_SIGNATURE, 0, signToken(this.privateKey, msg.data)));
              } else {
                // Schlüssel unbekannt: öffentlichen Schlüssel schicken, TV fragt den Kunden.
                sock.write(packMessage(CMD.AUTH, AUTH_RSAPUBLICKEY, 0, androidPublicKey(this.privateKey)));
                clearTimeout(timer);
                timer = setTimeout(() => fail(new Error('Am Fernseher wurde "Zulassen" nicht bestätigt')), this.authTimeout);
                this.onAuthPrompt?.();
              }
              return;
            }
            if (msg.command === CMD.CNXN) {
              settled = true;
              clearTimeout(timer);
              this._online = true;
              this.banner = msg.data.toString();
              resolve(this);
              return;
            }
          }
          this._onMessage(msg);
        });
      });
      sock.on('error', (err) => fail(err));
      sock.on('close', () => {
        if (!settled) fail(new Error('Verbindung beendet'));
        // Das 'close' einer alten Verbindung kommt erst einen Takt nach close()/fail().
        // Steht bis dahin schon eine neue, darf es deren Zustand nicht zurücksetzen –
        // sonst öffnete der nächste Befehl eine dritte Verbindung, und die zweite bliebe offen.
        if (this.socket === sock) this._reset();
      });
    });
    return this.ready;
  }

  _reset() {
    this._online = false;
    this.ready = null;
    for (const s of this.streams.values()) s.reject?.(new Error('Verbindung verloren'));
    this.streams.clear();
  }

  _onMessage(msg) {
    const stream = this.streams.get(msg.arg1);
    if (!stream) return;
    if (msg.command === CMD.OKAY) {
      stream.remoteId = msg.arg0;
      stream.onOkay?.();
    } else if (msg.command === CMD.WRTE) {
      stream.chunks.push(Buffer.from(msg.data));
      this.socket.write(packMessage(CMD.OKAY, stream.localId, msg.arg0));
    } else if (msg.command === CMD.CLSE) {
      this.streams.delete(stream.localId);
      if (stream.remoteId) this.socket.write(packMessage(CMD.CLSE, stream.localId, stream.remoteId));
      stream.resolve(Buffer.concat(stream.chunks).toString());
    }
  }

  /** Führt einen Shell-Befehl aus und liefert die Ausgabe. */
  async shell(command) {
    await this.connect();
    return new Promise((resolve, reject) => {
      const localId = this.nextId++;
      const timer = setTimeout(() => {
        this.streams.delete(localId);
        reject(new Error(`Zeitüberschreitung: ${command}`));
      }, this.timeout);
      this.streams.set(localId, {
        localId,
        chunks: [],
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      this.socket.write(packMessage(CMD.OPEN, localId, 0, Buffer.from(`shell:${command}\0`)));
    });
  }

  close() {
    this.socket?.destroy();
    this._reset();
  }
}
