// Jeder Treiber gegen seinen Simulator: Kopplung, Tasten, Zustand.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../hub/lib/store.js';
import { Hub } from '../hub/lib/hub.js';
import { signLicense } from '../hub/lib/license.js';
import { escapeInputText } from '../hub/drivers/android.js';
import { classifySsdp, parseSsdp } from '../hub/lib/discovery.js';
import { parseDdp } from '../hub/drivers/av.js';
import { androidPublicKey, generateKey, parseAndroidPublicKey, signToken } from '../hub/lib/adb.js';
import crypto from 'node:crypto';
import * as M from './mocks/devices.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let hub, mocks, ids, dir;
const events = [];

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vxbes-'));
  const store = new Store(dir);
  hub = new Hub(store, { log: () => {} });
  hub.on('event', (e) => events.push(e));
  // Pro-Lizenz, damit die Gratis-Grenze die Treibertests nicht bremst
  hub.setLicense(signLicense(fs.readFileSync(new URL('./fixtures/dev-license-private.pem', import.meta.url), 'utf8'), { id: 'TEST', issued: '2026-11-21' }));
  mocks = {
    lg: await new M.MockLg().start(),
    adb: await new M.MockAdb().start(),
    hue: await new M.MockHue().start(),
    wiz: await new M.MockWiz().start(),
    pj: await new M.MockPjlink({ password: 'geheim' }).start(),
    roku: await new M.MockRoku().start(),
    shelly: await new M.MockShelly().start(),
    ps: await new M.MockPlayStation().start(),
    ha: await new M.MockHomeAssistant().start(),
    yee: await new M.MockYeelight().start(),
  };
  ids = {
    lg: hub.addDevice({ type: 'lg-webos', name: 'LG OLED', host: '127.0.0.1', url: mocks.lg.url }).id,
    fire: hub.addDevice({ type: 'firetv', name: 'Fire TV Stick', host: '127.0.0.1', port: mocks.adb.port }).id,
    hue: hub.addDevice({ type: 'hue', name: 'Hue', host: '127.0.0.1', baseUrl: mocks.hue.baseUrl, pairInterval: 20 }).id,
    wiz: hub.addDevice({ type: 'wiz', name: 'WiZ', host: '127.0.0.1', port: mocks.wiz.port }).id,
    pj: hub.addDevice({ type: 'pjlink', name: 'Epson', host: '127.0.0.1', port: mocks.pj.port, password: 'geheim' }).id,
    roku: hub.addDevice({ type: 'roku', name: 'Roku', host: '127.0.0.1', baseUrl: mocks.roku.baseUrl }).id,
    shelly: hub.addDevice({ type: 'shelly', name: 'Steckdose', host: '127.0.0.1', baseUrl: mocks.shelly.baseUrl }).id,
    ps: hub.addDevice({ type: 'playstation', name: 'PS5', host: '127.0.0.1', ddpPort: mocks.ps.port, credential: 'abc123' }).id,
    ha: hub.addDevice({ type: 'homeassistant', name: 'HA', host: `127.0.0.1:${mocks.ha.port}`, token: 'ha-token' }).id,
    yee: hub.addDevice({ type: 'yeelight', name: 'Yeelight', host: '127.0.0.1', port: mocks.yee.port }).id,
  };
});

after(async () => {
  await hub.close();
  await Promise.all(Object.values(mocks).map((m) => m.stop()));
  fs.rmSync(dir, { recursive: true, force: true });
});

// ---------------------------------------------------------------- reine Funktionen
test('ADB-Schlüssel: Android-Format lässt sich zurücklesen und Signatur prüfen', () => {
  const key = generateKey();
  const pub = parseAndroidPublicKey(androidPublicKey(key));
  const token = crypto.randomBytes(20);
  const dec = crypto.publicDecrypt({ key: pub, padding: crypto.constants.RSA_PKCS1_PADDING }, signToken(key, token));
  assert.ok(dec.subarray(-20).equals(token));
  assert.equal(androidPublicKey(key).at(-1), 0, 'endet mit Nullbyte wie adb es erwartet');
});

