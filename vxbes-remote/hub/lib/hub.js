// Das Herz: hält die Treiber, leitet Befehle weiter, führt Szenen aus und meldet
// Zustandsänderungen an alle offenen Apps.

import { EventEmitter } from 'node:events';
import { BY_TYPE, describeDrivers } from '../drivers/index.js';
import { UserError, sleep, withTimeout } from './util.js';
import { limits, verifyLicense } from './license.js';

const VOLUME_KEYS = new Set(['vol_up', 'vol_down', 'mute']);

export function isLocalUrl(u) {
  try {
    const h = new URL(u).hostname.replace(/^\[|\]$/g, '');
    return /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|::1|f[cd][0-9a-f:]*|fe80:[0-9a-f:]*)$/i.test(h) || h.endsWith('.local') || h.endsWith('.fritz.box');
  } catch { return false; }
}

export class Hub extends EventEmitter {
  constructor(store, { log = console.log, pollInterval = 20000 } = {}) {
    super();
    this.setMaxListeners(100);
    this.store = store;
    this.log = log;
    this.instances = new Map();
    this.statusCache = new Map();
    this.pollInterval = pollInterval;
  }

  ctx() {
    return {
      secrets: (id) => this.store.secrets(id),
      setSecret: (id, k, v) => this.store.setSecret(id, k, v),
      globalSecret: (k) => this.store.globalSecret(k),
      setGlobalSecret: (k, v) => this.store.setGlobalSecret(k, v),
      updateDevice: (id, patch) => { this.store.updateDevice(id, patch); this.emit('event', { type: 'devices' }); },
      emit: (type, data) => {
        if (type === 'status' && data.status) this.statusCache.set(data.deviceId, { ...data.status, at: Date.now() });
        if (type === 'paired') this.store.updateDevice(data.deviceId, { paired: true });
        this.emit('event', { type, ...data });
      },
      log: (...a) => this.log(...a),
    };
  }

  driver(id) {
    const device = this.store.device(id);
    if (!device) throw Object.assign(new UserError('Gerät nicht gefunden'), { status: 404 });
    let inst = this.instances.get(id);
    if (!inst || inst.device !== device) {
      inst?.close().catch(() => {});
      const Cls = BY_TYPE[device.type];
      if (!Cls) throw new UserError(`Unbekannte Geräteart ${device.type}`);
      inst = new Cls(device, this.ctx());
      this.instances.set(id, inst);
    }
    return inst;
  }

  get plan() { return limits(this.store.settings.license); }

  info() {
    const p = this.plan;
    return {
      name: 'VXBES Hub',
      version: '1.0.0',
      plan: p.plan,
      limits: { devices: Number.isFinite(p.devices) ? p.devices : null, scenes: Number.isFinite(p.scenes) ? p.scenes : null },
      drivers: describeDrivers(),
    };
  }

  setLicense(key) {
    if (!key) { this.store.setSetting('license', null); return this.info(); }
    if (!verifyLicense(key)) throw new UserError('Lizenzschlüssel ungültig');
    this.store.setSetting('license', String(key).trim());
    return this.info();
  }

  publicDevice(d) {
    const Cls = BY_TYPE[d.type];
    const secretKeys = new Set((Cls?.fields || []).filter((f) => f.secret).map((f) => f.key));
    const out = {};
    for (const [k, v] of Object.entries(d)) if (!secretKeys.has(k)) out[k] = v;
    return {
      ...out,
      category: Cls?.category || 'other',
      label: Cls?.label || d.type,
      capabilities: Cls?.capabilities || [],
      beta: !!Cls?.beta,
      status: this.statusCache.get(d.id) || null,
    };
  }

  devices() { return this.store.devices().map((d) => this.publicDevice(d)); }

