// Geräte-Simulatoren für Tests und Demo-Videos.
//
// Jeder Simulator spricht das echte Protokoll seines Vorbilds (so wie wir es aus
// den Hersteller-Schnittstellen kennen) und führt einen sichtbaren Zustand:
// an/aus, Lautstärke, laufende App, Eingang, Lichtfarbe. Tests prüfen den
// Zustand; die Demo-Seite zeigt ihn als "virtuelles Wohnzimmer".

import http from 'node:http';
import net from 'node:net';
import dgram from 'node:dgram';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { WebSocketServer } from 'ws';
import { CMD, packMessage, parseMessages, parseAndroidPublicKey } from '../../hub/lib/adb.js';

// Offene Verbindungen merken, damit stop() nicht ewig auf Clients wartet.
const listen = (server, port = 0) => {
  server._socks = new Set();
  server.on('connection', (s) => { server._socks.add(s); s.on('close', () => server._socks.delete(s)); });
  const close = server.close.bind(server);
  server.close = (cb) => { for (const s of server._socks) s.destroy(); return close(cb); };
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r(server.address().port)));
};

class Mock extends EventEmitter {
  constructor(name, state) { super(); this.name = name; this.state = state; this.log = []; }
  set(patch) { Object.assign(this.state, patch); this.emit('change', this.state); }
  record(entry) { this.log.push(entry); this.emit('action', entry); }
}

// ---------------------------------------------------------------- LG webOS
export class MockLg extends Mock {
  constructor({ requirePrompt = true, autoAccept = true } = {}) {
    super('lg', { power: 'on', volume: 12, muted: false, app: 'com.webos.app.livetv', input: 'HDMI_1', toast: null, text: '', pointer: { x: 0, y: 0 }, lastButton: null });
    this.requirePrompt = requirePrompt;
    this.autoAccept = autoAccept;
    this.keys = new Set();
    this.subs = [];
  }

  async start() {
    this.http = http.createServer();
    this.wss = new WebSocketServer({ noServer: true });
    this.http.on('upgrade', (req, sock, head) => {
      this.wss.handleUpgrade(req, sock, head, (ws) => (req.url.startsWith('/pointer') ? this._pointer(ws) : this._main(ws)));
    });
    this.port = await listen(this.http);
    this.url = `ws://127.0.0.1:${this.port}`;
    return this;
  }

