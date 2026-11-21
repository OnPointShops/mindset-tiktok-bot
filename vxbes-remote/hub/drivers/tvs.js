// Weitere Fernseher und Streamer: Samsung (Tizen), Sony Bravia, Roku.
// Jeweils die offizielle lokale Schnittstelle des Herstellers.

import WebSocket from 'ws';
import { Driver } from './base.js';
import { UserError, request, wakeOnLan, macForIp, withTimeout } from '../lib/util.js';

// ---------------------------------------------------------------- Samsung
// Tizen-Fernseher (2016+) nehmen Tasten per Websocket an. Ab 2018 auf Port 8002
// verschlüsselt mit Token: Der TV fragt einmal "Zulassen?" und schickt das Token.
const SAMSUNG_KEYS = {
  up: 'KEY_UP', down: 'KEY_DOWN', left: 'KEY_LEFT', right: 'KEY_RIGHT', ok: 'KEY_ENTER', back: 'KEY_RETURN',
  home: 'KEY_HOME', menu: 'KEY_MENU', settings: 'KEY_MENU', exit: 'KEY_EXIT', info: 'KEY_INFO', guide: 'KEY_GUIDE',
  input: 'KEY_SOURCE', vol_up: 'KEY_VOLUP', vol_down: 'KEY_VOLDOWN', mute: 'KEY_MUTE', ch_up: 'KEY_CHUP',
  ch_down: 'KEY_CHDOWN', play: 'KEY_PLAY', pause: 'KEY_PAUSE', play_pause: 'KEY_PLAY_BACK', stop: 'KEY_STOP',
  rewind: 'KEY_REWIND', forward: 'KEY_FF', record: 'KEY_REC', power: 'KEY_POWER',
  red: 'KEY_RED', green: 'KEY_GREEN', yellow: 'KEY_YELLOW', blue: 'KEY_CYAN',
  0: 'KEY_0', 1: 'KEY_1', 2: 'KEY_2', 3: 'KEY_3', 4: 'KEY_4', 5: 'KEY_5', 6: 'KEY_6', 7: 'KEY_7', 8: 'KEY_8', 9: 'KEY_9',
};

export class SamsungTv extends Driver {
  static type = 'samsung-tizen';
  static label = 'Samsung Fernseher (Tizen)';
  static category = 'tv';
  static fields = [{ key: 'host', label: 'IP-Adresse', required: true }, { key: 'mac', label: 'MAC-Adresse (für Einschalten)' }];
  static capabilities = ['power', 'dpad', 'volume', 'channels', 'digits', 'media', 'colors', 'apps', 'text'];
  static setupHint = 'Beim ersten Verbinden am Samsung-TV "Zulassen" wählen. Fürs Einschalten: Einstellungen → Allgemein → Netzwerk → Experteneinstellungen → "Einschalten mit Mobilgerät" an.';

  url() {
    const name = Buffer.from('VXBES Remote').toString('base64');
    const token = this.secret('token');
    if (this.device.url) return `${this.device.url}?name=${name}${token ? `&token=${token}` : ''}`;
    if (this.device.port === 8001) return `ws://${this.host}:8001/api/v2/channels/samsung.remote.control?name=${name}`;
    return `wss://${this.host}:${this.device.port || 8002}/api/v2/channels/samsung.remote.control?name=${name}${token ? `&token=${token}` : ''}`;
  }

  connect() {
    if (this.ws?.readyState === WebSocket.OPEN) return Promise.resolve({ ok: true });
    // Drückt die App mehrere Tasten, bevor die erste Verbindung steht, sollen alle auf
    // dieselbe warten. Sonst öffnete jede Taste einen eigenen Websocket, nur der letzte
    // landete in this.ws und die übrigen blieben offen (und der TV fragte mehrfach).
    if (this.connecting) return this.connecting;
    this.connecting = this._connect().finally(() => { this.connecting = null; });
    return this.connecting;
  }

