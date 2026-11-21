// Die Fernbedienung. Aufbau richtet sich nach dem, was das Gerät kann
// (capabilities vom Hub) – ein LG bekommt Touchpad und Eingänge, ein Beamer
// nur Power, Eingang und Bild-stumm, eine Lampe Helligkeit und Farbe.

import { hub } from './api.js';
import { state, device, onState, go } from './app.js';
import { $, $$, esc, toast, pressable, sheet, haptic, busy } from './ui.js';
import { icon, CATEGORY_ICON } from './icons.js';
import { lightControls, bindLightControls } from './lights.js';

const has = (d, c) => d.capabilities.includes(c);
const appCache = new Map();

async function send(d, cmd, args) {
  try {
    const r = await hub.cmd(d.id, cmd, args);
    if (r.note) toast(r.note);
    return r;
  } catch (e) {
    toast(e.message, 'error', 4500);
    haptic([20, 40, 20]);
    throw e;
  }
}

export function renderRemote(main) {
  const remotes = state.devices.filter((d) => !d.hidden && !['hub'].includes(d.category));
  if (!remotes.length) {
    main.innerHTML = `<section class="empty">
      <img src="icons/logo-mark.svg" alt="" width="88" height="88">
      <h1>Noch keine Geräte</h1>
      <p class="muted">VXBES sucht im WLAN nach Fernsehern, Fire TV, Beamern und Lampen.</p>
      <button class="btn gold" id="goAdd">${icon('search')} Geräte suchen</button></section>`;
    $('#goAdd', main).onclick = () => go('devices', { add: true });
    return;
  }
  let d = device(state.current) || remotes[0];
  state.current = d.id;

  const paint = () => {
    d = device(state.current) || remotes[0];
    main.innerHTML = `
      <div class="chips" role="tablist" aria-label="Gerät wählen">
        ${remotes.map((x) => `<button role="tab" class="chip ${x.id === d.id ? 'active' : ''}" data-id="${x.id}" aria-selected="${x.id === d.id}">
          ${icon(CATEGORY_ICON[x.category])}<span>${esc(x.name)}</span><i class="dot ${dotClass(x)}"></i></button>`).join('')}
      </div>
      <section class="remote" data-type="${esc(d.type)}">
        <div class="remote-head">
          <div><h1>${esc(d.name)}</h1><p class="muted small" id="stLine">${esc(statusLine(d))}</p></div>
          <div class="row gap">
            <button class="icon-btn" id="rSettings" aria-label="Geräte-Einstellungen">${icon('settings')}</button>
            ${has(d, 'power') ? `<button class="power-btn" id="rPower" aria-label="Ein/Aus">${icon('power')}</button>` : ''}
          </div>
        </div>
        ${body(d)}
      </section>`;
    $$('.chip', main).forEach((c) => { c.onclick = () => { state.current = c.dataset.id; haptic(); paint(); }; });
    $('#rSettings', main).onclick = () => deviceSettings(d);
    if ($('#rPower', main)) pressable($('#rPower', main), () => send(d, isOn(d) ? 'power_off' : 'power_on').catch(() => {}));
    bind(main, d);
    $('.chip.active', main)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  };
  paint();

  return onState((ev) => {
    if (ev.type === 'reload') { if (!device(state.current)) state.current = null; paint(); return; }
    if (ev.type === 'status') {
      const x = device(ev.deviceId);
      if (!x) return;
      const chip = $(`.chip[data-id="${x.id}"] .dot`, main);
      if (chip) chip.className = `dot ${dotClass(x)}`;
      if (x.id === state.current) {
        const line = $('#stLine', main);
        if (line) line.textContent = statusLine(x);
        const vol = $('#volVal', main);
        if (vol && x.status?.volume != null) vol.textContent = x.status.volume;
      }
    }
    if (ev.type === 'pairing' && ev.deviceId === state.current) toast(ev.message, 'info', 8000);
  });
}

