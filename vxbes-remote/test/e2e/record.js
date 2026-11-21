#!/usr/bin/env node
// Nimmt die Website-Videos und Screenshots auf: links die echte App, rechts das
// simulierte Wohnzimmer. Alles, was man sieht, passiert wirklich über den Hub –
// nur die Geräte sind Simulatoren (so auch auf der Website gekennzeichnet).
//
//   node test/e2e/record.js     → website/media/demo-remote.mp4, demo-scene.mp4, screen-*.png

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { startDemo } from '../mocks/demo-home.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const MEDIA = new URL('../../website/media/', import.meta.url).pathname;
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'vxbes-rec-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(MEDIA, { recursive: true });

// Bühne: Handy + Wohnzimmer nebeneinander, im VXBES-Look
const STAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
  body{margin:0;width:1280px;height:720px;background:radial-gradient(80% 70% at 30% 20%,rgba(232,182,76,.14),transparent 60%),#07070a;font-family:system-ui,sans-serif;color:#f4f1ea;overflow:hidden}
  .phone{position:absolute;left:70px;top:36px;width:312px;height:648px;border-radius:44px;padding:10px;background:#0b0b10;border:2px solid #2a2a38;box-shadow:0 0 60px rgba(232,182,76,.18),0 30px 60px rgba(0,0,0,.6)}
  .phone iframe{width:390px;height:810px;border:0;border-radius:36px;transform:scale(.7487);transform-origin:0 0;background:#07070a}
  .room{position:absolute;left:440px;top:120px;width:800px;height:450px;border-radius:18px;overflow:hidden;border:1px solid #2a2a38;box-shadow:0 30px 60px rgba(0,0,0,.6)}
  .room iframe{width:1280px;height:720px;border:0;transform:scale(.625);transform-origin:0 0}
  .cap{position:absolute;left:440px;top:52px;font-size:26px;font-weight:700;letter-spacing:-.01em}
  .cap span{background:linear-gradient(135deg,#f7d98a,#e8b64c 45%,#a8791f);-webkit-background-clip:text;color:transparent}
  .sub{position:absolute;left:440px;top:592px;font-size:15px;color:#9a97a6}
  .badge{position:absolute;right:40px;bottom:28px;font-size:12px;color:#6a6776}
</style></head><body>
  <div class="phone"><iframe id="app" src="http://localhost:8787/"></iframe></div>
  <div class="cap" id="cap"><span>VXBES</span> Remote</div>
  <div class="room"><iframe src="http://localhost:8790/"></iframe></div>
  <div class="sub" id="sub">Eine Fernbedienung. Alles im Haus.</div>
  <div class="badge">Demo mit Geräte-Simulator aufgenommen</div>
</body></html>`;

// Sichtbarer Finger-Tipp in der App, damit man im Video sieht, was gedrückt wird
const TAP = `addEventListener('pointerdown', (e) => {
  if (location.port !== '8787') return;
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;z-index:9999;pointer-events:none;width:46px;height:46px;border-radius:50%;left:' + (e.clientX - 23) + 'px;top:' + (e.clientY - 23) + 'px;background:rgba(46,242,255,.35);border:2px solid rgba(46,242,255,.9);transition:transform .45s,opacity .45s';
  document.documentElement.appendChild(d);
  requestAnimationFrame(() => { d.style.transform = 'scale(1.8)'; d.style.opacity = '0'; });
  setTimeout(() => d.remove(), 500);
}, true);`;

const stageServer = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(STAGE); });
await new Promise((r) => stageServer.listen(8795, '127.0.0.1', r));
const demo = await startDemo({ auth: false });
const browser = await chromium.launch();

async function record(name, script) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: TMP, size: { width: 1280, height: 720 } }, hasTouch: false });
  await ctx.addInitScript(TAP);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  await page.goto('http://127.0.0.1:8795/');
  const app = page.frameLocator('#app');
  await app.locator('.tabbar').waitFor();
  await sleep(1200);
  const caption = (t) => page.evaluate((x) => { document.getElementById('sub').textContent = x; }, t);
  await script({ page, app, caption });
  await sleep(800);
  const video = page.video();
  await ctx.close();
  const webm = await video.path();
  const mp4 = path.join(MEDIA, `${name}.mp4`);
  // H.264 + faststart: spielt in jedem Browser und startet sofort
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '26', '-movflags', '+faststart', '-an', mp4]);
  console.log('Video:', mp4, `${Math.round(fs.statSync(mp4).size / 1024)} KB`);
}

const tap = async (loc, wait = 450) => { await loc.click(); await sleep(wait); };

await record('demo-remote', async ({ app, caption }) => {
  await caption('LG-Fernseher: Lautstärke direkt vom Handy');
  await tap(app.locator('.tabbar [data-view="remote"]'));
  await tap(app.locator('.chip', { hasText: 'LG OLED' }), 700);
  for (let i = 0; i < 3; i++) await tap(app.locator('[data-key="vol_up"]'), 300);
  await sleep(600);
  await caption('Fire TV am selben TV: Steuerkreuz, Wischen, Apps');
  await tap(app.locator('.chip', { hasText: 'Fire TV' }), 900);
  await tap(app.locator('[data-key="home"]'), 600);
  for (let i = 0; i < 3; i++) await tap(app.locator('.d-right'), 450);
  await tap(app.locator('.d-down'), 450);
  await tap(app.locator('.d-left'), 600);
  await caption('Text am Handy tippen statt Buchstaben suchen');
  await tap(app.locator('[data-key="home"]'), 500);
  await tap(app.locator('#kbd'), 600);
  await app.locator('#kbText').pressSequentially('Stranger Things', { delay: 70 });
  await tap(app.locator('#kbForm [type=submit]'), 1400);
  await app.locator('[data-close]').click();
  await sleep(500);
  await caption('Lautstärke-Weiterleitung: Fire-TV-Tasten regeln den LG');
  for (let i = 0; i < 2; i++) await tap(app.locator('[data-key="vol_down"]'), 350);
  await sleep(500);
  await caption('Ein Tipp – Netflix startet');
  await app.locator('#apps').scrollIntoViewIfNeeded();
  await sleep(400);
  await tap(app.locator('.app-tile', { hasText: 'Netflix' }).first(), 1800);
});

await record('demo-scene', async ({ app, caption, page }) => {
  // Ausgangslage: alles aus
  demo.mocks.lg.set({ power: 'off', input: 'HDMI_1' });
  demo.mocks.fire.set({ power: 'standby', app: 'com.amazon.tv.launcher', text: '' });
  for (const l of Object.values(demo.mocks.hue.state.lights)) l.state.on = false;
  demo.mocks.hue.set({});
  demo.mocks.wiz.set({ state: false });
  await caption('Szenen: mehrere Geräte mit einem Tipp');
  await tap(app.locator('.tabbar [data-view="scenes"]'), 1200);
  await caption('„Fire TV schauen“: TV an · HDMI 2 · Fire TV wach · Licht gedimmt');
  await tap(app.locator('[data-run]', { hasText: 'Fire TV schauen' }), 3200);
  await caption('„Gaming“: PlayStation an · HDMI 3 · Licht auf Neon');
  await tap(app.locator('[data-run]', { hasText: 'Gaming' }), 3200);
  await caption('„Filmabend“: Netflix · Licht violett · Stehlampe aus');
  await tap(app.locator('[data-run]', { hasText: 'Filmabend' }), 3200);
  await caption('Licht einzeln: Farbe, Helligkeit, Weißton');
  await tap(app.locator('.tabbar [data-view="lights"]'), 900);
  const row = app.locator('.lamp', { hasText: 'WiZ Stehlampe' });
  await tap(row.locator('.lamp-toggle'), 700);
  const strip = app.locator('.lamp', { hasText: 'TV Lightstrip' });
  await tap(strip.locator('.color-open'), 500);
  await tap(app.locator('.palette [data-c="#2ef2ff"]'), 900);
  await tap(app.locator('.palette [data-c="#ff2e88"]'), 1200);
  await caption('„Alles aus“ – gute Nacht');
  await tap(app.locator('.tabbar [data-view="scenes"]'), 800);
  await tap(app.locator('[data-run]', { hasText: 'Alles aus' }), 2600);
  void page;
});

// Handy-Screenshots für die Galerie (9:19,5, doppelte Auflösung)
{
  demo.mocks.lg.set({ power: 'on', input: 'HDMI_2' });
  demo.mocks.fire.set({ power: 'on' });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 845 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  await p.goto('http://localhost:8787/');
  await p.locator('.tabbar').waitFor();
  const shots = [
    ['screen-remote', async () => { await p.click('.tabbar [data-view="remote"]'); await p.click('.chip:has-text("LG OLED")'); }],
    ['screen-devices', async () => { await p.click('.tabbar [data-view="devices"]'); }],
    ['screen-lights', async () => { await p.click('.tabbar [data-view="lights"]'); await p.locator('.lamp-name:has-text("TV Lightstrip")').waitFor(); }],
    ['screen-scenes', async () => { await p.click('.tabbar [data-view="scenes"]'); }],
  ];
  for (const [n, fn] of shots) {
    await fn();
    await sleep(900);
    await p.screenshot({ path: path.join(MEDIA, `${n}.png`) });
    console.log('Bild:', n);
  }
  await ctx.close();
}

await browser.close();
await demo.stop();
stageServer.close();
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(0);