test('Texteingabe für Android wird sicher maskiert', () => {
  assert.equal(escapeInputText('Breaking Bad'), 'Breaking%sBad');
  assert.equal(escapeInputText("a'b;rm -rf"), "a\\'b\\;rm%s-rf");
  assert.equal(escapeInputText('$(reboot)'), '\\$\\(reboot\\)');
});

test('SSDP-Antworten werden richtig zugeordnet', () => {
  const lg = parseSsdp('HTTP/1.1 200 OK\r\nSERVER: WebOS/4.1.0 UPnP/1.0\r\nST: urn:lge-com:service:webos-second-screen:1\r\n\r\n');
  assert.equal(classifySsdp(lg), 'lg-webos');
  assert.equal(classifySsdp({ 'hue-bridgeid': '001788FFFE' }), 'hue');
  assert.equal(classifySsdp({ st: 'roku:ecp' }), 'roku');
  assert.equal(classifySsdp({ st: 'urn:dial-multiscreen-org:service:dial:1' }, '<manufacturer>Amazon</manufacturer><modelName>AFTMM</modelName>'), 'firetv');
  assert.equal(classifySsdp({ server: 'Linux UPnP/1.0 FRITZ!Box' }), null);
});

test('PlayStation-Antwort wird gelesen', () => {
  const p = parseDdp('HTTP/1.1 620 Server Standby\nhost-name:PS5-123\n');
  assert.equal(p.code, 620);
  assert.equal(p.fields['host-name'], 'PS5-123');
});

// ---------------------------------------------------------------- LG
test('LG: koppeln, Schlüssel merken, Tasten, Lautstärke, Apps, Eingänge, Text', async () => {
  await hub.connect(ids.lg);
  assert.ok(hub.store.secrets(ids.lg).clientKey, 'client-key gespeichert');
  assert.ok(events.some((e) => e.type === 'pairing' && e.deviceId === ids.lg), 'Kopplungs-Hinweis an die App');
  await hub.command(ids.lg, 'key', { key: 'up' });
  await hub.command(ids.lg, 'key', { key: 'ok' });
  await sleep(30);
  assert.equal(mocks.lg.state.lastButton, 'ENTER');
  await hub.command(ids.lg, 'key', { key: 'vol_up' });
  await hub.command(ids.lg, 'key', { key: 'vol_up' });
  assert.equal(mocks.lg.state.volume, 14);
  await hub.command(ids.lg, 'volume_set', { level: 30 });
  assert.equal(mocks.lg.state.volume, 30);
  const { apps } = await hub.command(ids.lg, 'list_apps');
  assert.ok(apps.find((a) => a.name === 'Netflix'));
  await hub.command(ids.lg, 'launch_app', { id: 'netflix' });
  assert.equal(mocks.lg.state.app, 'netflix');
  const { inputs } = await hub.command(ids.lg, 'list_inputs');
  assert.equal(inputs.length, 3);
  await hub.command(ids.lg, 'set_input', { id: 'HDMI_2' });
  assert.equal(mocks.lg.state.input, 'HDMI_2');
  await hub.command(ids.lg, 'text', { text: 'Dune' });
  assert.equal(mocks.lg.state.text, 'Dune');
  await hub.command(ids.lg, 'pointer_move', { dx: 10, dy: -4 });
  await sleep(30);
  assert.deepEqual(mocks.lg.state.pointer, { x: 10, y: -4 });
  await hub.command(ids.lg, 'toast', { message: 'Hallo von VXBES' });
  assert.equal(mocks.lg.state.toast, 'Hallo von VXBES');
  await sleep(50);
  const st = hub.statusCache.get(ids.lg);
  assert.equal(st.volume, 30, 'Lautstärke kommt per Abo zurück an die App');
});

