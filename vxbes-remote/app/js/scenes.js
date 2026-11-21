// Szenen: mehrere Geräte mit einem Tipp. Schritte laufen nacheinander;
// fällt ein Gerät aus, laufen die anderen trotzdem weiter.
import { hub } from './api.js';
import { state, onState, device } from './app.js';
import { $, $$, esc, toast, sheet, haptic, busy, confirmSheet } from './ui.js';
import { icon, SCENE_ICONS } from './icons.js';
import { upsell } from './devices.js';

const KEY_CHOICES = [['home', 'Home'], ['back', 'Zurück'], ['ok', 'OK'], ['play_pause', 'Play/Pause'], ['mute', 'Stumm'], ['menu', 'Menü']];

function actionsFor(d) {
  const c = new Set(d.capabilities);
  const a = [];
  if (c.has('power')) a.push(['power_on', 'Einschalten'], ['power_off', 'Ausschalten']);
  if (c.has('inputs')) a.push(['set_input', 'Eingang wählen']);
  if (c.has('apps')) a.push(['launch_app', 'App starten']);
  if (c.has('volume')) a.push(['volume_set', 'Lautstärke setzen']);
  if (c.has('dpad') || c.has('media')) a.push(['key', 'Taste drücken']);
  if (c.has('light')) a.push(['light_set', 'Licht einstellen']);
  if (d.type === 'lg-webos') a.push(['toast', 'Nachricht am TV'], ['screen_off', 'Nur Ton (Bild aus)']);
  if (c.has('projector')) a.push(['av_mute', 'Bild stumm']);
  return a;
}

function describe(st) {
  if (!st.device) return `Warten ${(st.wait / 1000).toFixed(1).replace('.0', '')} s`;
  const d = device(st.device);
  const name = d ? d.name : 'Gerät fehlt';
  const lbl = d ? (actionsFor(d).find(([k]) => k === st.cmd)?.[1] || st.cmd) : st.cmd;
  const a = st.args || {};
  const extra = a.label || a.id || a.key || (a.level != null ? a.level : '') || (a.brightness != null ? `${a.brightness} %` : '') || a.message || '';
  return `${name}: ${lbl}${extra ? ` – ${extra}` : ''}${st.wait ? ` · dann ${st.wait / 1000} s warten` : ''}`;
}

export function renderScenes(main) {
  const paint = () => {
    const limit = state.info?.limits?.scenes;
    main.innerHTML = `<div class="page-head"><h1>Szenen</h1><button class="btn gold small" id="newScene">${icon('plus')} Neu</button></div>
      ${limit ? `<p class="tiny muted">${state.scenes.length} von ${limit} Szene (Gratis-Version)</p>` : ''}
      <div class="scene-grid">${state.scenes.map((s) => `<div class="scene-card" data-id="${s.id}">
          <button class="scene-run" data-run="${s.id}" aria-label="${esc(s.name)} starten">${icon(s.icon || 'spark', 'big')}<b>${esc(s.name)}</b><span class="muted tiny">${s.steps.length} Schritte</span></button>
          <button class="icon-btn scene-edit" data-edit="${s.id}" aria-label="${esc(s.name)} bearbeiten">${icon('edit')}</button>
        </div>`).join('')}</div>
      ${state.scenes.length ? '' : `<section class="empty small">${icon('spark', 'huge')}<p class="muted">Eine Szene schaltet mehrere Geräte mit einem Tipp. Zum Beispiel „Fire TV schauen“: Fernseher an, HDMI-Eingang, Fire TV wecken, Licht dimmen.</p>
        <div class="templates">${templates().map((t, i) => `<button class="btn ghost" data-tpl="${i}">${icon(t.icon)} ${esc(t.name)}</button>`).join('')}</div></section>`}`;
    $('#newScene', main).onclick = () => editor({ name: '', icon: 'film', steps: [] });
    $$('[data-tpl]', main).forEach((b) => { b.onclick = () => editor(templates()[b.dataset.tpl]); });
    $$('[data-edit]', main).forEach((b) => { b.onclick = () => editor(structuredClone(state.scenes.find((s) => s.id === b.dataset.edit))); });
    $$('[data-run]', main).forEach((b) => {
      b.onclick = async () => {
        haptic(15);
        const card = b.closest('.scene-card');
        card.classList.add('running');
        try {
          const r = await hub.runScene(b.dataset.run);
          const bad = r.results.filter((x) => !x.ok);
          toast(bad.length ? `Fertig, aber ${bad.length} Schritt(e) gingen nicht: ${bad[0].error}` : 'Szene fertig', bad.length ? 'error' : 'ok', bad.length ? 6000 : 2500);
        } catch (e) { toast(e.message, 'error'); } finally { card.classList.remove('running'); }
      };
    });
  };
  paint();
  return onState((ev) => {
    if (ev.type === 'reload') paint();
    if (ev.type === 'scene' && ev.state === 'step') {
      const card = $(`.scene-card[data-id="${ev.sceneId}"]`, main);
      if (card) card.style.setProperty('--p', (ev.step + 1) / (state.scenes.find((s) => s.id === ev.sceneId)?.steps.filter((x) => x.device).length || 1));
    }
  });
}

