# VXBES online bringen – Schritt für Schritt

Kosten: 0 € (Cloudflare Free). Dauer: etwa 20 Minuten Klicken, dann bis zu 24 Stunden Warten auf die Umstellung.

## 1. Cloudflare-Konto (5 Min.)

1. https://dash.cloudflare.com/sign-up → mit deiner E-Mail registrieren, Mail bestätigen.
2. Zwei-Faktor-Anmeldung einschalten (Profil → Authentifizierung). Das Konto ist ab jetzt der Schlüssel zur Website.

## 2. Domain zu Cloudflare holen (5 Min. + Wartezeit)

1. In Cloudflare: **Domain hinzufügen** → `vxbes.de` → Tarif **Free** wählen.
2. Cloudflare zeigt zwei **Nameserver** (z. B. `anna.ns.cloudflare.com`). Die zwei Namen kopieren.
3. Bei INWX: **Domains → vxbes.de → Nameserver** → „eigene Nameserver“ → die zwei Namen von Cloudflare eintragen → speichern.
4. Warten, bis Cloudflare „Aktiv“ meldet (meist unter einer Stunde, maximal 24 Stunden). Es kommt eine Mail.

## 3. Website verbinden (10 Min.)

1. Cloudflare: **Workers & Pages → Erstellen → Pages → Mit Git verbinden** → GitHub freigeben → Repo `mindset-tiktok-bot` wählen.
2. Einstellungen:
   - Produktionszweig: `main` (der Hauptagent führt die Website vorher dorthin zusammen)
   - Framework: **Keins**, Build-Befehl: **leer lassen**
   - Stammverzeichnis (Root directory): `web/vxbes`
   - Ausgabeverzeichnis: `.`
3. **Speichern und bereitstellen.** Nach 1 Minute läuft die Seite unter `xxx.pages.dev`.
4. Im Projekt: **Benutzerdefinierte Domains** → `vxbes.de` hinzufügen, dann `www.vxbes.de`. Cloudflare richtet alles selbst ein, das Schloss (https) inklusive.

## 4. Formulare scharf schalten (optional, später)

Projekt → **Einstellungen → Variablen und Geheimnisse**: `RESEND_API_KEY`, `MAIL_TO` (siehe README). Ohne sie öffnen die Formulare beim Kunden das Mailprogramm. Es geht also nichts verloren.

## Bevor du die Adresse herumschickst

- Pinke Hinweise auf Impressum, Datenschutz und den Shop-Rechtsseiten sind für Besucher sichtbar. Die müssen weg, wenn die Angaben geklärt sind.
- Der Shop bleibt bis zur Anwaltsfreigabe für Google unsichtbar (`noindex`). Der Link im Menü der Startseite ist aber da. Wenn der Shop noch nicht öffentlich sein soll, sag Bescheid, dann blende ich ihn aus.
