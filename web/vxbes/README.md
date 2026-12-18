# VXBES – Website

Neue Website der Marke **VXBES** (vorher JK24 / VXPES auf jk24.lovable.app).
Reines HTML, CSS und JavaScript: kein Build-Schritt, kein Framework, keine laufenden Kosten.

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html` | Startseite, clean: Standorte, Fläche anbieten, Schritte, Technik, Prämie, Service-Formulare, FAQ, Kontakt |
| `shop/` | Streetwear-Shop im Graffiti-Stil (Vorbestellung, Warenkorb, Kasse). `noindex`, rechtlich noch nicht freigegeben |
| `shop/produkte.json` | **Die eine Datei mit allen Shop-Daten**: Produkte, Preise (in Cent), Farben, Größen, Versand, Termine, Kassen-Modus |
| Startseite, Teil „Streetwear“ | Zeigt 4 Artikel aus `produkte.json` (Liste `want` in `main.js`). Neue Preise oder Fotos erscheinen dort automatisch |
| Startseite, Live-Status | Öffnungszeiten stehen als `data-open="11-23"` an der Standortkarte in `index.html` (`0-24` = rund um die Uhr) |
| Startseite, Netzkarte | SVG in `index.html`. Neuer Standort: Punkt mit Klasse `pin live` kopieren und Lage anpassen |
| `shop/agb.html`, `widerruf.html`, `versand.html`, `danke.html` | Rechtstexte des Shops (Entwurf, pink markiert) und Danke-Seite nach Zahlung |
| `functions/api/anfrage.js` | Schickt Formulare und Vorbestellungen per Mail (Resend), Fotos als Anhang |
| `functions/api/vote.js` | Community-Voting (Herzen + Rangliste im Shop). Braucht KV-Bindung `DATEN`; ohne sie verschwindet das Voting, es werden nie erfundene Zahlen gezeigt |
| `functions/api/gewinnspiel.js` | Gewinnspiel + Newsletter mit Double-Opt-in. Speichert in `DATEN`, Bestätigungsmail über Resend. Liste als Tabelle: `vxbes.de/api/gewinnspiel?export=<GEWINNSPIEL_EXPORT_KEY>` |
| `standortfinder/` | Landingpage „Standortbringer by VXBES“ (Warteliste für das Standort-Werkzeug). Reiter „Standortbringer“ auf der Startseite. |
| `functions/api/warteliste.js` | Warteliste mit Double-Opt-in, gleiche Einstellungen wie das Gewinnspiel. Liste als Tabelle: `vxbes.de/api/warteliste?export=<GEWINNSPIEL_EXPORT_KEY>` |
| `shop/gewinnspiel.html` | Teilnahmebedingungen (Entwurf). Termine und Anzahl kommen aus `produkte.json` → `einstellungen.gewinnspiel` |
| `functions/api/checkout.js` | Startet Stripe-Zahlung; Preise kommen immer vom Server, nie aus dem Browser |
| `_redirects`, `_headers`, `404.html`, `robots.txt`, `sitemap.xml` | Alte Lovable-Adressen umleiten, Sicherheitsheader, Suchmaschinen |
| `img/ware/` | Produktfotos mit aufgesetztem Druck (aus Herstellerfotos gebaut; Bildrechte beim Lieferanten bestätigen) |
| `tests/` | Automatische Prüfung (siehe unten) |
| `impressum.html`, `datenschutz.html` | Rechtstexte (Entwurf, offene Punkte sind pink markiert) |
| `styles.css`, `main.js` | Design und Effekte (alle schalten sich bei „Bewegung reduzieren“ ab) |
| `img/`, `fonts/` | Bilder (EXIF/GPS entfernt) und selbst gehostete Schrift (kein Google-Fonts-Abruf) |

Lokal ansehen: `python3 -m http.server 8000` in diesem Ordner, dann http://localhost:8000

## Effekte

Neon-Rauch im Hero (Canvas), Logo zeichnet sich selbst (SVG-Strich-Animation), Scroll-Fortschrittsbalken und
Einblenden beim Scrollen (native CSS Scroll-Timelines mit Fallback), Laufband, Lichtkegel unter dem Mauszeiger,
3D-Neigung der Standortkarten, magnetische Buttons, hochzählende Zahlen, festgepinnte Horizontal-Strecke für die
drei Schritte, sich drehendes X im Hintergrund. Shop: aufgesprühtes Logo, Absperrbänder, Farbtropfen am Cursor,
Story, die Wort für Wort aufleuchtet, Produktbilder in Live-Farbe.

## Online gehen – günstigster Weg

1. **Hosting: Cloudflare Pages (0 €).** Ordner `web/vxbes` als Projekt verbinden, kein Build-Befehl, Ausgabeordner `/`.
   Alternativ GitHub Pages (0 €), dann muss das Repo aber öffentlich bleiben.
2. **Domains:** `vxbes.de` bei einem deutschen Registrar (z. B. INWX, Strato, IONOS; grob 5–15 €/Jahr),
   `vxbes.com` z. B. direkt bei Cloudflare Registrar (Selbstkostenpreis). `.com` leitet per 301 auf `.de`.
3. **Alte Adresse:** jk24.lovable.app kann nicht per Server auf die neue Domain umleiten. Dort einen Hinweis
   „Wir sind umgezogen“ mit Link setzen und erst nach einigen Wochen abschalten.
4. **Formulare per Mail (0 €):** Resend-Konto (3.000 Mails/Monat frei), Absender-Domain bestätigen. Fehlt der
   Schlüssel, öffnet die Seite automatisch das Mailprogramm. Nichts geht verloren.
5. **Den Adminbereich aus Lovable** (Buchhaltung, Belege, Bestand) erst danach und getrennt neu bauen.

## Gewinnspiel starten

1. In `shop/produkte.json` unter `einstellungen.gewinnspiel` Ende, Auslosung und Anzahl eintragen.
2. Vorschau ansehen: `vxbes.de/shop/?vorschau=1#gewinnspiel` (Absenden ist dort gesperrt).
3. Nach Anwalt-Check und Ja von Kai und Janek: `"aktiv": true`. Nach dem Ende schließt das Formular von selbst.

