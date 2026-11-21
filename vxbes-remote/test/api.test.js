// HTTP-Schicht des Hubs: Kopplung, Zugriffsschutz, Gratis-Grenze, Lizenz,
// Geheimfelder, Szenen, Live-Ereignisse und statische Dateien.
//
// Warum eigene Tests neben drivers.test.js: Die App spricht nur mit dieser Schicht.
// Ein Fehler hier (Token-Prüfung, Pfad-Traversal, verlorene 413) trifft jeden
// Kunden, egal welche Geräte er hat.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createServer } from '../hub/server.js';
import { signLicense } from '../hub/lib/license.js';
import * as M from './mocks/devices.js';

const PRIVATE_KEY = fs.readFileSync(new URL('./fixtures/dev-license-private.pem', import.meta.url), 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let dir, server, store, base, port, token, wiz, pj;
const ids = {};

/** fetch mit JSON-Antwort; auth: true = Bearer-Token mitschicken. */
async function call(method, url, { body, auth = true, headers = {}, raw } = {}) {
  const h = { ...headers };
  if (auth) h.authorization = `Bearer ${token}`;
  let payload = raw;
  if (body !== undefined) { payload = JSON.stringify(body); h['content-type'] = 'application/json'; }
  const res = await fetch(base + url, { method, headers: h, body: payload });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* kein JSON */ }
  return { status: res.status, data, text, headers: res.headers };
}

/** Rohe Anfrage: fetch würde "/../" selbst wegnormalisieren, ein Angreifer tut das nicht. */
function rawGet(p) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, method: 'GET', agent: false }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
}

before(async () => {
  delete process.env.VXBES_NO_AUTH; // Zugriffsschutz muss aktiv sein
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vxbes-api-'));
  ({ server, store } = createServer({ dataDir: dir, log: () => {} }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  port = server.address().port;
  base = `http://127.0.0.1:${port}`;
  wiz = await new M.MockWiz().start();
  pj = await new M.MockPjlink({ password: 'geheim' }).start();
});

after(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  await wiz.stop();
  await pj.stop();
  fs.rmSync(dir, { recursive: true, force: true });
});

// ---------------------------------------------------------------- Kopplung
test('/api/hello verlangt ohne Token eine PIN', async () => {
  const r = await call('GET', '/api/hello', { auth: false });
  assert.equal(r.status, 200);
  assert.equal(r.data.name, 'VXBES Hub');
  assert.equal(r.data.needsPin, true);
});

test('Falsche PIN → 401, richtige PIN → Token', async () => {
  const wrong = store.pin === '000000' ? '111111' : '000000';
  const bad = await call('POST', '/api/pair', { auth: false, body: { pin: wrong } });
  assert.equal(bad.status, 401);
  assert.match(bad.data.error, /PIN falsch/);

  const ok = await call('POST', '/api/pair', { auth: false, body: { pin: store.pin, name: 'Testhandy' } });
  assert.equal(ok.status, 200);
  assert.equal(typeof ok.data.token, 'string');
  assert.ok(ok.data.token.length >= 20);
  token = ok.data.token;

  const hello = await call('GET', '/api/hello');
  assert.equal(hello.data.needsPin, false);
});

test('Nach 5 Fehlversuchen pro Minute → 429, auch für die richtige PIN', async () => {
  const wrong = store.pin === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) {
    const r = await call('POST', '/api/pair', { auth: false, body: { pin: wrong } });
    assert.equal(r.status, 401, `Versuch ${i + 1}`);
  }
  const blocked = await call('POST', '/api/pair', { auth: false, body: { pin: wrong } });
  assert.equal(blocked.status, 429);
  assert.match(blocked.data.error, /Zu viele Versuche/);
  // Sonst könnte man nach der Sperre einfach weiterraten
  const right = await call('POST', '/api/pair', { auth: false, body: { pin: store.pin } });
  assert.equal(right.status, 429);
});

