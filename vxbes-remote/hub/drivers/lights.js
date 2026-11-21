// Licht und Steckdosen: Philips Hue, WiZ, Govee (LAN), Shelly, Tasmota, Yeelight.
//
// Einheitlich: "light_set" mit { on, brightness 0–100, color "#rrggbb", ct Kelvin }
// und optional "target" (Lampen-ID, wenn ein Gerät mehrere Lampen hat, z. B. Hue).

import net from 'node:net';
import { Driver } from './base.js';
import { UserError, request, udpRequest, clamp, hexToRgb, rgbToHsv, sleep } from '../lib/util.js';

function parseColor(c) {
  if (!c) return null;
  if (typeof c === 'string') return hexToRgb(c);
  if (typeof c === 'object' && 'r' in c) return c;
  return null;
}

class LightBase extends Driver {
  static category = 'light';
  static capabilities = ['power', 'light', 'color'];
  async command(cmd, a = {}) {
    switch (cmd) {
      case 'power_on': return this.setLight({ on: true, target: a.target });
      case 'power_off': return this.setLight({ on: false, target: a.target });
      case 'power_toggle': {
        const s = await this.status();
        return this.setLight({ on: !s.on, target: a.target });
      }
      case 'key': if (a.key === 'power') return this.command('power_toggle', a); return super.command(cmd, a);
      case 'light_set': return this.setLight(a);
      case 'list_lights': return { lights: await this.lights() };
      default: return super.command(cmd, a);
    }
  }
  async lights() { const s = await this.status(); return [{ id: 'main', name: this.device.name, on: s.on, brightness: s.brightness, color: this.constructor.capabilities.includes('color') }]; }
}

// ---------------------------------------------------------------- Philips Hue
// Hue Bridge, lokale API. Kopplung: Knopf auf der Bridge drücken, dann innerhalb
// von 30 Sekunden "Verbinden" – wir holen uns einen Benutzer-Schlüssel.
export class HueBridge extends LightBase {
  static type = 'hue';
  static label = 'Philips Hue Bridge';
  static fields = [{ key: 'host', label: 'IP-Adresse der Hue Bridge', required: true }];
  static setupHint = 'Den runden Knopf oben auf der Hue Bridge drücken, dann innerhalb von 30 Sekunden hier "Verbinden".';

  base() { return this.device.baseUrl || `https://${this.host}`; }
  user() { const u = this.secret('username'); if (!u) throw new UserError('Hue Bridge noch nicht gekoppelt: Knopf auf der Bridge drücken, dann "Verbinden".'); return u; }

  async connect() {
    this.emit('pairing', { message: 'Jetzt den Knopf auf der Hue Bridge drücken …' });
    for (let i = 0; i < 15; i++) {
      const r = await request(`${this.base()}/api`, { method: 'POST', body: { devicetype: 'vxbes_remote#hub' } });
      const item = Array.isArray(r.data) ? r.data[0] : null;
      if (item?.success?.username) {
        this.setSecret('username', item.success.username);
        this.emit('paired', {});
        return { ok: true };
      }
      if (item?.error && item.error.type !== 101) throw new UserError(`Hue: ${item.error.description}`);
      await sleep(this.device.pairInterval ?? 2000);
    }
    throw new UserError('Der Knopf auf der Hue Bridge wurde nicht gedrückt');
  }

  async api(path, opts = {}) {
    const r = await request(`${this.base()}/api/${this.user()}${path}`, opts);
    const err = Array.isArray(r.data) && r.data.find((x) => x.error);
    if (err) {
      if (err.error.type === 1) { this.setSecret('username', undefined); throw new UserError('Hue-Kopplung abgelaufen – bitte neu verbinden'); }
      throw new UserError(`Hue: ${err.error.description}`);
    }
    return r.data;
  }

  async status() {
    try {
      const lights = await this.lights();
      return { online: true, on: lights.some((l) => l.on), count: lights.length };
    } catch (e) { return { online: false, error: e.message }; }
  }

