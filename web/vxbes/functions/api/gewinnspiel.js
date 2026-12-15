/* /api/gewinnspiel – Teilnahme am Gewinnspiel "Gewinn dein Lieblingsteil" und Newsletter-Anmeldung.

   Ablauf (Double-Opt-in, weil eine Werbe-Mail ohne nachweisbare Einwilligung abmahnfähig ist, § 7 UWG):
     1. POST: Formular kommt an. Wir speichern es 48 Stunden als "wartend" und schicken eine Bestätigungs-Mail.
     2. GET ?bestaetigen=<token>: Erst der Klick in der Mail macht die Teilnahme gültig. Damit ist bewiesen,
        dass die Adresse der Person gehört, die das Formular ausgefüllt hat. Zeitpunkt und Text der
        Einwilligung werden mitgespeichert (Nachweispflicht, Art. 7 Abs. 1 DSGVO).
     3. GET ?abmelden=<token>: Link in jeder Mail. Meldet vom Newsletter ab; die Gewinnspiel-Teilnahme bleibt.
     4. GET ?export=<GEWINNSPIEL_EXPORT_KEY>: CSV aller bestätigten Einträge für die Auslosung.

   Einstellungen bei Cloudflare Pages:
     Bindung DATEN (KV, dieselbe wie beim Voting), RESEND_API_KEY, MAIL_FROM, optional MAIL_TO (bekommt
     je bestätigter Teilnahme eine kurze Info) und GEWINNSPIEL_EXPORT_KEY (langes Zufallswort).
   Ob das Gewinnspiel läuft, steht in shop/produkte.json unter einstellungen.gewinnspiel.aktiv.
   Ist es aus oder fehlt etwas, antwortet die Funktion ehrlich mit einem Fehler: Es wird nie
   "angemeldet" gemeldet, wenn nichts gespeichert wurde. */