test('Ohne Token 401, mit Bearer-Token und mit ?token= erlaubt', async () => {
  const none = await call('GET', '/api/devices', { auth: false });
  assert.equal(none.status, 401);
  assert.equal(none.data.code, 'pin');

  const fake = await call('GET', '/api/devices', { auth: false, headers: { authorization: 'Bearer falsch' } });
  assert.equal(fake.status, 401);

  const proto = await call('GET', '/api/devices?token=__proto__', { auth: false });
  assert.equal(proto.status, 401, '__proto__ darf kein gültiges Token sein');

  const bearer = await call('GET', '/api/devices');
  assert.equal(bearer.status, 200);
  assert.deepEqual(bearer.data.devices, []);

  const query = await call('GET', `/api/devices?token=${encodeURIComponent(token)}`, { auth: false });
  assert.equal(query.status, 200);
});

// ---------------------------------------------------------------- Geräte
test('Gerät anlegen: Pflichtfeld fehlt → 400 mit deutscher Meldung', async () => {
  const r = await call('POST', '/api/devices', { body: { type: 'wiz', name: 'Ohne IP' } });
  assert.equal(r.status, 400);
  assert.match(r.data.error, /^Bitte ".+" angeben$/);

  const unknown = await call('POST', '/api/devices', { body: { type: 'toaster', host: '1.2.3.4' } });
  assert.equal(unknown.status, 400);
  assert.equal(unknown.data.error, 'Unbekannte Geräteart');
});

test('Geräteart "__proto__"/"constructor" → 400 statt Absturz (500)', async () => {
  for (const type of ['__proto__', 'constructor', 'toString']) {
    const r = await call('POST', '/api/devices', { body: { type, host: '1.2.3.4' } });
    assert.equal(r.status, 400, type);
    assert.equal(r.data.error, 'Unbekannte Geräteart');
  }
});

test('Gratis-Grenze: 4. Gerät → 402', async () => {
  const a = await call('POST', '/api/devices', { body: { type: 'wiz', name: 'WiZ', host: '127.0.0.1', port: wiz.port } });
  assert.equal(a.status, 201);
  ids.wiz = a.data.id;
  const b = await call('POST', '/api/devices', { body: { type: 'pjlink', name: 'Beamer', host: '127.0.0.1', port: pj.port, password: 'geheim' } });
  assert.equal(b.status, 201);
  ids.pj = b.data.id;
  // Home Assistant gehört zu Pro – in der Gratis-Version 402
  const haFree = await call('POST', '/api/devices', { body: { type: 'homeassistant', name: 'HA', host: '127.0.0.1:1', token: 'x' } });
  assert.equal(haFree.status, 402);
  const c = await call('POST', '/api/devices', { body: { type: 'sony-bravia', name: 'Sony', host: '127.0.0.1', psk: 'ha-geheimtoken-123' } });
  assert.equal(c.status, 201);
  ids.ha = c.data.id;

  const d = await call('POST', '/api/devices', { body: { type: 'wiz', name: 'Zu viel', host: '127.0.0.2' } });
  assert.equal(d.status, 402);
  assert.equal(d.data.code, 'limit');
  assert.match(d.data.error, /Gratis-Version/);
});

test('Geheimfelder tauchen in GET /api/devices nie auf', async () => {
  const r = await call('GET', '/api/devices');
  assert.equal(r.status, 200);
  assert.equal(r.data.devices.length, 3);
  for (const d of r.data.devices) {
    assert.equal(d.password, undefined);
    assert.equal(d.token, undefined);
    assert.equal(d.psk, undefined);
  }
  assert.ok(!r.text.includes('geheim'), 'PJLink-Passwort steht in der Antwort');
  assert.ok(!r.text.includes('ha-geheimtoken-123'), 'HA-Token steht in der Antwort');
  // … aber der Hub kennt sie
  assert.equal(store.secrets(ids.pj).password, 'geheim');
  assert.equal(store.secrets(ids.ha).psk, 'ha-geheimtoken-123');
  // und state.json (lesbar) enthält sie auch nicht
  const state = fs.readFileSync(path.join(dir, 'state.json'), 'utf8');
  assert.ok(!state.includes('ha-geheimtoken-123'));
});