  _main(ws) {
    if (this.state.power !== 'on') { ws.terminate(); return; }
    let registered = false;
    const reply = (id, payload, type = 'response') => ws.send(JSON.stringify({ type, id, payload }));
    ws.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (m.type === 'register') {
        if (m.payload['client-key'] && this.keys.has(m.payload['client-key'])) { registered = true; return reply(m.id, { 'client-key': m.payload['client-key'] }, 'registered'); }
        reply(m.id, { pairingType: 'PROMPT', returnValue: true });
        this.record({ type: 'prompt' });
        if (this.autoAccept) setTimeout(() => { const k = crypto.randomBytes(8).toString('hex'); this.keys.add(k); registered = true; reply(m.id, { 'client-key': k }, 'registered'); }, 30);
        else setTimeout(() => ws.send(JSON.stringify({ type: 'error', id: m.id, error: '403 User denied access' })), 30);
        return;
      }
      if (!registered) return ws.send(JSON.stringify({ type: 'error', id: m.id, error: '401 insufficient permissions' }));
      this.record({ type: 'request', uri: m.uri, payload: m.payload });
      const res = this._handle(m, ws);
      if (m.type === 'subscribe') this.subs.push({ ws, id: m.id, uri: m.uri });
      reply(m.id, { returnValue: true, ...res });
    });
    ws.on('close', () => { this.subs = this.subs.filter((s) => s.ws !== ws); });
  }

  _notify() {
    for (const s of this.subs) {
      if (s.ws.readyState !== 1) continue;
      if (s.uri.endsWith('getVolume')) s.ws.send(JSON.stringify({ type: 'response', id: s.id, payload: { volumeStatus: { volume: this.state.volume, muteStatus: this.state.muted } } }));
      if (s.uri.endsWith('getForegroundAppInfo')) s.ws.send(JSON.stringify({ type: 'response', id: s.id, payload: { appId: this.state.app } }));
    }
  }

  _handle(m) {
    const s = this.state;
    const p = m.payload || {};
    const change = (patch) => { this.set(patch); this._notify(); };
    switch (m.uri.replace('ssap://', '')) {
      case 'audio/getVolume': return { volumeStatus: { volume: s.volume, muteStatus: s.muted } };
      case 'audio/volumeUp': change({ volume: Math.min(100, s.volume + 1) }); return {};
      case 'audio/volumeDown': change({ volume: Math.max(0, s.volume - 1) }); return {};
      case 'audio/setVolume': change({ volume: p.volume }); return {};
      case 'audio/setMute': change({ muted: !!p.mute }); return {};
      case 'system/turnOff': change({ power: 'off' }); setTimeout(() => this.wss.clients.forEach((c) => c.terminate()), 20); return {};
      case 'com.webos.service.tvpower/power/getPowerState': return { state: s.power === 'on' ? 'Active' : 'Screen Off' };
      case 'com.webos.service.tvpower/power/turnOffScreen': change({ power: 'screen_off' }); return {};
      case 'com.webos.service.tvpower/power/turnOnScreen': change({ power: 'on' }); return {};
      case 'com.webos.applicationManager/getForegroundAppInfo': return { appId: s.app };
      case 'com.webos.applicationManager/listLaunchPoints': return { launchPoints: [
        { id: 'netflix', title: 'Netflix' }, { id: 'youtube.leanback.v4', title: 'YouTube' }, { id: 'amazon', title: 'Prime Video' },
        { id: 'com.disney.disneyplus-prod', title: 'Disney+' }, { id: 'com.webos.app.livetv', title: 'Live TV' }] };
      case 'system.launcher/launch': change({ app: p.id }); return {};
      case 'tv/getExternalInputList': return { devices: [
        { id: 'HDMI_1', label: 'HDMI 1', connected: true }, { id: 'HDMI_2', label: 'Fire TV', connected: true }, { id: 'HDMI_3', label: 'PlayStation 5', connected: true }] };
      case 'tv/switchInput': change({ input: p.inputId, app: `com.webos.app.hdmi${p.inputId.slice(-1)}` }); return {};
      case 'system.notifications/createToast': change({ toast: p.message }); return { toastId: '1' };
      case 'com.webos.service.ime/insertText': change({ text: (p.replace ? '' : s.text) + p.text }); return {};
      case 'com.webos.service.ime/deleteCharacters': change({ text: s.text.slice(0, -p.count) }); return {};
      case 'com.webos.service.ime/sendEnterKey': this.record({ type: 'enter' }); return {};
      case 'com.webos.service.networkinput/getPointerInputSocket': return { socketPath: `${this.url}/pointer` };
      case 'media.controls/play': case 'media.controls/pause': return {};
      default: return {};
    }
  }

  _pointer(ws) {
    ws.on('message', (raw) => {
      const fields = Object.fromEntries(raw.toString().trim().split('\n').map((l) => l.split(':')));
      this.record({ type: 'pointer', ...fields });
      if (fields.type === 'button') this.set({ lastButton: fields.name, buttonAt: Date.now() });
      if (fields.type === 'move') this.set({ pointer: { x: this.state.pointer.x + Number(fields.dx), y: this.state.pointer.y + Number(fields.dy) } });
    });
  }

  async stop() { this.wss.clients.forEach((c) => c.terminate()); await new Promise((r) => this.http.close(r)); }
}

// ---------------------------------------------------------------- ADB (Fire TV)
export class MockAdb extends Mock {
  constructor({ authorized = false, acceptPrompt = true, packages } = {}) {
    super('firetv', { power: 'on', app: 'com.amazon.tv.launcher', lastKey: null, text: '' });
    this.trusted = new Set();
    this.authorized = authorized;
    this.acceptPrompt = acceptPrompt;
    this.packages = packages || ['com.netflix.ninja', 'com.amazon.firebat', 'com.amazon.firetv.youtube', 'com.disney.disneyplus', 'com.spotify.tv.android', 'org.xbmc.kodi'];
  }

