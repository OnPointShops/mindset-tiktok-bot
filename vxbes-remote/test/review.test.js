// Regressionstests zu Fehlern aus dem Code-Review. Jeder Test hält einen Fehler
// fest, der vorher wirklich auftrat: hängende Promises, offene Sockets, ungeprüfte
// Eingaben in Geräte-URLs. Ohne diese Tests kämen sie bei der nächsten Änderung leise zurück.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import { WebSocketServer } from 'ws';
import { request, withTimeout } from '../hub/lib/util.js';
import { AdbClient, generateKey } from '../hub/lib/adb.js';
import { pjlink } from '../hub/drivers/av.js';
import { HueBridge, Yeelight } from '../hub/drivers/lights.js';
import { SamsungTv } from '../hub/drivers/tvs.js';
import AndroidAdb from '../hub/drivers/android.js';
import LgWebOs from '../hub/drivers/lgwebos.js';
import { Store } from '../hub/lib/store.js';
import { Hub } from '../hub/lib/hub.js';
import * as M from './mocks/devices.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ADB_KEY = generateKey();

/** Minimaler Treiber-Kontext ohne Hub. */
function ctx(secrets = {}) {
  const global = { adbKey: ADB_KEY };
  return {
    secrets: () => secrets,
    setSecret: (_id, k, v) => { secrets[k] = v; },
    globalSecret: (k) => global[k],
    setGlobalSecret: (k, v) => { global[k] = v; },
    updateDevice: () => {},
    emit: () => {},
    log: () => {},
  };
}

