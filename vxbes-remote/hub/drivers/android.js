// Amazon Fire TV (Stick, Cube, Fire-TV-Fernseher), Android TV und Google TV –
// auch Android-Beamer (Xgimi, Dangbei, Nebula …) – über ADB im Netzwerk.
//
// Voraussetzung am Gerät: Entwickleroptionen → "ADB-Debugging" an. Bei neueren
// Fire-TV-Modellen sind die Entwickleroptionen versteckt: Einstellungen → Mein
// Fire TV → Info → 7× auf den Gerätenamen tippen. Danach beim ersten Verbinden
// "Immer von diesem Computer zulassen" ankreuzen.

import { Driver } from './base.js';
import { AdbClient, generateKey } from '../lib/adb.js';
import { UserError } from '../lib/util.js';

// Android-Tastencodes (android.view.KeyEvent)
const KEYCODES = {
  up: 19, down: 20, left: 21, right: 22, ok: 23, back: 4, home: 3, menu: 82, settings: 176,
  exit: 4, info: 165, guide: 172, input: 178,
  vol_up: 24, vol_down: 25, mute: 164, ch_up: 166, ch_down: 167,
  play: 126, pause: 127, play_pause: 85, stop: 86, rewind: 89, forward: 90, next: 87, prev: 88, record: 130,
  0: 7, 1: 8, 2: 9, 3: 10, 4: 11, 5: 12, 6: 13, 7: 14, 8: 15, 9: 16,
  red: 183, green: 184, yellow: 185, blue: 186, power: 26, search: 84, mic: 231,
};

// Bekannte Apps mit lesbarem Namen. Alles Weitere zeigt die Liste der installierten Apps.
export const KNOWN_APPS = {
  'com.netflix.ninja': 'Netflix',
  'com.amazon.firebat': 'Prime Video',
  'com.amazon.avod.thirdpartyclient': 'Prime Video',
  'com.amazon.firetv.youtube': 'YouTube',
  'com.google.android.youtube.tv': 'YouTube',
  'com.amazon.firetv.youtube.tv': 'YouTube TV',
  'com.disney.disneyplus': 'Disney+',
  'com.spotify.tv.android': 'Spotify',
  'de.swr.ard.avp.mobile.android.amazon': 'ARD Mediathek',
  'com.zdf.android.mediathek': 'ZDFmediathek',
  'de.zdf.android.mediathek': 'ZDFmediathek',
  'tv.twitch.android.viewer': 'Twitch',
  'com.apple.atve.amazon.appletv': 'Apple TV',
  'com.wbd.stream': 'Max',
  'com.dazn': 'DAZN',
  'de.joyn.android': 'Joyn',
  'de.rtl.plus': 'RTL+',
  'com.plexapp.android': 'Plex',
  'org.xbmc.kodi': 'Kodi',
  'tv.waipu.app.waipu.firetv': 'waipu.tv',
  'com.zattoo.player': 'Zattoo',
  'com.amazon.venezia': 'Appstore',
  'com.amazon.tv.settings.v2': 'Einstellungen',
};