  async start() {
    this.server = net.createServer((sock) => this._conn(sock));
    this.port = await listen(this.server);
    return this;
  }

  _conn(sock) {
    let rest = Buffer.alloc(0);
    let token = crypto.randomBytes(20);
    let online = false;
    const streams = new Map();
    let remoteSeq = 100;
    const send = (...a) => sock.write(packMessage(...a));
    const accept = () => { online = true; send(CMD.CNXN, 0x01000000, 4096, Buffer.from('device::ro.product.name=mantis;ro.product.model=AFTMM;ro.product.device=mantis;\0')); };
    sock.on('error', () => {});
    sock.on('data', (chunk) => {
      rest = parseMessages(Buffer.concat([rest, chunk]), (m) => {
        if (m.command === CMD.CNXN && !online) {
          if (this.authorized) return accept();
          return send(CMD.AUTH, 1, 0, token);
        }
        if (m.command === CMD.AUTH && m.arg0 === 2) {
          // Signatur gegen alle bekannten Schlüssel prüfen
          for (const key of this.trusted) {
            try {
              const dec = crypto.publicDecrypt({ key, padding: crypto.constants.RSA_PKCS1_PADDING }, m.data);
              if (dec.subarray(-20).equals(token)) return accept();
            } catch { /* anderer Schlüssel */ }
          }
          token = crypto.randomBytes(20);
          return send(CMD.AUTH, 1, 0, token);
        }
        if (m.command === CMD.AUTH && m.arg0 === 3) {
          this.record({ type: 'prompt' });
          const key = parseAndroidPublicKey(m.data);
          if (this.acceptPrompt) setTimeout(() => { this.trusted.add(key); accept(); }, 30);
          return;
        }
        if (!online) return;
        if (m.command === CMD.OPEN) {
          const remoteId = remoteSeq++;
          const svc = m.data.toString().replace(/\0$/, '');
          streams.set(remoteId, m.arg0);
          send(CMD.OKAY, remoteId, m.arg0);
          const out = svc.startsWith('shell:') ? this._shell(svc.slice(6)) : '';
          if (out) send(CMD.WRTE, remoteId, m.arg0, Buffer.from(out));
          setTimeout(() => send(CMD.CLSE, remoteId, m.arg0), 5);
        }
      });
    });
  }

  _shell(cmd) {
    this.record({ type: 'shell', cmd });
    const names = { 19: 'up', 20: 'down', 21: 'left', 22: 'right', 23: 'ok', 4: 'back', 3: 'home', 85: 'play_pause', 24: 'vol_up', 25: 'vol_down', 164: 'mute', 89: 'rewind', 90: 'forward', 82: 'menu' };
    let m;
    if ((m = cmd.match(/^input keyevent (?:--longpress )?([\d ]+)$/))) {
      const codes = m[1].trim().split(' ').map(Number);
      for (const c of codes) {
        if (c === 223) this.set({ power: 'standby' });
        else if (c === 224) this.set({ power: 'on' });
        else if (c === 26) this.set({ power: this.state.power === 'on' ? 'standby' : 'on' });
        else if (c === 67) this.set({ text: this.state.text.slice(0, -1) });
        else if (c === 3) this.set({ app: 'com.amazon.tv.launcher', lastKey: 'home', keyAt: Date.now() });
        else this.set({ lastKey: names[c] || String(c), keyAt: Date.now() });
      }
      return '';
    }
    if ((m = cmd.match(/^input text (.*)$/))) {
      const text = m[1].replace(/%s/g, ' ').replace(/\\(.)/g, '$1');
      this.set({ text: this.state.text + text });
      return '';
    }
    if (cmd === 'pm list packages -3') return this.packages.map((p) => `package:${p}`).join('\n') + '\n';
    if ((m = cmd.match(/^monkey -p ([\w.]+)/))) {
      if (!this.packages.includes(m[1])) return '** No activities found to run, monkey aborted.\n';
      this.set({ app: m[1] });
      return 'Events injected: 1\n';
    }
    if (cmd.startsWith('dumpsys power')) return this.state.power === 'on' ? 'mWakefulness=Awake\n' : 'mWakefulness=Asleep\n';
    return '';
  }

