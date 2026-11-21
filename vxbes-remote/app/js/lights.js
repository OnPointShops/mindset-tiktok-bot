// Licht: einzelne Lampen, Hue-Bridges mit vielen Lampen, Home-Assistant-Schalter.
import { hub } from './api.js';
import { state, onState, go } from './app.js';
import { $, $$, esc, toast, haptic } from './ui.js';
import { icon } from './icons.js';

const SWATCHES = ['#f7d98a', '#e8b64c', '#ff8a3d', '#ff2e88', '#b04dff', '#2e6bff', '#2ef2ff', '#3df5a0'];
const WHITES = [[2200, 'Kerze'], [2700, 'Warm'], [4000, 'Neutral'], [6500, 'Tag']];
const MULTI = new Set(['hue', 'homeassistant']);

function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

async function set(d, args) {
  try { await hub.cmd(d.id, 'light_set', args); } catch (e) { toast(e.message, 'error'); }
}

/** Bedienfeld für ein Licht-Gerät (oder eine einzelne Lampe einer Bridge). */
function lampRow({ id, name, on, brightness, color }, d) {
  const target = id && id !== 'main' ? id : '';
  return `<div class="lamp ${on ? 'is-on' : ''}" data-target="${esc(target)}" data-dev="${d.id}">
    <button class="lamp-toggle" aria-pressed="${!!on}" aria-label="${esc(name)} ein/aus">${icon('light')}</button>
    <div class="lamp-main">
      <div class="lamp-name">${esc(name)}</div>
      ${d.capabilities.includes('light') && !String(id).startsWith('switch.') ? `<input type="range" min="1" max="100" value="${brightness || 50}" aria-label="Helligkeit ${esc(name)}" class="bright">` : ''}
    </div>
    ${color ? `<button class="icon-btn color-open" aria-label="Farbe wählen">${icon('sun')}</button>` : ''}
  </div>`;
}

export function lightControls(d) {
  if (MULTI.has(d.type)) return `<div class="lamps" data-multi="${d.id}"><p class="muted small">Lade Lampen …</p></div>`;
  const s = d.status || {};
  return `<div class="lamps">${lampRow({ id: 'main', name: d.name, on: s.on, brightness: s.brightness, color: d.capabilities.includes('color') }, d)}</div>`;
}

export function bindLightControls(root, d) {
  const box = $(`[data-multi="${d.id}"]`, root);
  if (box) {
    hub.cmd(d.id, d.type === 'homeassistant' ? 'list_entities' : 'list_lights').then((r) => {
      const list = (r.lights || r.entities || []).filter((l) => d.type !== 'homeassistant' || ['light', 'switch', 'fan', 'input_boolean', 'cover', 'scene', 'script'].includes(l.domain));
      box.innerHTML = list.map((l) => lampRow(l, d)).join('') || '<p class="muted small">Keine Lampen gefunden.</p>';
      wire(box);
    }).catch((e) => { box.innerHTML = `<p class="muted small">${esc(e.message)}</p>`; });
  } else wire(root);
}

function wire(root) {
  $$('.lamp', root).forEach((row) => {
    const d = state.devices.find((x) => x.id === row.dataset.dev);
    const target = row.dataset.target || undefined;
    const isHa = d.type === 'homeassistant';
    $('.lamp-toggle', row).onclick = async () => {
      haptic();
      const on = !row.classList.contains('is-on');
      row.classList.toggle('is-on', on);
      $('.lamp-toggle', row).setAttribute('aria-pressed', on);
      try {
        if (isHa && !/^light\./.test(target)) await hub.cmd(d.id, 'toggle', { target, on });
        else await hub.cmd(d.id, 'light_set', { target, on });
      } catch (e) { toast(e.message, 'error'); row.classList.toggle('is-on', !on); }
    };
    const r = $('.bright', row);
    if (r) {
      const send = debounce((v) => set(d, { target, brightness: Number(v) }), 120);
      r.oninput = () => { row.classList.add('is-on'); row.style.setProperty('--b', r.value / 100); send(r.value); };
    }
    const c = $('.color-open', row);
    if (c) c.onclick = () => colorPicker(row, d, target);
  });
}

function colorPicker(row, d, target) {
  const open = row.nextElementSibling?.classList.contains('palette');
  $$('.palette', row.parentElement).forEach((p) => p.remove());
  if (open) return;
  const p = document.createElement('div');
  p.className = 'palette';
  p.innerHTML = `${SWATCHES.map((c) => `<button class="sw" style="--c:${c}" data-c="${c}" aria-label="Farbe ${c}"></button>`).join('')}
    <label class="sw custom" aria-label="Eigene Farbe"><input type="color" value="#2ef2ff"></label>
    <div class="whites">${WHITES.map(([k, n]) => `<button class="btn ghost small" data-ct="${k}">${n}</button>`).join('')}</div>`;
  row.after(p);
  $$('[data-c]', p).forEach((b) => { b.onclick = () => { haptic(); row.classList.add('is-on'); row.style.setProperty('--glow', b.dataset.c); set(d, { target, color: b.dataset.c }); }; });
  $('input[type=color]', p).oninput = debounce((e) => set(d, { target, color: e.target.value }), 150);
  $$('[data-ct]', p).forEach((b) => { b.onclick = () => { haptic(); set(d, { target, ct: Number(b.dataset.ct) }); }; });
}

export function renderLights(main) {
  const paint = () => {
    const lights = state.devices.filter((d) => ['light', 'switch'].includes(d.category) || d.type === 'homeassistant');
    if (!lights.length) {
      main.innerHTML = `<section class="empty">${icon('light', 'huge')}<h1>Noch kein Licht</h1><p class="muted">Hue, WiZ, Govee, Shelly, Tasmota, Yeelight oder Home Assistant hinzufügen.</p><button class="btn gold" id="addL">${icon('plus')} Licht hinzufügen</button></section>`;
      $('#addL', main).onclick = () => go('devices', { add: true });
      return;
    }
    main.innerHTML = `<div class="page-head"><h1>Licht</h1><button class="btn ghost small" id="allOff">${icon('moon')} Alles aus</button></div>
      ${lights.map((d) => `<section class="panel"><h2 class="panel-title">${esc(d.name)}${d.room ? ` <span class="muted small">· ${esc(d.room)}</span>` : ''}</h2>${lightControls(d)}</section>`).join('')}`;
    for (const d of lights) bindLightControls(main, d);
    $('#allOff', main).onclick = async () => {
      haptic(20);
      const jobs = lights.filter((d) => d.type !== 'homeassistant').map((d) => hub.cmd(d.id, 'power_off'));
      const res = await Promise.allSettled(jobs);
      const bad = res.filter((r) => r.status === 'rejected').length;
      toast(bad ? `${bad} Gerät(e) nicht erreicht` : 'Alles aus', bad ? 'error' : 'ok');
      $$('.lamp', main).forEach((r) => { if (state.devices.find((x) => x.id === r.dataset.dev)?.type !== 'homeassistant') r.classList.remove('is-on'); });
    };
  };
  paint();
  return onState((ev) => { if (ev.type === 'reload') paint(); });
}