/** Text für "input text" so verpacken, dass die Android-Shell ihn nicht zerlegt. */
export function escapeInputText(text) {
  return String(text)
    .replace(/[\r\n]/g, ' ')
    .replace(/([\\'"`$&|;<>()*~!#?\[\]{}])/g, '\\$1')
    .replace(/ /g, '%s');
}

export default class AndroidAdb extends Driver {
  static type = 'firetv';
  static label = 'Amazon Fire TV';
  static category = 'streamer';
  static fields = [
    { key: 'host', label: 'IP-Adresse (Fire TV: Einstellungen → Mein Fire TV → Info → Netzwerk)', required: true },
    { key: 'port', label: 'ADB-Port (Standard 5555)' },
  ];
  static capabilities = ['power', 'dpad', 'volume', 'media', 'apps', 'text', 'digits'];
  static setupHint = 'Am Fire TV: Einstellungen → Mein Fire TV → Entwickleroptionen → ADB-Debugging an. Fehlen die Entwickleroptionen: Mein Fire TV → Info → 7× auf den Gerätenamen klicken. Beim ersten Verbinden "Immer zulassen" ankreuzen und OK.';

  constructor(device, ctx) {
    super(device, ctx);
    this.client = null;
  }

  key() {
    let k = this.ctx.globalSecret('adbKey');
    if (!k) { k = generateKey(); this.ctx.setGlobalSecret('adbKey', k); }
    return k;
  }

  adb() {
    if (!this.client) {
      this.client = new AdbClient({
        host: this.host,
        port: Number(this.device.port) || 5555,
        privateKey: this.key(),
        onAuthPrompt: () => this.emit('pairing', { message: 'Bitte am Fernseher "Immer zulassen" ankreuzen und OK drücken.' }),
      });
    }
    return this.client;
  }

  async connect() {
    try {
      await this.adb().connect();
      this.emit('paired', {});
      return { ok: true, device: this.adb().banner };
    } catch (err) {
      this.client = null;
      if (err.code === 'ECONNREFUSED') throw new UserError('Gerät lehnt ab: ADB-Debugging ist am Gerät aus. Siehe Einrichtung.');
      throw new UserError(`Keine Verbindung: ${err.message}`);
    }
  }

  async shell(cmd) {
    const client = this.adb();
    try {
      return await client.shell(cmd);
    } catch (err) {
      // Verbindung eingeschlafen (Fire TV trennt nach Standby): einmal neu.
      // Nur die fehlerhafte Verbindung schließen, nicht eine inzwischen neue.
      client.close();
      if (this.client === client) this.client = null;
      try { return await this.adb().shell(cmd); } catch (e2) { throw new UserError(`Gerät nicht erreichbar: ${e2.message}`); }
    }
  }

  async status() {
    try {
      await this.adb().connect();
    } catch {
      this.client = null;
      return { online: false };
    }
    const out = await this.shell('dumpsys power | grep -E "mWakefulness=|Display Power: state="').catch(() => '');
    const awake = /mWakefulness=Awake|state=ON/.test(out);
    return { online: true, power: out ? (awake ? 'on' : 'standby') : 'on' };
  }

  keyevent(code) { return this.shell(`input keyevent ${code}`); }

  async command(cmd, a = {}) {
    switch (cmd) {
      case 'power_on': await this.keyevent(224); return { ok: true }; // WAKEUP
      case 'power_off': await this.keyevent(223); return { ok: true }; // SLEEP
      case 'power_toggle': await this.keyevent(26); return { ok: true };
      case 'key': {
        const code = this.requireKey(a.key, KEYCODES);
        // Langer Druck (z. B. Home lang = Schnellmenü am Fire TV)
        await this.shell(`input keyevent ${a.long ? '--longpress ' : ''}${code}`);
        return { ok: true };
      }
      case 'text': {
        const t = String(a.text || '');
        if (t) await this.shell(`input text ${escapeInputText(t)}`);
        if (a.enter) await this.keyevent(66);
        return { ok: true };
      }
      case 'backspace': {
        // Ganze Zahl 1–50: "abc", -1 oder 2.5 ließen Array() mit RangeError abstürzen.
        const n = Math.min(50, Math.max(1, Math.trunc(Number(a.count)) || 1));
        await this.shell(`input keyevent ${Array(n).fill(67).join(' ')}`); return { ok: true };
      }
      case 'enter': await this.keyevent(66); return { ok: true };
      case 'list_apps': {
        const out = await this.shell('pm list packages -3');
        const pkgs = out.split('\n').map((l) => l.replace('package:', '').trim()).filter(Boolean);
        const all = new Set([...pkgs, ...Object.keys(KNOWN_APPS).filter((p) => pkgs.includes(p))]);
        const apps = [...all].map((id) => ({ id, name: KNOWN_APPS[id] || prettyPackage(id) }));
        apps.sort((x, y) => (KNOWN_APPS[y.id] ? 1 : 0) - (KNOWN_APPS[x.id] ? 1 : 0) || x.name.localeCompare(y.name));
        return { apps };
      }
      case 'launch_app': {
        if (!/^[a-zA-Z0-9._]+$/.test(a.id || '')) throw new UserError('Ungültige App-Kennung');
        const out = await this.shell(`monkey -p ${a.id} -c android.intent.category.LEANBACK_LAUNCHER 1 || monkey -p ${a.id} -c android.intent.category.LAUNCHER 1`);
        if (/No activities found|monkey aborted/i.test(out) && !/Events injected: 1/.test(out)) throw new UserError('App ist auf dem Gerät nicht installiert');
        return { ok: true };
      }
      case 'open_url': {
        const url = String(a.url || '');
        if (!/^https?:\/\/[^\s'"]+$/.test(url)) throw new UserError('Ungültige Adresse');
        await this.shell(`am start -a android.intent.action.VIEW -d '${url}'`);
        return { ok: true };
      }
      case 'screenshot_info': return { ok: true, banner: this.adb().banner };
      default: return super.command(cmd, a);
    }
  }

  async close() { this.client?.close(); this.client = null; }
}

function prettyPackage(id) {
  const last = id.split('.').filter((p) => !['com', 'tv', 'android', 'amazon', 'firetv', 'app', 'de', 'org'].includes(p)).pop() || id;
  return last.charAt(0).toUpperCase() + last.slice(1);
}

/** Dasselbe Protokoll für Android TV / Google TV / Android-Beamer, nur andere Beschriftung. */
export class AndroidTv extends AndroidAdb {
  static type = 'androidtv';
  static label = 'Android TV / Google TV / Android-Beamer';
  static category = 'tv';
  static setupHint = 'Am Gerät: Einstellungen → System → Info → 7× auf "Build" tippen, dann Entwickleroptionen → "ADB-Debugging" (bzw. "Netzwerk-Debugging") an. Beim ersten Verbinden "Immer zulassen" bestätigen.';
}