  async stop() { await new Promise((r) => this.server.close(r)); }
}

// ---------------------------------------------------------------- Philips Hue
export class MockHue extends Mock {
  constructor() {
    super('hue', { buttonPressed: false, lights: {
      1: { name: 'Wohnzimmer Decke', state: { on: true, bri: 200, hue: 8000, sat: 120, ct: 366, reachable: true } },
      2: { name: 'TV Lightstrip', state: { on: false, bri: 120, hue: 46000, sat: 254, reachable: true } },
      3: { name: 'Stehlampe', state: { on: true, bri: 90, ct: 400, reachable: true } },
    } });
    this.users = new Set();
  }
  async start() {
    this.server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        const json = (d, s = 200) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(d)); };
        const parts = req.url.split('/').filter(Boolean);
        if (req.method === 'POST' && req.url === '/api') {
          if (!this.state.buttonPressed) return json([{ error: { type: 101, address: '', description: 'link button not pressed' } }]);
          const u = crypto.randomBytes(10).toString('hex'); this.users.add(u); return json([{ success: { username: u } }]);
        }
        if (!this.users.has(parts[1])) return json([{ error: { type: 1, description: 'unauthorized user' } }]);
        const data = body ? JSON.parse(body) : {};
        if (parts[2] === 'lights' && req.method === 'GET') return json(this.state.lights);
        if (parts[2] === 'groups' && req.method === 'GET') return json({ 1: { name: 'Wohnzimmer', type: 'Room', lights: ['1', '2', '3'], state: { any_on: Object.values(this.state.lights).some((l) => l.state.on) } } });
        if (parts[2] === 'lights' && parts[4] === 'state' && req.method === 'PUT') {
          Object.assign(this.state.lights[parts[3]].state, data); this.set({}); this.record({ type: 'light', id: parts[3], data }); return json([{ success: data }]);
        }
        if (parts[2] === 'groups' && parts[4] === 'action' && req.method === 'PUT') {
          for (const l of Object.values(this.state.lights)) Object.assign(l.state, data);
          this.set({}); this.record({ type: 'group', id: parts[3], data }); return json([{ success: data }]);
        }
        json([{ error: { type: 3, description: 'resource not available' } }]);
      });
    });
    this.port = await listen(this.server);
    this.baseUrl = `http://127.0.0.1:${this.port}`;
    return this;
  }
  async stop() { await new Promise((r) => this.server.close(r)); }
}

// ---------------------------------------------------------------- WiZ (UDP)
export class MockWiz extends Mock {
  constructor() { super('wiz', { state: false, dimming: 50, r: 255, g: 180, b: 90, temp: 2700 }); }
  async start() {
    this.sock = dgram.createSocket('udp4');
    this.sock.on('message', (msg, rinfo) => {
      const m = JSON.parse(msg);
      this.record(m);
      if (m.method === 'setPilot') this.set(m.params);
      const result = m.method === 'getPilot' ? { ...this.state } : { success: true };
      this.sock.send(JSON.stringify({ method: m.method, env: 'pro', result }), rinfo.port, rinfo.address);
    });
    await new Promise((r) => this.sock.bind(0, '127.0.0.1', r));
    this.port = this.sock.address().port;
    return this;
  }
  async stop() { this.sock.close(); }
}