  async lights() {
    const [lights, groups] = await Promise.all([this.api('/lights'), this.api('/groups').catch(() => ({}))]);
    const out = Object.entries(lights).map(([id, l]) => ({
      id, name: l.name, on: !!l.state?.on, brightness: Math.round(((l.state?.bri || 0) / 254) * 100),
      color: 'hue' in (l.state || {}), ct: 'ct' in (l.state || {}), reachable: l.state?.reachable !== false,
    }));
    for (const [id, g] of Object.entries(groups || {})) {
      if (g.type === 'Room' || g.type === 'Zone') out.push({ id: `group:${id}`, name: `${g.name} (Raum)`, on: !!g.state?.any_on, group: true, color: true });
    }
    return out;
  }

  async setLight(a) {
    const state = {};
    if (a.on !== undefined) state.on = !!a.on;
    if (a.brightness !== undefined) { state.bri = Math.round(clamp(a.brightness, 1, 100) * 2.54); state.on = true; }
    const rgb = parseColor(a.color);
    if (rgb) { const { h, s } = rgbToHsv(rgb); state.hue = Math.round((h / 360) * 65535); state.sat = Math.round(s * 254); state.on = true; }
    if (a.ct) { state.ct = Math.round(clamp(1e6 / a.ct, 153, 500)); state.on = true; }
    if (a.transition !== undefined) state.transitiontime = Math.round(a.transition * 10);
    const target = String(a.target || 'group:0'); // Gruppe 0 = alle Lampen
    const isGroup = target.startsWith('group:');
    const num = isGroup ? target.slice(6) : target;
    // Lampen- und Gruppen-IDs der Hue-API (v1) sind Zahlen. Alles andere ("../config",
    // "1?x", "1#") landete sonst ungefiltert im Pfad und träfe eine andere Ressource.
    if (!/^\d+$/.test(num)) throw new UserError('Ungültige Lampe');
    const path = isGroup ? `/groups/${num}/action` : `/lights/${num}/state`;
    await this.api(path, { method: 'PUT', body: state });
    return { ok: true };
  }
}

// ---------------------------------------------------------------- WiZ
// WiZ-Lampen (Philips WiZ, viele Baumarkt-Marken) hören auf UDP 38899, ohne Kopplung.
export class WizLight extends LightBase {
  static type = 'wiz';
  static label = 'WiZ Lampe';
  static fields = [{ key: 'host', label: 'IP-Adresse der Lampe', required: true }];
  static setupHint = 'In der WiZ-App: Einstellungen → Sicherheit → "Lokale Kommunikation erlauben" an.';

  async send(method, params = {}) {
    const r = await udpRequest({ host: this.host, port: this.device.port || 38899, message: JSON.stringify({ id: 1, method, params }), timeout: 1500 });
    if (!r) throw new UserError('WiZ-Lampe antwortet nicht');
    const d = JSON.parse(r.data);
    if (d.error) throw new UserError(`WiZ: ${d.error.message}`);
    return d.result;
  }
  async status() {
    try { const s = await this.send('getPilot'); return { online: true, on: !!s.state, brightness: s.dimming }; } catch { return { online: false }; }
  }
  async connect() { await this.send('getPilot'); return { ok: true }; }
  async setLight(a) {
    const p = {};
    if (a.on !== undefined) p.state = !!a.on;
    if (a.brightness !== undefined) { p.dimming = Math.round(clamp(a.brightness, 10, 100)); p.state = true; }
    const rgb = parseColor(a.color);
    if (rgb) Object.assign(p, rgb, { state: true });
    if (a.ct) { p.temp = Math.round(clamp(a.ct, 2200, 6500)); p.state = true; }
    await this.send('setPilot', p);
    return { ok: true };
  }
}

// ---------------------------------------------------------------- Govee
// Govee LAN-API: in der Govee-App pro Gerät "LAN Control" einschalten. UDP 4003.
export class GoveeLight extends LightBase {
  static type = 'govee';
  static label = 'Govee Licht (LAN)';
  static fields = [{ key: 'host', label: 'IP-Adresse', required: true }];
  static setupHint = 'In der Govee-App: Gerät → Einstellungen → "LAN Control" an. Nicht jedes Govee-Modell kann das.';

