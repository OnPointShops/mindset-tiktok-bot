/* POST /api/checkout – legt eine Stripe-Checkout-Sitzung an und gibt die Bezahl-Adresse zurück.
   Wichtig: Preise, Namen und Versandkosten kommen IMMER aus /shop/produkte.json auf dem Server,
   nie aus dem Browser. Der Browser schickt nur: welches Produkt, Farbe, Größe, Menge.
   Einstellungen bei Cloudflare Pages:
     STRIPE_SECRET_KEY  (Geheimnis, sk_live_… bzw. zum Testen sk_test_…)
     STRIPE_AGB_HAKEN   optional "1": Kunde muss bei Stripe die AGB abhaken (dafür in Stripe die AGB-URL hinterlegen)
   Bestellungen sieht Kai danach im Stripe-Dashboard; Stripe schickt dem Kunden die Quittung. */

const json = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8" } });

// Stripe erwartet verschachtelte Formularfelder: a[b][0][c]=wert
function formEncode(obj, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === "object") formEncode(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

const eur = (c) => (c / 100).toFixed(2).replace(".", ",") + " €";
const datum = (iso) => iso.split("-").reverse().join(".");

export async function onRequestPost({ request, env }) {
  if (!env.STRIPE_SECRET_KEY) return json(503, { fehler: "Die Kasse ist noch nicht eingerichtet." });

  let body;
  try { body = await request.json(); } catch { return json(400, { fehler: "Ungültige Anfrage." }); }
  const items = Array.isArray(body && body.items) ? body.items : [];
  if (!items.length || items.length > 20) return json(400, { fehler: "Warenkorb leer oder zu groß." });

  // Katalog vom eigenen Server laden – gleiche Datei, die der Shop anzeigt
  let katalog;
  try {
    const url = new URL("/shop/produkte.json", request.url);
    const r = env.ASSETS ? await env.ASSETS.fetch(url) : await fetch(url);
    katalog = await r.json();
  } catch { return json(500, { fehler: "Katalog nicht lesbar." }); }
  const S = katalog.einstellungen;
  if (S.kasse !== "stripe") return json(403, { fehler: "Online-Bezahlung ist gerade nicht aktiv." });

  const line_items = [];
  const positionen = [];
  let summe = 0;
  let vorbestellung = false;
  for (const it of items) {
    const p = katalog.produkte.find((x) => x.id === it.id && x.aktiv !== false);
    const menge = Number(it.menge);
    if (!p || p.status === "bald") return json(400, { fehler: "Ein Artikel ist nicht mehr bestellbar." });
    if (!p.farben.some((f) => f.name === it.farbe) || !p.groessen.includes(it.groesse)) return json(400, { fehler: "Farbe oder Größe ungültig." });
    if (!Number.isInteger(menge) || menge < 1 || menge > 10) return json(400, { fehler: "Ungültige Menge." });
    if (p.status === "vorbestellung") vorbestellung = true;
    summe += p.preis * menge;
    positionen.push(`${menge}x ${p.id} ${it.farbe}/${it.groesse}`);
    line_items.push({
      quantity: menge,
      price_data: {
        currency: "eur",
        unit_amount: p.preis,
        product_data: { name: `${p.name} – ${it.farbe} / ${it.groesse}`, description: `${p.material}${p.status === "vorbestellung" ? " · Vorbestellung" : ""}` },
      },
    });
  }

  const versand = summe >= S.versand.frei_ab ? 0 : S.versand.preis;
  const origin = new URL(request.url).origin;
  const hinweis = vorbestellung
    ? `Vorbestellung: Wir drucken nach Bestelleingang. Versand ab ${datum(S.vorbestellung.versand_ab)}, Lieferung spätestens bis ${datum(S.vorbestellung.lieferung_spaetestens)}. 14 Tage Widerrufsrecht ab Erhalt der Ware.`
    : `Lieferzeit ${S.lieferzeit_lieferbar}. 14 Tage Widerrufsrecht ab Erhalt der Ware.`;

  const params = {
    mode: "payment",
    locale: "de",
    success_url: `${origin}/shop/danke.html?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/shop/#warenkorb`,
    line_items,
    shipping_address_collection: { allowed_countries: S.laender },
    shipping_options: [{ shipping_rate_data: { type: "fixed_amount", display_name: versand ? "Versand Deutschland" : "Versandkostenfrei", fixed_amount: { amount: versand, currency: "eur" } } }],
    custom_text: { submit: { message: hinweis.slice(0, 1200) } },
    metadata: { vorbestellung: vorbestellung ? "ja" : "nein", positionen: positionen.join(", ").slice(0, 500), gesamt: eur(summe + versand) },
    payment_intent_data: { description: `VXBES Streetwear ${vorbestellung ? "Vorbestellung" : "Bestellung"}` },
    ...(env.STRIPE_AGB_HAKEN === "1" ? { consent_collection: { terms_of_service: "required" } } : {}),
  };

  try {
    const r = await fetch(`${env.STRIPE_API_BASE || "https://api.stripe.com"}/v1/checkout/sessions`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, "content-type": "application/x-www-form-urlencoded" },
      body: formEncode(params),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.url) return json(502, { fehler: "Die Kasse konnte nicht geöffnet werden. Bitte später erneut versuchen." });
    return json(200, { url: j.url });
  } catch {
    return json(502, { fehler: "Zahlungsdienst nicht erreichbar." });
  }
}

export const onRequest = () => json(405, { fehler: "Nur POST." });