function isOn(d) { const p = d.status?.power; return d.status?.online !== false && (p === 'on' || (p == null && d.status?.on)); }
function dotClass(d) {
  if (!d.status) return 'unknown';
  if (d.status.online === false) return 'off';
  return isOn(d) || d.status.on ? 'on' : 'idle';
}
function statusLine(d) {
  const s = d.status;
  if (!s) return d.label;
  if (s.online === false) return 'Nicht erreichbar · aus oder nicht im WLAN';
  const parts = [];
  const pw = { on: 'An', off: 'Aus', standby: 'Ruhemodus', screen_off: 'Bildschirm aus', warming: 'Wärmt auf', cooling: 'Kühlt ab' }[s.power];
  if (pw) parts.push(pw);
  if (s.volume != null) parts.push(`Lautstärke ${s.volume}${s.muted ? ' (stumm)' : ''}`);
  if (s.game) parts.push(s.game);
  if (s.lampHours != null) parts.push(`Lampe ${s.lampHours} h`);
  if (s.app && !String(s.app).includes('livetv')) parts.push(prettyApp(s.app));
  return parts.join(' · ') || 'Verbunden';
}
function prettyApp(id) {
  const h = String(id).match(/hdmi(\d)/i);
  if (h) return `HDMI ${h[1]}`;
  return String(id).split('.').filter((p) => !['com', 'webos', 'app', 'lge', 'amazon'].includes(p))[0] || id; }

// ---------------------------------------------------------------- Aufbau
function key(k, label, cls = '', hold = false) {
  return `<button class="key ${cls}" data-key="${k}" ${hold ? 'data-hold' : ''} aria-label="${esc(typeof label === 'string' && !label.startsWith('<') ? label : k)}">${label}</button>`;
}