## Shop: drei Kassen-Modi (`kasse` in `produkte.json`)

| Modus | Was passiert | Wann |
|---|---|---|
| `anfrage` | Kunde schickt Vorbestellung per Formular, Bestätigung und Rechnung kommen von uns | Jetzt, um Nachfrage zu testen |
| `extern` | „Im Shop kaufen“ öffnet `extern_url` je Produkt (z. B. Spreadshop: keine Fixkosten, Druck + Versand dort) | Günstigster Start |
| `stripe` | Eigene Kasse mit Karte/PayPal/Klarna über Stripe Checkout | Wenn genug Stückzahl läuft |

Umschalten heißt: ein Wort in `produkte.json` ändern. `kleinunternehmer` true/false ändert alle Steuerhinweise.

### Schlüssel (nur in Cloudflare → Pages → Einstellungen → Variablen, nie ins Repo)

| Name | Wofür |
|---|---|
| `RESEND_API_KEY` | Mails verschicken |
| `MAIL_TO` | Wohin Anfragen gehen |
| `MAIL_FROM` | Absender, z. B. `VXBES <info@vxbes.de>` (Domain muss bei Resend bestätigt sein) |
| `GEWINNSPIEL_EXPORT_KEY` | Langes Zufallswort für den Export der Gewinnspiel-Liste |
| Bindung `DATEN` (KV) | Speicher für Voting und Gewinnspiel (Einstellungen → Bindungen → KV-Namespace) |
| `STRIPE_SECRET_KEY` | Nur im Modus `stripe` |
| `STRIPE_AGB_HAKEN` | `1` = Kunde muss bei Stripe AGB anhaken (optional) |

## Prüfen

