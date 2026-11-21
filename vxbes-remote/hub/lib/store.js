// Speicher des Hubs: Geräte, Szenen, Kopplungs-Schlüssel, freigegebene Handys.
//
// Zwei Dateien: state.json (lesbar, unkritisch) und secrets.json (nur für den
// Besitzer lesbar: TV-Schlüssel, Hue-Benutzer, Tokens). Geschrieben wird über eine
// Zwischendatei + Umbenennen, damit ein Stromausfall nie eine halbe Datei hinterlässt.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';

export function defaultDataDir() {
  return process.env.VXBES_DATA || path.join(os.homedir(), '.vxbes-hub');
}

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch {
    // Kaputte Datei nicht still überschreiben: beiseitelegen, damit Kopplungen
    // und Geräte von Hand gerettet werden können.
    const keep = `${file}.kaputt-${Date.now()}`;
    try { fs.copyFileSync(file, keep); } catch { /* egal */ }
    console.error(`Achtung: ${file} war beschädigt und wurde nach ${keep} gesichert.`);
    return fallback;
  }
}

function writeAtomic(file, data, mode) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode });
  fs.renameSync(tmp, file);
}

export class Store {
  constructor(dir = defaultDataDir()) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    this.stateFile = path.join(dir, 'state.json');
    this.secretFile = path.join(dir, 'secrets.json');
    this.state = readJson(this.stateFile, {});
    this.secretData = readJson(this.secretFile, {});
    this.state.devices ||= [];
    this.state.scenes ||= [];
    this.state.settings ||= {};
    this.secretData.devices ||= {};
    this.secretData.global ||= {};
    this.secretData.clients ||= {};
    if (!this.secretData.pin) this.secretData.pin = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
    this.save();
  }

  save() {
    writeAtomic(this.stateFile, this.state, 0o644);
    writeAtomic(this.secretFile, this.secretData, 0o600);
  }

  // Geräte
  devices() { return this.state.devices; }
  device(id) { return this.state.devices.find((d) => d.id === id); }
  addDevice(d) {
    const device = { id: crypto.randomUUID().slice(0, 8), created: new Date().toISOString(), ...d };
    this.state.devices.push(device);
    this.save();
    return device;
  }
  updateDevice(id, patch) {
    const d = this.device(id);
    if (!d) return null;
    Object.assign(d, patch, { id });
    this.save();
    return d;
  }
  removeDevice(id) {
    this.state.devices = this.state.devices.filter((d) => d.id !== id);
    delete this.secretData.devices[id];
    for (const d of this.state.devices) if (d.volumeVia === id) delete d.volumeVia;
    this.save();
  }

  // Geheimnisse
  secrets(id) { return this.secretData.devices[id] || {}; }
  setSecret(id, key, value) {
    this.secretData.devices[id] ||= {};
    if (value === undefined) delete this.secretData.devices[id][key];
    else this.secretData.devices[id][key] = value;
    this.save();
  }
  globalSecret(key) { return this.secretData.global[key]; }
  setGlobalSecret(key, value) { this.secretData.global[key] = value; this.save(); }

  // Szenen
  scenes() { return this.state.scenes; }
  scene(id) { return this.state.scenes.find((s) => s.id === id); }
  saveScene(s) {
    if (s.id && this.scene(s.id)) Object.assign(this.scene(s.id), s);
    else this.state.scenes.push({ ...s, id: s.id || crypto.randomUUID().slice(0, 8) });
    this.save();
    return this.scene(s.id) || this.state.scenes.at(-1);
  }
  removeScene(id) { this.state.scenes = this.state.scenes.filter((s) => s.id !== id); this.save(); }

  // Handys, die den Hub bedienen dürfen
  get pin() { return this.secretData.pin; }
  newPin() { this.secretData.pin = String(crypto.randomInt(0, 1e6)).padStart(6, '0'); this.save(); return this.pin; }
  addClient(name) {
    const token = crypto.randomBytes(24).toString('base64url');
    this.secretData.clients[token] = { name: String(name || 'Handy').slice(0, 60), created: new Date().toISOString() };
    this.save();
    return token;
  }
  hasClient(token) { return !!token && Object.prototype.hasOwnProperty.call(this.secretData.clients, token); }
  clients() { return Object.entries(this.secretData.clients).map(([t, c]) => ({ id: t.slice(0, 6), ...c })); }
  removeClient(prefix) {
    // Mindestens 6 Zeichen, damit ein Tippfehler nicht alle Handys auf einmal sperrt
    if (String(prefix || '').length < 6) return;
    for (const t of Object.keys(this.secretData.clients)) if (t.startsWith(prefix)) delete this.secretData.clients[t];
    this.save();
  }

  // Einstellungen & Lizenz
  get settings() { return this.state.settings; }
  setSetting(k, v) { this.state.settings[k] = v; this.save(); }
}