test('LG: zweite Verbindung nutzt gespeicherten Schlüssel ohne neue Nachfrage', async () => {
  await hub.driver(ids.lg).close();
  hub.instances.delete(ids.lg);
  const prompts = mocks.lg.log.filter((l) => l.type === 'prompt').length;
  await hub.command(ids.lg, 'key', { key: 'home' });
  assert.equal(mocks.lg.log.filter((l) => l.type === 'prompt').length, prompts);
});

test('LG: Ausschalten, danach meldet der Status "aus"', async () => {
  await hub.command(ids.lg, 'power_off');
  await sleep(100);
  assert.equal(mocks.lg.state.power, 'off');
  const st = await hub.refresh(ids.lg);
  assert.equal(st.online, false);
  mocks.lg.set({ power: 'on' });
});

test('LG: abgelehnte Kopplung gibt verständlichen Fehler', async () => {
  const deny = await new M.MockLg({ autoAccept: false }).start();
  const id = hub.addDevice({ type: 'lg-webos', name: 'LG Schlafzimmer', host: '127.0.0.1', url: deny.url }).id;
  await assert.rejects(hub.connect(id), /LG-Fernseher nicht erreichbar/);
  await hub.removeDevice(id);
  await deny.stop();
});

// ---------------------------------------------------------------- Fire TV
test('Fire TV: ADB-Kopplung mit Bestätigung, danach ohne', async () => {
  await hub.connect(ids.fire);
  assert.equal(mocks.adb.log.filter((l) => l.type === 'prompt').length, 1);
  await hub.driver(ids.fire).close();
  await hub.connect(ids.fire);
  assert.equal(mocks.adb.log.filter((l) => l.type === 'prompt').length, 1, 'Schlüssel wiedererkannt');
});

test('Fire TV: Tasten, Text, Apps, Standby', async () => {
  for (const k of ['up', 'right', 'ok']) await hub.command(ids.fire, 'key', { key: k });
  assert.equal(mocks.adb.state.lastKey, 'ok');
  await hub.command(ids.fire, 'text', { text: 'Stranger Things' });
  assert.equal(mocks.adb.state.text, 'Stranger Things');
  await hub.command(ids.fire, 'backspace', { count: 7 });
  assert.equal(mocks.adb.state.text, 'Stranger');
  const { apps } = await hub.command(ids.fire, 'list_apps');
  assert.equal(apps[0].name.length > 0, true);
  assert.ok(apps.find((a) => a.name === 'Netflix'));
  await hub.command(ids.fire, 'launch_app', { id: 'com.netflix.ninja' });
  assert.equal(mocks.adb.state.app, 'com.netflix.ninja');
  await assert.rejects(hub.command(ids.fire, 'launch_app', { id: 'com.gibts.nicht' }), /nicht installiert/);
  await assert.rejects(hub.command(ids.fire, 'launch_app', { id: 'x; reboot' }), /Ungültige/);
  await hub.command(ids.fire, 'power_off');
  assert.equal(mocks.adb.state.power, 'standby');
  assert.equal((await hub.refresh(ids.fire)).power, 'standby');
  await hub.command(ids.fire, 'power_on');
  assert.equal(mocks.adb.state.power, 'on');
});

test('Lautstärke-Weiterleitung: Fire-TV-Taste regelt den LG', async () => {
  hub.updateDevice(ids.fire, { volumeVia: ids.lg });
  const before = mocks.lg.state.volume;
  const r = await hub.command(ids.fire, 'key', { key: 'vol_up' });
  assert.equal(r.via, ids.lg);
  assert.equal(mocks.lg.state.volume, before + 1);
  assert.throws(() => hub.updateDevice(ids.fire, { volumeVia: ids.fire }), /sich selbst/);
  hub.updateDevice(ids.fire, { volumeVia: null });
});