```bash
node tests/funktionen.test.mjs   # Katalog, Preise, Server-Funktionen (ohne Internet)
node tests/e2e.mjs               # Ganze Seite im Browser: Formulare, Warenkorb, Stripe (mit Attrappen)
```
`e2e.mjs` braucht `wrangler` und Playwright.

## Vor dem Livegang (Pflicht)

- [ ] Shop: Freigabe durch Fachanwalt (Werbeverbot E-Zigaretten § 19 TabakerzG, gleiche Marke). Bis dahin `noindex` lassen.
- [ ] Shop: echte Preise, Fotos (`foto` je Produkt), Material, Termine eintragen; alle `"beispiel": true` entfernen.
- [ ] Shop: Steuerstatus klären und `kleinunternehmer` setzen; Verpackungsregister LUCID; Herstellerangaben (GPSR) des Druckpartners.
- [ ] Shop: AGB und Widerruf prüfen lassen.
- [ ] Shop: Nutzungsrecht an den Herstellerfotos (James & Nicholson, Mascot) schriftlich vom Lieferanten; echte Hoodie-Fotos; simulierte Farben durch echte Fotos ersetzen; Materialangaben der Fleecejacken eintragen.
- [ ] Rauch-Effekt im Hero der Startseite mit prüfen lassen („Dampf-Optik“).
- [ ] Standortfotos zeigen noch die alte Front „VAPES / JK24“. Neue Front mit VXBES folieren und neu fotografieren.
- [ ] Impressum: Inhaber-Schreibweise und Steuerstatus bestätigen, OS-Link bleibt entfernt (Plattform seit 20.07.2025 abgeschaltet).
- [ ] Datenschutz: Auftragsverarbeitungsverträge (Cloudflare, Resend, Stripe) abschließen.
- [ ] Versicherungsumfang und Art der Altersprüfung belegen, sonst Texte weiter abschwächen.
- [ ] Beteiligungsmodell öffentlich nennen oder bewusst bei „individuell“ bleiben.
- [ ] Nichts aus der Lovable-Übergabedatei ins Repo: Sie ist vertraulich und dieses Repo ist öffentlich.

## Wichtig nach Änderungen an CSS oder JS

Alle HTML-Seiten laden `styles.css`, `main.js` usw. mit einer Versionsnummer (`?v=20261214c`).
Wer eine CSS- oder JS-Datei ändert, setzt die Nummer in allen HTML-Dateien neu, sonst zeigen
Handys noch die alte Gestaltung mit dem neuen Inhalt:

    cd web/vxbes && V=$(date +%Y%m%d%H%M) && sed -i -E "s/\?v=[0-9a-z]+/?v=$V/g" *.html shop/*.html

## Suchmaschinen (SEO)

- Eine Adresse für Google: `functions/_middleware.js` leitet `www.vxbes.de` und `vxbes.pages.dev` per 301 auf `vxbes.de` um.
- Unterseiten mit eigenem Suchbegriff: `standorte/gusterath/`, `standorte/trier-tarforst/`, `flaeche-anbieten/`, `standortfinder/`. Jede hat Titel, Beschreibung, Canonical und strukturierte Daten (LocalBusiness, FAQ, Brotkrumen).
- `sitemap.xml` enthält nur Seiten, die Google finden soll. Impressum und Datenschutz sind `noindex`, der Shop bleibt bis zur Anwaltsfreigabe gesperrt (robots.txt und `noindex`).
- Keine Produktbegriffe im Text (§ 19 TabakerzG). Die Automatenfotos zeigen auf Kais Entscheidung die Originalbeklebung; ob das zulässig ist, klärt der Anwalt.

### Wissen-Seiten (`/wissen/`)

40 Ratgeberseiten zu Fragen, die Flächengeber und Kunden bei Google eingeben, plus Übersicht. Ohne Produktbegriffe (§ 19 TabakerzG). Rechtlich vorgeprüft; offen bleiben: Versicherungsnachweis, Prämienbedingungen, Ladenöffnungs- und Sonntagsfrage, Werbewirkung der Standort-Seiten (Anwalt). Sitemap in der Google Search Console einreichen.
