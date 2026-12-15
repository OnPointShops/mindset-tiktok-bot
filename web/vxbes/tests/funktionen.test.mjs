/* Prüft die beiden Server-Funktionen ohne Internet: Stripe und Resend werden durch Attrappen ersetzt.
   Aufruf: node tests/funktionen.test.mjs   (Node 18 oder neuer, keine Pakete nötig)
   Warum: Die Kasse ist der Teil, bei dem ein Fehler Geld kostet. Hier wird u. a. geprüft,
   dass Preise nur aus dem Katalog kommen und manipulierte Warenkörbe abgelehnt werden. */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const checkout = await import(new URL("functions/api/checkout.js", root));
const anfrage = await import(new URL("functions/api/anfrage.js", root));
const katalogOriginal = JSON.parse(await readFile(fileURLToPath(new URL("shop/produkte.json", root)), "utf8"));

let ok = 0, fail = 0;
async function test(name, fn) {
  try { await fn(); ok++; console.log("  ✓", name); }
  catch (e) { fail++; console.log("  ✗", name, "\n     ", e.message); }
}

// Attrappe für env.ASSETS (liefert den Katalog) und für fetch (Stripe/Resend)
const assets = (katalog) => ({ fetch: async () => new Response(JSON.stringify(katalog)) });
let calls = [];
globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), init });
  if (String(url).includes("/v1/checkout/sessions")) return new Response(JSON.stringify({ url: "https://checkout.stripe.test/s/abc" }), { status: 200 });
  if (String(url).includes("/emails")) return new Response(JSON.stringify({ id: "mail_1" }), { status: 200 });
  return new Response("nicht gefunden", { status: 404 });
};
const stripeKatalog = () => { const k = structuredClone(katalogOriginal); k.einstellungen.kasse = "stripe"; k.produkte.find((p) => p.id === "trucker-cap").status = "bald"; return k; };
const post = (body) => new Request("https://vxbes.de/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const hoodie = { id: "minimal-hoodie", farbe: "Schwarz", groesse: "L", menge: 1 };

console.log("Kasse (/api/checkout)");
await test("ohne Stripe-Schlüssel: 503, Seite fällt sauber zurück", async () => {
  const r = await checkout.onRequestPost({ request: post({ items: [hoodie] }), env: { ASSETS: assets(stripeKatalog()) } });
  assert.equal(r.status, 503);
});
await test("Kasse im Katalog nicht auf stripe: 403", async () => {
  const r = await checkout.onRequestPost({ request: post({ items: [hoodie] }), env: { STRIPE_SECRET_KEY: "sk_test_x", ASSETS: assets(katalogOriginal) } });
  assert.equal(r.status, 403);
});
await test("gültiger Warenkorb: Stripe-Adresse kommt zurück, Preis aus dem Katalog", async () => {
  calls = [];
  const r = await checkout.onRequestPost({ request: post({ items: [{ ...hoodie, preis: 1 }] }), env: { STRIPE_SECRET_KEY: "sk_test_x", ASSETS: assets(stripeKatalog()) } });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).url, "https://checkout.stripe.test/s/abc");
  const body = new URLSearchParams(calls[0].init.body.toString());
  assert.equal(body.get("line_items[0][price_data][unit_amount]"), "5900", "Preis muss aus dem Katalog kommen, nicht aus dem Browser");
  assert.equal(body.get("shipping_address_collection[allowed_countries][0]"), "DE");
  assert.equal(body.get("shipping_options[0][shipping_rate_data][fixed_amount][amount]"), "495");
  assert.equal(body.get("metadata[vorbestellung]"), "ja");
  assert.match(body.get("custom_text[submit][message]"), /spätestens bis 05\.03\.2027/);
  assert.equal(calls[0].init.headers.authorization, "Bearer sk_test_x");
});
await test("ab Freigrenze: Versand 0 €", async () => {
  calls = [];
  await checkout.onRequestPost({ request: post({ items: [{ ...hoodie, menge: 2 }] }), env: { STRIPE_SECRET_KEY: "sk_test_x", ASSETS: assets(stripeKatalog()) } });
  const body = new URLSearchParams(calls[0].init.body.toString());
  assert.equal(body.get("shipping_options[0][shipping_rate_data][fixed_amount][amount]"), "0");
});
for (const [name, item] of [
  ["unbekanntes Produkt", { ...hoodie, id: "gibt-es-nicht" }],
  ["falsche Größe", { ...hoodie, groesse: "XXXXL" }],
  ["falsche Farbe", { ...hoodie, farbe: "Lila" }],
  ["Menge 11", { ...hoodie, menge: 11 }],
  ["Menge 0", { ...hoodie, menge: 0 }],
  ["Menge 1.5", { ...hoodie, menge: 1.5 }],
  ["Produkt mit Status bald", { id: "trucker-cap", farbe: "Schwarz", groesse: "One Size", menge: 1 }],
]) {
  await test(`abgelehnt: ${name}`, async () => {
    calls = [];
    const r = await checkout.onRequestPost({ request: post({ items: [item] }), env: { STRIPE_SECRET_KEY: "sk_test_x", ASSETS: assets(stripeKatalog()) } });
    assert.equal(r.status, 400);
    assert.equal(calls.length, 0, "Stripe darf gar nicht erst angefragt werden");
  });
}
await test("leerer Warenkorb: 400", async () => {
  const r = await checkout.onRequestPost({ request: post({ items: [] }), env: { STRIPE_SECRET_KEY: "sk_test_x", ASSETS: assets(stripeKatalog()) } });
  assert.equal(r.status, 400);
});
await test("Stripe meldet Fehler: 502 statt Absturz", async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response("{}", { status: 400 });
  const r = await checkout.onRequestPost({ request: post({ items: [hoodie] }), env: { STRIPE_SECRET_KEY: "sk_test_x", ASSETS: assets(stripeKatalog()) } });
  globalThis.fetch = orig;
  assert.equal(r.status, 502);
});

