#!/usr/bin/env node
// Ende-zu-Ende-Test: echte App im Browser (Chromium, Handygröße) gegen die
// Demo-Wohnung. Prüft, dass ein Tipp am Bildschirm beim simulierten Gerät ankommt,
// und speichert Screenshots für Website und Prüfung.
//
//   node test/e2e/run.js [--shots]     (--shots: Screenshots in hoher Auflösung)

import { createRequire } from 'node:module';
// Playwright ist auf Test-Rechnern global installiert, nicht Teil des Produkts.
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { startDemo } from '../mocks/demo-home.js';

const OUT = new URL('./out/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const HI = process.argv.includes('--shots');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const demo = await startDemo({ hubPort: 8787, viewPort: 8790, auth: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: HI ? 3 : 1, isMobile: true, hasTouch: true, locale: 'de-DE' });
const page = await ctx.newPage();
page.setDefaultTimeout(6000);
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
const results = [];
async function step(name, fn) {
  try { await fn(); results.push(['✔', name]); } catch (e) { results.push(['✖', name, e.message.split('\n')[0]]); }
}
const shot = (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) });
const noOverflow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'horizontale Überbreite');

try {
  await page.goto('http://localhost:8787/');
  await step('PIN-Seite erscheint', async () => { await page.waitForSelector('#pin', { timeout: 5000 }); await shot('01-pin'); });
  await step('falsche PIN wird abgelehnt', async () => {
    await page.fill('#pin', '000000');
    await page.waitForSelector('.toast.show.error', { timeout: 3000 });
  });
  await step('richtige PIN schaltet frei', async () => {
    await page.fill('#pin', demo.hub.store.pin);
    await page.waitForSelector('.tabbar', { timeout: 5000 });
  });
  await step('Fernbedienung LG: Steuerkreuz kommt am TV an', async () => {
    await page.click('.chip:has-text("LG OLED")');
    await page.waitForSelector('#dpad');
    await page.click('.d-right');
    await page.click('.d-ok');
    await sleep(150);
    assert.equal(demo.mocks.lg.state.lastButton, 'ENTER');
    await noOverflow();
    await shot('02-remote-lg');
  });
  await step('LG Lautstärke + per Taste', async () => {
    const v = demo.mocks.lg.state.volume;
    await page.click('[data-key="vol_up"]');
    await sleep(200);
    assert.equal(demo.mocks.lg.state.volume, v + 1);
  });
  await step('LG Eingänge laden und HDMI 3 wählen', async () => {
    await page.click('#loadInputs');
    await page.click('[data-input="HDMI_3"]');
    await sleep(200);
    assert.equal(demo.mocks.lg.state.input, 'HDMI_3');
  });
  await step('LG Text senden', async () => {
    await page.click('#kbd');
    await page.fill('#kbText', 'Dune');
    await page.click('#kbForm [type=submit]');
    await sleep(250);
    assert.ok(demo.mocks.lg.state.text.includes('Dune'));
    await page.keyboard.press('Escape');
    await sleep(250);
  });
  await step('LG Touchpad: Zeiger bewegt sich', async () => {
    await page.click('[data-mode="pointer"]');
    const box = await page.locator('#pad').boundingBox();
    await page.mouse.move(box.x + 100, box.y + 100);
    await page.mouse.down();
    await page.mouse.move(box.x + 180, box.y + 140, { steps: 6 });
    await page.mouse.up();
    await sleep(200);
    assert.ok(demo.mocks.lg.state.pointer.x > 0, 'Zeiger nicht bewegt');
    await shot('03-touchpad');
    await page.click('[data-mode="dpad"]');
  });
  await step('Fire TV: Taste, App-Start, Lautstärke geht an den LG', async () => {
    demo.mocks.lg.set({ input: 'HDMI_2' });
    await page.click('.chip:has-text("Fire TV")');
    await page.waitForSelector('.app-tile');
    await page.click('.d-down');
    await sleep(150);
    assert.equal(demo.mocks.fire.state.lastKey, 'down');
    const v = demo.mocks.lg.state.volume;
    await page.click('[data-key="vol_down"]');
    await sleep(200);
    assert.equal(demo.mocks.lg.state.volume, v - 1, 'Weiterleitung');
    await page.locator('.app-tile', { hasText: 'Netflix' }).first().click();
    await sleep(300);
    assert.equal(demo.mocks.fire.state.app, 'com.netflix.ninja');
    await noOverflow();
    await shot('04-remote-fire');
  });
  await step('Fire TV Wisch-Modus: Wischen nach rechts = Pfeil rechts', async () => {
    await page.click('[data-mode="swipe"]');
    const box = await page.locator('#pad').boundingBox();
    await page.mouse.move(box.x + 60, box.y + 150);
    await page.mouse.down();
    await page.mouse.move(box.x + 250, box.y + 155, { steps: 5 });
    await page.mouse.up();
    await sleep(200);
    assert.equal(demo.mocks.fire.state.lastKey, 'right');
    await page.click('[data-mode="dpad"]');
  });
  await step('Beamer: Einschalten über Power', async () => {
    await page.click('.chip:has-text("Epson")');
    await page.click('#rPower');
    await sleep(300);
    assert.equal(demo.mocks.beamer.state.power, 1);
    await shot('05-remote-beamer');
  });
  await step('PlayStation-Karte zeigt Status', async () => {
    await page.click('.chip:has-text("PlayStation")');
    await page.waitForSelector('.console-card');
  });
  await step('Licht: Hue-Lampen sichtbar, Farbe setzen', async () => {
    await page.click('.tabbar [data-view="lights"]');
    await page.waitForSelector('.lamp-name:has-text("TV Lightstrip")');
    const row = page.locator('.lamp', { hasText: 'TV Lightstrip' });
    await row.locator('.color-open').click();
    await page.click('.palette [data-c="#ff2e88"]');
    await sleep(300);
    assert.equal(demo.mocks.hue.state.lights[2].state.on, true);
    await noOverflow();
    await shot('06-lights');
  });
  await step('Szenen: "Fire TV schauen" schaltet alles richtig', async () => {
    demo.mocks.lg.set({ input: 'HDMI_1' });
    demo.mocks.fire.set({ power: 'standby' });
    await page.click('.tabbar [data-view="scenes"]');
    await page.waitForSelector('.scene-card');
    await shot('07-scenes');
    await page.click('[data-run]:has-text("Fire TV schauen")');
    await page.waitForSelector('.toast.show', { timeout: 8000 });
    assert.equal(demo.mocks.lg.state.input, 'HDMI_2');
    assert.equal(demo.mocks.fire.state.power, 'on');
  });
  await step('Szene neu anlegen mit Editor', async () => {
    await page.click('#newScene');
    await page.fill('#scForm [name=name]', 'Nur Ton');
    await page.click('#addStep');
    await page.selectOption('#spForm [name=device]', { label: 'LG OLED Wohnzimmer' });
    await page.selectOption('#spForm [name=cmd]', 'screen_off');
    await page.click('#spForm [type=submit]');
    await sleep(300);
    await page.click('#scForm [type=submit]');
    await page.waitForSelector('.scene-run:has-text("Nur Ton")', { timeout: 4000 });
  });
  await step('Geräteliste + Hinzufügen-Dialog mit Gerätearten', async () => {
    await page.click('.tabbar [data-view="devices"]');
    await page.waitForSelector('.list-item');
    await shot('08-devices');
    await page.click('#addBtn');
    await page.waitForSelector('.type-tile');
    assert.ok((await page.locator('.type-tile').count()) >= 16);
    await shot('09-add');
    await page.locator('.type-tile', { hasText: 'LG Fernseher' }).click();
    await page.waitForSelector('#addForm');
    await shot('10-add-lg');
    await page.keyboard.press('Escape');
    await sleep(300);
  });
  await step('Einstellungen: Pro aktiv, Handy gelistet', async () => {
    await page.click('.tabbar [data-view="settings"]');
    await page.waitForSelector('#clients .list-item');
    assert.ok(await page.locator('text=VXBES Pro aktiv').count());
    await shot('11-settings');
  });
  await step('Abmelden zeigt wieder die PIN', async () => {
    await page.click('#logout');
    await page.click('[data-yes]');
    await page.waitForSelector('#pin', { timeout: 5000 });
  });
} finally {
  // 401 kommt absichtlich vom Test mit falscher PIN
  const bad = errors.filter((e) => !/favicon|401/.test(e));
  if (bad.length) results.push(['✖', 'Konsolenfehler', bad.slice(0, 5).join(' | ')]);
  else results.push(['✔', 'keine Konsolenfehler']);
  for (const r of results) console.log(r.join(' '));
  await browser.close();
  await demo.stop();
  const failed = results.filter((r) => r[0] === '✖').length;
  console.log(`\n${results.length - failed} grün, ${failed} rot. Screenshots: ${OUT}`);
  process.exit(failed ? 1 : 0);
}
