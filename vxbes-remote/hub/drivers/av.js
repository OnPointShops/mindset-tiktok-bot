// Beamer (PJLink), PlayStation, PCs (Wake-on-LAN).

import net from 'node:net';
import crypto from 'node:crypto';
import { Driver } from './base.js';
import { UserError, wakeOnLan, udpRequest, probePort } from '../lib/util.js';

// ---------------------------------------------------------------- PJLink
// PJLink ist der Branchenstandard für Netzwerk-Beamer (Epson, NEC/Sharp,
// Panasonic, Sony, BenQ, Canon, Hitachi, ViewSonic …). Ein Befehl pro Verbindung,
// Port 4352. Mit Passwort: Der Beamer schickt eine Zufallszahl, wir antworten
// mit MD5(Zufall + Passwort) vor dem Befehl.

/** Schickt einen PJLink-Befehl ("%1POWR 1") und liefert die Antwort ohne Präfix. */
export function pjlink(host, command, { password = '', port = 4352, timeout = 4000 } = {}) {
  return new Promise((resolve, reject) => {
    const sock = net.createConnection({ host, port });
    let buf = '';
    let stage = 'greet';
    const done = (err, val) => { sock.destroy(); err ? reject(err) : resolve(val); };
    sock.setTimeout(timeout, () => done(new UserError('Beamer antwortet nicht')));
    sock.on('error', (e) => done(new UserError(`Beamer nicht erreichbar: ${e.message}`)));
    // Viele Beamer nehmen nur eine Verbindung gleichzeitig an und legen sofort wieder
    // auf. Ohne 'close' bliebe das Promise offen (der Timeout zählt nur, solange der
    // Socket lebt). Nach einer Antwort ist done() hier wirkungslos.
    sock.on('close', () => done(new UserError('Beamer hat die Verbindung ohne Antwort beendet')));
    sock.on('data', (chunk) => {
      buf += chunk.toString();
      let i;
      while ((i = buf.indexOf('\r')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (stage === 'greet') {
          if (line.startsWith('PJLINK ERRA')) return done(new UserError('Beamer-Passwort falsch'));
          let prefix = '';
          if (line.startsWith('PJLINK 1')) {
            if (!password) return done(new UserError('Beamer verlangt ein PJLink-Passwort'));
            prefix = crypto.createHash('md5').update(line.slice(9).trim() + password).digest('hex');
          } else if (!line.startsWith('PJLINK 0')) return done(new UserError('Kein PJLink-Beamer'));
          stage = 'reply';
          sock.write(`${prefix}${command}\r`);
        } else {
          if (line.startsWith('PJLINK ERRA')) return done(new UserError('Beamer-Passwort falsch'));
          const eq = line.indexOf('=');
          const val = eq >= 0 ? line.slice(eq + 1) : line;
          if (val === 'ERR1') return done(new UserError('Befehl kennt der Beamer nicht'));
          if (val === 'ERR2') return done(new UserError('Wert passt nicht für diesen Beamer'));
          if (val === 'ERR3') return done(new UserError('Beamer gerade beschäftigt (Aufwärmen/Abkühlen) – gleich nochmal'));
          if (val === 'ERR4') return done(new UserError('Beamer meldet einen Fehler'));
          return done(null, val);
        }
      }
    });
  });
}

const PJ_INPUT_NAMES = { 1: 'RGB', 2: 'Video', 3: 'Digital', 4: 'Speicher', 5: 'Netzwerk', 6: 'Intern' };

export class PjLinkProjector extends Driver {
  static type = 'pjlink';
  static label = 'Beamer (PJLink: Epson, NEC, Panasonic, BenQ, Sony …)';
  static category = 'projector';
  static fields = [
    { key: 'host', label: 'IP-Adresse des Beamers', required: true },
    { key: 'password', label: 'PJLink-Passwort (falls gesetzt)', secret: true },
  ];
  static capabilities = ['power', 'inputs', 'mute', 'projector'];
  static setupHint = 'Im Beamer-Menü: Netzwerk → "PJLink" bzw. "Netzwerksteuerung" einschalten. Bei Epson zusätzlich "Standby-Modus: Kommunikation an", sonst ist er ausgeschaltet nicht erreichbar.';

  q(cmd) { return pjlink(this.host, cmd, { password: this.secret('password') || '', port: this.device.port || 4352 }); }

  async connect() { await this.q('%1POWR ?'); return { ok: true }; }

  async status() {
    try {
      const p = await this.q('%1POWR ?');
      const power = { 0: 'off', 1: 'on', 2: 'cooling', 3: 'warming' }[p] || 'unknown';
      let lamp = null;
      try { const l = await this.q('%1LAMP ?'); lamp = Number(l.split(' ')[0]); } catch { /* Laser-Beamer */ }
      return { online: true, power, lampHours: lamp };
    } catch { return { online: false }; }
  }

  async command(cmd, a = {}) {
    switch (cmd) {
      case 'power_on': await this.q('%1POWR 1'); return { ok: true, note: 'Beamer wärmt auf (bis ca. 30 s).' };
      case 'power_off': await this.q('%1POWR 0'); return { ok: true };
      case 'power_toggle': { const s = await this.q('%1POWR ?'); return this.command(s === '0' ? 'power_on' : 'power_off'); }
      case 'list_inputs': {
        const r = await this.q('%1INST ?');
        return { inputs: r.split(' ').filter(Boolean).map((id) => ({ id, name: `${PJ_INPUT_NAMES[id[0]] || 'Eingang'} ${id[1]}` })) };
      }
      case 'set_input': if (!/^[1-9][1-9A-Z]$/.test(a.id)) throw new UserError('Ungültiger Eingang'); await this.q(`%1INPT ${a.id}`); return { ok: true };
      case 'av_mute': await this.q(`%1AVMT ${a.on === false ? 30 : 31}`); return { ok: true };
      case 'key':
        if (a.key === 'power') return this.command('power_toggle');
        if (a.key === 'mute') { const cur = await this.q('%1AVMT ?'); await this.q(`%1AVMT ${cur === '31' ? 30 : 31}`); return { ok: true }; }
        return super.command(cmd, a);
      default: return super.command(cmd, a);
    }
  }
}

// ---------------------------------------------------------------- PlayStation
// Sony bietet für PS4/PS5 keine offene Steuerung. Was offen geht: Status im Netz
// abfragen ("Device Discovery Protocol") und – mit dem Anmelde-Code aus der
// Remote-Play-Kopplung – aus dem Ruhemodus wecken. Alles Weitere (Menü, Spiele)
// geht über HDMI-CEC des Fernsehers. Das sagen wir dem Kunden ehrlich.
const DDP_VERSION = '00030010';

export function parseDdp(text) {
  const lines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const out = { code: null, fields: {} };
  const m = lines[0]?.match(/HTTP\/1\.1 (\d+)/);
  if (m) out.code = Number(m[1]);
  for (const l of lines.slice(1)) {
    const i = l.indexOf(':');
    if (i > 0) out.fields[l.slice(0, i)] = l.slice(i + 1);
  }
  return out;
}

export class PlayStation extends Driver {
  static type = 'playstation';
  static label = 'PlayStation 4 / 5';
  static category = 'console';
  static beta = true;
  static fields = [
    { key: 'host', label: 'IP-Adresse der Konsole', required: true },
    { key: 'model', label: 'Modell: ps5 oder ps4' },
    { key: 'credential', label: 'Remote-Play-Anmeldecode (nur zum Einschalten, optional)', secret: true },
  ];
  static capabilities = ['power', 'console'];
  static setupHint = 'An der Konsole: Einstellungen → System → Energiesparen → "Im Ruhemodus verfügbare Funktionen" → "Mit dem Internet verbunden bleiben" und "Einschalten der PS5 über das Netzwerk aktivieren". Menü-Steuerung läuft über den Fernseher (HDMI-CEC, bei LG "SIMPLINK").';

  port() { return (this.device.model || 'ps5') === 'ps4' ? 987 : 9302; }

  async ddp(verb, extra = []) {
    const msg = [`${verb} * HTTP/1.1`, ...extra, `device-discovery-protocol-version:${DDP_VERSION}`, ''].join('\n');
    return udpRequest({ host: this.host, port: this.device.ddpPort || this.port(), message: msg, timeout: 1500 });
  }

  async status() {
    const r = await this.ddp('SRCH');
    if (!r) return { online: false };
    const p = parseDdp(r.data);
    return {
      online: true,
      power: p.code === 200 ? 'on' : p.code === 620 ? 'standby' : 'unknown',
      name: p.fields['host-name'],
      game: p.fields['running-app-name'] || null,
    };
  }

  async connect() { const s = await this.status(); if (!s.online) throw new UserError('Konsole antwortet nicht. Ist sie im Ruhemodus mit Netzwerk aktiv?'); return { ok: true, ...s }; }

  async command(cmd, a = {}) {
    if (cmd === 'power_on' || (cmd === 'key' && a.key === 'power')) {
      const cred = this.secret('credential');
      if (!cred) throw new UserError('Zum Einschalten fehlt der Remote-Play-Anmeldecode. Alternativ: Konsole über den Fernseher (HDMI-CEC) mit einschalten lassen.');
      await this.ddp('WAKEUP', ['client-type:vr', 'auth-type:R', 'model:w', 'app-type:r', `user-credential:${cred}`]);
      return { ok: true, note: 'Weckruf gesendet.' };
    }
    if (cmd === 'power_off') throw new UserError('Ausschalten erlaubt Sony nur über Remote Play. Tipp: Fernseher aus → Konsole geht per HDMI-CEC mit in den Ruhemodus.');
    return super.command(cmd, a);
  }
}

// ---------------------------------------------------------------- PC / Wake-on-LAN
export class WakeOnLanDevice extends Driver {
  static type = 'wol';
  static label = 'PC / NAS (Wake-on-LAN)';
  static category = 'pc';
  static fields = [
    { key: 'mac', label: 'MAC-Adresse', required: true },
    { key: 'host', label: 'IP-Adresse (für Online-Anzeige)' },
  ];
  static capabilities = ['power'];
  static setupHint = 'Im BIOS/UEFI "Wake on LAN" und in den Netzwerkkarten-Einstellungen "Magic Packet" erlauben.';

  async status() {
    if (!this.host) return { online: null };
    for (const p of [445, 22, 3389, 80, 5000]) if (await probePort(this.host, p, 300)) return { online: true, power: 'on' };
    return { online: false, power: 'off' };
  }
  async command(cmd, a = {}) {
    if (cmd === 'power_on' || cmd === 'power_toggle' || (cmd === 'key' && a.key === 'power')) { await wakeOnLan(this.device.mac); return { ok: true }; }
    return super.command(cmd, a);
  }
}