test('PATCH ändert Felder, Geheimnisse bleiben geheim', async () => {
  const r = await call('PATCH', `/api/devices/${ids.pj}`, { body: { name: 'Epson', room: 'Kino', password: 'neu-geheim', type: 'wiz' } });
  assert.equal(r.status, 200);
  assert.equal(r.data.name, 'Epson');
  assert.equal(r.data.room, 'Kino');
  assert.equal(r.data.type, 'pjlink', 'Art darf sich per PATCH nicht ändern');
  assert.equal(r.data.password, undefined);
  assert.equal(store.secrets(ids.pj).password, 'neu-geheim');
  assert.ok(!(await call('GET', '/api/devices')).text.includes('neu-geheim'));

  const missing = await call('PATCH', '/api/devices/gibtsnicht', { body: { name: 'x' } });
  assert.equal(missing.status, 404);
});

test('Befehl an ein Gerät läuft bis zum Simulator', async () => {
  const r = await call('POST', `/api/devices/${ids.wiz}/command`, { body: { cmd: 'light_set', args: { on: true, brightness: 40 } } });
  assert.equal(r.status, 200);
  assert.equal(r.data.ok, true);
  assert.equal(wiz.state.state, true);
  assert.equal(wiz.state.dimming, 40);

  const bad = await call('POST', `/api/devices/${ids.wiz}/command`, { body: { cmd: 'gibtsnicht' } });
  assert.equal(bad.status, 400);
  assert.match(bad.data.error, /kann dieses Gerät nicht/);
});

// ---------------------------------------------------------------- Szenen
test('Szene anlegen und ausführen, 2. Szene → 402', async () => {
  const s = await call('POST', '/api/scenes', { body: { name: 'Kino', steps: [
    { device: ids.wiz, cmd: 'light_set', args: { on: true, brightness: 70 } },
    { wait: 10 },
    { device: ids.wiz, cmd: 'light_set', args: { color: '#102030' } },
  ] } });
  assert.equal(s.status, 201);
  ids.scene = s.data.id;

  const run = await call('POST', `/api/scenes/${ids.scene}/run`);
  assert.equal(run.status, 200);
  assert.equal(run.data.ok, true);
  assert.equal(run.data.results.length, 2);
  assert.equal(wiz.state.dimming, 70);
  assert.deepEqual([wiz.state.r, wiz.state.g, wiz.state.b], [0x10, 0x20, 0x30]);

  const second = await call('POST', '/api/scenes', { body: { name: 'Zweite', steps: [{ device: ids.wiz, cmd: 'power_off' }] } });
  assert.equal(second.status, 402);
  assert.equal(second.data.code, 'limit');

  // Bestehende Szene ändern ist kein "neue Szene" und damit erlaubt
  const put = await call('PUT', `/api/scenes/${ids.scene}`, { body: { name: 'Kino 2', steps: [{ device: ids.wiz, cmd: 'power_on' }] } });
  assert.equal(put.status, 200);
  assert.equal(put.data.name, 'Kino 2');
});

test('Szene mit ungültigem Schritt → 400 statt 500', async () => {
  for (const steps of [[null], [42], [{ device: 'gibtsnicht', cmd: 'x' }]]) {
    const r = await call('PUT', `/api/scenes/${ids.scene}`, { body: { name: 'Kaputt', steps } });
    assert.equal(r.status, 400, JSON.stringify(steps));
  }
  const noName = await call('PUT', `/api/scenes/${ids.scene}`, { body: { steps: [{ wait: 1 }] } });
  assert.equal(noName.status, 400);
});

