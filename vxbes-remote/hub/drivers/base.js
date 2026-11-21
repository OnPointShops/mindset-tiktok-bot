// Gemeinsamer Rahmen für alle Gerätetreiber.
//
// Jeder Treiber übersetzt dieselben Befehle ("key up", "power_off", "light_set")
// in die Sprache seines Geräts. Dadurch braucht die App nur eine Fernbedienung
// pro Geräteart, und Szenen funktionieren über Hersteller hinweg.

import { UserError } from '../lib/util.js';

/** Einheitliche Tastennamen. Die App kennt nur diese. */
export const KEYS = [
  'up', 'down', 'left', 'right', 'ok', 'back', 'home', 'menu', 'exit', 'info', 'guide', 'settings',
  'vol_up', 'vol_down', 'mute', 'ch_up', 'ch_down',
  'play', 'pause', 'play_pause', 'stop', 'rewind', 'forward', 'next', 'prev', 'record',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
  'red', 'green', 'yellow', 'blue', 'input', 'power', 'search', 'mic',
];

export class Driver {
  /** Kennung, Anzeigename, Kategorie und Eingabefelder für "Gerät hinzufügen". */
  static type = 'base';
  static label = 'Gerät';
  static category = 'other';
  static fields = [{ key: 'host', label: 'IP-Adresse', required: true }];
  /** Was die App zeigen soll: power, dpad, volume, channels, digits, media, apps, inputs, text, pointer, light, color, switch, scenes */
  static capabilities = [];
  static beta = false;
  static setupHint = '';

  constructor(device, ctx) {
    this.device = device;
    this.ctx = ctx; // { secrets, setSecret, emit, log, updateDevice }
  }

  get host() { return this.device.host; }

  secret(key) { return this.ctx.secrets(this.device.id)[key]; }
  setSecret(key, value) { this.ctx.setSecret(this.device.id, key, value); }

  emit(event, data = {}) { this.ctx.emit(event, { deviceId: this.device.id, ...data }); }
  log(...a) { this.ctx.log(`[${this.device.name || this.device.type}]`, ...a); }

  /** Erstes Verbinden inkl. Kopplung (Bestätigung am Gerät). */
  async connect() { return { ok: true }; }

  /** Kurzer Zustand für die Geräteliste: online, power, volume, app … */
  async status() { return { online: true }; }

  async command(cmd, args = {}) {
    throw new UserError(`"${cmd}" kann dieses Gerät nicht`);
  }

  async close() {}

  requireKey(key, map) {
    const code = map[key];
    if (code === undefined) throw new UserError(`Taste "${key}" gibt es bei diesem Gerät nicht`);
    return code;
  }
}