// ---------------------------------------------------------------- PJLink Beamer
export class MockPjlink extends Mock {
  constructor({ password = '' } = {}) { super('beamer', { power: 0, input: '31', mute: '30', lamp: 1234 }); this.password = password; }
  async start() {
    this.server = net.createServer((sock) => {
      const rnd = crypto.randomBytes(4).toString('hex');
      sock.write(this.password ? `PJLINK 1 ${rnd}\r` : 'PJLINK 0\r');
      let buf = '';
      sock.on('error', () => {});
      sock.on('data', (c) => {
        buf += c;
        const i = buf.indexOf('\r');
        if (i < 0) return;
        let line = buf.slice(0, i);
        if (this.password) {
          const want = crypto.createHash('md5').update(rnd + this.password).digest('hex');
          if (!line.startsWith(want)) { sock.end('PJLINK ERRA\r'); return; }
          line = line.slice(32);
        }
        this.record({ cmd: line });
        const [head, arg] = line.split(' ');
        const body = head.slice(2);
        let val = 'OK';
        if (body === 'POWR') { if (arg === '?') val = String(this.state.power); else this.set({ power: Number(arg) }); }
        else if (body === 'INPT') { if (arg === '?') val = this.state.input; else if (['11', '31', '32', '51'].includes(arg)) this.set({ input: arg }); else val = 'ERR2'; }
        else if (body === 'INST') val = '11 31 32 51';
        else if (body === 'AVMT') { if (arg === '?') val = this.state.mute; else this.set({ mute: arg }); }
        else if (body === 'LAMP') val = `${this.state.lamp} ${this.state.power === 1 ? 1 : 0}`;
        else val = 'ERR1';
        sock.end(`%1${body}=${val}\r`);
      });
    });
    this.port = await listen(this.server);
    return this;
  }
  async stop() { await new Promise((r) => this.server.close(r)); }
}

// ---------------------------------------------------------------- Roku (HTTP)
export class MockRoku extends Mock {
  constructor() { super('roku', { power: 'PowerOn', lastKey: null, app: null, typed: '' }); }
  async start() {
    this.server = http.createServer((req, res) => {
      this.record({ method: req.method, url: req.url });
      let m;
      if (req.url === '/query/device-info') { res.end(`<device-info><power-mode>${this.state.power}</power-mode></device-info>`); return; }
      if (req.url === '/query/apps') { res.end('<apps><app id="12" type="appl">Netflix</app><app id="837" type="appl">YouTube</app></apps>'); return; }
      if ((m = req.url.match(/^\/keypress\/Lit_(.+)$/))) this.set({ typed: this.state.typed + decodeURIComponent(m[1]) });
      else if ((m = req.url.match(/^\/keypress\/(.+)$/))) this.set({ lastKey: m[1], ...(m[1] === 'PowerOff' ? { power: 'DisplayOff' } : m[1] === 'PowerOn' ? { power: 'PowerOn' } : {}) });
      else if ((m = req.url.match(/^\/launch\/(.+)$/))) this.set({ app: m[1] });
      res.end('');
    });
    this.port = await listen(this.server);
    this.baseUrl = `http://127.0.0.1:${this.port}`;
    return this;
  }
  async stop() { await new Promise((r) => this.server.close(r)); }
}

// ---------------------------------------------------------------- Shelly Gen2
export class MockShelly extends Mock {
  constructor() { super('shelly', { output: false }); }
  async start() {
    this.server = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://x');
      res.setHeader('content-type', 'application/json');
      if (u.pathname === '/shelly') return res.end(JSON.stringify({ name: 'Steckdose Bar', gen: 2, model: 'SNPL-00112EU', app: 'PlugS' }));
      if (u.pathname === '/rpc/Switch.GetStatus') return res.end(JSON.stringify({ id: 0, output: this.state.output }));
      if (u.pathname === '/rpc/Switch.Set') { this.set({ output: u.searchParams.get('on') === 'true' }); this.record({ on: this.state.output }); return res.end(JSON.stringify({ was_on: !this.state.output })); }
      res.statusCode = 404; res.end('{}');
    });
    this.port = await listen(this.server);
    this.baseUrl = `http://127.0.0.1:${this.port}`;
    return this;
  }
  async stop() { await new Promise((r) => this.server.close(r)); }
}