// ---------------------------------------------------------------- Lizenz
test('Lizenz: ungültig → 400, gültig → pro, danach 4. Gerät erlaubt', async () => {
  const bad = await call('POST', '/api/license', { body: { key: 'VXBES-abc.def' } });
  assert.equal(bad.status, 400);
  assert.equal(bad.data.error, 'Lizenzschlüssel ungültig');

  // Echte Signatur, aber Daten verändert → muss scheitern
  const good = signLicense(PRIVATE_KEY, { id: 'API-TEST', issued: '2026-11-21' });
  const [head, sig] = good.split('.');
  const forged = `VXBES-${Buffer.from(JSON.stringify({ plan: 'pro', id: 'FAKE' })).toString('base64url')}.${sig}`;
  assert.equal((await call('POST', '/api/license', { body: { key: forged } })).status, 400);
  assert.ok(head.startsWith('VXBES-'));

  const ok = await call('POST', '/api/license', { body: { key: good } });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.plan, 'pro');
  assert.equal(ok.data.limits.devices, null);

  const info = await call('GET', '/api/info');
  assert.equal(info.data.plan, 'pro');

  const fourth = await call('POST', '/api/devices', { body: { type: 'wiz', name: 'Vierte', host: '127.0.0.1', port: wiz.port } });
  assert.equal(fourth.status, 201);
  ids.fourth = fourth.data.id;
  const second = await call('POST', '/api/scenes', { body: { name: 'Zweite', steps: [{ device: ids.fourth, cmd: 'power_off' }] } });
  assert.equal(second.status, 201);
});

test('DELETE entfernt das Gerät und seine Szenen-Schritte', async () => {
  const r = await call('DELETE', `/api/devices/${ids.fourth}`);
  assert.equal(r.status, 200);
  const list = await call('GET', '/api/devices');
  assert.ok(!list.data.devices.some((d) => d.id === ids.fourth));
  const scenes = await call('GET', '/api/scenes');
  for (const s of scenes.data.scenes) assert.ok(!s.steps.some((st) => st.device === ids.fourth));
  assert.equal((await call('POST', `/api/devices/${ids.fourth}/command`, { body: { cmd: 'power_on' } })).status, 404);
});

// ---------------------------------------------------------------- Live-Ereignisse
test('SSE /api/events liefert hello und danach ein devices-Ereignis', async () => {
  const events = [];
  const req = http.get({ host: '127.0.0.1', port, path: `/api/events?token=${encodeURIComponent(token)}`, agent: false });
  const res = await new Promise((resolve, reject) => { req.on('response', resolve); req.on('error', reject); });
  assert.equal(res.statusCode, 200);
  assert.match(res.headers['content-type'], /text\/event-stream/);
  let buf = '';
  const got = (type) => new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`kein ${type}-Ereignis`)), 3000);
    const check = () => { if (events.some((e) => e.type === type)) { clearTimeout(t); res.off('data', onData); resolve(); } };
    const onData = (c) => {
      buf += c;
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, i); buf = buf.slice(i + 2);
        const line = block.split('\n').find((l) => l.startsWith('data: '));
        if (line) events.push(JSON.parse(line.slice(6)));
      }
      check();
    };
    res.on('data', onData);
    check();
  });
  await got('hello');
  await call('PATCH', `/api/devices/${ids.wiz}`, { body: { name: 'WiZ Decke' } });
  await got('devices');
  req.destroy();

  // Ohne Token kein Ereignisstrom
  assert.equal((await call('GET', '/api/events', { auth: false })).status, 401);
});

// ---------------------------------------------------------------- statische Dateien
test('Statische Datei wird ausgeliefert', async () => {
  const r = await rawGet('/icons/icon-192.png');
  assert.equal(r.status, 200);
  assert.equal(r.headers['content-type'], 'image/png');
  assert.equal(r.headers['x-content-type-options'], 'nosniff');
  assert.ok(r.body.equals(fs.readFileSync(new URL('../app/icons/icon-192.png', import.meta.url))));
});

