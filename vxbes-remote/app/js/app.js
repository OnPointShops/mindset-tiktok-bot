// Einstieg der App: Freischaltung, Navigation, gemeinsamer Zustand.
import { hub, events } from './api.js';
import { $, $$, toast, esc } from './ui.js';
import { icon } from './icons.js';
import { renderRemote } from './remote.js';
import { renderDevices } from './devices.js';
import { renderScenes } from './scenes.js';
import { renderLights } from './lights.js';
import { renderSettings } from './settings.js';

export const state = {
  info: null,
  devices: [],
  scenes: [],
  current: null, // Gerät auf der Fernbedienung
  online: true,
  listeners: new Set(),
};

export function onState(fn) { state.listeners.add(fn); return () => state.listeners.delete(fn); }
function notify(ev) { for (const fn of state.listeners) { try { fn(ev); } catch (e) { console.error(e); } } }

export async function reload(what = ['devices', 'scenes', 'info']) {
  const jobs = [];
  if (what.includes('devices')) jobs.push(hub.devices().then((d) => { state.devices = d; }));
  if (what.includes('scenes')) jobs.push(hub.scenes().then((s) => { state.scenes = s; }));
  if (what.includes('info')) jobs.push(hub.info().then((i) => { state.info = i; }));
  await Promise.all(jobs);
  if (state.current && !state.devices.find((d) => d.id === state.current)) state.current = null;
  if (!state.current) {
    const firstRemote = state.devices.find((d) => !['light', 'switch', 'hub'].includes(d.category));
    state.current = firstRemote?.id || null;
  }
  notify({ type: 'reload' });
}

export function device(id) { return state.devices.find((d) => d.id === id); }

const VIEWS = {
  remote: { label: 'Fernbedienung', icon: 'grid', render: renderRemote },
  devices: { label: 'Geräte', icon: 'tv', render: renderDevices },
  scenes: { label: 'Szenen', icon: 'spark', render: renderScenes },
  lights: { label: 'Licht', icon: 'light', render: renderLights },
  settings: { label: 'Mehr', icon: 'settings', render: renderSettings },
};

let cleanup = null;
export function go(view, opts = {}) {
  if (!VIEWS[view]) view = 'remote';
  if (opts.device) state.current = opts.device;
  try { localStorage.setItem('vxbes.view', view); } catch { /* egal */ }
  cleanup?.();
  $('#toast')?.classList.remove('show'); // alte Meldungen gehören nicht in die neue Ansicht
  const main = $('#main');
  main.innerHTML = '';
  main.dataset.view = view;
  cleanup = VIEWS[view].render(main, opts) || null;
  $$('.tabbar button').forEach((b) => b.setAttribute('aria-current', b.dataset.view === view ? 'page' : 'false'));
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function shell() {
  document.body.innerHTML = `
    <header class="topbar">
      <img src="icons/logo.svg" alt="VXBES" class="wordmark" width="96" height="27">
      <span class="hub-dot" id="hubDot" title="Verbindung zum Hub"></span>
    </header>
    <div class="offline-banner" id="offline" hidden>${icon('wifi')} Hub nicht erreichbar – verbinde neu …</div>
    <main id="main" tabindex="-1"></main>
    <nav class="tabbar" aria-label="Hauptmenü">
      ${Object.entries(VIEWS).map(([k, v]) => `<button data-view="${k}">${icon(v.icon)}<span>${esc(v.label)}</span></button>`).join('')}
    </nav>`;
  $$('.tabbar button').forEach((b) => { b.onclick = () => go(b.dataset.view); });
}

function pinScreen() {
  document.body.innerHTML = `
    <section class="pin-screen">
      <img src="icons/logo-mark.svg" alt="" class="pin-logo" width="96" height="96">
      <img src="icons/logo.svg" alt="VXBES" class="pin-word" width="150" height="42">
      <h1>Handy freischalten</h1>
      <p class="muted">Gib die 6-stellige PIN ein, die im Fenster des VXBES Hubs steht.</p>
      <form id="pinForm" autocomplete="off">
        <input id="pin" name="pin" inputmode="numeric" maxlength="7" placeholder="••• •••" aria-label="PIN" required autofocus>
        <button class="btn gold block" type="submit">Freischalten</button>
      </form>
      <p class="tiny muted">Ein Gerät nur einmal freischalten. Die PIN bleibt im Heimnetz.</p>
    </section>`;
  const input = $('#pin');
  input.addEventListener('input', () => {
    const d = input.value.replace(/\D/g, '').slice(0, 6);
    input.value = d.length > 3 ? `${d.slice(0, 3)} ${d.slice(3)}` : d;
    if (d.length === 6) $('#pinForm').requestSubmit();
  });
  $('#pinForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await hub.pair(input.value.replace(/\D/g, ''));
      start();
    } catch (err) {
      toast(err.message, 'error');
      input.value = '';
      input.classList.add('shake');
      setTimeout(() => input.classList.remove('shake'), 400);
    }
  };
}

let stopEvents;
async function start() {
  let hello;
  try { hello = await hub.hello(); } catch (e) {
    document.body.innerHTML = `<section class="pin-screen"><img src="icons/logo-mark.svg" alt="" class="pin-logo" width="96" height="96"><h1>Hub nicht erreichbar</h1><p class="muted">${esc(e.message)}</p><button class="btn gold" onclick="location.reload()">Nochmal versuchen</button></section>`;
    return;
  }
  if (hello.needsPin) return pinScreen();
  shell();
  try { await reload(); } catch (e) { toast(e.message, 'error'); }
  let view = 'remote';
  try { view = localStorage.getItem('vxbes.view') || (state.devices.length ? 'remote' : 'devices'); } catch { /* egal */ }
  const q = new URLSearchParams(location.search).get('view');
  if (q) view = q;
  if (!state.devices.length) view = 'devices';
  go(view);
  stopEvents?.();
  stopEvents = events((ev) => {
    if (ev.type === 'status') {
      const d = device(ev.deviceId);
      if (d) d.status = ev.status;
    }
    if (ev.type === 'devices') reload(['devices']).catch(() => {});
    if (ev.type === 'scenes') reload(['scenes']).catch(() => {});
    notify(ev);
  }, (ok) => {
    state.online = ok;
    $('#offline')?.toggleAttribute('hidden', ok);
    $('#hubDot')?.classList.toggle('on', ok);
  });
}

window.addEventListener('vx:needpin', () => { stopEvents?.(); pinScreen(); });

// Offline-Hülle nur in sicherer Umgebung (https oder localhost) – sonst lässt der Browser es nicht zu.
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});

start();
