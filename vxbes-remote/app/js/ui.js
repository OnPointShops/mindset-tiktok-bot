// Bausteine der Oberfläche: sichere Texte, Meldungen, Fenster von unten,
// Tasten mit Vibration und Dauerfeuer beim Gedrückthalten.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function haptic(ms = 8) {
  try { if (localStorage.getItem('vxbes.haptic') !== '0') navigator.vibrate?.(ms); } catch { navigator.vibrate?.(ms); }
}

let toastTimer;
export function toast(msg, kind = 'info', ms = 3200) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.append(el); }
  el.className = `toast show ${kind}`;
  el.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

/** Fenster, das von unten hochfährt. Gibt das Inhaltselement und close() zurück. */
export function sheet(html, { title = '', onClose, wide = false } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="sheet-grip" aria-hidden="true"></div>
    ${title ? `<div class="sheet-head"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Schließen">✕</button></div>` : ''}
    <div class="sheet-body">${html}</div></div>`;
  document.body.append(wrap);
  requestAnimationFrame(() => wrap.classList.add('open'));
  const close = () => {
    wrap.classList.remove('open');
    setTimeout(() => wrap.remove(), 220);
    document.removeEventListener('keydown', onKey);
    onClose?.();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
  const first = wrap.querySelector('input, select, button:not([data-close])');
  setTimeout(() => first?.focus({ preventScroll: true }), 250);
  return { el: wrap.querySelector('.sheet-body'), close, root: wrap };
}

export function confirmSheet(text, { yes = 'Ja', no = 'Abbrechen', danger = false } = {}) {
  return new Promise((resolve) => {
    let answered = false;
    const s = sheet(`<p class="lead">${esc(text)}</p><div class="row gap end"><button class="btn ghost" data-no>${esc(no)}</button><button class="btn ${danger ? 'danger' : 'gold'}" data-yes>${esc(yes)}</button></div>`, {
      onClose: () => { if (!answered) resolve(false); },
    });
    s.el.querySelector('[data-yes]').onclick = () => { answered = true; s.close(); resolve(true); };
    s.el.querySelector('[data-no]').onclick = () => { answered = true; s.close(); resolve(false); };
  });
}

/**
 * Taste mit Rückmeldung. Bei hold=true wiederholt sie beim Gedrückthalten
 * (Lautstärke, Pfeile) – wie eine echte Fernbedienung.
 */
export function pressable(el, fn, { hold = false, delay = 420, every = 130 } = {}) {
  let t1, t2, fired;
  const stop = () => { clearTimeout(t1); clearInterval(t2); el.classList.remove('down'); };
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
    el.classList.add('down');
    haptic();
    fired = true;
    fn();
    if (hold) t1 = setTimeout(() => { t2 = setInterval(() => { haptic(4); fn(); }, every); }, delay);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, stop);
  // Tastatur und Screenreader: Enter/Leertaste lösen click aus
  el.addEventListener('click', (e) => { if (fired) { fired = false; return; } e.preventDefault(); fn(); });
}

export function formData(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') out[el.name] = el.checked;
    else if (el.value !== '') out[el.name] = el.value;
  }
  return out;
}

export function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spin" aria-hidden="true"></span>${esc(label || 'Moment …')}`; }
  else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
}