function body(d) {
  if (['light', 'switch'].includes(d.category)) return `<div class="panel">${lightControls(d)}</div>`;
  if (d.category === 'hub') return `<p class="muted">Home Assistant steuerst du unter „Licht“ und in Szenen.</p>`;
  const parts = [];

  if (has(d, 'console')) {
    parts.push(`<div class="panel console-card">${icon('console', 'big')}<div><b>${esc(d.status?.game || (d.status?.power === 'on' ? 'Läuft' : 'Ruhemodus'))}</b>
      <p class="muted small">Sony erlaubt nur Status und Einschalten. Menü-Steuerung über die Fernbedienung des Fernsehers (HDMI-CEC).</p></div></div>`);
  }

  if (has(d, 'dpad')) {
    parts.push(`<div class="mode-switch" role="tablist">
        <button class="seg active" data-mode="dpad">${icon('grid')} Tasten</button>
        <button class="seg" data-mode="swipe">${icon('hand')} Wischen</button>
        ${has(d, 'pointer') ? `<button class="seg" data-mode="pointer">${icon('pointer')} Zeiger</button>` : ''}
      </div>
      <div class="dpad-zone" id="zone">
        <div class="dpad" id="dpad">
          ${key('up', icon('up'), 'd-up', true)}${key('left', icon('left'), 'd-left', true)}
          <button class="key d-ok" data-key="ok" aria-label="OK">OK</button>
          ${key('right', icon('right'), 'd-right', true)}${key('down', icon('down'), 'd-down', true)}
        </div>
        <div class="touchpad" id="pad" hidden><span class="pad-hint"></span></div>
      </div>
      <div class="row3">${key('back', icon('back'))}${key('home', icon('home'))}${key('menu', icon('menu'))}</div>`);
  }

  if (has(d, 'volume') || has(d, 'channels')) {
    const via = d.volumeVia ? device(d.volumeVia) : null;
    parts.push(`<div class="rockers">
      ${has(d, 'volume') ? `<div class="rocker" aria-label="Lautstärke">${key('vol_up', icon('plus'), '', true)}<span class="rocker-label">${icon('vol')}<b id="volVal">${d.status?.volume ?? ''}</b></span>${key('vol_down', icon('minus'), '', true)}</div>` : ''}
      <div class="mid-keys">${has(d, 'volume') ? key('mute', icon('mute')) : ''}${has(d, 'text') ? `<button class="key" id="kbd" aria-label="Tastatur">${icon('keyboard')}</button>` : ''}${key('info', icon('info'))}</div>
      ${has(d, 'channels') ? `<div class="rocker" aria-label="Programm">${key('ch_up', icon('up'), '', true)}<span class="rocker-label">CH</span>${key('ch_down', icon('down'), '', true)}</div>` : ''}
    </div>
    ${via ? `<p class="tiny muted center">Lautstärke regelt: ${esc(via.name)}</p>` : ''}`);
  } else if (has(d, 'text')) {
    parts.push(`<div class="row center"><button class="btn ghost" id="kbd">${icon('keyboard')} Text eingeben</button></div>`);
  }

  if (has(d, 'media')) {
    parts.push(`<div class="row5">${key('rewind', icon('rew'), '', true)}${key('play_pause', icon('playpause'), 'gold-key')}${key('forward', icon('ffw'), '', true)}${key('stop', icon('stop'))}</div>`);
  }

  if (has(d, 'projector') || has(d, 'mute') && !has(d, 'volume')) {
    parts.push(`<div class="row3"><button class="key wide" data-cmd="av_mute" data-on="true">${icon('blank')} Bild stumm</button><button class="key wide" data-cmd="av_mute" data-on="false">${icon('eye')} Bild an</button></div>`);
  }

  if (has(d, 'apps')) parts.push(`<div class="section-head"><h2>Apps</h2><button class="link" id="appsReload">Neu laden</button></div><div class="apps" id="apps"><p class="muted small">Lade Apps …</p></div>`);
  if (has(d, 'inputs')) parts.push(`<div class="section-head"><h2>Eingänge</h2></div><div class="inputs" id="inputs"><button class="btn ghost small" id="loadInputs">${icon('input')} Eingänge anzeigen</button></div>`);

  if (has(d, 'digits') || has(d, 'colors')) {
    parts.push(`<details class="more"><summary>Ziffern & Farbtasten</summary>
      ${has(d, 'digits') ? `<div class="numpad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'guide', '0', 'exit'].map((k) => key(k, { guide: 'EPG', exit: 'Exit' }[k] || k)).join('')}</div>` : ''}
      ${has(d, 'colors') ? `<div class="colors">${['red', 'green', 'yellow', 'blue'].map((c) => `<button class="key color ${c}" data-key="${c}" aria-label="${c}"></button>`).join('')}</div>` : ''}
    </details>`);
  }
  return parts.join('');
}

// ---------------------------------------------------------------- Verhalten
function bind(main, d) {
  $$('[data-key]', main).forEach((b) => pressable(b, () => send(d, 'key', { key: b.dataset.key }).catch(() => {}), { hold: b.hasAttribute('data-hold') }));
  $$('[data-cmd]', main).forEach((b) => pressable(b, () => send(d, b.dataset.cmd, { on: b.dataset.on === 'true' }).catch(() => {})));
  if ($('#kbd', main)) $('#kbd', main).onclick = () => keyboard(d);
  if (['light', 'switch'].includes(d.category)) bindLightControls(main, d);

  if (has(d, 'apps')) {
    const load = async (force) => {
      const box = $('#apps', main);
      try {
        if (force || !appCache.has(d.id)) appCache.set(d.id, (await hub.cmd(d.id, 'list_apps')).apps || []);
        const apps = appCache.get(d.id);
        const fav = new Set(d.favorites || []);
        const sorted = [...apps].sort((a, b) => (fav.has(b.id) ? 1 : 0) - (fav.has(a.id) ? 1 : 0));
        if (!box.isConnected) return;
        box.innerHTML = sorted.slice(0, 24).map((a) => `<button class="app-tile ${fav.has(a.id) ? 'fav' : ''}" data-app="${esc(a.id)}" title="Lange drücken: Favorit">
          <span class="app-ico" data-l="${esc(a.name.slice(0, 1))}">${a.icon && /^https?:/.test(a.icon) ? `<img src="${esc(a.icon)}" alt="" loading="lazy" onerror="this.parentNode.textContent=this.parentNode.dataset.l">` : esc(a.name.slice(0, 1))}</span><span class="app-name">${esc(a.name)}</span></button>`).join('') || '<p class="muted small">Keine Apps gefunden.</p>';
        $$('.app-tile', box).forEach((t) => {
          let lp;
          t.addEventListener('pointerdown', () => { lp = setTimeout(() => { lp = null; toggleFav(d, t.dataset.app); }, 600); });
          t.addEventListener('pointerup', () => { if (lp) { clearTimeout(lp); haptic(); send(d, 'launch_app', { id: t.dataset.app }).then(() => toast(`${t.querySelector('.app-name').textContent} startet`)).catch(() => {}); } });
          t.addEventListener('pointerleave', () => clearTimeout(lp));
          t.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(d, 'launch_app', { id: t.dataset.app }).catch(() => {}); });
        });
      } catch (e) {
        if (box.isConnected) box.innerHTML = `<p class="muted small">Apps nicht verfügbar: ${esc(e.message)}</p>`;
      }
    };
    load(false);
    $('#appsReload', main).onclick = () => load(true);
  }

  if (has(d, 'inputs')) {
    $('#loadInputs', main).onclick = async (e) => {
      busy(e.currentTarget, true, 'Lade …');
      try {
        const { inputs } = await hub.cmd(d.id, 'list_inputs');
        $('#inputs', main).innerHTML = inputs.map((i) => `<button class="chip input-chip" data-input="${esc(i.id)}">${icon('input')}<span>${esc(i.name)}</span></button>`).join('');
        $$('[data-input]', main).forEach((b) => pressable(b, () => send(d, 'set_input', { id: b.dataset.input }).then(() => toast(`Eingang: ${b.textContent.trim()}`)).catch(() => {})));
      } catch (err) { toast(err.message, 'error'); busy(e.currentTarget, false); }
    };
  }

  if (has(d, 'dpad')) bindModes(main, d);
}

async function toggleFav(d, appId) {
  haptic(30);
  const fav = new Set(d.favorites || []);
  fav.has(appId) ? fav.delete(appId) : fav.add(appId);
  try { await hub.updateDevice(d.id, { favorites: [...fav] }); toast(fav.has(appId) ? 'Als Favorit oben angeheftet' : 'Favorit entfernt'); } catch (e) { toast(e.message, 'error'); }
}

/** Tasten / Wischen / Zeiger. Wischen ersetzt das Steuerkreuz durch Gesten wie am Apple-TV. */
function bindModes(main, d) {
  const pad = $('#pad', main);
  const dpad = $('#dpad', main);
  let mode = 'dpad';
  try { mode = localStorage.getItem(`vxbes.mode.${d.id}`) || 'dpad'; } catch { /* egal */ }
  if (mode === 'pointer' && !has(d, 'pointer')) mode = 'dpad';
  const setMode = (m) => {
    mode = m;
    try { localStorage.setItem(`vxbes.mode.${d.id}`, m); } catch { /* egal */ }
    $$('.seg', main).forEach((s) => s.classList.toggle('active', s.dataset.mode === m));
    dpad.hidden = m !== 'dpad';
    pad.hidden = m === 'dpad';
    pad.dataset.mode = m;
    $('.pad-hint', pad).textContent = m === 'swipe' ? 'Wischen = Pfeile · Tippen = OK · Halten = Zurück' : 'Bewegen = Zeiger · Tippen = Klick · Zwei Finger = Scrollen';
  };
  $$('.seg', main).forEach((s) => { s.onclick = () => { haptic(); setMode(s.dataset.mode); }; });
  setMode(mode);

  // Gesten
  const pts = new Map();
  let start = null, last = null, moved = false, acc = { dx: 0, dy: 0 }, flushT = null, holdT = null, scrollAcc = 0;
  const flush = () => {
    flushT = null;
    if (!acc.dx && !acc.dy) return;
    const a = acc; acc = { dx: 0, dy: 0 };
    hub.cmd(d.id, 'pointer_move', a).catch(() => {});
  };
  pad.addEventListener('pointerdown', (e) => {
    pad.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    start = { x: e.clientX, y: e.clientY, t: Date.now() };
    last = { ...start };
    moved = false;
    if (mode === 'swipe') holdT = setTimeout(() => { holdT = null; moved = true; haptic(25); send(d, 'key', { key: 'back' }).catch(() => {}); }, 650);
  });
  pad.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const dx = e.clientX - last.x, dy = e.clientY - last.y;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) { moved = true; clearTimeout(holdT); }
    if (mode === 'pointer') {
      if (pts.size >= 2) {
        scrollAcc += dy;
        if (Math.abs(scrollAcc) > 12) { hub.cmd(d.id, 'scroll', { dx: 0, dy: Math.sign(scrollAcc) * -1 }).catch(() => {}); scrollAcc = 0; }
      } else {
        // leichte Beschleunigung: schnelle Bewegungen weiter, langsame präzise
        const f = Math.min(2.6, 1 + Math.hypot(dx, dy) / 14);
        acc.dx += dx * f; acc.dy += dy * f;
        if (!flushT) flushT = setTimeout(flush, 33);
      }
    }
    last = { x: e.clientX, y: e.clientY };
  });
  const end = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    clearTimeout(holdT);
    if (pts.size) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (mode === 'swipe' && moved && holdT !== null) {
      if (Math.hypot(dx, dy) > 24) {
        const k = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        haptic();
        pad.dataset.flash = k;
        setTimeout(() => delete pad.dataset.flash, 180);
        send(d, 'key', { key: k }).catch(() => {});
      }
    } else if (!moved) {
      haptic();
      if (mode === 'swipe') send(d, 'key', { key: 'ok' }).catch(() => {});
      else send(d, 'pointer_click').catch(() => {});
    }
    holdT = undefined;
  };
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
}

// ---------------------------------------------------------------- Tastatur
function keyboard(d) {
  const s = sheet(`<form id="kbForm" class="stack">
      <input name="text" id="kbText" autocomplete="off" autocapitalize="off" enterkeyhint="send" placeholder="Suchbegriff, Passwort, Adresse …" aria-label="Text für das Gerät">
      <label class="check"><input type="checkbox" name="enter" checked> Danach Enter senden</label>
      <div class="row gap end"><button type="button" class="btn ghost" id="kbDel">⌫ Löschen</button><button class="btn gold" type="submit">An ${esc(d.name)} senden</button></div>
      <p class="tiny muted">Tipp: Erst am Gerät das Suchfeld öffnen, dann hier tippen.</p>
    </form>`, { title: 'Text eingeben' });
  const f = $('#kbForm', s.el);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const text = f.text.value;
    if (!text) return;
    try { await send(d, 'text', { text, enter: f.enter.checked }); f.text.value = ''; toast('Gesendet'); } catch { /* Meldung kam schon */ }
  };
  pressable($('#kbDel', s.el), () => send(d, 'backspace', { count: 1 }).catch(() => {}), { hold: true });
}

// ---------------------------------------------------------------- Geräte-Einstellungen
export function deviceSettings(d) {
  const others = state.devices.filter((x) => x.id !== d.id && x.capabilities.includes('volume'));
  const s = sheet(`<form id="devForm" class="stack">
      <label>Name<input name="name" value="${esc(d.name)}" maxlength="60" required></label>
      <label>Raum<input name="room" value="${esc(d.room || '')}" maxlength="40" placeholder="z. B. Wohnzimmer"></label>
      ${d.capabilities.includes('volume') || d.capabilities.includes('dpad') ? `<label>Lautstärke regeln über
        <select name="volumeVia"><option value="">Dieses Gerät selbst</option>
        ${others.map((o) => `<option value="${o.id}" ${d.volumeVia === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>
        <span class="tiny muted">Beispiel: Fire TV hängt am LG – Lautstärketasten regeln dann den LG.</span></label>` : ''}
      <label>IP-Adresse<input name="host" value="${esc(d.host || '')}" inputmode="decimal"></label>
      <div class="row gap"><button class="btn gold" type="submit">Speichern</button><button type="button" class="btn ghost" id="repair">${icon('wifi')} Neu verbinden</button></div>
      <p class="tiny muted">${esc(d.label)}${d.beta ? ' · Beta' : ''}</p>
      <button type="button" class="btn danger ghost" id="delDev">${icon('trash')} Gerät entfernen</button>
    </form>`, { title: 'Gerät einstellen' });
  const f = $('#devForm', s.el);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const patch = { name: f.name.value, room: f.room.value, host: f.host.value };
    if (f.volumeVia) patch.volumeVia = f.volumeVia.value || null;
    try { await hub.updateDevice(d.id, patch); toast('Gespeichert'); s.close(); } catch (err) {
      if (err.code === 'limit') { s.close(); const { upsell } = await import('./devices.js'); upsell(err.message); } else toast(err.message, 'error');
    }
  };
  $('#repair', s.el).onclick = async (e) => {
    busy(e.currentTarget, true, 'Verbinde …');
    try { await hub.connect(d.id); toast('Verbunden', 'ok'); s.close(); } catch (err) { toast(err.message, 'error', 6000); busy(e.currentTarget, false); }
  };
  $('#delDev', s.el).onclick = async () => {
    const { confirmSheet } = await import('./ui.js');
    if (!(await confirmSheet(`„${d.name}“ wirklich entfernen? Szenen-Schritte mit diesem Gerät werden gelöscht.`, { yes: 'Entfernen', danger: true }))) return;
    try { await hub.removeDevice(d.id); toast('Entfernt'); s.close(); } catch (err) { toast(err.message, 'error'); }
  };
}
