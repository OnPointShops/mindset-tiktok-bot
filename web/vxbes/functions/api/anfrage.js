/* POST /api/anfrage – nimmt alle Formulare der Seite an (Fläche, Störung, Wunsch, Sorte,
   Vorbestellung, Widerruf) und schickt sie als E-Mail mit Fotos an VXBES.
   Versand über Resend (kostenlos bis 3.000 Mails/Monat). Einstellungen bei Cloudflare Pages:
     RESEND_API_KEY  (Geheimnis)   MAIL_TO  (Empfänger)   MAIL_FROM  (z. B. "VXBES <web@vxbes.de>")
   Fehlt etwas davon, antwortet die Funktion mit 503 und die Seite öffnet stattdessen eine
   fertige E-Mail. So geht nie eine Anfrage verloren und es wird kein falsches "gesendet" gemeldet.
   Gespeichert wird nichts: Die Daten liegen danach nur im Postfach (Datensparsamkeit). */

const MAX_FELDER = 30;
const MAX_ZEICHEN = 5000;
const MAX_FOTOS = 3;
const MAX_BYTES = 8 * 1024 * 1024;

const json = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8" } });

function base64(buf) {
  // Für die Anhänge: in Blöcken umwandeln, weil String.fromCharCode bei großen Bildern sonst abbricht
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function onRequestPost({ request, env }) {
  let form;
  try { form = await request.formData(); } catch { return json(400, { fehler: "Ungültige Anfrage." }); }

  // Bot-Schutz: Unsere Seite schickt mit, wie viele Millisekunden sie offen war. Fehlt das (Skript schickt direkt
  // an die Adresse) oder ging es schneller, als ein Mensch tippen kann, tun wir freundlich und verschicken nichts.
  // Früher war das ein unsichtbares Formularfeld; das hat das iPhone beim automatischen Ausfüllen mitbefüllt.
  if (!(Number(form.get("zx_zeit")) >= 800)) return json(200, { ok: true });

  const felder = [];
  const fotos = [];
  let bytes = 0;
  for (const [k, v] of form) {
    if (k === "zx_zeit") continue;
    if (typeof v === "string") {
      if (felder.length >= MAX_FELDER) return json(413, { fehler: "Zu viele Felder." });
      const t = v.trim();
      if (t) felder.push([k.slice(0, 60), t.slice(0, MAX_ZEICHEN)]);
    } else if (v && v.size) {
      if (!String(v.type).startsWith("image/")) return json(415, { fehler: "Nur Bilder als Anhang." });
      if (fotos.length >= MAX_FOTOS) return json(413, { fehler: "Höchstens 3 Fotos." });
      bytes += v.size;
      if (bytes > MAX_BYTES) return json(413, { fehler: "Fotos zusammen größer als 8 MB." });
      fotos.push({ filename: (v.name || "foto.jpg").replace(/[^\w.\-]/g, "_").slice(0, 80), content: base64(await v.arrayBuffer()) });
    }
  }
  if (!felder.length) return json(400, { fehler: "Leere Anfrage." });

  if (!env.RESEND_API_KEY || !env.MAIL_TO) return json(503, { fehler: "E-Mail-Versand ist noch nicht eingerichtet." });

  const art = (felder.find(([k]) => k === "art") || [, "Anfrage"])[1].slice(0, 80);
  const antwortAn = (felder.find(([k]) => /^e-?mail$/i.test(k)) || [])[1];
  const text = felder.filter(([k]) => k !== "art").map(([k, v]) => `${k}: ${v}`).join("\n")
    + `\n\n— Eingegangen über die Website am ${new Date().toLocaleString("de-DE", { timeZone: "Europe/Berlin" })}`;

  const mail = {
    from: env.MAIL_FROM || "VXBES Website <onboarding@resend.dev>",
    to: String(env.MAIL_TO).split(",").map((s) => s.trim()).filter(Boolean),
    subject: `VXBES · ${art}`,
    text,
    ...(antwortAn && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(antwortAn) ? { reply_to: antwortAn } : {}),
    ...(fotos.length ? { attachments: fotos } : {}),
  };

  try {
    const r = await fetch(`${env.RESEND_API_BASE || "https://api.resend.com"}/emails`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify(mail),
    });
    if (!r.ok) return json(502, { fehler: "E-Mail-Versand fehlgeschlagen." });
    return json(200, { ok: true });
  } catch {
    return json(502, { fehler: "E-Mail-Dienst nicht erreichbar." });
  }
}

export const onRequest = () => json(405, { fehler: "Nur POST." });
