/* Ende-zu-Ende-Test: startet die Seite wie auf Cloudflare (wrangler pages dev), ersetzt Stripe und
   Resend durch eine lokale Attrappe und klickt mit einem echten Browser alles durch, was ein Kunde tut.
   Aufruf (Entwickler-Rechner, nicht für Kai):
     WRANGLER=/pfad/zu/node_modules/.bin/wrangler node tests/e2e.mjs
   Braucht: Node 18+, wrangler, playwright (mit Chromium). */
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const SITE = fileURLToPath(new URL("../", import.meta.url));
const WRANGLER = process.env.WRANGLER || "wrangler";
const MOCK = 9911;

/* ---------- Attrappe für Stripe und Resend ---------- */
const empfangen = [];
const mock = createServer((req, res) => {
  let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
    empfangen.push({ url: req.url, body: b });
    if (req.url.startsWith("/v1/checkout/sessions")) { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ url: `http://localhost:${MOCK}/bezahlen` })); }
    if (req.url.startsWith("/emails")) { res.writeHead(200, { "content-type": "application/json" }); return res.end('{"id":"m1"}'); }
    res.writeHead(200, { "content-type": "text/html" }); res.end("<h1>Stripe-Attrappe</h1>");
  });
}).listen(MOCK);

/* ---------- Zwei Kopien der Seite: Kasse "anfrage" und Kasse "stripe" ---------- */
async function kopie(kasse) {
  const d = await mkdtemp(join(tmpdir(), "vxbes-"));
  await cp(SITE, d, { recursive: true, filter: (s) => !s.includes("/tests") && !s.includes("node_modules") });
  const k = JSON.parse(await readFile(join(d, "shop/produkte.json"), "utf8"));
  k.einstellungen.kasse = kasse;
  k.produkte.find((p) => p.id === "trucker-cap").status = "bald"; // Testfall für "noch nicht bestellbar"
  k.einstellungen.gewinnspiel.aktiv = kasse === "anfrage"; // A: Gewinnspiel läuft, B: aus
  k.einstellungen.gewinnspiel.ende = "2099-01-01T00:00:00+01:00";
  await writeFile(join(d, "shop/produkte.json"), JSON.stringify(k));
  return d;
}
async function starte(dir, port) {
  const p = spawn(WRANGLER, ["pages", "dev", dir, "--port", String(port), "--ip", "127.0.0.1",
    "--binding", "RESEND_API_KEY=re_test", "--binding", "MAIL_TO=test@example.org", "--binding", `RESEND_API_BASE=http://localhost:${MOCK}`,
    "--binding", "STRIPE_SECRET_KEY=sk_test_x", "--binding", `STRIPE_API_BASE=http://localhost:${MOCK}`,
    "--binding", "GEWINNSPIEL_EXPORT_KEY=export-test", "--kv", "DATEN", "--persist-to", join(dir, ".zustand")], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" } });
  let log = ""; p.stdout.on("data", (c) => (log += c)); p.stderr.on("data", (c) => (log += c));
  for (let i = 0; i < 120; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}/`); if (r.ok) return p; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  p.kill(); throw new Error("wrangler startet nicht:\n" + log.slice(-2000));
}

const txt = (s) => String(s).replace(/\u00a0/g, " ").trim();
let ok = 0, fail = 0;
async function test(name, fn) {
  try { await fn(); ok++; console.log("  ✓", name); }
  catch (e) { fail++; console.log("  ✗", name, "\n     ", String(e.message).split("\n").slice(0, 4).join("\n      ")); }
}

const dirA = await kopie("anfrage"), dirB = await kopie("stripe");
const A = await starte(dirA, 8788), B = await starte(dirB, 8789);
const urlA = "http://127.0.0.1:8788", urlB = "http://127.0.0.1:8789";
const browser = await chromium.launch();

async function seite(base, pfad, breite = 1280) {
  const ctx = await browser.newContext({ viewport: { width: breite, height: 900 } });
  const page = await ctx.newPage();
  const fehler = [];
  page.on("pageerror", (e) => fehler.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon/.test(m.text())) fehler.push(m.text()); });
  const r = await page.goto(base + pfad, { waitUntil: "networkidle" });
  return { page, ctx, fehler, status: r.status() };
}

try {
  console.log("Seiten laden (Handy 390 px und Desktop 1280 px)");
  const seiten = ["/", "/shop/", "/impressum.html", "/datenschutz.html", "/shop/agb.html", "/shop/widerruf.html", "/shop/versand.html", "/shop/danke.html", "/shop/gewinnspiel.html", "/standortfinder/", "/flaeche-anbieten/", "/standorte/gusterath/", "/standorte/trier-tarforst/", "/wissen/", "/wissen/flaeche-fuer-verkaufsautomat-vermieten/", "/wissen/altersverifikation-am-verkaufsautomaten/", "/wissen/eigentuemer-eines-hauses-herausfinden/", "/wissen/flaeche-vermieten-konz/"];
  for (const s of seiten) for (const w of [390, 1280]) {
    await test(`${s} @${w}: lädt, keine Fehler, kein seitliches Überlaufen`, async () => {
      const { page, ctx, fehler, status } = await seite(urlA, s, w);
      assert.equal(status, 200);
      await page.waitForTimeout(400);
      const ueber = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(ueber <= 0, `${ueber}px zu breit`);
      assert.deepEqual(fehler, []);
      await ctx.close();
    });
  }
  await test("unbekannte Adresse: 404-Seite", async () => {
    const r = await fetch(urlA + "/gibt-es-nicht", { redirect: "manual" });
    assert.equal(r.status, 404); assert.match(await r.text(), /Seite nicht gefunden/);
  });

  console.log("Alte Lovable-Adressen");
  for (const [alt, neu] of [["/standorte", "/#standorte"], ["/standort-vorschlagen", "/flaeche-anbieten/"], ["/problem-melden", "/?tab=stoerung#service"], ["/sorten", "/?tab=sorte#service"], ["/merch.html", "/shop/"], ["/legal/impressum", "/impressum"], ["/businessplan", "/"]]) {
    await test(`${alt} → ${neu}`, async () => {
      const r = await fetch(urlA + alt, { redirect: "manual" });
      assert.equal(r.status, 301); assert.ok((r.headers.get("location") || "").endsWith(neu), r.headers.get("location"));
    });
  }

  console.log("Alle internen Links erreichbar");
  // SVG-Links (Netzkarte) liefern href als Objekt, daher die Umrechnung in eine echte Adresse.
  await test("kein toter interner Link", async () => {
    const gesehen = new Set(), tot = [];
    for (const s of seiten) {
      const { page, ctx } = await seite(urlA, s);
      const links = await page.evaluate(() => [...document.querySelectorAll("a[href], img[src], link[href], script[src]")].map((e) => (e.href && typeof e.href === "object" ? new URL(e.href.baseVal, location.href).href : e.href || e.src)).filter((u) => u.startsWith(location.origin)));
      for (const l of links) { const u = l.split("#")[0]; if (gesehen.has(u)) continue; gesehen.add(u); const r = await fetch(u).catch((e) => ({ status: "Fehler " + e.message })); if (typeof r.status !== "number" || r.status >= 400) tot.push(`${u} (${r.status}) auf ${s}`); }
      await ctx.close();
    }
    assert.deepEqual(tot, []);
  });

  console.log("Hauptseite: Upgrades");
  await test("Flächen-Check füllt das Anfrageformular vor", async () => {
    const { page, ctx } = await seite(urlA, "/");
    for (const q of ["lage", "frequenz", "zeit"]) await page.click(`#fcheck [data-q=${q}] button:nth-of-type(3)`);
    assert.match(await page.textContent("#fcheck .ftext"), /Chancen|prüfen/);
    await page.click("#fsend");
    assert.equal(await page.inputValue("#flaeche select[name=Lage]"), "Außen");
    assert.match(await page.inputValue("#flaeche textarea"), /^Flächen-Check: Draußen, offen · über 200 Menschen am Tag · rund um die Uhr/);
    await ctx.close();
  });
  await test("Streetwear-Teaser zeigt 4 Artikel aus dem Katalog", async () => {
    const { page, ctx } = await seite(urlA, "/");
    await page.waitForSelector("#dropRail .drop-item");
    assert.equal(await page.locator("#dropRail .drop-item").count(), 4);
    assert.match(await page.textContent("#dropRail"), /€/);
    await ctx.close();
  });
  await test("Live-Status steht an beiden Standorten", async () => {
    const { page, ctx } = await seite(urlA, "/");
    const t = await page.locator(".open-now").allTextContents();
    assert.equal(t.length, 2); assert.match(t[0], /rund um die Uhr/); assert.match(t[1], /geöffnet|geschlossen/);
    await ctx.close();
  });

  console.log("Kontakt-Fenster");
  for (const pfad of ["/", "/wissen/", "/standortfinder/", "/shop/"]) {
    await test("Kontakt-Fenster auf " + pfad + ": Klick auf die Adresse sendet direkt, ohne Mailprogramm", async () => {
      empfangen.length = 0;
      const { page, ctx, fehler } = await seite(urlA, pfad);
      let nav = null; page.on("framenavigated", (f) => { if (/^mailto:/.test(f.url())) nav = f.url(); });
      await page.click('a[href="mailto:info@vxbes.de"]:not([data-kt-roh]) >> nth=0');
      await page.waitForSelector("dialog.kt-dlg[open]", { timeout: 3000 });
      await page.waitForTimeout(900); // Bot-Schutz verlangt eine Mindestzeit
      await page.fill(".kt-dlg [name=name]", "Max Mustermann");
      await page.fill(".kt-dlg [name=email]", "max@example.org");
      await page.fill(".kt-dlg [name=nachricht]", "Testnachricht ohne Mailprogramm");
      await page.click(".kt-send");
      await page.waitForSelector(".kt-msg.ok", { timeout: 8000 });
      const mail = JSON.parse(empfangen.find((e) => e.url === "/emails").body);
      assert.match(mail.text, /Testnachricht ohne Mailprogramm/);
      assert.equal(mail.reply_to, "max@example.org");
      assert.equal(nav, null, "Mailprogramm wurde geöffnet");
      assert.deepEqual(fehler.filter((x) => !/workers\.cloudflare|Failed to load resource/.test(x)), []);
      await ctx.close();
    });
  }

  console.log("Hauptseite: Formulare");
  await test("Fläche anbieten mit Foto kommt als Mail mit Anhang an", async () => {
    empfangen.length = 0;
    const { page, ctx, fehler } = await seite(urlA, "/#service");
    await page.fill("#flaeche [name=Name]", "Max Muster");
    await page.fill("#flaeche [name=Adresse]", "Hauptstraße 1, 54290 Trier");
    await page.fill("#flaeche [name='E-Mail']", "max@example.org");
    await page.setInputFiles("#flaeche [name=fotos]", { name: "flaeche.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(3000, 1) });
    await page.click("#flaeche button[type=submit]");
    await page.waitForSelector("#flaeche .form-msg.ok", { timeout: 8000 });
    const mail = JSON.parse(empfangen.find((e) => e.url === "/emails").body);
    assert.equal(mail.subject, "VXBES · Fläche anbieten");
    assert.equal(mail.attachments.length, 1);
    assert.deepEqual(fehler, []);
    await ctx.close();
  });
  await test("Störung melden über Tab-Link öffnet das richtige Formular und sendet", async () => {
    empfangen.length = 0;
    const { page, ctx } = await seite(urlA, "/");
    await page.click("a[data-tab=stoerung] >> nth=0");
    await page.waitForTimeout(600);
    assert.equal(await page.isVisible("#stoerung"), true);
    await page.fill("#stoerung [name=Beschreibung]", "Automat gibt kein Produkt aus, 21:10 Uhr");
    await page.click("#stoerung button[type=submit]");
    await page.waitForSelector("#stoerung .form-msg.ok", { timeout: 8000 });
    assert.match(JSON.parse(empfangen.at(-1).body).text, /kein Produkt/);
    await ctx.close();
  });

  console.log("Shop mit Kasse 'anfrage' (Start ohne Zahlungsdienst)");
  await test("Produkt wählen → Warenkorb → Bestellübersicht → Vorbestellung kommt an", async () => {
    empfangen.length = 0;
    const { page, ctx, fehler } = await seite(urlA, "/shop/", 390);
    await page.click(".item[data-id=minimal-hoodie]");
    assert.equal(await page.textContent("#pdAdd"), "Bitte Größe wählen");
    await page.click("#pdSizes .size >> text=L");
    assert.equal(await page.textContent("#pdColorName"), "Schwarz");
    await page.click("#pdAdd");
    await page.waitForSelector(".drawer.open", { timeout: 4000 });
    assert.equal(await page.textContent("#cartCount"), "1");
    assert.equal(txt(await page.textContent("#total")), "63,95 €");
    await page.click("#checkout");
    assert.equal(await page.textContent("#checkout"), "Vorbestellung unverbindlich anfragen");
    assert.match(await page.textContent("#lines"), /spätestens bis 05\.03\.2027/);
    await page.fill("#orderForm [name=Name]", "Lea Test");
    await page.fill("#orderForm [name='E-Mail']", "lea@example.org");
    await page.fill("#orderForm [name=Adresse]", "Musterweg 2, 54290 Trier");
    await page.click("#checkout");
    await page.waitForSelector("text=Deine Vorbestellung ist bei uns", { timeout: 8000 });
    const mail = JSON.parse(empfangen.find((e) => e.url === "/emails").body);
    assert.match(mail.text, /Minimalist Black Hoodie \(Schwarz, L\) = 59,00/);
    assert.match(mail.text, /Gesamt: 63,95/);
    assert.deepEqual(fehler, []);
    await ctx.close();
  });
  await test("Warenkorb bleibt nach Neuladen erhalten, Menge änderbar, ab 75 € versandfrei", async () => {
    const { page, ctx } = await seite(urlA, "/shop/");
    await page.click(".item[data-id=big-x-tee]"); await page.click("#pdSizes .size >> text=M"); await page.click("#pdAdd");
    await page.waitForSelector(".drawer.open");
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.textContent("#cartCount"), "1");
    await page.click("#cartOpen");
    for (let i = 0; i < 2; i++) await page.click(".line [data-d='1']");
    assert.equal(txt(await page.textContent("#sub")), "87,00 €");
    assert.equal(await page.textContent("#ship"), "kostenlos");
    await ctx.close();
  });
  await test("'Bald'-Produkt ist nicht bestellbar", async () => {
    const { page, ctx } = await seite(urlA, "/shop/");
    await page.click(".item[data-id=trucker-cap]");
    assert.equal(await page.isDisabled("#pdAdd"), true);
    await ctx.close();
  });
  await test("Filter Hoodies zeigt nur Hoodies", async () => {
    const { page, ctx } = await seite(urlA, "/shop/");
    await page.click(".filters .tab[data-cat=hoodies]");
    assert.equal(await page.locator(".item").count(), 11);
    await ctx.close();
  });

  console.log("Shop: Voting, Zoom, Gewinnspiel");
  await test("Herz zählt echte Stimme, Rangliste zeigt sie, zweite Stimme gesperrt", async () => {
    const { page, ctx, fehler } = await seite(urlA, "/shop/");
    await page.waitForSelector(".cell [data-vote=split-hoodie]");
    const vor = +(await page.textContent(".cell [data-vote=split-hoodie] b"));
    await page.click(".cell [data-vote=split-hoodie]");
    await page.waitForFunction((n) => +document.querySelector(".cell [data-vote=split-hoodie] b").textContent === n + 1, vor);
    assert.equal(await page.getAttribute(".cell [data-vote=split-hoodie]", "aria-pressed"), "true");
    assert.match(await page.textContent("#rank"), /Pink \/ Black Split Hoodie/);
    const r = await fetch(urlA + "/api/vote", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": "1.2.3.4" }, body: '{"id":"split-hoodie"}' });
    const r2 = await fetch(urlA + "/api/vote", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": "1.2.3.4" }, body: '{"id":"split-hoodie"}' });
    assert.equal(r.status, 200); assert.equal(r2.status, 409);
    assert.equal((await fetch(urlA + "/api/vote", { method: "POST", headers: { "content-type": "application/json" }, body: '{"id":"gibts-nicht"}' })).status, 404);
    assert.deepEqual(fehler, []);
    await ctx.close();
  });
  await test("Produktfoto öffnet Vollbild-Zoom, Mausrad zoomt", async () => {
    const { page, ctx } = await seite(urlA, "/shop/");
    await page.click(".item[data-id=minimal-hoodie]");
    await page.click("#pdView .zoom-btn");
    await page.waitForSelector("#zoom[open]");
    const box = await page.locator("#zoomStage").boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.wheel(0, -400);
    await page.waitForFunction(() => /scale\((?!1\))/.test(document.querySelector("#zoomImg").style.transform));
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#zoom[open]").count(), 0);
    await ctx.close();
  });
  await test("Gewinnspiel: Double-Opt-in, erst nach Klick in der Mail im Export", async () => {
    empfangen.length = 0;
    const { page, ctx } = await seite(urlA, "/shop/#gewinnspiel");
    await page.waitForSelector("#gewinnspiel:not([hidden]) .pick");
    await page.click(".pick:nth-child(2) .pick-pic");
    await page.fill("#winForm [name=vorname]", "Lea"); await page.fill("#winForm [name=email]", "lea@example.org");
    await page.click("#winForm [name=bedingungen]");
    await page.click("#winSend");
    assert.equal(empfangen.filter((e) => e.url === "/emails").length, 0, "ohne Newsletter-Häkchen darf nichts rausgehen");
    await page.click("#winForm [name=newsletter]");
    await page.click("#winSend");
    await page.waitForSelector("#winMsg.ok", { timeout: 8000 });
    const m = JSON.parse(empfangen.find((e) => e.url === "/emails").body);
    assert.equal(m.to[0], "lea@example.org"); assert.match(m.subject, /bestätige/);
    const csv0 = await (await fetch(urlA + "/api/gewinnspiel?export=export-test")).text();
    assert.doesNotMatch(csv0, /lea@example.org/);
    const link = m.text.match(/http\S+bestaetigen=\w+/)[0].replace(/^http:\/\/[^/]+/, urlA);
    await page.goto(link);
    await page.waitForSelector("#winMsg.ok");
    assert.match(await page.textContent("#winMsg"), /Bestätigt/);
    const csv = await (await fetch(urlA + "/api/gewinnspiel?export=export-test")).text();
    assert.match(csv, /"lea@example.org";"Lea";"[\w-]+";"ja"/);
    assert.equal((await fetch(urlA + "/api/gewinnspiel?export=falsch")).status, 403);
    await ctx.close();
  });
  await test("Gewinnspiel aus: Ankündigung ohne Formular, Server lehnt ab", async () => {
    const { page, ctx } = await seite(urlB, "/shop/");
    assert.equal(await page.locator("#winSoon").isVisible(), true);
    assert.equal(await page.locator("#winForm").isHidden(), true);
    assert.match(await page.textContent("#hubWinTag"), /bald/);
    const r = await fetch(urlB + "/api/gewinnspiel", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    assert.equal(r.status, 403);
    await ctx.close();
  });

  await test("Testlauf: geheimer Link öffnet Formular, Eintrag als Test markiert", async () => {
    empfangen.length = 0;
    const { page, ctx } = await seite(urlB, "/shop/?test=export-test#gewinnspiel");
    await page.waitForSelector("#winForm:not([hidden])");
    assert.match(await page.textContent("#winVorschau"), /Testlauf/);
    await page.click(".pick:nth-child(1) .pick-pic");
    await page.fill("#winForm [name=vorname]", "Kai"); await page.fill("#winForm [name=email]", "kai@example.org");
    await page.click("#winForm [name=newsletter]"); await page.click("#winForm [name=bedingungen]");
    await page.click("#winSend");
    await page.waitForSelector("#winMsg.ok", { timeout: 8000 });
    const m = JSON.parse(empfangen.find((e) => e.url === "/emails").body);
    const link = m.text.match(/http\S+bestaetigen=\w+/)[0].replace(/^http:\/\/[^/]+/, urlB);
    await page.goto(link); await page.waitForSelector("#winMsg.ok");
    assert.match(page.url(), /test=1/);
    const csv = await (await fetch(urlB + "/api/gewinnspiel?export=export-test")).text();
    assert.match(csv, /"kai@example.org".*"ja"$/m);
    const falsch = await fetch(urlB + "/api/gewinnspiel", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ test: "rate", vorname: "X", email: "x@example.org", lieblingsteil: "split-hoodie", volljaehrig: true, bedingungen: true, newsletter: true }) });
    assert.equal(falsch.status, 403);
    await ctx.close();
  });
  await test("Instagram und Facebook auf Hauptseite und Shop verlinkt", async () => {
    for (const pfad of ["/", "/shop/"]) {
      const { page, ctx } = await seite(urlA, pfad);
      assert.ok(await page.locator('a[href*="instagram.com/vxbes_trier"]').count() >= 1, pfad + " ohne Instagram");
      assert.ok(await page.locator('a[href*="facebook.com"]').count() >= 1, pfad + " ohne Facebook");
      await ctx.close();
    }
  });

  console.log("Shop mit Kasse 'stripe'");
  await test("'Zahlungspflichtig bestellen' führt zu Stripe, Preise vom Server", async () => {
    empfangen.length = 0;
    const { page, ctx } = await seite(urlB, "/shop/");
    await page.click(".item[data-id=baseball-cap]");
    await page.click("#pdAdd");
    await page.waitForSelector(".drawer.open");
    await page.click("#checkout");
    assert.equal(await page.textContent("#checkout"), "Zahlungspflichtig bestellen");
    await Promise.all([page.waitForURL(`http://localhost:${MOCK}/bezahlen`, { timeout: 8000 }), page.click("#checkout")]);
    const body = new URLSearchParams(empfangen.find((e) => e.url.startsWith("/v1/checkout")).body);
    assert.equal(body.get("line_items[0][price_data][unit_amount]"), "2900");
    await ctx.close();
  });

  console.log("Standortbringer: Warteliste");
  await test("Startseite verlinkt den Standortbringer", async () => {
    const { page, ctx } = await seite(urlA, "/");
    assert.ok(await page.$("#menu a[href='standortfinder/']"));
    await ctx.close();
  });
  await test("Warteliste: Double-Opt-in, erst nach Klick im Export, Abmelden löscht", async () => {
    empfangen.length = 0;
    const { page, ctx } = await seite(urlA, "/standortfinder/#warteliste", 390);
    await page.waitForTimeout(1000); // Bot-Schutz: Menschen brauchen länger als 0,8 s
    await page.fill("#wl [name=email]", "max@example.org");
    await page.click("#wl [value=Automaten]"); await page.click("#wl [value='11–50']"); await page.click("#wl [value=Profi]");
    await page.click("#wlSend");
    assert.equal(empfangen.filter((e) => e.url === "/emails").length, 0, "ohne Einwilligung darf nichts rausgehen");
    await page.click("#wl [name=einwilligung]");
    await page.click("#wlSend");
    await page.waitForSelector("#wlMsg.ok", { timeout: 8000 });
    const m = JSON.parse(empfangen.find((e) => e.url === "/emails").body);
    assert.equal(m.to[0], "max@example.org"); assert.match(m.subject, /Warteliste/);
    assert.doesNotMatch(await (await fetch(urlA + "/api/warteliste?export=export-test")).text(), /max@example.org/);
    await page.goto(m.text.match(/http\S+bestaetigen=\w+/)[0].replace(/^http:\/\/[^/]+/, urlA));
    await page.waitForSelector("#wlDone:not([hidden])");
    const csv = await (await fetch(urlA + "/api/warteliste?export=export-test")).text();
    assert.match(csv, /"max@example.org";"Automaten";"11–50";"Profi"/);
    assert.equal((await fetch(urlA + "/api/warteliste?export=falsch")).status, 403);
    const info = empfangen.filter((e) => e.url === "/emails").map((e) => JSON.parse(e.body)).find((x) => x.to[0] === "test@example.org");
    assert.ok(info, "Info an MAIL_TO fehlt");
    await ctx.close();
  });
  await test("Warteliste: Anfrage ohne Seite (Bot) verschickt nichts", async () => {
    empfangen.length = 0;
    const r = await fetch(urlA + "/api/warteliste", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "bot@example.org", einwilligung: true }) });
    assert.equal(r.status, 200); assert.equal(empfangen.length, 0);
  });

  console.log("Widerrufsbutton");
  await test("Widerruf wird verschickt und bestätigt", async () => {
    empfangen.length = 0;
    const { page, ctx } = await seite(urlA, "/shop/widerruf.html");
    await page.fill("#wf [name=Name]", "Lea Test"); await page.fill("#wf [name='E-Mail']", "lea@example.org"); await page.fill("#wf [name=Bestellung]", "Bestellung vom 01.03.2027");
    await page.click("#wf button[type=submit]");
    await page.waitForSelector("#wf .form-msg.ok", { timeout: 8000 });
    assert.equal(JSON.parse(empfangen.at(-1).body).subject, "VXBES · Widerruf");
    await ctx.close();
  });
} finally {
  await browser.close(); A.kill(); B.kill(); mock.close();
  await rm(dirA, { recursive: true, force: true }); await rm(dirB, { recursive: true, force: true });
}
console.log(`\n${ok} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