  _connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.url(), { rejectUnauthorized: false, handshakeTimeout: 4000 });
      const timer = setTimeout(() => { ws.terminate(); reject(new UserError('Am Samsung-TV wurde nicht "Zulassen" gedrückt')); }, 30000);
      this.emit('pairing', { message: 'Falls gefragt: am Samsung-TV "Zulassen" wählen.' });
      ws.on('message', (raw) => {
        let m; try { m = JSON.parse(raw); } catch { return; }
        if (m.event === 'ms.channel.connect') {
          clearTimeout(timer);
          if (m.data?.token) this.setSecret('token', m.data.token);
          this.ws = ws;
          if (!this.device.mac) macForIp(this.host).then((mac) => mac && this.ctx.updateDevice(this.device.id, { mac })).catch(() => {});
          this.emit('paired', {});
          resolve({ ok: true });
        } else if (m.event === 'ms.channel.unauthorized') {
          clearTimeout(timer); ws.close(); reject(new UserError('Samsung-TV hat die Verbindung abgelehnt'));
        } else if (m.event === 'ed.installedApp.get') {
          this._apps?.(m.data?.data || []);
        }
      });
      ws.on('error', (e) => { clearTimeout(timer); reject(new UserError(`Samsung-TV nicht erreichbar: ${e.message}`)); });
      ws.on('close', () => { if (this.ws === ws) this.ws = null; });
    });
  }

  async send(obj) { await this.connect(); this.ws.send(JSON.stringify(obj)); }

  sendKey(code) {
    return this.send({ method: 'ms.remote.control', params: { Cmd: 'Click', DataOfCmd: code, Option: 'false', TypeOfRemote: 'SendRemoteKey' } });
  }

  async status() {
    try { const r = await request(`http://${this.host}:8001/api/v2/`, { timeout: 2000 }); return { online: r.status === 200, power: r.data?.device?.PowerState || 'on' }; } catch { return { online: false, power: 'off' }; }
  }

  async command(cmd, a = {}) {
    switch (cmd) {
      case 'power_on': {
        const st = await this.status();
        if (st.online) return { ok: true };
        const mac = this.device.mac || (await macForIp(this.host));
        if (!mac) throw new UserError('Zum Einschalten fehlt die MAC-Adresse');
        await wakeOnLan(mac); return { ok: true };
      }
      case 'power_off': case 'power_toggle': await this.sendKey('KEY_POWER'); return { ok: true };
      case 'key': await this.sendKey(this.requireKey(a.key, SAMSUNG_KEYS)); return { ok: true };
      case 'text':
        await this.send({ method: 'ms.remote.control', params: { Cmd: Buffer.from(String(a.text || '')).toString('base64'), DataOfCmd: 'base64', TypeOfRemote: 'SendInputString' } });
        if (a.enter) await this.sendKey('KEY_ENTER');
        return { ok: true };
      case 'list_apps': {
        await this.connect();
        const apps = await withTimeout(new Promise((resolve) => {
          this._apps = resolve;
          this.ws.send(JSON.stringify({ method: 'ms.channel.emit', params: { event: 'ed.installedApp.get', to: 'host' } }));
        }), 5000, 'TV liefert keine App-Liste');
        return { apps: apps.map((x) => ({ id: x.appId, name: x.name })) };
      }
      case 'launch_app':
        await this.send({ method: 'ms.channel.emit', params: { event: 'ed.apps.launch', to: 'host', data: { appId: a.id, action_type: 'DEEP_LINK' } } });
        return { ok: true };
      default: return super.command(cmd, a);
    }
  }

  async close() { this.ws?.close(); this.ws = null; }
}

