// LG webOS Fernseher (2014 bis heute) über die "Second Screen"-Schnittstelle (SSAP).
//
// Neuere Geräte (Firmware ab ca. 2018/2022) sprechen nur noch verschlüsselt auf
// Port 3001, ältere unverschlüsselt auf 3000. Wir versuchen erst 3001, dann 3000.
// Beim ersten Verbinden zeigt der TV "Verbindung zulassen?" – nach "Ja" bekommen
// wir einen Schlüssel (client-key), den wir uns merken.
//
// Tasten wie Pfeile/OK/Zurück gehen über einen zweiten Kanal (Pointer-Socket),
// den der TV auf Anfrage öffnet. Darüber laufen auch Touchpad und Mausklick.
//
// Einschalten: Ein ausgeschalteter LG hört nicht mehr auf das Netz. Er lässt
// sich nur per Wake-on-LAN wecken, und nur wenn am TV "Einschalten über WLAN/
// Mobilgerät" aktiv ist. Die MAC-Adresse lesen wir nach der ersten Verbindung
// selbst aus der ARP-Tabelle, damit der Kunde sie nicht suchen muss.

import WebSocket from 'ws';
import fs from 'node:fs';
import { Driver } from './base.js';
import { UserError, wakeOnLan, macForIp, sleep, withTimeout } from '../lib/util.js';

const PAIRING = JSON.parse(fs.readFileSync(new URL('./lg-pairing.json', import.meta.url), 'utf8'));

const BUTTONS = {
  up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT', ok: 'ENTER', back: 'BACK', home: 'HOME',
  menu: 'MENU', settings: 'MENU', exit: 'EXIT', info: 'INFO', guide: 'GUIDE', input: 'MENU',
  vol_up: 'VOLUMEUP', vol_down: 'VOLUMEDOWN', mute: 'MUTE', ch_up: 'CHANNELUP', ch_down: 'CHANNELDOWN',
  play: 'PLAY', pause: 'PAUSE', stop: 'STOP', rewind: 'REWIND', forward: 'FASTFORWARD', record: 'RECORD',
  red: 'RED', green: 'GREEN', yellow: 'YELLOW', blue: 'BLUE', search: 'SEARCH',
  0: '0', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9',
};

export default class LgWebOs extends Driver {
  static type = 'lg-webos';
  static label = 'LG Fernseher (webOS)';
  static category = 'tv';
  static fields = [
    { key: 'host', label: 'IP-Adresse des Fernsehers', required: true },
    { key: 'mac', label: 'MAC-Adresse (für Einschalten, wird sonst automatisch gelernt)' },
  ];
  static capabilities = ['power', 'dpad', 'volume', 'channels', 'digits', 'media', 'colors', 'apps', 'inputs', 'text', 'pointer', 'screen'];
  static setupHint = 'Am Fernseher: Einstellungen → Allgemein → Geräte → "Einschalten über WLAN" (bzw. "Mobile TV On") aktivieren. Beim ersten Verbinden am TV "Zulassen" drücken.';

  constructor(device, ctx) {
    super(device, ctx);
    this.ws = null;
    this.pointer = null;
    this.pending = new Map();
    this.subs = new Map();
    this.id = 0;
    this.connecting = null;
    this.state = { power: 'unknown', volume: null, muted: null, app: null };
  }

  urls() {
    const h = this.host;
    if (this.device.url) return [this.device.url];
    if (this.device.port) return [`${this.device.port === 3001 ? 'wss' : 'ws'}://${h}:${this.device.port}`];
    return [`wss://${h}:3001`, `ws://${h}:3000`];
  }

  get connected() { return this.ws?.readyState === WebSocket.OPEN && this.registered; }

  async connect() {
    if (this.connected) return { ok: true };
    if (this.connecting) return this.connecting;
    this.connecting = this._connect().finally(() => { this.connecting = null; });
    return this.connecting;
  }