// ---------------------------------------------------------------- Licht
test('Hue: ohne Knopfdruck Fehler, mit Knopfdruck gekoppelt, Lampen schalten', async () => {
  const drv = hub.driver(ids.hue);
  const p = hub.connect(ids.hue);
  await sleep(60);
  mocks.hue.state.buttonPressed = true;
  await p;
  const { lights } = await hub.command(ids.hue, 'list_lights');
  assert.equal(lights.filter((l) => !l.group).length, 3);
  await hub.command(ids.hue, 'light_set', { target: '2', on: true, brightness: 50, color: '#ff2e88' });
  const l2 = mocks.hue.state.lights[2].state;
  assert.equal(l2.on, true);
  assert.equal(l2.bri, 127);
  assert.ok(l2.hue > 59000 && l2.hue < 62000, 'Magenta-Farbton');
  await hub.command(ids.hue, 'power_off');
  assert.ok(Object.values(mocks.hue.state.lights).every((l) => !l.state.on));
  assert.ok(drv);
});

test('Hue: Kopplung bricht nach Zeit ab, wenn niemand drückt', async () => {
  const m = await new M.MockHue().start();
  const id = hub.addDevice({ type: 'hue', name: 'Hue 2', host: '127.0.0.1', baseUrl: m.baseUrl, pairInterval: 1 }).id;
  await assert.rejects(hub.connect(id), /nicht gedrückt/);
  await hub.removeDevice(id);
  await m.stop();
});

test('WiZ, Yeelight, Shelly: an, dimmen, Farbe', async () => {
  await hub.command(ids.wiz, 'light_set', { on: true, brightness: 80, color: '#2ef2ff' });
  assert.equal(mocks.wiz.state.state, true);
  assert.equal(mocks.wiz.state.dimming, 80);
  assert.equal(mocks.wiz.state.g, 242);
  assert.equal((await hub.refresh(ids.wiz)).on, true);
  await hub.command(ids.yee, 'light_set', { on: true, brightness: 20 });
  assert.equal(mocks.yee.state.power, 'on');
  assert.equal(mocks.yee.state.bright, 20);
  await hub.command(ids.shelly, 'power_on');
  assert.equal(mocks.shelly.state.output, true);
  await hub.command(ids.shelly, 'power_toggle');
  assert.equal(mocks.shelly.state.output, false);
});

// ---------------------------------------------------------------- Beamer, Roku, PS, HA
test('Beamer PJLink mit Passwort: an, Eingang, Bild stumm; falsches Passwort', async () => {
  const r = await hub.command(ids.pj, 'power_on');
  assert.match(r.note, /wärmt/);
  assert.equal(mocks.pj.state.power, 1);
  const { inputs } = await hub.command(ids.pj, 'list_inputs');
  assert.deepEqual(inputs.map((i) => i.id), ['11', '31', '32', '51']);
  await hub.command(ids.pj, 'set_input', { id: '32' });
  assert.equal(mocks.pj.state.input, '32');
  await hub.command(ids.pj, 'key', { key: 'mute' });
  assert.equal(mocks.pj.state.mute, '31');
  const st = await hub.refresh(ids.pj);
  assert.equal(st.power, 'on');
  assert.equal(st.lampHours, 1234);
  hub.updateDevice(ids.pj, { password: 'falsch' });
  await assert.rejects(hub.command(ids.pj, 'power_off'), /Passwort falsch/);
  hub.updateDevice(ids.pj, { password: 'geheim' });
  await assert.rejects(hub.command(ids.pj, 'set_input', { id: '99; x' }), /Ungültiger/);
});

test('Roku: Tasten, Text, Apps', async () => {
  await hub.command(ids.roku, 'key', { key: 'ok' });
  assert.equal(mocks.roku.state.lastKey, 'Select');
  await hub.command(ids.roku, 'text', { text: 'Hi' });
  assert.equal(mocks.roku.state.typed, 'Hi');
  const { apps } = await hub.command(ids.roku, 'list_apps');
  assert.equal(apps[0].name, 'Netflix');
  await hub.command(ids.roku, 'launch_app', { id: '12' });
  assert.equal(mocks.roku.state.app, '12');
});

