// Geräte: Liste nach Art, Suche im WLAN, Hinzufügen mit geführter Kopplung.
import { hub } from './api.js';
import { state, onState, go, reload } from './app.js';
import { $, $$, esc, toast, sheet, busy, formData } from './ui.js';
import { icon, CATEGORY_ICON, CATEGORY_LABEL } from './icons.js';
import { deviceSettings } from './remote.js';

const ORDER = ['tv', 'streamer', 'projector', 'console', 'light', 'switch', 'pc', 'hub', 'other'];

export function renderDevices(main, opts = {}) {
  const paint = () => {
    const groups = ORDER.map((c) => [c, state.devices.filter((d) => d.category === c)]).filter(([, l]) => l.length);
    const p = state.info;
    const limit = p?.limits?.devices;
    main.innerHTML = `
      <div class="page-head"><h1>Geräte</h1><button class="btn gold small" id="addBtn">${icon('plus')} Hinzufügen</button></div>
      ${limit ? `<p class="tiny muted">${state.devices.length} von ${limit} Geräten (Gratis-Version)</p>` : ''}
      ${groups.length ? groups.map(([c, list]) => `<h2 class="group-title">${icon(CATEGORY_ICON[c])} ${CATEGORY_LABEL[c]}</h2>
        <div class="list">${list.map((d) => `<div class="list-item" data-id="${d.id}">
          <button class="li-main" data-open="${d.id}"><span class="li-ico">${icon(CATEGORY_ICON[d.category])}</span>
            <span class="li-text"><b>${esc(d.name)}</b><span class="muted small">${esc(d.room ? `${d.room} · ` : '')}${esc(d.label)}${d.beta ? ' · Beta' : ''}</span></span>
            <i class="dot ${d.status?.online === false ? 'off' : d.status ? 'on' : 'unknown'}" aria-label="${d.status?.online === false ? 'nicht erreichbar' : 'erreichbar'}"></i></button>
          <button class="icon-btn" data-edit="${d.id}" aria-label="${esc(d.name)} einstellen">${icon('edit')}</button>
        </div>`).join('')}</div>`).join('')
      : `<section class="empty">${icon('wifi', 'huge')}<h2>Los geht's</h2><p class="muted">Tippe auf „Hinzufügen“. VXBES sucht automatisch im WLAN.</p></section>`}`;
    $('#addBtn', main).onclick = () => addFlow();
    $$('[data-open]', main).forEach((b) => { b.onclick = () => go('remote', { device: b.dataset.open }); });
    $$('[data-edit]', main).forEach((b) => { b.onclick = () => deviceSettings(state.devices.find((d) => d.id === b.dataset.edit)); });
  };
  paint();
  if (opts.add) setTimeout(addFlow, 50);
  return onState((ev) => { if (ev.type === 'reload' || ev.type === 'status') paint(); });
}

function addFlow() {
  const drivers = state.info?.drivers || [];
  const s = sheet(`
    <div class="scan">
      <button class="btn gold block" id="scanBtn">${icon('search')} Im WLAN suchen</button>
      <div id="found" class="list"></div>
    </div>
    <h3 class="group-title">Oder Geräteart wählen</h3>
    <div class="type-grid">${drivers.map((d) => `<button class="type-tile" data-type="${d.type}">${icon(CATEGORY_ICON[d.category])}<span>${esc(d.label)}</span>${d.beta ? '<em>Beta</em>' : ''}</button>`).join('')}</div>`,
  { title: 'Gerät hinzufügen', wide: true });
  $$('.type-tile', s.el).forEach((b) => { b.onclick = () => { s.close(); setTimeout(() => form(b.dataset.type), 230); }; });
  const scan = async () => {
    const btn = $('#scanBtn', s.el);
    busy(btn, true, 'Suche läuft … (bis 15 s)');
    try {
      const { found } = await hub.discover();
      const box = $('#found', s.el);
      if (!box) return;
      box.innerHTML = found.length ? found.map((f, i) => `<div class="list-item">
          <span class="li-main"><span class="li-ico">${icon(CATEGORY_ICON[drivers.find((d) => d.type === f.type)?.category || 'other'])}</span>
          <span class="li-text"><b>${esc(f.name || drivers.find((d) => d.type === f.type)?.label || f.type)}</b><span class="muted small">${esc(f.host)}${f.hint ? ` · ${esc(f.hint)}` : ''}</span></span></span>
          ${f.known ? '<span class="tag">schon da</span>' : `<button class="btn ghost small" data-pick="${i}">Hinzufügen</button>`}
        </div>`).join('') : '<p class="muted small">Nichts gefunden. Geräte an und im selben WLAN? Sonst Geräteart unten wählen und IP eintragen.</p>';
      $$('[data-pick]', box).forEach((b) => { b.onclick = () => { const f = found[b.dataset.pick]; s.close(); setTimeout(() => form(f.type, f), 230); }; });
    } catch (e) { toast(e.message, 'error'); } finally { busy(btn, false); }
  };
  $('#scanBtn', s.el).onclick = scan;
}