// ---------------------------------------------------------------- PlayStation (DDP)
export class MockPlayStation extends Mock {
  constructor() { super('ps5', { power: 'standby', woke: false }); }
  async start() {
    this.sock = dgram.createSocket('udp4');
    this.sock.on('message', (msg, rinfo) => {
      const text = msg.toString();
      this.record({ text });
      if (text.startsWith('WAKEUP') && /user-credential:\w+/.test(text)) { this.set({ power: 'on', woke: true }); return; }
      if (text.startsWith('SRCH')) {
        const code = this.state.power === 'on' ? '200 Ok' : '620 Server Standby';
        this.sock.send(`HTTP/1.1 ${code}\nhost-id:ABC\nhost-type:PS5\nhost-name:PS5-Wohnzimmer\nhost-request-port:997\n${this.state.power === 'on' ? 'running-app-name:Astro Bot\n' : ''}device-discovery-protocol-version:00030010\n`, rinfo.port, rinfo.address);
      }
    });
    await new Promise((r) => this.sock.bind(0, '127.0.0.1', r));
    this.port = this.sock.address().port;
    return this;
  }
  async stop() { this.sock.close(); }
}

// ---------------------------------------------------------------- Home Assistant
export class MockHomeAssistant extends Mock {
  constructor(token = 'ha-token') {
    super('ha', { entities: {
      'light.kueche': { state: 'off', attributes: { friendly_name: 'Küche', brightness: 0, supported_color_modes: ['brightness'] } },
      'cover.rollo_wohnzimmer': { state: 'open', attributes: { friendly_name: 'Rollo Wohnzimmer' } },
      'climate.wohnzimmer': { state: 'heat', attributes: { friendly_name: 'Heizung Wohnzimmer' } },
      'sensor.temp': { state: '21', attributes: {} },
    } });
    this.token = token;
  }
  async start() {
    this.server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        if (req.headers.authorization !== `Bearer ${this.token}`) { res.statusCode = 401; return res.end('{}'); }
        res.setHeader('content-type', 'application/json');
        if (req.url === '/api/') return res.end('{"message":"API running."}');
        if (req.url === '/api/states') return res.end(JSON.stringify(Object.entries(this.state.entities).map(([entity_id, e]) => ({ entity_id, ...e }))));
        const m = req.url.match(/^\/api\/services\/(\w+)\/(\w+)$/);
        if (m) {
          const d = JSON.parse(body || '{}');
          this.record({ domain: m[1], service: m[2], data: d });
          const e = this.state.entities[d.entity_id];
          if (e) {
            if (m[2] === 'turn_on') e.state = 'on';
            if (m[2] === 'turn_off') e.state = 'off';
            if (m[2] === 'toggle') e.state = e.state === 'on' || e.state === 'open' ? (m[1] === 'cover' ? 'closed' : 'off') : (m[1] === 'cover' ? 'open' : 'on');
            if (d.brightness_pct) e.attributes.brightness = Math.round(d.brightness_pct * 2.55);
            this.set({});
          }
          return res.end('[]');
        }
        res.statusCode = 404; res.end('{}');
      });
    });
    this.port = await listen(this.server);
    return this;
  }
  async stop() { await new Promise((r) => this.server.close(r)); }
}

// ---------------------------------------------------------------- Yeelight (TCP)
export class MockYeelight extends Mock {
  constructor() { super('yeelight', { power: 'off', bright: 50, rgb: 0 }); }
  async start() {
    this.server = net.createServer((sock) => {
      sock.on('error', () => {});
      sock.on('data', (c) => {
        const m = JSON.parse(c.toString().trim());
        this.record(m);
        if (m.method === 'set_power') this.set({ power: m.params[0] });
        if (m.method === 'set_bright') this.set({ bright: m.params[0] });
        if (m.method === 'set_rgb') this.set({ rgb: m.params[0] });
        const result = m.method === 'get_prop' ? m.params.map((p) => String(this.state[p] ?? '')) : ['ok'];
        sock.write(JSON.stringify({ id: m.id, result }) + '\r\n');
      });
    });
    this.port = await listen(this.server);
    return this;
  }
  async stop() { await new Promise((r) => this.server.close(r)); }
}