const TAG = 86400;
const json = (status, obj) => new Response(JSON.stringify(obj), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});
const weiter = (origin, was) => Response.redirect(`${origin}/shop/?gewinnspiel=${was}#gewinnspiel`, 303);
const token = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function katalog(request, env) {
  const r = await env.ASSETS.fetch(new URL("/shop/produkte.json", request.url));
  return r.json();
}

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

  const kat = await katalog(request, env);
  const g = (kat.einstellungen && kat.einstellungen.gewinnspiel) || {};
  // Testlauf: Solange aktiv=false ist, darf nur, wer den geheimen Schlüssel kennt (Link ?test=<GEWINNSPIEL_EXPORT_KEY>),
  // das Formular absenden. So lässt sich alles echt testen, bevor Besucher mitmachen können.
  // Leerzeichen am Rand abschneiden: Beim Einfügen am Handy rutscht leicht eins mit in den Schlüssel.
  const schluessel = String(env.GEWINNSPIEL_EXPORT_KEY || "").trim();
  const versuch = String(d.test || "").trim();
  const testlauf = !g.aktiv && Boolean(schluessel) && versuch === schluessel;
  if (!g.aktiv && !testlauf) {
    // Wer einen Testschlüssel mitschickt, bekommt einen genauen Grund, damit sich der Test ohne Rätselraten einrichten lässt.
    if (versuch && !schluessel) return json(403, { fehler: "Testlauf: Der Schlüssel GEWINNSPIEL_EXPORT_KEY ist auf dem Server nicht hinterlegt." });
    if (versuch) return json(403, { fehler: "Testlauf: Der Schlüssel im Link passt nicht zu GEWINNSPIEL_EXPORT_KEY." });
    return json(403, { fehler: "Das Gewinnspiel läuft gerade nicht." });
  }
  // Bot-Schutz: Die Seite schickt mit, wie lange sie offen war (Millisekunden). Fehlt das, kam die Anfrage nicht von
  // unserer Seite: freundliches Nichts. Im Testlauf sagen wir es offen, damit ein Fehlschlag nicht still bleibt.
  // (Kein unsichtbares Formularfeld mehr: Das hat das iPhone beim automatischen Ausfüllen mitbefüllt.)
  if (!(Number(d.zeit) >= 800)) return testlauf ? json(400, { fehler: "Testlauf: Als Bot erkannt (zu schnell oder ohne unsere Seite gesendet)." }) : json(200, { ok: true });
  if (g.ende && Date.now() > Date.parse(g.ende)) return json(403, { fehler: "Das Gewinnspiel ist beendet." });
  if (!env.DATEN || !env.RESEND_API_KEY) return json(503, { fehler: "Anmeldung ist noch nicht eingerichtet." });

  const email = String(d.email || "").trim().toLowerCase().slice(0, 120);
  const vorname = String(d.vorname || "").trim().slice(0, 60);
  const teil = String(d.lieblingsteil || "");
  const produkt = kat.produkte.find((p) => p.id === teil && p.aktiv !== false);
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return json(400, { fehler: "Bitte gib eine gültige E-Mail-Adresse an." });
  if (!vorname) return json(400, { fehler: "Bitte gib deinen Vornamen an." });
  if (!produkt) return json(400, { fehler: "Bitte wähle dein Lieblingsteil." });
  if (d.volljaehrig !== true || d.bedingungen !== true) return json(400, { fehler: "Bitte bestätige Alter und Teilnahmebedingungen." });
  // Gekoppelt (newsletter_pflicht): eigenes Häkchen ist Pflicht, wird aber trotzdem ausdrücklich gesetzt
  if (g.newsletter_pflicht && d.newsletter !== true) return json(400, { fehler: "Mitmachen kannst du mit der Newsletter-Anmeldung. Bitte setz das Häkchen." });
  const newsletter = d.newsletter === true;

  const t = token();
  await env.DATEN.put("g:w:" + t, JSON.stringify({
    email, vorname, lieblingsteil: produkt.id, newsletter,
    einwilligung: { teilnahme: g.text_teilnahme || "", newsletter: newsletter ? (g.text_newsletter || "") : "" },
    bedingungen_version: g.bedingungen_version || "", quelle: g.quelle || "Gewinnspiel", test: testlauf, angemeldet: new Date().toISOString(),
  }), { expirationTtl: 2 * TAG });

  const origin = new URL(request.url).origin;
  const link = `${origin}/api/gewinnspiel?bestaetigen=${t}`;
  // Bestätigungsmail ohne jede Werbung und ohne Produktbilder, sonst wäre sie selbst Werbung ohne Einwilligung
  const jetzt = new Date().toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
  const wofuer = newsletter ? "für den Newsletter von VXBES Streetwear und das Gewinnspiel „Gewinn dein Lieblingsteil“" : "für das Gewinnspiel „Gewinn dein Lieblingsteil“";
  const danach = newsletter ? "Erst danach bekommst du den Newsletter und bist im Lostopf." : "Erst danach bist du im Lostopf.";
  const fuss = "VXBES · Janek Lübeck · Palmatiusstraße 5 · 54292 Trier · info@vxbes.de";
  const ok = await mail(env, email, "Bitte bestätige deine Anmeldung bei VXBES",
    `<p>Hi ${esc(vorname)},</p><p>du (oder jemand mit deiner Adresse) hast dich am ${esc(jetzt)} Uhr auf vxbes.de ${esc(wofuer)} angemeldet.</p>
     <p>Bitte bestätige das mit einem Klick:</p>
     <p><a href="${link}" style="background:#ff2d7a;color:#000;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:700">Anmeldung bestätigen</a></p>
     <p>${esc(danach)} Klickst du nicht, passiert nichts: Wir schicken dir keine weiteren Mails, und deine Angaben verfallen nach 48 Stunden.</p>
     <p style="color:#777;font-size:12px">${esc(fuss)} · <a href="${origin}/impressum.html">Impressum</a> · <a href="${origin}/datenschutz.html">Datenschutz</a></p>`,
    `Hi ${vorname},\n\ndu (oder jemand mit deiner Adresse) hast dich am ${jetzt} Uhr auf vxbes.de ${wofuer} angemeldet.\n\nBitte bestätige das mit einem Klick:\n${link}\n\n${danach} Klickst du nicht, passiert nichts: Wir schicken dir keine weiteren Mails, und deine Angaben verfallen nach 48 Stunden.\n\n${fuss}\nImpressum: ${origin}/impressum.html · Datenschutz: ${origin}/datenschutz.html`);
  if (!ok) { await env.DATEN.delete("g:w:" + t); return json(502, { fehler: "Die Bestätigungs-Mail konnte nicht verschickt werden. Bitte später erneut versuchen." }); }
  return json(200, { ok: true });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const origin = url.origin;
  if (!env.DATEN) return json(503, { fehler: "Nicht eingerichtet." });

  const bt = url.searchParams.get("bestaetigen");
  if (bt) {
    const roh = await env.DATEN.get("g:w:" + bt.slice(0, 64));
    if (!roh) return weiter(origin, "abgelaufen");
    const w = JSON.parse(roh);
    const schluessel = "g:e:" + (await sha256(w.email)).slice(0, 40);
    const alt = JSON.parse((await env.DATEN.get(schluessel)) || "null");
    const abmelden = (alt && alt.abmelden) || token();
    const eintrag = { ...w, bestaetigt: new Date().toISOString(), abmelden,
      newsletter: w.newsletter || Boolean(alt && alt.newsletter && !alt.abgemeldet) };
    await env.DATEN.put(schluessel, JSON.stringify(eintrag));
    await env.DATEN.put("g:a:" + abmelden, schluessel);
    await env.DATEN.delete("g:w:" + bt.slice(0, 64));
    if (env.MAIL_TO && env.RESEND_API_KEY) {
      const an = String(env.MAIL_TO).split(",")[0].trim();
      await mail(env, an, "VXBES · Neue Gewinnspiel-Teilnahme",
        `<p>${esc(w.vorname)} (${esc(w.email)}) nimmt teil. Lieblingsteil: ${esc(w.lieblingsteil)}. Newsletter: ${eintrag.newsletter ? "ja" : "nein"}.</p>`,
        `${w.vorname} (${w.email}) nimmt teil. Lieblingsteil: ${w.lieblingsteil}. Newsletter: ${eintrag.newsletter ? "ja" : "nein"}.`).catch(() => {});
    }
    return weiter(origin, w.test ? "bestaetigt&test=1" : "bestaetigt");
  }

  const ab = url.searchParams.get("abmelden");
  if (ab) {
    const schluessel = await env.DATEN.get("g:a:" + ab.slice(0, 64));
    if (schluessel) {
      const e = JSON.parse((await env.DATEN.get(schluessel)) || "null");
      if (e) await env.DATEN.put(schluessel, JSON.stringify({ ...e, newsletter: false, abgemeldet: new Date().toISOString() }));
    }
    return weiter(origin, "abgemeldet");
  }

  const ex = url.searchParams.get("export");
  if (ex) {
    if (!String(env.GEWINNSPIEL_EXPORT_KEY || "").trim() || String(ex || "").trim() !== String(env.GEWINNSPIEL_EXPORT_KEY).trim()) return json(403, { fehler: "Kein Zugriff." });
    const zeilen = [["email", "vorname", "lieblingsteil", "newsletter", "angemeldet", "bestaetigt", "abgemeldet", "test"]];
    let cursor;
    do {
      const l = await env.DATEN.list({ prefix: "g:e:", cursor });
      for (const k of l.keys) {
        const e = JSON.parse((await env.DATEN.get(k.name)) || "null");
        if (e) zeilen.push([e.email, e.vorname, e.lieblingsteil, e.newsletter ? "ja" : "nein", e.angemeldet, e.bestaetigt, e.abgemeldet || "", e.test ? "ja" : ""]);
      }
      cursor = l.list_complete ? null : l.cursor;
    } while (cursor);
    const csv = zeilen.map((z) => z.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
    return new Response("﻿" + csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=gewinnspiel.csv", "cache-control": "no-store" } });
  }
  return json(400, { fehler: "Unbekannte Anfrage." });
}

export const onRequest = () => json(405, { fehler: "Nur GET oder POST." });