  async _connect() {
    let lastErr;
    for (const url of this.urls()) {
      try {
        await this._open(url);
        await this._register();
        this._afterConnect();
        return { ok: true };
      } catch (err) {
        lastErr = err;
        this._teardown();
        if (err.code === 'denied') break;
      }
    }
    throw new UserError(`LG-Fernseher nicht erreichbar: ${lastErr?.message || 'unbekannt'}. Ist er an und im selben WLAN?`);
  }

  _open(url) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url, { rejectUnauthorized: false, handshakeTimeout: 4000 });
      this.ws = ws;
      ws.once('open', resolve);
      ws.once('error', reject);
      ws.on('error', () => {}); // spätere Fehler nicht als Absturz enden lassen; 'close' räumt auf
      ws.on('message', (raw) => this._onMessage(raw));
      ws.on('close', () => {
        this.registered = false;
        this.pointer?.close();
        this.pointer = null;
        for (const p of this.pending.values()) p.reject(new Error('Verbindung zum TV getrennt'));
        this.pending.clear();
        // Abos gelten nur für diese Verbindung; _afterConnect legt beim nächsten
        // Verbinden neue an. Ohne Leeren wüchse die Liste mit jedem Ein/Aus. Nicht
        // leeren, wenn schon eine neuere Verbindung steht (spätes 'close' der alten).
        if (!this.ws || this.ws === ws) this.subs.clear();
        if (this.state.power !== 'off') {
          this.state.power = 'off';
          this.emit('status', { status: this.publicState() });
        }
      });
    });
  }

  _register() {
    return new Promise((resolve, reject) => {
      const payload = { ...PAIRING };
      const key = this.secret('clientKey');
      if (key) payload['client-key'] = key;
      const id = 'register_' + ++this.id;
      let prompted = false;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(prompted ? 'Am Fernseher wurde nicht "Zulassen" gedrückt' : 'Keine Antwort auf Kopplung'));
      }, key ? 8000 : 60000);
      this.pending.set(id, {
        resolve: (msg) => {
          if (msg.type === 'registered') {
            clearTimeout(timer);
            this.pending.delete(id);
            this.registered = true;
            if (msg.payload?.['client-key']) this.setSecret('clientKey', msg.payload['client-key']);
            this.emit('paired', {});
            resolve();
          } else if (msg.payload?.pairingType === 'PROMPT') {
            prompted = true;
            this.emit('pairing', { message: 'Bitte am LG-Fernseher "Zulassen" drücken.' });
          }
        },
        reject: (e) => { clearTimeout(timer); reject(e); },
        keep: true,
      });
      this.ws.send(JSON.stringify({ type: 'register', id, payload }));
    });
  }

  _onMessage(raw) {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    const sub = this.subs.get(msg.id);
    if (sub && msg.type === 'response') sub(msg.payload || {});
    const p = this.pending.get(msg.id);
    if (!p) return;
    if (msg.type === 'error') {
      this.pending.delete(msg.id);
      const err = new Error(msg.error || 'Fehler vom TV');
      if (/denied|cancel|rejected/i.test(msg.error || '')) err.code = 'denied';
      p.reject(err);
      return;
    }
    if (p.keep) p.resolve(msg);
    else { this.pending.delete(msg.id); p.resolve(msg.payload || {}); }
  }

  async request(uri, payload, { timeout = 6000, subscribe } = {}) {
    await this.connect();
    const id = (subscribe ? 'sub_' : 'req_') + ++this.id;
    const msg = { type: subscribe ? 'subscribe' : 'request', id, uri };
    if (payload !== undefined) msg.payload = payload;
    if (subscribe) this.subs.set(id, subscribe);
    return withTimeout(new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(msg));
    }), timeout, `TV antwortet nicht (${uri.split('/').pop()})`).catch((err) => {
      // Nach einer Zeitüberschreitung kommt die Antwort nie mehr: Eintrag wegräumen,
      // sonst sammeln sich bei einem hängenden TV verwaiste Einträge an.
      this.pending.delete(id);
      throw err;
    }).then((res) => {
      if (res.returnValue === false) throw new UserError(res.errorText || 'Befehl vom TV abgelehnt');
      return res;
    });
  }

  _afterConnect() {
    this.state.power = 'on';
    this.emit('status', { status: this.publicState() });
    // MAC einmalig lernen, damit "Einschalten" später funktioniert.
    if (!this.device.mac) {
      macForIp(this.host).then((mac) => { if (mac) this.ctx.updateDevice(this.device.id, { mac }); }).catch(() => {});
    }
    this.request('ssap://audio/getVolume', undefined, {
      subscribe: (p) => {
        const v = p.volumeStatus || p;
        if (typeof v.volume === 'number') this.state.volume = v.volume;
        if (typeof v.muteStatus === 'boolean') this.state.muted = v.muteStatus;
        else if (typeof v.muted === 'boolean') this.state.muted = v.muted;
        this.emit('status', { status: this.publicState() });
      },
    }).catch(() => {});
    this.request('ssap://com.webos.applicationManager/getForegroundAppInfo', undefined, {
      subscribe: (p) => {
        if (p.appId !== undefined) this.state.app = p.appId;
        this.emit('status', { status: this.publicState() });
      },
    }).catch(() => {});
  }

  publicState() { return { online: this.connected, ...this.state }; }

  async _pointer() {
    if (this.pointer?.readyState === WebSocket.OPEN) return this.pointer;
    // Schnelle Tastendrücke direkt nach dem Verbinden (Pfeil gedrückt halten) teilen
    // sich einen Aufbau. Sonst öffnete jeder seinen eigenen Tasten-Kanal; alle bis auf
    // den letzten blieben offen, bis der TV sie von sich aus schließt.
    if (!this.pointerOpening) {
      this.pointerOpening = this._openPointer().finally(() => { this.pointerOpening = null; });
    }
    return this.pointerOpening;
  }

  async _openPointer() {
    const res = await this.request('ssap://com.webos.service.networkinput/getPointerInputSocket');
    if (!res.socketPath) throw new UserError('TV liefert keinen Tasten-Kanal');
    this.pointer = await new Promise((resolve, reject) => {
      const ws = new WebSocket(res.socketPath, { rejectUnauthorized: false, handshakeTimeout: 4000 });
      ws.once('open', () => resolve(ws));
      ws.once('error', reject);
      ws.on('error', () => {}); // spätere Fehler nicht als Absturz enden lassen; 'close' räumt auf
    });
    return this.pointer;
  }

  async _send(lines) {
    const p = await this._pointer();
    p.send(lines.join('\n') + '\n\n');
  }

  async status() {
    if (!this.connected) {
      try { await withTimeout(this.connect(), 6000); } catch { return { online: false, power: 'off' }; }
    }
    try {
      const p = await this.request('ssap://com.webos.service.tvpower/power/getPowerState', undefined, { timeout: 3000 });
      const map = { Active: 'on', 'Active Standby': 'standby', 'Screen Off': 'screen_off', Suspend: 'off', 'Power Off': 'off' };
      this.state.power = map[p.state] || 'on';
    } catch { /* ältere TVs kennen das nicht */ }
    return this.publicState();
  }

  async powerOn() {
    if (this.connected) {
      // Nur Bildschirm aus? Dann reicht "Bildschirm an".
      try { await this.request('ssap://com.webos.service.tvpower/power/turnOnScreen', undefined, { timeout: 2500 }); return { ok: true }; } catch { /* weiter mit WOL */ }
    }
    const mac = this.device.mac || (await macForIp(this.host));
    if (!mac) throw new UserError('Zum Einschalten fehlt die MAC-Adresse. Einmal verbinden, während der TV an ist – dann lernt VXBES sie selbst.');
    await wakeOnLan(mac);
    // Bis der TV hochgefahren ist, dauert es einige Sekunden.
    for (let i = 0; i < 10; i++) {
      await sleep(1500);
      try { await withTimeout(this.connect(), 3000); return { ok: true }; } catch { /* nochmal */ }
    }
    return { ok: true, note: 'Weckruf gesendet. Wenn der TV nicht angeht: "Einschalten über WLAN" am TV aktivieren.' };
  }

  async command(cmd, a = {}) {
    switch (cmd) {
      case 'power_on': return this.powerOn();
      case 'power_off': await this.request('ssap://system/turnOff'); return { ok: true };
      case 'power_toggle': return this.connected && this.state.power === 'on' ? this.command('power_off') : this.powerOn();
      case 'screen_off': await this.request('ssap://com.webos.service.tvpower/power/turnOffScreen'); return { ok: true };
      case 'screen_on': await this.request('ssap://com.webos.service.tvpower/power/turnOnScreen'); return { ok: true };
      case 'key': {
        if (a.key === 'power') return this.command('power_toggle');
        if (a.key === 'vol_up') { await this.request('ssap://audio/volumeUp'); return { ok: true }; }
        if (a.key === 'vol_down') { await this.request('ssap://audio/volumeDown'); return { ok: true }; }
        if (a.key === 'mute') { await this.request('ssap://audio/setMute', { mute: !this.state.muted }); return { ok: true }; }
        if (a.key === 'play_pause') { await this.request(`ssap://media.controls/${this.state.paused ? 'play' : 'pause'}`); this.state.paused = !this.state.paused; return { ok: true }; }
        await this._send(['type:button', `name:${this.requireKey(a.key, BUTTONS)}`]);
        return { ok: true };
      }
      case 'volume_set': await this.request('ssap://audio/setVolume', { volume: Math.round(a.level) }); return { ok: true };
      case 'pointer_move': await this._send(['type:move', `dx:${Math.round(a.dx || 0)}`, `dy:${Math.round(a.dy || 0)}`, `down:${a.down ? 1 : 0}`]); return { ok: true };
      case 'pointer_click': await this._send(['type:click']); return { ok: true };
      case 'scroll': await this._send(['type:scroll', `dx:${Math.round(a.dx || 0)}`, `dy:${Math.round(a.dy || 0)}`]); return { ok: true };
      case 'text':
        await this.request('ssap://com.webos.service.ime/insertText', { text: String(a.text || ''), replace: a.replace ? 1 : 0 });
        if (a.enter) await this.request('ssap://com.webos.service.ime/sendEnterKey');
        return { ok: true };
      case 'backspace': await this.request('ssap://com.webos.service.ime/deleteCharacters', { count: a.count || 1 }); return { ok: true };
      case 'enter': await this.request('ssap://com.webos.service.ime/sendEnterKey'); return { ok: true };
      case 'list_apps': {
        const r = await this.request('ssap://com.webos.applicationManager/listLaunchPoints');
        return { apps: (r.launchPoints || []).map((p) => ({ id: p.id, name: p.title, icon: p.icon || p.largeIcon || null })) };
      }
      case 'launch_app': await this.request('ssap://system.launcher/launch', { id: a.id, ...(a.params ? { params: a.params } : {}) }); return { ok: true };
      case 'list_inputs': {
        const r = await this.request('ssap://tv/getExternalInputList');
        return { inputs: (r.devices || []).map((d) => ({ id: d.id, name: d.label || d.id, connected: d.connected !== false, icon: d.icon || null })) };
      }
      case 'set_input': await this.request('ssap://tv/switchInput', { inputId: a.id }); return { ok: true };
      case 'toast': await this.request('ssap://system.notifications/createToast', { message: String(a.message || 'VXBES') }); return { ok: true };
      case 'open_url': await this.request('ssap://system.launcher/open', { target: a.url }); return { ok: true };
      default: return super.command(cmd, a);
    }
  }

  _teardown() {
    try { this.ws?.terminate(); } catch { /* egal */ }
    this.ws = null;
    this.registered = false;
  }

  async close() {
    this.pointer?.close();
    this._teardown();
  }
}
