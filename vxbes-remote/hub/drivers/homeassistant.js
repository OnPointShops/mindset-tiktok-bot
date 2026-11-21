// Home Assistant als Brücke für alles, was wir nicht selbst sprechen:
// Infrarot-Blaster (Broadlink, SwitchBot), Klima, Rollläden, Ventilatoren,
// Sonos, Xbox, Zigbee-Lampen … Ein langlebiges Zugangs-Token reicht.

import { Driver } from './base.js';
import { UserError, request, clamp, hexToRgb } from '../lib/util.js';

const DOMAINS = ['light', 'switch', 'media_player', 'climate', 'cover', 'fan', 'scene', 'script', 'remote', 'input_boolean', 'lock', 'vacuum'];
const MEDIA_KEYS = {
  vol_up: 'volume_up', vol_down: 'volume_down', play: 'media_play', pause: 'media_pause', play_pause: 'media_play_pause',
  stop: 'media_stop', next: 'media_next_track', prev: 'media_previous_track', forward: 'media_next_track', rewind: 'media_previous_track',
};

export class HomeAssistant extends Driver {
  static type = 'homeassistant';
  static label = 'Home Assistant (für alles Weitere)';
  static category = 'hub';
  static fields = [
    { key: 'host', label: 'Adresse (z. B. 192.168.178.20:8123 oder https://ha.example.de)', required: true },
    { key: 'token', label: 'Langlebiges Zugangs-Token', required: true, secret: true },
  ];
  static capabilities = ['entities', 'light', 'color'];
  static setupHint = 'In Home Assistant: unten links auf deinen Namen → Sicherheit → "Langlebige Zugangs-Token" → Token erstellen, kopieren und hier einfügen.';

  base() {
    const h = String(this.host || '');
    if (/^https?:\/\//.test(h)) return h.replace(/\/$/, '');
    return `http://${h.includes(':') ? h : `${h}:8123`}`;
  }

  async api(path, opts = {}) {
    const token = this.secret('token');
    if (!token) throw new UserError('Home-Assistant-Token fehlt');
    const r = await request(`${this.base()}/api${path}`, { ...opts, headers: { Authorization: `Bearer ${token}` }, timeout: 6000 });
    if (r.status === 401) throw new UserError('Home Assistant lehnt das Token ab');
    if (r.status >= 400) throw new UserError(`Home Assistant: Fehler ${r.status}`);
    return r.data;
  }

  async connect() { await this.api('/'); return { ok: true }; }

  async status() {
    try { await this.api('/'); return { online: true }; } catch (e) { return { online: false, error: e.message }; }
  }

  async entities() {
    const states = await this.api('/states');
    return states
      .filter((s) => DOMAINS.includes(s.entity_id.split('.')[0]))
      .map((s) => ({
        id: s.entity_id,
        domain: s.entity_id.split('.')[0],
        name: s.attributes?.friendly_name || s.entity_id,
        state: s.state,
        on: ['on', 'playing', 'open', 'unlocked', 'heat', 'cool', 'auto'].includes(s.state),
        brightness: s.attributes?.brightness != null ? Math.round((s.attributes.brightness / 255) * 100) : null,
        color: (s.attributes?.supported_color_modes || []).some((m) => ['hs', 'rgb', 'xy', 'rgbw', 'rgbww'].includes(m)),
      }));
  }

  service(domain, service, data) {
    if (!/^[a-z_]+$/.test(domain) || !/^[a-z_]+$/.test(service)) throw new UserError('Ungültiger Dienst');
    return this.api(`/services/${domain}/${service}`, { method: 'POST', body: data });
  }

  async command(cmd, a = {}) {
    switch (cmd) {
      case 'list_entities': return { entities: await this.entities() };
      case 'list_lights': return { lights: (await this.entities()).filter((e) => e.domain === 'light' || e.domain === 'switch') };
      case 'ha_service': await this.service(a.domain, a.service, { ...(a.data || {}), ...(a.entity_id ? { entity_id: a.entity_id } : {}) }); return { ok: true };
      case 'toggle': {
        if (!a.target) throw new UserError('Welches Gerät in Home Assistant? (target fehlt)');
        const domain = String(a.target).split('.')[0];
        const svc = domain === 'scene' ? 'turn_on' : domain === 'script' ? 'turn_on' : domain === 'cover' ? 'toggle' : domain === 'lock' ? (a.on ? 'unlock' : 'lock') : 'toggle';
        await this.service(['scene', 'script', 'cover', 'lock'].includes(domain) ? domain : 'homeassistant', svc, { entity_id: a.target });
        return { ok: true };
      }
      case 'light_set': {
        if (!a.target) throw new UserError('Welche Lampe? (target fehlt)');
        const domain = String(a.target).split('.')[0];
        if (a.on === false) { await this.service(domain === 'light' ? 'light' : 'homeassistant', 'turn_off', { entity_id: a.target }); return { ok: true }; }
        if (domain !== 'light') { await this.service('homeassistant', 'turn_on', { entity_id: a.target }); return { ok: true }; }
        const data = { entity_id: a.target };
        if (a.brightness !== undefined) data.brightness_pct = Math.round(clamp(a.brightness, 1, 100));
        const rgb = typeof a.color === 'string' ? hexToRgb(a.color) : a.color;
        if (rgb) data.rgb_color = [rgb.r, rgb.g, rgb.b];
        if (a.ct) data.color_temp_kelvin = Math.round(a.ct);
        await this.service('light', 'turn_on', data);
        return { ok: true };
      }
      case 'key': {
        if (!a.target) throw new UserError('Welches Gerät in Home Assistant? (target fehlt)');
        if (a.key === 'mute') {
          // Aktuellen Zustand lesen, damit die Taste wirklich umschaltet
          const st = await this.api(`/states/${encodeURIComponent(a.target)}`).catch(() => ({}));
          await this.service('media_player', 'volume_mute', { entity_id: a.target, is_volume_muted: !st?.attributes?.is_volume_muted });
          return { ok: true };
        }
        const svc = MEDIA_KEYS[a.key];
        if (!svc) return super.command(cmd, a);
        await this.service('media_player', svc, { entity_id: a.target }); return { ok: true };
      }
      case 'power_on': case 'power_off':
        if (!a.target) throw new UserError('Welches Gerät in Home Assistant? (target fehlt)');
        await this.service('homeassistant', cmd === 'power_on' ? 'turn_on' : 'turn_off', { entity_id: a.target });
        return { ok: true };
      default: return super.command(cmd, a);
    }
  }
}
