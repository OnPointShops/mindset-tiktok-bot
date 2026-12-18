/* /api/warteliste – Warteliste für „Standortbringer by VXBES“ (Seite /standortfinder/).

   Wozu: Die Seite verkauft noch nichts. Sie misst, ob andere das Tool wollen und was sie zahlen würden.
   Darum fragen wir neben der Mail nur drei Dinge ab (Art der Standorte, Menge pro Monat, passender Tarif)
   und ein freiwilliges Freitextfeld.

   Ablauf (Double-Opt-in, weil die Start-Info später eine Werbe-Mail ist und ohne nachweisbare
   Einwilligung abmahnfähig wäre, § 7 UWG):
     1. POST: Eintrag 48 Stunden als "wartend" speichern, Bestätigungs-Mail ohne Werbung schicken.
     2. GET ?bestaetigen=<token>: Klick in der Mail macht den Eintrag gültig. Zeitpunkt und Text der
        Einwilligung werden mitgespeichert (Nachweispflicht, Art. 7 Abs. 1 DSGVO).
     3. GET ?abmelden=<token>: löscht den Eintrag. Nur der Nachweis der Einwilligung (Mail, Zeitpunkte, Text)
        bleibt 3 Jahre unter w:n: liegen, wie in der Datenschutzerklärung beschrieben.
     4. GET ?export=<GEWINNSPIEL_EXPORT_KEY>: CSV aller bestätigten Einträge. Bewusst derselbe Schlüssel wie
        beim Gewinnspiel, damit Kai keinen zweiten anlegen und sich merken muss.

   Speicherdauer: Bestätigte Einträge löscht Cloudflare nach 12 Monaten von selbst (expirationTtl),
   so wie es in der Datenschutzerklärung steht. Einstellungen: dieselben wie beim Gewinnspiel
   (DATEN, RESEND_API_KEY, MAIL_FROM, optional MAIL_TO). Fehlt etwas, kommt ein ehrlicher Fehler. */

const TAG = 86400;
const json = (status, obj) => new Response(JSON.stringify(obj), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});
const weiter = (origin, was) => Response.redirect(`${origin}/standortfinder/?warteliste=${was}#warteliste`, 303);
const token = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Erlaubte Antworten: Was nicht in der Liste steht, wird verworfen statt gespeichert.
const ART = ["Automaten", "Paketstation", "Werbefläche", "Ladesäule", "Filialen", "Gastro & Pop-up", "Immobilien", "Solar & Dach", "Sonstiges"];
const ANZAHL = ["1–10", "11–50", "über 50"];
const TARIF = ["Starter", "Profi", "Team", "keiner"];
// Der Einwilligungstext steht hier und auf der Seite gleich. Ändert er sich, die Version hochzählen.
const EINWILLIGUNG_VERSION = "2026-12-15";
const EINWILLIGUNG = "Ja, schickt mir Infos zum Start des Standortbringers und zum Gratis-Angebot per E-Mail (höchstens 1 Mail pro Monat). Abmeldung jederzeit per Link in jeder Mail.";
const FUSS = "VXBES · Janek Lübeck · Palmatiusstraße 5 · 54292 Trier · info@vxbes.de";

async function mail(env, an, betreff, html, text) {
  const r = await fetch(`${env.RESEND_API_BASE || "https://api.resend.com"}/emails`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM || "VXBES <info@vxbes.de>", to: [an], subject: betreff, html, text }),
  });
  return r.ok;
}