function form(type, preset = {}) {
  const drv = state.info.drivers.find((d) => d.type === type);
  const fireLike = ['firetv', 'androidtv'].includes(type);
  const s = sheet(`<form id="addForm" class="stack">
      ${drv.setupHint ? `<div class="hint">${icon('info')}<p>${esc(drv.setupHint)}</p></div>` : ''}
      ${fireLike ? `<label>Art<select name="type"><option value="firetv" ${type === 'firetv' ? 'selected' : ''}>Amazon Fire TV</option><option value="androidtv" ${type === 'androidtv' ? 'selected' : ''}>Android TV / Google TV / Android-Beamer</option></select></label>` : `<input type="hidden" name="type" value="${type}">`}
      <label>Name<input name="name" value="${esc(preset.name || drv.label.split(' (')[0])}" maxlength="60" required></label>
      <label>Raum<input name="room" placeholder="z. B. Wohnzimmer" maxlength="40"></label>
      ${drv.fields.map((f) => `<label>${esc(f.label)}${f.required ? ' *' : ''}
        ${f.key === 'model' ? `<select name="model"><option value="ps5" ${preset.model !== 'ps4' ? 'selected' : ''}>PS5</option><option value="ps4" ${preset.model === 'ps4' ? 'selected' : ''}>PS4</option></select>`
        : `<input name="${f.key}" ${f.required ? 'required' : ''} ${f.secret ? 'type="password" autocomplete="off"' : ''} value="${esc(preset[f.key] || '')}" ${f.key === 'host' ? 'inputmode="url" autocapitalize="off"' : ''}>`}</label>`).join('')}
      ${type === 'lg-webos' ? '<p class="tiny muted">Hinweis: Der LG fragt mit dem Text „LG Remote App“ – das ist die Freigabe für VXBES. Einfach „Zulassen“.</p>' : ''}
      <button class="btn gold block" type="submit">Hinzufügen & verbinden</button>
    </form>`, { title: drv.label });
  const f = $('#addForm', s.el);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const btn = f.querySelector('[type=submit]');
    const data = formData(f);
    busy(btn, true, 'Speichere …');
    let dev;
    try {
      dev = await hub.addDevice(data);
    } catch (err) {
      busy(btn, false);
      if (err.code === 'limit') { s.close(); upsell(err.message); return; }
      toast(err.message, 'error', 5000);
      return;
    }
    if (type === 'wol') { s.close(); toast('Hinzugefügt', 'ok'); await reload(['devices']); return; }
    s.close();
    pairing(dev);
  };
}

/** Kopplung mit Live-Hinweisen ("Jetzt am TV Zulassen drücken"). */
function pairing(dev) {
  const s = sheet(`<div class="pairing"><div class="pulse">${icon(CATEGORY_ICON[dev.category], 'big')}</div>
      <h2>Verbinde mit ${esc(dev.name)} …</h2><p class="muted" id="pairMsg">Einen Moment.</p>
      <div class="row gap center" id="pairBtns" hidden><button class="btn ghost" data-close>Später</button><button class="btn gold" id="retry">Nochmal versuchen</button></div></div>`, { title: '' });
  const off = onState((ev) => { if (ev.type === 'pairing' && ev.deviceId === dev.id) $('#pairMsg', s.el).textContent = ev.message; });
  const run = async () => {
    $('#pairBtns', s.el).hidden = true;
    $('#pairMsg', s.el).textContent = 'Verbinde …';
    try {
      await hub.connect(dev.id);
      off();
      await reload(['devices']);
      s.close();
      toast(`${dev.name} ist verbunden`, 'ok');
      go('remote', { device: dev.id });
    } catch (e) {
      $('#pairMsg', s.el).textContent = e.message;
      $('#pairBtns', s.el).hidden = false;
    }
  };
  $('#retry', s.el).onclick = run;
  s.root.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) off(); });
  run();
}

export function upsell(message) {
  const s = sheet(`<div class="upsell">${icon('star', 'big gold')}<h2>VXBES Pro</h2><p>${esc(message)}</p>
    <ul class="ticks"><li>Unbegrenzt Geräte und Szenen</li><li>Einmal zahlen, kein Abo</li><li>Für den ganzen Haushalt</li></ul>
    <button class="btn gold block" id="toPro">Lizenz eingeben oder kaufen</button></div>`, { title: '' });
  $('#toPro', s.el).onclick = () => { s.close(); go('settings', { focus: 'license' }); };
}