test('Pfad-Traversal liefert nie Dateien außerhalb von app/', async () => {
  const pkg = fs.readFileSync(new URL('../package.json', import.meta.url));
  const srv = fs.readFileSync(new URL('../hub/server.js', import.meta.url));
  const paths = [
    '/../package.json', '/%2e%2e/package.json', '/%2E%2E/package.json', '/..%2fpackage.json', '/%2e%2e%2fpackage.json',
    '/icons/..%2f..%2fpackage.json', '/icons/%2e%2e/%2e%2e/package.json', '/..%5cpackage.json', '/....//package.json',
    '/../hub/server.js', '/%2e%2e/hub/server.js', '/icons/../../hub/server.js', '//etc/passwd', '/..%2f..%2f..%2f..%2fetc%2fpasswd',
    '/%00/../package.json', '/icons/icon-192.png%00.html',
  ];
  for (const p of paths) {
    const r = await rawGet(p);
    assert.ok(!r.body.equals(pkg) && !r.body.includes('"dependencies"'), `${p} liefert package.json`);
    assert.ok(!r.body.equals(srv) && !r.body.includes('createServer'), `${p} liefert Server-Code`);
    assert.ok(!r.body.includes('root:'), `${p} liefert /etc/passwd`);
    assert.ok(r.status >= 400 || r.headers['content-type']?.startsWith('text/html'), `${p} → ${r.status}`);
  }
});

test('Kaputte %-Kodierung → 400 statt 500', async () => {
  const r = await rawGet('/%E0%A4%A');
  assert.equal(r.status, 400);
});

// ---------------------------------------------------------------- Fehlerfälle
test('Kaputtes JSON → 400, JSON ohne Objekt → 400', async () => {
  const r = await call('POST', '/api/devices', { raw: '{"type": "wiz",', headers: { 'content-type': 'application/json' } });
  assert.equal(r.status, 400);
  assert.equal(r.data.error, 'Ungültige Daten');
  for (const raw of ['null', '[]', '42', '"text"']) {
    const x = await call('POST', '/api/devices', { raw, headers: { 'content-type': 'application/json' } });
    assert.equal(x.status, 400, raw);
  }
});

test('Zu großer Body → 413 kommt beim Handy an', async () => {
  const big = JSON.stringify({ type: 'wiz', name: 'x'.repeat(300 * 1024) });
  const r = await call('POST', '/api/devices', { raw: big, headers: { 'content-type': 'application/json' } });
  assert.equal(r.status, 413);
  assert.equal(r.data.error, 'Anfrage zu groß');

  // Ohne Content-Length (chunked): Grenze greift beim Lesen
  const chunked = await new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: '/api/devices', method: 'POST', agent: false,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'transfer-encoding': 'chunked' } }, (res) => {
      let t = '';
      res.on('data', (c) => { t += c; });
      res.on('end', () => resolve({ status: res.statusCode, text: t }));
    });
    req.on('error', reject);
    req.write(big.slice(0, 150 * 1024));
    req.write(big.slice(150 * 1024));
    req.end();
  });
  assert.equal(chunked.status, 413);

  // Der Hub läuft danach normal weiter
  assert.equal((await call('GET', '/api/devices')).status, 200);
});

test('Unbekannte Route → 404, falsche Methode auf Dateien → 405', async () => {
  const r = await call('GET', '/api/gibtsnicht');
  assert.equal(r.status, 404);
  assert.equal(r.data.error, 'Unbekannte Adresse');
  assert.equal((await call('DELETE', '/api/info')).status, 404);
  const post = await call('POST', '/icons/icon-192.png', { raw: 'x' });
  assert.equal(post.status, 405);
  await sleep(0);
});