/** TCP-Server, der jede Verbindung mit `onConn` behandelt; zählt Verbindungen. */
async function tcpServer(onConn) {
  const socks = new Set();
  const srv = net.createServer((s) => { socks.add(s); s.on('error', () => {}); onConn(s); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { port: srv.address().port, stop: () => new Promise((r) => { for (const s of socks) s.destroy(); srv.close(r); }) };
}

/** Ergebnis eines Promise oder "HÄNGT", wenn es nach `ms` noch offen ist. */
const settle = (p, ms = 2000) => Promise.race([
  p.then((v) => ({ ok: true, v }), (e) => ({ ok: false, e })),
  sleep(ms).then(() => 'HÄNGT'),
]);

// ---------------------------------------------------------------- util.request
test('request: Abbruch mitten in der Antwort → Fehler statt ewig offenem Promise', async () => {
  const srv = http.createServer((req, res) => {
    res.writeHead(200, { 'content-length': '100' });
    res.write('{"halb":');
    setTimeout(() => res.socket.destroy(), 30);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const r = await settle(request(`http://127.0.0.1:${srv.address().port}/`));
  srv.close();
  assert.notEqual(r, 'HÄNGT');
  assert.equal(r.ok, false);
});

// ---------------------------------------------------------------- PJLink
test('PJLink: Beamer legt ohne Antwort auf → schneller Fehler statt Hängen', async () => {
  const silent = await tcpServer((s) => s.end()); // z. B. "nur eine Verbindung erlaubt"
  const greetOnly = await tcpServer((s) => { s.write('PJLINK 0\r'); s.on('data', () => s.end()); });
  try {
    for (const port of [silent.port, greetOnly.port]) {
      const t0 = Date.now();
      const r = await settle(pjlink('127.0.0.1', '%1POWR ?', { port, timeout: 4000 }), 3000);
      assert.notEqual(r, 'HÄNGT', `Port ${port}`);
      assert.equal(r.ok, false);
      assert.match(r.e.message, /Beamer/);
      assert.ok(Date.now() - t0 < 1500, 'soll nicht erst den Timeout abwarten');
    }
  } finally { await silent.stop(); await greetOnly.stop(); }
});

// ---------------------------------------------------------------- Yeelight
test('Yeelight: Lampe legt ohne Antwort auf → Fehler statt Hängen', async () => {
  const srv = await tcpServer((s) => s.on('data', () => s.end()));
  try {
    const y = new Yeelight({ id: 'y', type: 'yeelight', host: '127.0.0.1', port: srv.port }, ctx());
    const r = await settle(y.call('get_prop', ['power']), 2000);
    assert.notEqual(r, 'HÄNGT');
    assert.equal(r.ok, false);
    assert.match(r.e.message, /Yeelight/);
    // status() fängt das ab und meldet "offline"
    assert.deepEqual(await y.status(), { online: false });
  } finally { await srv.stop(); }
});

// ---------------------------------------------------------------- Hue
test('Hue: Lampen-Ziel landet nicht ungeprüft im URL-Pfad', async () => {
  const seen = [];
  const srv = http.createServer((req, res) => {
    seen.push(req.url);
    req.resume();
    req.on('end', () => { res.writeHead(200, { 'content-type': 'application/json' }); res.end('[{"success":{}}]'); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const hue = new HueBridge({ id: 'h', type: 'hue', host: '127.0.0.1', baseUrl: `http://127.0.0.1:${srv.address().port}` }, ctx({ username: 'u1' }));
  try {
    for (const target of ['../config', '1/../../config', '1?x=1', '1#', 'group:../0', 'group:1/../2']) {
      await assert.rejects(hue.setLight({ target, on: true }), /Ungültige Lampe/, target);
    }
    assert.deepEqual(seen, [], 'ungültige Ziele dürfen die Bridge gar nicht erreichen');
    await hue.setLight({ target: '2', on: true });
    await hue.setLight({ target: 3, on: false }); // Zahl statt String aus der App
    await hue.setLight({ target: 'group:1', on: true });
    await hue.setLight({ on: true }); // ohne Ziel = alle
    assert.deepEqual(seen, ['/api/u1/lights/2/state', '/api/u1/lights/3/state', '/api/u1/groups/1/action', '/api/u1/groups/0/action']);
  } finally { srv.close(); }
});

// ---------------------------------------------------------------- Fire TV / ADB
test('Fire TV: "backspace" mit unsinniger Anzahl stürzt nicht ab', async () => {
  const mock = await new M.MockAdb({ authorized: true }).start();
  const fire = new AndroidAdb({ id: 'f', type: 'firetv', host: '127.0.0.1', port: mock.port }, ctx());
  try {
    for (const [count, n] of [['abc', 1], [-3, 1], [2.5, 2], [1000, 50], [undefined, 1], [3, 3]]) {
      mock.log.length = 0;
      const r = await fire.command('backspace', { count });
      assert.equal(r.ok, true, String(count));
      const cmd = mock.log.find((e) => e.type === 'shell').cmd;
      assert.equal(cmd.split(' ').filter((x) => x === '67').length, n, `count=${count}`);
    }
  } finally { await fire.close(); await mock.stop(); }
});

test('ADB: close() und sofort neu verbinden lässt keine Verbindung offen', async () => {
  const mock = await new M.MockAdb({ authorized: true }).start();
  let conns = 0;
  mock.server.on('connection', () => { conns++; });
  const c = new AdbClient({ host: '127.0.0.1', port: mock.port, privateKey: ADB_KEY, timeout: 2000 });
  try {
    await c.connect();
    c.close();
    await c.connect(); // vorher: das späte 'close' der ersten Verbindung setzte diese hier zurück
    await sleep(50);
    assert.equal(c.connected, true, 'neue Verbindung muss stehen bleiben');
    await c.shell('input keyevent 19');
    await c.shell('input keyevent 20');
    assert.equal(conns, 2, 'jede Taste öffnete sonst eine weitere Verbindung');
  } finally { c.close(); await mock.stop(); }
});

// ---------------------------------------------------------------- Samsung
test('Samsung: mehrere Tasten vor dem ersten Verbinden teilen sich einen Websocket', async () => {
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' });
  await new Promise((r) => wss.on('listening', r));
  let conns = 0;
  const keys = [];
  wss.on('connection', (ws) => {
    conns++;
    ws.on('message', (raw) => keys.push(JSON.parse(raw).params.DataOfCmd));
    setTimeout(() => ws.send(JSON.stringify({ event: 'ms.channel.connect', data: {} })), 20);
  });
  const tv = new SamsungTv({ id: 's', type: 'samsung-tizen', host: '127.0.0.1', url: `ws://127.0.0.1:${wss.address().port}` }, ctx());
  try {
    await Promise.all([tv.command('key', { key: 'up' }), tv.command('key', { key: 'down' }), tv.command('key', { key: 'ok' })]);
    await sleep(30);
    assert.equal(conns, 1);
    assert.deepEqual(keys.sort(), ['KEY_DOWN', 'KEY_ENTER', 'KEY_UP']);
  } finally {
    await tv.close();
    for (const c of wss.clients) c.terminate();
    await new Promise((r) => wss.close(r));
  }
});

// ---------------------------------------------------------------- LG
test('LG: schnelle Tasten nach dem Verbinden öffnen nur einen Tasten-Kanal', async () => {
  const mock = await new M.MockLg().start();
  let pointers = 0;
  const orig = mock._pointer.bind(mock);
  mock._pointer = (ws) => { pointers++; orig(ws); };
  const lg = new LgWebOs({ id: 'l', type: 'lg-webos', host: '127.0.0.1', url: mock.url }, ctx());
  try {
    await lg.connect();
    await Promise.all(['up', 'down', 'left', 'right'].map((key) => lg.command('key', { key })));
    await sleep(50);
    assert.equal(pointers, 1);
    assert.deepEqual(mock.log.filter((e) => e.type === 'button').map((e) => e.name).sort(), ['DOWN', 'LEFT', 'RIGHT', 'UP']);
  } finally { await lg.close(); await mock.stop(); }
});

test('LG: Abos und verwaiste Anfragen sammeln sich nicht an', async () => {
  const mock = await new M.MockLg().start();
  const lg = new LgWebOs({ id: 'l', type: 'lg-webos', host: '127.0.0.1', url: mock.url }, ctx());
  try {
    await lg.connect();
    await sleep(50);
    assert.equal(lg.subs.size, 2); // Lautstärke + Vordergrund-App
    // TV trennt (Standby), danach neu verbinden: wieder genau zwei Abos
    for (const c of mock.wss.clients) c.terminate();
    await sleep(50);
    await lg.connect();
    await sleep(50);
    assert.equal(lg.subs.size, 2);

    // Anfrage, auf die der TV nie antwortet: nach dem Timeout kein Eintrag mehr
    const send = lg.ws.send.bind(lg.ws);
    lg.ws.send = (data) => { if (!String(data).includes('ssap://test/haengt')) send(data); };
    await assert.rejects(lg.request('ssap://test/haengt', undefined, { timeout: 100 }), /TV antwortet nicht/);
    assert.equal(lg.pending.size, 0);
  } finally { await lg.close(); await mock.stop(); }
});

// ---------------------------------------------------------------- Hub
test('Hub: verzögerte Statusabfrage nach close() öffnet nichts Neues', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vxbes-review-'));
  const wiz = await new M.MockWiz().start();
  const hub = new Hub(new Store(dir), { log: () => {} });
  try {
    const id = hub.addDevice({ type: 'wiz', host: '127.0.0.1', port: wiz.port }).id;
    await hub.command(id, 'power_on');
    await hub.close();
    let calls = 0;
    hub.refresh = async () => { calls++; return {}; };
    await sleep(1400); // der Nachzügler kommt nach 1200 ms
    assert.equal(calls, 0);
  } finally { await wiz.stop(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('Hub: langsame Abfragerunden laufen nicht übereinander', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vxbes-review-'));
  const hub = new Hub(new Store(dir), { log: () => {}, pollInterval: 20 });
  try {
    hub.addDevice({ type: 'wiz', host: '127.0.0.1' });
    let active = 0, max = 0, calls = 0;
    hub.refresh = async () => { calls++; active++; max = Math.max(max, active); await sleep(150); active--; return {}; };
    hub.startPolling();
    hub.startPolling(); // doppelter Start darf keinen zweiten Taktgeber hinterlassen
    await sleep(400);
    assert.equal(max, 1);
    assert.ok(calls >= 2 && calls <= 3, `Aufrufe: ${calls}`);
  } finally {
    await hub.close();
    await withTimeout(sleep(160), 1000); // laufende Runde auslaufen lassen
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
