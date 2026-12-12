# VXBES – Website

Neue Website der Marke **VXBES** (vorher JK24 / VXPES auf jk24.lovable.app).
Reines HTML, CSS und JavaScript: kein Build-Schritt, kein Framework, keine laufenden Kosten.

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html` | Startseite, clean: Standorte, Fläche anbieten, Schritte, Technik, Prämie, Service-Formulare, FAQ, Kontakt |
| `merch.html` | Streetwear im Graffiti-Stil. **Vorschau**, `noindex`, rechtlich noch nicht freigegeben |
| `impressum.html`, `datenschutz.html` | Rechtstexte (Entwurf, offene Punkte sind pink markiert) |
| `styles.css`, `main.js` | Design und Effekte (alle schalten sich bei „Bewegung reduzieren“ ab) |
| `img/`, `fonts/` | Bilder (EXIF/GPS entfernt) und selbst gehostete Schrift (kein Google-Fonts-Abruf) |

Lokal ansehen: `python3 -m http.server 8000` in diesem Ordner, dann http://localhost:8000

## Effekte

Neon-Rauch im Hero (Canvas), Logo zeichnet sich selbst (SVG-Strich-Animation), Scroll-Fortschrittsbalken und
Einblenden beim Scrollen (native CSS Scroll-Timelines mit Fallback), Laufband, Lichtkegel unter dem Mauszeiger,
3D-Neigung der Standortkarten, magnetische Buttons, hochzählende Zahlen, festgepinnte Horizontal-Strecke für die
drei Schritte, sich drehendes X im Hintergrund. Merch: aufgesprühtes Logo, Absperrbänder, Farbtropfen am Cursor,
Story, die Wort für Wort aufleuchtet.

## Online gehen – günstigster Weg

1. **Hosting: Cloudflare Pages (0 €).** Ordner `web/vxbes` als Projekt verbinden, kein Build-Befehl, Ausgabeordner `/`.
   Alternativ GitHub Pages (0 €), dann muss das Repo aber öffentlich bleiben.
2. **Domains:** `vxbes.de` bei einem deutschen Registrar (z. B. INWX, Strato, IONOS; grob 5–15 €/Jahr),
   `vxbes.com` z. B. direkt bei Cloudflare Registrar (Selbstkostenpreis). `.com` leitet per 301 auf `.de`.
3. **Alte Adresse:** jk24.lovable.app kann nicht per Server auf die neue Domain umleiten. Dort einen Hinweis
   „Wir sind umgezogen“ mit Link setzen und erst nach einigen Wochen abschalten.
4. **Phase 2 – echte Formulare (0 €):** Cloudflare Pages Functions + D1-Datenbank speichern Anfragen inkl. Foto,
   Benachrichtigung per Mail. Ersetzt das heutige „E-Mail vorbereiten“. Den Adminbereich aus Lovable
   (Buchhaltung, Belege, Bestand) erst danach und getrennt neu bauen.

## Vor dem Livegang (Pflicht)

- [ ] Merch-Seite: Freigabe durch Fachanwalt (Werbeverbot E-Zigaretten § 19 TabakerzG). Bis dahin Link in der Navigation entfernen.
- [ ] Standortfotos zeigen noch die alte Front „VAPES / JK24“. Neue Front mit VXBES folieren und neu fotografieren.
- [ ] Impressum: Inhaber-Schreibweise und Steuerstatus bestätigen, OS-Link bleibt entfernt (Plattform seit 20.07.2025 abgeschaltet).
- [ ] Datenschutz: Hosting-Anbieter eintragen.
- [ ] Versicherungsumfang und Art der Altersprüfung belegen, sonst Texte weiter abschwächen.
- [ ] Beteiligungsmodell öffentlich nennen oder bewusst bei „individuell“ bleiben.
- [ ] Nichts aus der Lovable-Übergabedatei ins Repo: Sie ist vertraulich und dieses Repo ist öffentlich.
