#!/usr/bin/env node
// Demo-Wohnung: alle Simulatoren + ein Hub mit eingerichteten Geräten.
// Für Vorführungen, Screenshots und die Website-Videos – ohne echte Geräte.
//
//   node test/mocks/demo-home.js          Hub auf :8787, Wohnzimmer-Ansicht auf :8790
//
// Die Wohnzimmer-Ansicht zeigt live, was die simulierten Geräte gerade tun
// (TV-Bild, Lautstärke, Fire-TV-Menü, Lichtfarbe). So sieht man im Video,
// dass ein Tipp am Handy wirklich etwas auslöst.

import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../../hub/server.js';
import { testLicenseKit } from '../helpers/license.js';
import * as M from './devices.js';

export async function startDemo({ hubPort = 8787, viewPort = 8790, auth = false } = {}) {
  const mocks = {
    lg: await new M.MockLg().start(),
    fire: await new M.MockAdb({ authorized: true }).start(),
    hue: await new M.MockHue().start(),
    wiz: await new M.MockWiz().start(),
    beamer: await new M.MockPjlink().start(),
    ps: await new M.MockPlayStation().start(),
    shelly: await new M.MockShelly().start(),
  };
  mocks.hue.state.buttonPressed = true;
  mocks.lg.set({ app: 'com.webos.app.hdmi2', input: 'HDMI_2', volume: 14 });

  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vxbes-demo-'));
  const { server, hub } = createServer({ dataDir, auth, log: () => {}, pollInterval: 4000 });
  hub.setLicense(testLicenseKit()('DEMO'));

  const add = (d) => hub.addDevice(d).id;
  const ids = {
    lg: add({ type: 'lg-webos', name: 'LG OLED Wohnzimmer', room: 'Wohnzimmer', host: '127.0.0.1', url: mocks.lg.url }),
    fire: add({ type: 'firetv', name: 'Fire TV Stick 4K', room: 'Wohnzimmer', host: '127.0.0.1', port: mocks.fire.port }),
    beamer: add({ type: 'pjlink', name: 'Epson Beamer', room: 'Kino', host: '127.0.0.1', port: mocks.beamer.port }),
    ps: add({ type: 'playstation', name: 'PlayStation 5', room: 'Wohnzimmer', host: '127.0.0.1', ddpPort: mocks.ps.port, credential: 'demo' }),
    hue: add({ type: 'hue', name: 'Hue Wohnzimmer', room: 'Wohnzimmer', host: '127.0.0.1', baseUrl: mocks.hue.baseUrl }),
    wiz: add({ type: 'wiz', name: 'WiZ Stehlampe', room: 'Schlafzimmer', host: '127.0.0.1', port: mocks.wiz.port }),
    shelly: add({ type: 'shelly', name: 'Steckdose Soundbar', room: 'Wohnzimmer', host: '127.0.0.1', baseUrl: mocks.shelly.baseUrl }),
  };
  for (const id of [ids.lg, ids.fire, ids.hue]) await hub.connect(id).catch(() => {});
  hub.updateDevice(ids.fire, { volumeVia: ids.lg, favorites: ['com.netflix.ninja'] });
  hub.saveScene({ name: 'Fire TV schauen', icon: 'stick', steps: [
    { device: ids.lg, cmd: 'power_on' }, { device: ids.lg, cmd: 'set_input', args: { id: 'HDMI_2', label: 'Fire TV' } },
    { device: ids.fire, cmd: 'power_on' }, { device: ids.fire, cmd: 'key', args: { key: 'home' } },
    { device: ids.hue, cmd: 'light_set', args: { brightness: 20, ct: 2700 } }] });
  hub.saveScene({ name: 'Filmabend', icon: 'film', steps: [
    { device: ids.lg, cmd: 'power_on' }, { device: ids.lg, cmd: 'set_input', args: { id: 'HDMI_2', label: 'Fire TV' } }, { device: ids.fire, cmd: 'power_on' }, { device: ids.fire, cmd: 'launch_app', args: { id: 'com.netflix.ninja', label: 'Netflix' } },
    { device: ids.hue, cmd: 'light_set', args: { brightness: 10, color: '#b04dff' } }, { device: ids.wiz, cmd: 'light_set', args: { on: false } }] });
  hub.saveScene({ name: 'Gaming', icon: 'game', steps: [
    { device: ids.ps, cmd: 'power_on' }, { device: ids.lg, cmd: 'set_input', args: { id: 'HDMI_3', label: 'PlayStation 5' } },
    { device: ids.hue, cmd: 'light_set', args: { brightness: 60, color: '#2ef2ff' } }] });
  hub.saveScene({ name: 'Alles aus', icon: 'moon', steps: [
    { device: ids.lg, cmd: 'power_off' }, { device: ids.fire, cmd: 'power_off' }, { device: ids.beamer, cmd: 'power_off' }, { device: ids.hue, cmd: 'power_off' }, { device: ids.wiz, cmd: 'power_off' }] });

  await new Promise((r) => server.listen(hubPort, '0.0.0.0', r));
  hub.startPolling();

  // Wohnzimmer-Ansicht: Zustand aller Simulatoren per Server-Sent Events
  const viewClients = new Set();
  const snapshot = () => JSON.stringify({ lg: mocks.lg.state, fire: mocks.fire.state, hue: mocks.hue.state.lights, wiz: mocks.wiz.state, beamer: mocks.beamer.state, ps: mocks.ps.state });
  for (const m of Object.values(mocks)) m.on('change', () => { const s = snapshot(); for (const c of viewClients) c.write(`data: ${s}\n\n`); });
  // Nach dem Ausschalten soll der simulierte LG wieder "einschaltbar" sein (WOL gibt es im Simulator nicht)
  const lgDrv = hub.driver(ids.lg);
  const origOn = lgDrv.powerOn.bind(lgDrv);
  lgDrv.powerOn = async () => { if (mocks.lg.state.power !== 'on') { mocks.lg.set({ power: 'on' }); } return origOn().catch(() => ({ ok: true })); };
  const view = http.createServer((req, res) => {
    if (req.url === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      res.write(`data: ${snapshot()}\n\n`);
      viewClients.add(res);
      req.on('close', () => viewClients.delete(res));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(new URL('./wohnzimmer.html', import.meta.url)));
  });
  await new Promise((r) => view.listen(viewPort, '0.0.0.0', r));

  return {
    ids, mocks, hub,
    async stop() {
      for (const c of viewClients) c.end();
      view.closeAllConnections?.(); view.close();
      server.closeAllConnections?.(); server.close();
      await hub.close();
      await Promise.all(Object.values(mocks).map((m) => m.stop()));
    },
  };
}

// Direkt gestartet: Demo-Wohnung hochfahren, Adressen und PIN fürs Handy anzeigen.
if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  const { localIPv4 } = await import('../../hub/lib/util.js');
  const noAuth = process.env.VXBES_DEMO_AUTH === '0';
  const demo = await startDemo({ auth: !noAuth });
  const pin = demo.hub.store.pin;
  const ips = localIPv4().map((i) => i.address);
  const line = '─'.repeat(52);
  console.log(`\n  ${line}\n   VXBES Demo-Wohnung läuft (simulierte Geräte)\n  ${line}`);
  console.log('   Am Handy im selben WLAN öffnen:');
  for (const ip of ips.length ? ips : ['localhost']) console.log(`     http://${ip}:8787`);
  if (!noAuth) console.log(`\n   PIN zum Freischalten:  ${pin.slice(0, 3)} ${pin.slice(3)}`);
  console.log(`\n   Wohnzimmer-Ansicht auf dem Mac: http://localhost:8790`);
  console.log(`  ${line}\n   Fenster offen lassen. Beenden mit Ctrl+C.\n`);
  const stop = async () => { await demo.stop(); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