/** Vorlagen aus den vorhandenen Geräten – so passt "Fire TV schauen" sofort zu Kais LG + Fire TV. */
function templates() {
  const tv = state.devices.find((d) => d.category === 'tv' && d.capabilities.includes('inputs'));
  const stick = state.devices.find((d) => d.category === 'streamer');
  const lights = state.devices.filter((d) => d.category === 'light');
  const all = state.devices.filter((d) => d.capabilities.includes('power') && d.category !== 'console');
  const t = [];
  if (tv && stick) {
    t.push({ name: `${stick.name} schauen`, icon: 'stick', steps: [
      { device: tv.id, cmd: 'power_on', args: {}, wait: 0 },
      { device: tv.id, cmd: 'set_input', args: { id: 'HDMI_2', label: 'HDMI 2' }, wait: 0 },
      { device: stick.id, cmd: 'power_on', args: {}, wait: 0 },
      { device: stick.id, cmd: 'key', args: { key: 'home' }, wait: 0 },
      ...lights.map((l) => ({ device: l.id, cmd: 'light_set', args: { brightness: 20, ct: 2700 }, wait: 0 })),
    ] });
  }
  if (tv || stick) {
    t.push({ name: 'Filmabend', icon: 'film', steps: [
      ...(tv ? [{ device: tv.id, cmd: 'power_on', args: {}, wait: 0 }] : []),
      ...(tv && stick ? [{ device: tv.id, cmd: 'set_input', args: { id: 'HDMI_2', label: 'HDMI 2' }, wait: 0 }] : []),
      ...(stick ? [{ device: stick.id, cmd: 'power_on', args: {}, wait: 0 }, { device: stick.id, cmd: 'launch_app', args: { id: 'com.netflix.ninja', label: 'Netflix' }, wait: 0 }] : []),
      ...lights.map((l) => ({ device: l.id, cmd: 'light_set', args: { brightness: 10, color: '#b04dff' }, wait: 0 })),
    ] });
  }
  if (all.length) t.push({ name: 'Alles aus', icon: 'moon', steps: all.map((d) => ({ device: d.id, cmd: 'power_off', args: {}, wait: 0 })) });
  return t;
}

function editor(scene) {
  const steps = (scene.steps || []).map((x) => ({ ...x }));
  const s = sheet(`<form id="scForm" class="stack">
      <label>Name<input name="name" value="${esc(scene.name)}" maxlength="40" required placeholder="z. B. Fire TV schauen"></label>
      <div class="icon-pick" role="radiogroup" aria-label="Symbol">${SCENE_ICONS.map((i) => `<button type="button" class="icon-opt ${scene.icon === i ? 'active' : ''}" data-icon="${i}" aria-label="${i}">${icon(i)}</button>`).join('')}</div>
      <h3 class="group-title">Schritte</h3>
      <ol class="steps" id="steps"></ol>
      <div class="row gap"><button type="button" class="btn ghost small" id="addStep">${icon('plus')} Schritt</button><button type="button" class="btn ghost small" id="addWait">Warten</button></div>
      <div class="row gap end">${scene.id ? `<button type="button" class="btn danger ghost" id="delScene">${icon('trash')}</button>` : ''}<button class="btn gold" type="submit">Speichern</button></div>
    </form>`, { title: scene.id ? 'Szene bearbeiten' : 'Neue Szene', wide: true });
  let ic = scene.icon || 'film';
  $$('.icon-opt', s.el).forEach((b) => { b.onclick = () => { ic = b.dataset.icon; $$('.icon-opt', s.el).forEach((x) => x.classList.toggle('active', x === b)); }; });
  const list = $('#steps', s.el);
  const draw = () => {
    list.innerHTML = steps.map((st, i) => `<li class="step"><span>${esc(describe(st))}</span>
      <span class="step-btns"><button type="button" class="icon-btn" data-up="${i}" aria-label="nach oben" ${i ? '' : 'disabled'}>${icon('up')}</button>
      <button type="button" class="icon-btn" data-del="${i}" aria-label="Schritt löschen">${icon('x')}</button></span></li>`).join('') || '<li class="muted small">Noch keine Schritte.</li>';
    $$('[data-del]', list).forEach((b) => { b.onclick = () => { steps.splice(b.dataset.del, 1); draw(); }; });
    $$('[data-up]', list).forEach((b) => { b.onclick = () => { const i = Number(b.dataset.up); [steps[i - 1], steps[i]] = [steps[i], steps[i - 1]]; draw(); }; });
  };
  draw();
  $('#addWait', s.el).onclick = () => { steps.push({ wait: 3000 }); draw(); };
  $('#addStep', s.el).onclick = () => stepPicker((st) => { steps.push(st); draw(); });
  $('#scForm', s.el).onsubmit = async (e) => {
    e.preventDefault();
    try {
      await hub.saveScene({ id: scene.id, name: e.target.name.value, icon: ic, steps });
      toast('Szene gespeichert', 'ok');
      s.close();
    } catch (err) {
      if (err.code === 'limit') { s.close(); upsell(err.message); } else toast(err.message, 'error');
    }
  };
  $('#delScene', s.el)?.addEventListener('click', async () => {
    if (!(await confirmSheet(`Szene „${scene.name}“ löschen?`, { yes: 'Löschen', danger: true }))) return;
    try { await hub.removeScene(scene.id); s.close(); toast('Gelöscht'); } catch (err) { toast(err.message, 'error'); }
  });
}