// ---------------------------------------------------------------- Sony Bravia
// Bravia-Fernseher haben eine REST-Schnittstelle mit "Pre-Shared Key" (PSK), den
// der Kunde am TV festlegt. Tasten gehen als IRCC-Codes, die uns der TV selbst
// nennt – deshalb keine fest eingebaute Codeliste, die bei neuen Modellen veraltet.
const SONY_NAMES = {
  up: 'Up', down: 'Down', left: 'Left', right: 'Right', ok: 'Confirm', back: 'Return', home: 'Home',
  menu: 'Options', settings: 'ActionMenu', exit: 'Exit', info: 'Display', guide: 'GGuide', input: 'Input',
  vol_up: 'VolumeUp', vol_down: 'VolumeDown', mute: 'Mute', ch_up: 'ChannelUp', ch_down: 'ChannelDown',
  play: 'Play', pause: 'Pause', stop: 'Stop', rewind: 'Rewind', forward: 'Forward', next: 'Next', prev: 'Prev', record: 'Rec',
  red: 'Red', green: 'Green', yellow: 'Yellow', blue: 'Blue', power: 'TvPower',
  0: 'Num0', 1: 'Num1', 2: 'Num2', 3: 'Num3', 4: 'Num4', 5: 'Num5', 6: 'Num6', 7: 'Num7', 8: 'Num8', 9: 'Num9',
};

export class SonyBravia extends Driver {
  static type = 'sony-bravia';
  static label = 'Sony Bravia Fernseher';
  static category = 'tv';
  static fields = [
    { key: 'host', label: 'IP-Adresse', required: true },
    { key: 'psk', label: 'Pre-Shared Key (am TV festgelegt)', required: true, secret: true },
  ];
  static capabilities = ['power', 'dpad', 'volume', 'channels', 'digits', 'media', 'colors', 'apps', 'inputs'];
  static setupHint = 'Am Sony-TV: Einstellungen → Netzwerk → Heimnetzwerk → IP-Steuerung → Authentifizierung "Normal und Pre-Shared Key", Pre-Shared Key z. B. 0000 festlegen und hier eintragen. "Fernstart" einschalten.';

  base() { return this.device.baseUrl || `http://${this.host}`; }
  psk() { return this.secret('psk') || this.device.psk || ''; }

  async api(service, method, params = [], version = '1.0') {
    const r = await request(`${this.base()}/sony/${service}`, {
      method: 'POST', headers: { 'X-Auth-PSK': this.psk() }, body: { method, id: 1, params, version }, timeout: 4000,
    });
    if (r.status === 403) throw new UserError('Sony-TV lehnt den Pre-Shared Key ab');
    if (r.data?.error) throw new UserError(`Sony-TV: ${r.data.error[1] || r.data.error[0]}`);
    return r.data?.result || [];
  }

  async codes() {
    if (this._codes) return this._codes;
    const res = await this.api('system', 'getRemoteControllerInfo');
    this._codes = Object.fromEntries((res[1] || []).map((c) => [c.name, c.value]));
    return this._codes;
  }

  async ircc(code) {
    const body = `<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:X_SendIRCC xmlns:u="urn:schemas-sony-com:service:IRCC:1"><IRCCCode>${code}</IRCCCode></u:X_SendIRCC></s:Body></s:Envelope>`;
    const r = await request(`${this.base()}/sony/IRCC`, {
      method: 'POST', body, json: false,
      headers: { 'X-Auth-PSK': this.psk(), 'Content-Type': 'text/xml; charset=UTF-8', SOAPACTION: '"urn:schemas-sony-com:service:IRCC:1#X_SendIRCC"' },
    });
    if (r.status >= 400) throw new UserError('Sony-TV hat die Taste abgelehnt');
  }

  async connect() { await this.api('system', 'getPowerStatus'); return { ok: true }; }

  async status() {
    try { const r = await this.api('system', 'getPowerStatus'); return { online: true, power: r[0]?.status === 'active' ? 'on' : 'standby' }; } catch { return { online: false }; }
  }