  async send(cmd, data, expectReply = false) {
    const msg = JSON.stringify({ msg: { cmd, data } });
    if (!expectReply) {
      await udpRequest({ host: this.host, port: this.device.port || 4003, message: msg, timeout: 50 });
      return null;
    }
    // Antwort kommt an Port 4002 des Absenders
    const r = await udpRequest({ host: this.host, port: this.device.port || 4003, message: msg, timeout: 1500, bindPort: this.device.replyPort ?? 4002 });
    return r ? JSON.parse(r.data).msg?.data : null;
  }
  async status() {
    try {
      const d = await this.send('devStatus', {}, true);
      if (!d) return { online: false };
      return { online: true, on: d.onOff === 1, brightness: d.brightness };
    } catch { return { online: false }; }
  }
  async connect() { const s = await this.status(); if (!s.online) throw new UserError('Govee antwortet nicht. LAN Control in der Govee-App an?'); return { ok: true }; }
  async setLight(a) {
    if (a.on !== undefined) await this.send('turn', { value: a.on ? 1 : 0 });
    if (a.brightness !== undefined) await this.send('brightness', { value: Math.round(clamp(a.brightness, 1, 100)) });
    const rgb = parseColor(a.color);
    if (rgb || a.ct) await this.send('colorwc', { color: rgb || { r: 0, g: 0, b: 0 }, colorTemInKelvin: a.ct ? Math.round(clamp(a.ct, 2000, 9000)) : 0 });
    return { ok: true };
  }
}

// ---------------------------------------------------------------- Shelly
// Shelly Gen1 (/relay, /light) und Gen2+/Plus/Pro (/rpc). Wir fragen /shelly, welche Generation.
export class Shelly extends LightBase {
  static type = 'shelly';
  static label = 'Shelly (Schalter, Dimmer, Steckdose)';
  static category = 'switch';
  static capabilities = ['power', 'light'];
  static fields = [{ key: 'host', label: 'IP-Adresse', required: true }, { key: 'channel', label: 'Kanal (Standard 0)' }];

  base() { return this.device.baseUrl || `http://${this.host}`; }
  ch() { return Number(this.device.channel || 0); }
  async info() {
    if (this._info) return this._info;
    const r = await request(`${this.base()}/shelly`, { timeout: 2500 });
    if (r.status !== 200) throw new UserError('Kein Shelly unter dieser Adresse');
    this._info = { gen: r.data.gen || 1, type: r.data.type || r.data.model || '', dimmer: /dimmer|SHDM|light|rgbw/i.test(`${r.data.type} ${r.data.model} ${r.data.app}`) };
    return this._info;
  }
  async status() {
    try {
      const i = await this.info();
      if (i.gen >= 2) {
        const comp = i.dimmer ? 'Light' : 'Switch';
        const r = await request(`${this.base()}/rpc/${comp}.GetStatus?id=${this.ch()}`);
        return { online: true, on: !!r.data.output, brightness: r.data.brightness };
      }
      const r = await request(`${this.base()}/${i.dimmer ? 'light' : 'relay'}/${this.ch()}`);
      return { online: true, on: !!r.data.ison, brightness: r.data.brightness };
    } catch { return { online: false }; }
  }
  async connect() { await this.info(); return { ok: true }; }
  async setLight(a) {
    const i = await this.info();
    if (i.gen >= 2) {
      const comp = i.dimmer ? 'Light' : 'Switch';
      const params = new URLSearchParams({ id: String(this.ch()) });
      params.set('on', String(a.on !== undefined ? !!a.on : true));
      if (i.dimmer && a.brightness !== undefined) params.set('brightness', String(Math.round(clamp(a.brightness, 1, 100))));
      const r = await request(`${this.base()}/rpc/${comp}.Set?${params}`);
      if (r.status >= 400) throw new UserError('Shelly hat den Befehl abgelehnt');
      return { ok: true };
    }
    const params = new URLSearchParams({ turn: a.on === false ? 'off' : 'on' });
    if (i.dimmer && a.brightness !== undefined) params.set('brightness', String(Math.round(clamp(a.brightness, 1, 100))));
    await request(`${this.base()}/${i.dimmer ? 'light' : 'relay'}/${this.ch()}?${params}`);
    return { ok: true };
  }
}