console.log("Formulare (/api/anfrage)");
const formReq = (fd) => new Request("https://vxbes.de/api/anfrage", { method: "POST", body: fd });
const fd = (o, files = []) => { const f = new FormData(); if (o.Name !== "Bot") f.append("zx_zeit", "5000"); for (const [k, v] of Object.entries(o)) f.append(k, v); files.forEach((x) => f.append("fotos", x)); return f; };
const mailEnv = { RESEND_API_KEY: "re_x", MAIL_TO: "kai@example.org" };

await test("ohne Zeitangabe der Seite (Bot): 200, aber keine Mail", async () => {
  calls = [];
  const r = await anfrage.onRequestPost({ request: formReq(fd({ Name: "Bot" })), env: mailEnv });
  assert.equal(r.status, 200); assert.equal(calls.length, 0);
});
await test("ohne Resend-Schlüssel: 503 (Seite öffnet dann die E-Mail)", async () => {
  const r = await anfrage.onRequestPost({ request: formReq(fd({ Name: "Kai", art: "Fläche anbieten" })), env: {} });
  assert.equal(r.status, 503);
});
await test("Fläche mit Foto: Mail mit Anhang, Antwort-Adresse gesetzt", async () => {
  calls = [];
  const bild = new File([new Uint8Array(2048)], "flaeche.jpg", { type: "image/jpeg" });
  const r = await anfrage.onRequestPost({ request: formReq(fd({ art: "Fläche anbieten", Name: "Max", "E-Mail": "max@example.org", Adresse: "Hauptstr. 1, Trier" }, [bild])), env: mailEnv });
  assert.equal(r.status, 200);
  const mail = JSON.parse(calls[0].init.body);
  assert.equal(mail.subject, "VXBES · Fläche anbieten");
  assert.equal(mail.reply_to, "max@example.org");
  assert.equal(mail.attachments.length, 1);
  assert.match(mail.text, /Adresse: Hauptstr\. 1, Trier/);
  assert.deepEqual(mail.to, ["kai@example.org"]);
});
await test("kein Bild als Anhang: 415", async () => {
  const pdf = new File([new Uint8Array(10)], "x.pdf", { type: "application/pdf" });
  const r = await anfrage.onRequestPost({ request: formReq(fd({ Name: "A" }, [pdf])), env: mailEnv });
  assert.equal(r.status, 415);
});
await test("4 Fotos: 413", async () => {
  const b = () => new File([new Uint8Array(10)], "a.jpg", { type: "image/jpeg" });
  const r = await anfrage.onRequestPost({ request: formReq(fd({ Name: "A" }, [b(), b(), b(), b()])), env: mailEnv });
  assert.equal(r.status, 413);
});
await test("Resend nicht erreichbar: 502", async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("offline"); };
  const r = await anfrage.onRequestPost({ request: formReq(fd({ Name: "A", art: "Test" })), env: mailEnv });
  globalThis.fetch = orig;
  assert.equal(r.status, 502);
});

console.log("Katalog (shop/produkte.json)");
await test("jedes Produkt vollständig und plausibel", async () => {
  const S = katalogOriginal.einstellungen;
  assert.ok(["anfrage", "extern", "stripe"].includes(S.kasse));
  assert.ok(S.vorbestellung.versand_ab <= S.vorbestellung.lieferung_spaetestens, "Versand ab muss vor 'spätestens' liegen");
  const ids = new Set();
  for (const p of katalogOriginal.produkte) {
    assert.ok(!ids.has(p.id), `doppelte id ${p.id}`); ids.add(p.id);
    for (const f of ["name", "kategorie", "preis", "status", "farben", "groessen", "material", "text"]) assert.ok(p[f] !== undefined && p[f] !== "", `${p.id}: ${f} fehlt`);
    assert.ok(Number.isInteger(p.preis) && p.preis > 0, `${p.id}: Preis in Cent als ganze Zahl`);
    assert.ok(["lieferbar", "vorbestellung", "bald"].includes(p.status), `${p.id}: Status`);
  }
});

console.log(`\n${ok} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