  async command(cmd, a = {}) {
    switch (cmd) {
      case 'power_on': await this.api('system', 'setPowerStatus', [{ status: true }]); return { ok: true };
      case 'power_off': await this.api('system', 'setPowerStatus', [{ status: false }]); return { ok: true };
      case 'power_toggle': { const s = await this.status(); return this.command(s.power === 'on' ? 'power_off' : 'power_on'); }
      case 'key': {
        const codes = await this.codes();
        const code = codes[this.requireKey(a.key, SONY_NAMES)];
        if (!code) throw new UserError(`Taste "${a.key}" kennt dieser Sony-TV nicht`);
        await this.ircc(code); return { ok: true };
      }
      case 'volume_set': await this.api('audio', 'setAudioVolume', [{ target: 'speaker', volume: String(Math.round(a.level)) }]); return { ok: true };
      case 'list_apps': { const r = await this.api('appControl', 'getApplicationList'); return { apps: (r[0] || []).map((x) => ({ id: x.uri, name: x.title, icon: x.icon })) }; }
      case 'launch_app': await this.api('appControl', 'setActiveApp', [{ uri: a.id }]); return { ok: true };
      case 'list_inputs': { const r = await this.api('avContent', 'getCurrentExternalInputsStatus'); return { inputs: (r[0] || []).map((x) => ({ id: x.uri, name: x.label || x.title, connected: x.connection })) }; }
      case 'set_input': await this.api('avContent', 'setPlayContent', [{ uri: a.id }]); return { ok: true };
      default: return super.command(cmd, a);
    }
  }
}

// ---------------------------------------------------------------- Roku
// Roku "External Control Protocol": schlichtes HTTP auf Port 8060, ohne Kopplung.
const ROKU_KEYS = {
  up: 'Up', down: 'Down', left: 'Left', right: 'Right', ok: 'Select', back: 'Back', home: 'Home', info: 'Info',
  menu: 'Info', vol_up: 'VolumeUp', vol_down: 'VolumeDown', mute: 'VolumeMute', ch_up: 'ChannelUp', ch_down: 'ChannelDown',
  play: 'Play', pause: 'Play', play_pause: 'Play', rewind: 'Rev', forward: 'Fwd', prev: 'InstantReplay', search: 'Search',
  power: 'Power', input: 'InputHDMI1',
};

export class Roku extends Driver {
  static type = 'roku';
  static label = 'Roku';
  static category = 'streamer';
  static capabilities = ['power', 'dpad', 'volume', 'media', 'apps', 'text'];
  static setupHint = 'Bei neueren Roku-Geräten: Einstellungen → System → Erweiterte Systemeinstellungen → Steuerung durch mobile Apps → "Zulässig".';

  base() { return this.device.baseUrl || `http://${this.host}:8060`; }
  async post(path) {
    const r = await request(`${this.base()}${path}`, { method: 'POST', body: '', json: false });
    if (r.status === 403) throw new UserError('Roku erlaubt keine Steuerung durch Apps (Einstellung "Steuerung durch mobile Apps")');
    if (r.status >= 400) throw new UserError(`Roku-Fehler ${r.status}`);
    return { ok: true };
  }
  async status() {
    try { const r = await request(`${this.base()}/query/device-info`, { json: false, timeout: 2000 }); const m = r.text.match(/<power-mode>(.*?)<\/power-mode>/); return { online: true, power: m?.[1] === 'PowerOn' ? 'on' : 'standby' }; } catch { return { online: false }; }
  }
  async connect() { const s = await this.status(); if (!s.online) throw new UserError('Roku nicht erreichbar'); return { ok: true }; }
  async command(cmd, a = {}) {
    switch (cmd) {
      case 'power_on': return this.post('/keypress/PowerOn');
      case 'power_off': return this.post('/keypress/PowerOff');
      case 'power_toggle': return this.post('/keypress/Power');
      case 'key': return this.post(`/keypress/${this.requireKey(a.key, ROKU_KEYS)}`);
      case 'text': {
        for (const ch of String(a.text || '')) await this.post(`/keypress/Lit_${encodeURIComponent(ch)}`);
        if (a.enter) await this.post('/keypress/Enter');
        return { ok: true };
      }
      case 'backspace': return this.post('/keypress/Backspace');
      case 'list_apps': {
        const r = await request(`${this.base()}/query/apps`, { json: false });
        const apps = [...r.text.matchAll(/<app id="([^"]+)"[^>]*>([^<]*)<\/app>/g)].map((m) => ({ id: m[1], name: m[2].replace(/&amp;/g, '&'), icon: `${this.base()}/query/icon/${m[1]}` }));
        return { apps };
      }
      case 'launch_app': return this.post(`/launch/${encodeURIComponent(a.id)}`);
      default: return super.command(cmd, a);
    }
  }
}
