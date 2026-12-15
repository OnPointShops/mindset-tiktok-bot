/* Eine Adresse für Google: www.vxbes.de und vxbes.pages.dev leiten dauerhaft (301) auf vxbes.de um.
   Warum: Erreicht Google dieselbe Seite unter mehreren Adressen, verteilt sich die Bewertung darauf,
   und im schlimmsten Fall rankt die falsche. Vorschau-Adressen (<hash>.vxbes.pages.dev) bleiben erreichbar,
   damit man neue Versionen vor dem Livegang ansehen kann. */
const UMLEITEN = new Set(["www.vxbes.de", "vxbes.pages.dev"]);

export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (UMLEITEN.has(url.hostname)) {
    url.hostname = "vxbes.de";
    url.protocol = "https:";
    url.port = "";
    return Response.redirect(url.toString(), 301);
  }
  return next();
}