function stepPicker(done) {
  const devs = state.devices.filter((d) => actionsFor(d).length);
  const s = sheet(`<form id="spForm" class="stack">
      <label>Gerät<select name="device">${devs.map((d) => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select></label>
      <label>Aktion<select name="cmd"></select></label>
      <div id="argBox" class="stack"></div>
      <label>Danach warten (Sekunden)<input name="wait" type="number" min="0" max="60" step="0.5" value="0"></label>
      <button class="btn gold block" type="submit">Übernehmen</button></form>`, { title: 'Schritt hinzufügen' });
  const f = $('#spForm', s.el);
  const argBox = $('#argBox', s.el);
  const fillCmds = () => {
    const d = device(f.device.value);
    f.cmd.innerHTML = actionsFor(d).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('');
    fillArgs();
  };
  const fillArgs = async () => {
    const d = device(f.device.value);
    const cmd = f.cmd.value;
    argBox.innerHTML = '';
    if (cmd === 'key') argBox.innerHTML = `<label>Taste<select name="key">${KEY_CHOICES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>`;
    if (cmd === 'volume_set') argBox.innerHTML = '<label>Lautstärke<input name="level" type="number" min="0" max="100" value="15"></label>';
    if (cmd === 'toast') argBox.innerHTML = '<label>Nachricht<input name="message" maxlength="60" value="Viel Spaß!"></label>';
    if (cmd === 'av_mute') argBox.innerHTML = '<input type="hidden" name="on" value="true">';
    if (cmd === 'light_set') {
      argBox.innerHTML = `<label>Helligkeit (%)<input name="brightness" type="number" min="0" max="100" value="30"></label>
        <label>Farbe<input name="color" type="color" value="#e8b64c"></label><label class="check"><input type="checkbox" name="useColor"> Farbe setzen (sonst warmweiß)</label>
        <label class="check"><input type="checkbox" name="off"> Stattdessen ausschalten</label><div id="targetBox"></div>`;
      if (['hue', 'homeassistant'].includes(d.type)) {
        try {
          const r = await hub.cmd(d.id, d.type === 'hue' ? 'list_lights' : 'list_entities');
          const opts = (r.lights || r.entities || []).filter((l) => d.type === 'hue' || l.domain === 'light' || l.domain === 'switch');
          $('#targetBox', argBox).innerHTML = `<label>Lampe<select name="target">${d.type === 'hue' ? '<option value="">Alle Lampen</option>' : ''}${opts.map((l) => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('')}</select></label>`;
        } catch (e) { toast(e.message, 'error'); }
      }
    }
    if (cmd === 'set_input' || cmd === 'launch_app') {
      argBox.innerHTML = '<p class="muted small">Lade Liste vom Gerät …</p>';
      try {
        const r = await hub.cmd(d.id, cmd === 'set_input' ? 'list_inputs' : 'list_apps');
        const items = r.inputs || r.apps || [];
        argBox.innerHTML = `<label>${cmd === 'set_input' ? 'Eingang' : 'App'}<select name="id">${items.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label>`;
      } catch (e) {
        argBox.innerHTML = `<label>${cmd === 'set_input' ? 'Eingang (z. B. HDMI_2)' : 'App-Kennung'}<input name="id" required></label><p class="tiny muted">Gerät gerade nicht erreichbar – Kennung von Hand eintragen.</p>`;
      }
    }
  };
  f.device.onchange = fillCmds;
  f.cmd.onchange = fillArgs;
  fillCmds();
  f.onsubmit = (e) => {
    e.preventDefault();
    const args = {};
    const g = (n) => f.elements[n];
    if (g('key')) args.key = g('key').value;
    if (g('level')) args.level = Number(g('level').value);
    if (g('message')) args.message = g('message').value;
    if (g('on')) args.on = true;
    if (g('id')) { args.id = g('id').value; const o = g('id').selectedOptions?.[0]; if (o) args.label = o.textContent; }
    if (f.cmd.value === 'light_set') {
      if (g('off').checked) args.on = false;
      else { args.brightness = Number(g('brightness').value); if (g('useColor').checked) args.color = g('color').value; else args.ct = 2700; }
      if (g('target')?.value) args.target = g('target').value;
    }
    done({ device: f.device.value, cmd: f.cmd.value, args, wait: Math.round(Number(f.wait.value || 0) * 1000) });
    s.close();
  };
}