  addDevice(input) {
    // Object.hasOwn: "__proto__" oder "constructor" als Art fänden sonst Object.prototype
    // bzw. Object und liefen in einen TypeError (500) statt in diese Meldung.
    const Cls = Object.hasOwn(BY_TYPE, String(input.type)) ? BY_TYPE[input.type] : null;
    if (!Cls) throw new UserError('Unbekannte Geräteart');
    if (this.store.devices().length >= this.plan.devices) {
      throw Object.assign(new UserError(`Die Gratis-Version steuert bis zu ${this.plan.devices} Geräte. Mit VXBES Pro unbegrenzt.`, 'limit'), { status: 402 });
    }
    if (Cls.type === 'homeassistant' && this.plan.plan !== 'pro') {
      throw Object.assign(new UserError('Die Anbindung an Home Assistant gehört zu VXBES Pro.', 'limit'), { status: 402 });
    }
    const device = { type: Cls.type, name: String(input.name || Cls.label).slice(0, 60), room: input.room ? String(input.room).slice(0, 40) : undefined };
    const secrets = {};
    for (const f of Cls.fields) {
      const v = input[f.key];
      if (f.required && (v === undefined || v === '')) throw new UserError(`Bitte "${f.label}" angeben`);
      if (v === undefined || v === '') continue;
      if (f.secret) secrets[f.key] = String(v);
      else device[f.key] = f.key === 'port' || f.key === 'channel' ? Number(v) : String(v).trim();
    }
    for (const k of ['model', 'baseUrl', 'url', 'port', 'ddpPort', 'pairInterval', 'replyPort']) {
      if (input[k] === undefined || device[k] !== undefined) continue;
      // Eigene Adressen nur ins Heimnetz: Der Hub soll nicht als Sprungbrett ins Internet dienen.
      if ((k === 'baseUrl' || k === 'url') && !isLocalUrl(input[k])) throw new UserError('Adresse muss im Heimnetz liegen');
      device[k] = input[k];
    }
    const saved = this.store.addDevice(device);
    for (const [k, v] of Object.entries(secrets)) this.store.setSecret(saved.id, k, v);
    this.emit('event', { type: 'devices' });
    return this.publicDevice(saved);
  }

  updateDevice(id, patch) {
    const d = this.store.device(id);
    if (!d) throw Object.assign(new UserError('Gerät nicht gefunden'), { status: 404 });
    const Cls = BY_TYPE[d.type];
    const allowed = new Set(['name', 'room', 'volumeVia', 'favorites', 'order', 'hidden', 'icon', ...Cls.fields.map((f) => f.key)]);
    const clean = {};
    for (const [k, v] of Object.entries(patch || {})) {
      if (!allowed.has(k)) continue;
      const field = Cls.fields.find((f) => f.key === k);
      if (field?.secret) { this.store.setSecret(id, k, v || undefined); continue; }
      if (k === 'volumeVia' && v && this.plan.plan !== 'pro') {
        throw Object.assign(new UserError('Die Lautstärke-Weiterleitung gehört zu VXBES Pro.', 'limit'), { status: 402 });
      }
      if (k === 'volumeVia' && v) {
        if (v === id) throw new UserError('Ein Gerät kann nicht über sich selbst geregelt werden');
        if (!this.store.device(v)) throw new UserError('Lautstärke-Gerät nicht gefunden');
      }
      clean[k] = v === '' || v === null ? undefined : v;
    }
    const updated = this.store.updateDevice(id, clean);
    for (const k of Object.keys(clean)) if (clean[k] === undefined) delete updated[k];
    this.store.save();
    this.instances.get(id)?.close().catch(() => {});
    this.instances.delete(id);
    this.emit('event', { type: 'devices' });
    return this.publicDevice(updated);
  }

  async removeDevice(id) {
    await this.instances.get(id)?.close().catch(() => {});
    this.instances.delete(id);
    this.statusCache.delete(id);
    this.store.removeDevice(id);
    for (const s of this.store.scenes()) s.steps = (s.steps || []).filter((st) => st.device !== id);
    this.store.save();
    this.emit('event', { type: 'devices' });
  }

  async connect(id) {
    const res = await this.driver(id).connect();
    this.store.updateDevice(id, { paired: true });
    this.refresh(id).catch(() => {});
    return res;
  }

  /** Ein Befehl an ein Gerät. Lautstärke kann an ein anderes Gerät umgeleitet werden. */
  async command(id, cmd, args = {}, depth = 0) {
    const device = this.store.device(id);
    if (!device) throw Object.assign(new UserError('Gerät nicht gefunden'), { status: 404 });
    const isVolume = (cmd === 'key' && VOLUME_KEYS.has(args.key)) || cmd === 'volume_set';
    if (isVolume && device.volumeVia && depth < 3 && this.store.device(device.volumeVia)) {
      const res = await this.command(device.volumeVia, cmd, args, depth + 1);
      return { ...res, via: device.volumeVia };
    }
    const t0 = Date.now();
    const res = await withTimeout(this.driver(id).command(cmd, args), 90000, 'Gerät hat zu lange gebraucht');
    if (['power_on', 'power_off', 'power_toggle', 'light_set', 'set_input', 'launch_app'].includes(cmd)) {
      // Nach close() nicht mehr nachfragen: refresh() legte sonst einen neuen Treiber
      // an, der Verbindungen öffnet, die niemand mehr schließt. unref, damit dieser
      // Nachzügler das Beenden des Prozesses nicht aufhält.
      setTimeout(() => { if (!this.closed) this.refresh(id).catch(() => {}); }, 1200).unref?.();
    }
    return { ok: true, ms: Date.now() - t0, ...res };
  }

