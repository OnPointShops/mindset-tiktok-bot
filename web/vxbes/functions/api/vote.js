/* /api/vote – Community-Voting für den Shop: Welche Teile gefallen am besten?
   GET  liefert die echten Zählerstände { stimmen: { "<produkt-id>": n }, gesamt }.
   POST { id } zählt eine Stimme.
   Speicher: Cloudflare KV mit der Bindung DATEN (im Pages-Projekt unter Einstellungen → Bindungen; derselbe Speicher dient dem Newsletter).
   Fehlt die Bindung, antwortet die Funktion mit 503 und die Seite blendet das Voting aus.
   So werden nie ausgedachte Zahlen gezeigt.
   Gegen Mehrfachstimmen: im Browser (localStorage) und hier ein Hash aus IP, Tag und Produkt,
   der nach 24 Stunden von selbst verfällt. Die IP selbst wird nie gespeichert. */

const json = (status, obj, extra = {}) => new Response(JSON.stringify(obj), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
});

async function produktIds(request, env) {
  // Nur Teile aus dem echten Katalog dürfen Stimmen bekommen (sonst könnte jeder Fantasie-IDs anlegen)
  const url = new URL("/shop/produkte.json", request.url);
  const r = env.ASSETS ? await env.ASSETS.fetch(url) : await fetch(url);
  const d = await r.json();
  return new Set((d.produkte || []).filter((p) => p.aktiv !== false).map((p) => p.id));
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function onRequestGet({ request, env }) {
  if (!env.DATEN) return json(503, { fehler: "Voting ist noch nicht eingerichtet." });
  const ids = await produktIds(request, env);
  const stimmen = {};
  await Promise.all([...ids].map(async (id) => { stimmen[id] = parseInt(await env.DATEN.get("v:c:" + id), 10) || 0; }));
  const gesamt = Object.values(stimmen).reduce((s, n) => s + n, 0);
  return json(200, { stimmen, gesamt });
}

export async function onRequestPost({ request, env }) {
  if (!env.DATEN) return json(503, { fehler: "Voting ist noch nicht eingerichtet." });
  let id;
  try { ({ id } = await request.json()); } catch { return json(400, { fehler: "Ungültige Anfrage." }); }
  id = String(id || "").slice(0, 60);
  const ids = await produktIds(request, env);
  if (!ids.has(id)) return json(404, { fehler: "Unbekanntes Teil." });

  const ip = request.headers.get("cf-connecting-ip") || "";
  const tag = new Date().toISOString().slice(0, 10);
  // Geheimes Salz, das jeden Tag neu gewürfelt wird und nach 2 Tagen verschwindet: So lässt sich
  // der Hash nicht durch Durchprobieren aller IPv4-Adressen zurückrechnen (Vorprüfung recht).
  let salz = await env.DATEN.get("v:salz:" + tag);
  if (!salz) {
    salz = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
    await env.DATEN.put("v:salz:" + tag, salz, { expirationTtl: 2 * 86400 });
  }
  const sperre = "v:s:" + (await sha256(`${salz}|${ip}|${id}`)).slice(0, 32);
  if (ip && (await env.DATEN.get(sperre))) return json(409, { fehler: "Für dieses Teil hast du heute schon abgestimmt." });

  const n = (parseInt(await env.DATEN.get("v:c:" + id), 10) || 0) + 1;
  await env.DATEN.put("v:c:" + id, String(n));
  if (ip) await env.DATEN.put(sperre, "1", { expirationTtl: 86400 });
  return json(200, { ok: true, id, stimmen: n });
}

export const onRequest = () => json(405, { fehler: "Nur GET oder POST." });