test('PlayStation: Status Ruhemodus, Wecken mit Code', async () => {
  let st = await hub.refresh(ids.ps);
  assert.equal(st.power, 'standby');
  assert.equal(st.name, 'PS5-Wohnzimmer');
  await hub.command(ids.ps, 'power_on');
  await sleep(50);
  assert.equal(mocks.ps.state.woke, true);
  st = await hub.refresh(ids.ps);
  assert.equal(st.power, 'on');
  assert.equal(st.game, 'Astro Bot');
  await assert.rejects(hub.command(ids.ps, 'power_off'), /Remote Play/);
});

test('Home Assistant: Entitäten, Licht dimmen, Rollo', async () => {
  const { entities } = await hub.command(ids.ha, 'list_entities');
  assert.ok(entities.find((e) => e.id === 'light.kueche'));
  assert.ok(!entities.find((e) => e.id === 'sensor.temp'), 'Sensoren sind keine Schalter');
  await hub.command(ids.ha, 'light_set', { target: 'light.kueche', brightness: 40 });
  assert.equal(mocks.ha.state.entities['light.kueche'].state, 'on');
  await hub.command(ids.ha, 'toggle', { target: 'cover.rollo_wohnzimmer' });
  assert.equal(mocks.ha.state.entities['cover.rollo_wohnzimmer'].state, 'closed');
  hub.updateDevice(ids.ha, { token: 'falsch' });
  await assert.rejects(hub.command(ids.ha, 'list_entities'), /Token/);
  hub.updateDevice(ids.ha, { token: 'ha-token' });
});

// ---------------------------------------------------------------- Szenen
test('Szene "Fire TV schauen": LG an, HDMI 2, Fire TV wach, Licht gedimmt', async () => {
  mocks.adb.set({ power: 'standby' });
  const scene = hub.saveScene({
    name: 'Fire TV schauen',
    steps: [
      { device: ids.lg, cmd: 'power_on' },
      { device: ids.lg, cmd: 'set_input', args: { id: 'HDMI_2' } },
      { device: ids.fire, cmd: 'power_on' },
      { device: ids.fire, cmd: 'key', args: { key: 'home' } },
      { device: ids.hue, cmd: 'light_set', args: { brightness: 20, ct: 2700 } },
      { device: ids.pj, cmd: 'launch_app', args: { id: 'gibt es nicht' } },
    ],
  });
  mocks.lg.set({ input: 'HDMI_1' });
  const res = await hub.runScene(scene.id);
  assert.equal(mocks.lg.state.input, 'HDMI_2');
  assert.equal(mocks.adb.state.power, 'on');
  assert.ok(Object.values(mocks.hue.state.lights).every((l) => l.state.bri === 51));
  assert.equal(res.ok, false, 'letzter Schritt schlägt fehl …');
  assert.equal(res.results.filter((r) => r.ok).length, 5, '… aber alle anderen laufen');
  assert.ok(events.some((e) => e.type === 'scene' && e.state === 'done'));
});

test('Gerät löschen entfernt es auch aus Szenen und Weiterleitungen', async () => {
  const tmp = hub.addDevice({ type: 'wol', name: 'PC', mac: 'aa:bb:cc:dd:ee:ff' });
  hub.updateDevice(ids.fire, { volumeVia: tmp.id });
  const s = hub.saveScene({ name: 'PC an', steps: [{ device: tmp.id, cmd: 'power_on' }, { device: ids.lg, cmd: 'key', args: { key: 'home' } }] });
  await hub.removeDevice(tmp.id);
  assert.equal(hub.store.scene(s.id).steps.length, 1);
  assert.equal(hub.store.device(ids.fire).volumeVia, undefined);
});