  async refresh(id) {
    const st = await withTimeout(this.driver(id).status(), 10000, 'Status-Abfrage dauert zu lange').catch(() => ({ online: false }));
    const prev = this.statusCache.get(id);
    const next = { ...st, at: Date.now() };
    this.statusCache.set(id, next);
    const strip = (o) => JSON.stringify({ ...o, at: 0 });
    if (!prev || strip(prev) !== strip(next)) this.emit('event', { type: 'status', deviceId: id, status: next });
    return next;
  }

  /** Fragt regelmäßig alle gekoppelten Geräte ab, damit die App "an/aus" richtig zeigt. */
  startPolling() {
    const tick = async () => {
      // Sind viele Geräte aus, dauert eine Runde länger als das Intervall (bis zu
      // 10 s je Gerät). Ohne Sperre liefen die Runden übereinander und stauten sich.
      if (this.polling) return;
      this.polling = true;
      try {
        for (const d of this.store.devices()) {
          if (this.closed) break;
          if (d.paired || !['lg-webos', 'samsung-tizen', 'hue', 'firetv', 'androidtv'].includes(d.type)) await this.refresh(d.id).catch(() => {});
        }
      } finally { this.polling = false; }
    };
    clearInterval(this.poller); // zweiter Aufruf soll keinen zweiten Taktgeber hinterlassen
    tick();
    this.poller = setInterval(tick, this.pollInterval);
    this.poller.unref?.();
  }

  // ---------------------------------------------------------------- Szenen
  scenes() { return this.store.scenes(); }

  saveScene(s) {
    const steps = Array.isArray(s.steps) ? s.steps : [];
    if (!s.name) throw new UserError('Die Szene braucht einen Namen');
    if (!steps.length) throw new UserError('Die Szene braucht mindestens einen Schritt');
    for (const st of steps) {
      if (!st || typeof st !== 'object') throw new UserError('Ungültiger Schritt in der Szene');
      if (st.wait !== undefined && !st.device) continue;
      if (!this.store.device(st.device)) throw new UserError('Ein Schritt nutzt ein Gerät, das es nicht mehr gibt');
      if (typeof st.cmd !== 'string') throw new UserError('Schritt ohne Befehl');
    }
    const exists = s.id && this.store.scene(s.id);
    if (!exists && this.store.scenes().length >= this.plan.scenes) {
      throw Object.assign(new UserError(`Die Gratis-Version hat ${this.plan.scenes} Szene. Mit VXBES Pro unbegrenzt.`, 'limit'), { status: 402 });
    }
    const scene = this.store.saveScene({
      id: s.id, name: String(s.name).slice(0, 40), icon: s.icon || 'spark',
      steps: steps.map((st) => (st.device ? { device: st.device, cmd: st.cmd, args: st.args || {}, wait: Math.min(Number(st.wait) || 0, 60000) } : { wait: Math.min(Number(st.wait) || 0, 60000) })),
    });
    this.emit('event', { type: 'scenes' });
    return scene;
  }

  removeScene(id) { this.store.removeScene(id); this.emit('event', { type: 'scenes' }); }

  /** Schritte nacheinander. Ein fehlerhafter Schritt stoppt die Szene nicht. */
  async runScene(id) {
    const scene = this.store.scene(id);
    if (!scene) throw Object.assign(new UserError('Szene nicht gefunden'), { status: 404 });
    const results = [];
    this.emit('event', { type: 'scene', sceneId: id, state: 'start' });
    for (const [i, st] of scene.steps.entries()) {
      if (st.device) {
        try { results.push({ step: i, ok: true, ...(await this.command(st.device, st.cmd, st.args)) }); } catch (e) { results.push({ step: i, ok: false, error: e.message }); }
        this.emit('event', { type: 'scene', sceneId: id, state: 'step', step: i, ok: results.at(-1).ok });
      }
      if (st.wait) await sleep(st.wait);
    }
    const ok = results.every((r) => r.ok);
    this.emit('event', { type: 'scene', sceneId: id, state: 'done', ok });
    return { ok, results };
  }

  async close() {
    this.closed = true;
    clearInterval(this.poller);
    await Promise.all([...this.instances.values()].map((i) => i.close().catch(() => {})));
  }
}