export async function onRequestPost({ request, env }) {
  let d;
  try { d = await request.json(); } catch { return json(400, { fehler: "Ungültige Anfrage." }); }
  // Bot-Schutz wie bei den anderen Formularen: Die Seite schickt mit, wie lange sie offen war (ms).
  // Kein unsichtbares Feld, das füllt das iPhone beim automatischen Ausfüllen mit.
  if (!(Number(d.zeit) >= 800)) return json(200, { ok: true });
  if (!env.DATEN || !env.RESEND_API_KEY) return json(503, { fehler: "Die Warteliste ist noch nicht eingerichtet. Schreib uns an info@vxbes.de." });

  const email = String(d.email || "").trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return json(400, { fehler: "Bitte gib eine gültige E-Mail-Adresse an." });
  if (d.einwilligung !== true) return json(400, { fehler: "Bitte setz das Häkchen, damit wir dich zum Start informieren dürfen." });
  const art = (Array.isArray(d.art) ? d.art : [d.art]).map(String).filter((a) => ART.includes(a));
  const anzahl = ANZAHL.includes(d.anzahl) ? d.anzahl : "";
  const tarif = TARIF.includes(d.tarif) ? d.tarif : "";
  const problem = String(d.problem || "").trim().slice(0, 1000);

  const t = token();
  await env.DATEN.put("w:w:" + t, JSON.stringify({
    email, art, anzahl, tarif, problem,
    einwilligung: { text: EINWILLIGUNG, version: EINWILLIGUNG_VERSION }, angemeldet: new Date().toISOString(),
  }), { expirationTtl: 2 * TAG });

  const origin = new URL(request.url).origin;
  const link = `${origin}/api/warteliste?bestaetigen=${t}`;
  const jetzt = new Date().toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
  // Bestätigungs-Mail ohne jede Werbung, sonst wäre sie selbst Werbung ohne Einwilligung
  const ok = await mail(env, email, "Bitte bestätige deinen Platz auf der Warteliste",
    `<p>Hallo,</p><p>du (oder jemand mit deiner Adresse) hast dich am ${esc(jetzt)} Uhr auf vxbes.de für die Warteliste von „Standortbringer by VXBES“ eingetragen.</p>
     <p>Bitte bestätige das mit einem Klick:</p>
     <p><a href="${link}" style="background:#ff2d7a;color:#000;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:700">Eintrag bestätigen</a></p>
     <p>Der Link gilt 48 Stunden. Erst danach stehst du auf der Liste. Falls du dich nicht eingetragen hast, ignoriere diese Mail: Wir schicken dir keine weiteren Mails, und deine Angaben verfallen.</p>
     <p style="color:#777;font-size:12px">${esc(FUSS)} · <a href="${origin}/impressum.html">Impressum</a> · <a href="${origin}/datenschutz.html#warteliste">Datenschutz</a></p>`,
    `Hallo,\n\ndu (oder jemand mit deiner Adresse) hast dich am ${jetzt} Uhr auf vxbes.de für die Warteliste von „Standortbringer by VXBES“ eingetragen.\n\nBitte bestätige das mit einem Klick:\n${link}\n\nDer Link gilt 48 Stunden. Erst danach stehst du auf der Liste. Falls du dich nicht eingetragen hast, ignoriere diese Mail: Wir schicken dir keine weiteren Mails, und deine Angaben verfallen.\n\n${FUSS}\nImpressum: ${origin}/impressum.html · Datenschutz: ${origin}/datenschutz.html#warteliste`);
  if (!ok) { await env.DATEN.delete("w:w:" + t); return json(502, { fehler: "Die Bestätigungs-Mail konnte nicht verschickt werden. Bitte später erneut versuchen." }); }
  return json(200, { ok: true });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const origin = url.origin;
  if (!env.DATEN) return json(503, { fehler: "Nicht eingerichtet." });

  const bt = url.searchParams.get("bestaetigen");
  if (bt) {
    const roh = await env.DATEN.get("w:w:" + bt.slice(0, 64));
    if (!roh) return weiter(origin, "abgelaufen");
    const w = JSON.parse(roh);
    const schluessel = "w:e:" + (await sha256(w.email)).slice(0, 40);
    const alt = JSON.parse((await env.DATEN.get(schluessel)) || "null");
    const abmelden = (alt && alt.abmelden) || token();
    const eintrag = { ...w, bestaetigt: new Date().toISOString(), abmelden };
    // 12 Monate Speicherdauer, danach löscht Cloudflare den Eintrag selbst
    await env.DATEN.put(schluessel, JSON.stringify(eintrag), { expirationTtl: 365 * TAG });
    await env.DATEN.put("w:a:" + abmelden, schluessel, { expirationTtl: 365 * TAG });
    // Nachweis der Einwilligung getrennt aufbewahren (3 Jahre, Verjährung möglicher Ansprüche), ohne die übrigen Angaben
    await env.DATEN.put("w:n:" + schluessel.slice(4), JSON.stringify({ email: w.email, einwilligung: w.einwilligung, angemeldet: w.angemeldet, bestaetigt: eintrag.bestaetigt }), { expirationTtl: 3 * 365 * TAG });
    await env.DATEN.delete("w:w:" + bt.slice(0, 64));
    if (env.MAIL_TO && env.RESEND_API_KEY) {
      const an = String(env.MAIL_TO).split(",")[0].trim();
      const info = `Neuer Eintrag Warteliste Standortbringer: ${w.email} · Standorte: ${w.art.join(", ") || "-"} · pro Monat: ${w.anzahl || "-"} · Tarif: ${w.tarif || "-"}${w.problem ? ` · Problem: ${w.problem}` : ""}`;
      await mail(env, an, "Standortbringer · Neuer Wartelisten-Eintrag", `<p>${esc(info)}</p>`, info).catch(() => {});
    }
    return weiter(origin, "bestaetigt");
  }

  const ab = url.searchParams.get("abmelden");
  if (ab) {
    const schluessel = await env.DATEN.get("w:a:" + ab.slice(0, 64));
    if (schluessel) { await env.DATEN.delete(schluessel); await env.DATEN.delete("w:a:" + ab.slice(0, 64)); }
    return weiter(origin, "abgemeldet");
  }

  const ex = url.searchParams.get("export");
  if (ex) {
    const key = String(env.GEWINNSPIEL_EXPORT_KEY || "").trim();
    if (!key || String(ex).trim() !== key) return json(403, { fehler: "Kein Zugriff." });
    const zeilen = [["email", "standorte", "pro_monat", "tarif", "problem", "angemeldet", "bestaetigt"]];
    let cursor;
    do {
      const l = await env.DATEN.list({ prefix: "w:e:", cursor });
      for (const k of l.keys) {
        const e = JSON.parse((await env.DATEN.get(k.name)) || "null");
        if (e) zeilen.push([e.email, (e.art || []).join(", "), e.anzahl, e.tarif, e.problem, e.angemeldet, e.bestaetigt]);
      }
      cursor = l.list_complete ? null : l.cursor;
    } while (cursor);
    const csv = zeilen.map((z) => z.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
    return new Response("﻿" + csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=warteliste-standortfinder.csv", "cache-control": "no-store" } });
  }
  return json(400, { fehler: "Unbekannte Anfrage." });
}

export const onRequest = () => json(405, { fehler: "Nur GET oder POST." });