// ---------------------------------------------------------------- Tasmota
export class Tasmota extends LightBase {
  static type = 'tasmota';
  static label = 'Tasmota (Steckdosen, Lampen mit Tasmota)';
  static category = 'switch';
  static capabilities = ['power', 'light', 'color'];
  static fields = [{ key: 'host', label: 'IP-Adresse', required: true }, { key: 'password', label: 'Web-Passwort (falls gesetzt)', secret: true }];

  async cmnd(c) {
    const pw = this.secret('password');
    const auth = pw ? `user=admin&password=${encodeURIComponent(pw)}&` : '';
    const r = await request(`${this.device.baseUrl || `http://${this.host}`}/cm?${auth}cmnd=${encodeURIComponent(c)}`, { timeout: 2500 });
    if (r.status === 401) throw new UserError('Tasmota-Passwort falsch');
    return r.data;
  }
  async status() {
    try { const d = await this.cmnd('State'); return { online: true, on: (d.POWER || d.POWER1) === 'ON', brightness: d.Dimmer }; } catch { return { online: false }; }
  }
  async connect() { await this.cmnd('State'); return { ok: true }; }
  async setLight(a) {
    if (a.on !== undefined && a.brightness === undefined && !a.color) { await this.cmnd(`Power ${a.on ? 'On' : 'Off'}`); return { ok: true }; }
    if (a.brightness !== undefined) await this.cmnd(`Dimmer ${Math.round(clamp(a.brightness, 0, 100))}`);
    const rgb = parseColor(a.color);
    if (rgb) await this.cmnd(`Color ${[rgb.r, rgb.g, rgb.b].map((v) => v.toString(16).padStart(2, '0')).join('')}`);
    if (a.ct) await this.cmnd(`CT ${Math.round(clamp(1e6 / a.ct, 153, 500))}`);
    return { ok: true };
  }
}

// ---------------------------------------------------------------- Yeelight
// Yeelight (Xiaomi) "LAN-Steuerung": TCP 55443, JSON je Zeile.
export class Yeelight extends LightBase {
  static type = 'yeelight';
  static label = 'Yeelight Lampe';
  static fields = [{ key: 'host', label: 'IP-Adresse', required: true }];
  static setupHint = 'In der Yeelight-App: Lampe → Einstellungen → "LAN-Steuerung" an.';

  call(method, params) {
    return new Promise((resolve, reject) => {
      const s = net.createConnection({ host: this.host, port: this.device.port || 55443 });
      let buf = '';
      s.setTimeout(2500, () => { s.destroy(); reject(new UserError('Yeelight antwortet nicht')); });
      s.on('connect', () => s.write(JSON.stringify({ id: 1, method, params }) + '\r\n'));
      s.on('data', (c) => {
        buf += c;
        for (const line of buf.split('\r\n')) {
          if (!line.trim()) continue;
          let m; try { m = JSON.parse(line); } catch { continue; }
          if (m.id === 1) { s.end(); if (m.error) reject(new UserError(`Yeelight: ${m.error.message}`)); else resolve(m.result); return; }
        }
      });
      s.on('error', (e) => reject(new UserError(`Yeelight nicht erreichbar: ${e.message}`)));
      // Legt die Lampe ohne Antwort auf (sie erlaubt nur wenige Verbindungen), käme
      // sonst nie eine Rückmeldung. Nach resolve() ist reject() wirkungslos.
      s.on('close', () => reject(new UserError('Yeelight hat die Verbindung ohne Antwort beendet')));
    });
  }
  async status() {
    try { const [power, bright] = await this.call('get_prop', ['power', 'bright']); return { online: true, on: power === 'on', brightness: Number(bright) }; } catch { return { online: false }; }
  }
  async connect() { await this.call('get_prop', ['power']); return { ok: true }; }
  async setLight(a) {
    if (a.on !== undefined) await this.call('set_power', [a.on ? 'on' : 'off', 'smooth', 300]);
    if (a.brightness !== undefined) await this.call('set_bright', [Math.round(clamp(a.brightness, 1, 100)), 'smooth', 300]);
    const rgb = parseColor(a.color);
    if (rgb) await this.call('set_rgb', [(rgb.r << 16) + (rgb.g << 8) + rgb.b, 'smooth', 300]);
    if (a.ct) await this.call('set_ct_abx', [Math.round(clamp(a.ct, 1700, 6500)), 'smooth', 300]);
    return { ok: true };
  }
}
