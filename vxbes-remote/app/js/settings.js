// "Mehr": Lizenz, freigegebene Handys, weitere Handys koppeln, Hilfe.
import { hub } from './api.js';
import { state, reload } from './app.js';
import { $, $$, esc, toast, busy, confirmSheet } from './ui.js';
import { icon } from './icons.js';

// Wird beim Verkaufsstart auf den echten Zahlungslink gesetzt.
const BUY_URL = 'https://vxbes.de/#preise';
const SUPPORT_URL = 'https://vxbes.de/support.html';

export function renderSettings(main, opts = {}) {
  const info = state.info || {};
  const pro = info.plan === 'pro';
  let haptics = true;
  try { haptics = localStorage.getItem('vxbes.haptic') !== '0'; } catch { /* egal */ }
  main.innerHTML = `<div class="page-head"><h1>Mehr</h1></div>
    <section class="panel" id="license">
      <h2 class="panel-title">${icon('star')} ${pro ? 'VXBES Pro aktiv' : 'Gratis-Version'}</h2>
      ${pro ? '<p class="muted small">Unbegrenzt Geräte und Szenen. Danke!</p>' : `<p class="muted small">Bis zu ${info.limits?.devices} Geräte und ${info.limits?.scenes} Szene. Pro: unbegrenzt, einmal zahlen, kein Abo.</p>`}
      <form id="licForm" class="row gap wrap">
        <input name="key" placeholder="VXBES-…" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Lizenzschlüssel" ${pro ? 'hidden' : ''}>
        ${pro ? '<button type="button" class="btn ghost small" id="licRemove">Lizenz entfernen</button>' : `<button class="btn gold small" type="submit">Freischalten</button><a class="btn ghost small" href="${BUY_URL}" target="_blank" rel="noopener">Pro kaufen</a>`}
      </form>
    </section>
    <section class="panel">
      <h2 class="panel-title">${icon('lock')} Handys mit Zugriff</h2>
      <div id="clients" class="list"><p class="muted small">Lade …</p></div>
      <div class="row gap wrap"><button class="btn ghost small" id="showPin">Weiteres Handy koppeln</button><button class="btn ghost small" id="newPin">Neue PIN</button></div>
      <p class="big-pin" id="pinOut" hidden></p>
    </section>
    <section class="panel">
      <h2 class="panel-title">${icon('hand')} Bedienung</h2>
      <label class="check"><input type="checkbox" id="hapt" ${haptics ? 'checked' : ''}> Vibration bei Tastendruck</label>
      <p class="tiny muted">Tipp: In Safari „Teilen → Zum Home-Bildschirm“, in Chrome „⋮ → Zum Startbildschirm hinzufügen“. Dann startet VXBES wie eine App.</p>
    </section>
    <section class="panel">
      <h2 class="panel-title">${icon('info')} Hilfe</h2>
      <p class="small">Einrichtung je Gerät, Fehlerbehebung, Fragen: <a href="${SUPPORT_URL}" target="_blank" rel="noopener">Support-Seite</a></p>
      <p class="tiny muted">${esc(info.name || 'VXBES Hub')} ${esc(info.version || '')} · Alle Daten bleiben in deinem Heimnetz. Keine Cloud, kein Konto, keine Tracker.</p>
      <button class="btn ghost small" id="logout">Dieses Handy abmelden</button>
    </section>`;

  $('#licForm', main).onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('[type=submit]');
    busy(btn, true, 'Prüfe …');
    try { await hub.setLicense(e.target.key.value.trim()); await reload(['info']); toast('VXBES Pro freigeschaltet', 'ok'); renderSettings(main); } catch (err) { toast(err.message, 'error'); busy(btn, false); }
  };
  $('#licRemove', main)?.addEventListener('click', async () => {
    if (!(await confirmSheet('Lizenz von diesem Hub entfernen? Bestehende Geräte bleiben, neue nur bis zur Gratis-Grenze.', { yes: 'Entfernen', danger: true }))) return;
    await hub.setLicense(''); await reload(['info']); renderSettings(main);
  });
  const loadClients = async () => {
    try {
      const list = await hub.clients();
      $('#clients', main).innerHTML = list.map((c) => `<div class="list-item"><span class="li-text"><b>${esc(c.name)}</b><span class="muted tiny">seit ${new Date(c.created).toLocaleDateString('de-DE')}</span></span>
        <button class="icon-btn" data-rm="${esc(c.id)}" aria-label="Zugriff entziehen">${icon('trash')}</button></div>`).join('');
      $$('[data-rm]', main).forEach((b) => { b.onclick = async () => { if (await confirmSheet('Diesem Handy den Zugriff entziehen?', { yes: 'Entziehen', danger: true })) { await hub.removeClient(b.dataset.rm); loadClients(); } }; });
    } catch (e) { $('#clients', main).innerHTML = `<p class="muted small">${esc(e.message)}</p>`; }
  };
  loadClients();
  const showPin = (pin) => { const o = $('#pinOut', main); o.hidden = false; o.textContent = `${pin.slice(0, 3)} ${pin.slice(3)}`; };
  $('#showPin', main).onclick = async () => { const { pin } = await hub.pin(); showPin(pin); toast('Am anderen Handy die Hub-Adresse öffnen und diese PIN eingeben', 'info', 6000); };
  $('#newPin', main).onclick = async () => { const { pin } = await hub.newPin(); showPin(pin); toast('Neue PIN gilt ab sofort'); };
  $('#hapt', main).onchange = (e) => { try { localStorage.setItem('vxbes.haptic', e.target.checked ? '1' : '0'); } catch { /* egal */ } };
  $('#logout', main).onclick = async () => { if (await confirmSheet('Dieses Handy abmelden? Zum Wiederkommen brauchst du die PIN.', { yes: 'Abmelden' })) { hub.logout(); location.reload(); } };
  if (opts.focus === 'license') setTimeout(() => $('#licForm input', main)?.focus(), 100);
}
