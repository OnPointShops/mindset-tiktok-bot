# VXBES Remote

Eine Fernbedienung für alles im Haus. Lokal, ohne Cloud, ohne Konto.

**So funktioniert es:** Ein kleines Programm (der *Hub*) läuft auf einem Rechner im Heimnetz
und spricht mit Fernseher, Fire TV, Beamer, Konsole und Lampen. Das Handy öffnet die App
über die Adresse des Hubs.

## Ausprobieren mit deinem LG + Fire TV (Mac)

1. Einmal Node.js installieren: https://nodejs.org (LTS).
2. Im Ordner `vxbes-remote` doppelt auf **`start.command`** klicken.
   Das Fenster zeigt eine Adresse (z. B. `http://192.168.178.23:8787`) und eine PIN.
3. Am Handy (gleiches WLAN) die Adresse im Browser öffnen, PIN eingeben.
4. **LG vorbereiten:** Einstellungen → Allgemein → Geräte → „Einschalten über WLAN“ an.
5. **Fire TV vorbereiten:** Einstellungen → Mein Fire TV → Entwickleroptionen → „ADB-Debugging“ an.
   Fehlen die Entwickleroptionen: Mein Fire TV → Info → 7× auf den Gerätenamen klicken.
6. In der App: **Geräte → Hinzufügen → Im WLAN suchen.** LG und Fire TV antippen.
   Am Fernseher erscheint je eine Frage – „Zulassen“ (LG zeigt dabei „LG Remote App“) bzw.
   „Immer zulassen“ + OK (Fire TV).
7. Fire TV einstellen (Zahnrad) → „Lautstärke regeln über: LG“. Dann regelt die Fire-TV-
   Fernbedienung in der App den Ton des LG.
8. **Szenen → Vorlage „Fire TV schauen“.** Prüfen, ob der Fire TV am LG wirklich an HDMI 2
   steckt; sonst im Schritt den richtigen Eingang wählen.

Was nicht klappt: Screenshot oder Satz an den Hauptagenten – `qa` macht daraus einen Test.

## Was es kann

| Gerät | Wie | Kopplung |
|---|---|---|
| LG webOS TV | SSAP (wss 3001 / ws 3000), Touchpad, Text, Apps, Eingänge, WOL | „Zulassen“ am TV |
| Amazon Fire TV, Android/Google TV, Android-Beamer | ADB über Netzwerk (eigene Umsetzung, kein adb nötig) | „Immer zulassen“ am TV |
| Samsung Tizen TV | Websocket 8002 mit Token | „Zulassen“ am TV |
| Sony Bravia | REST + IRCC (Codes liefert der TV) | Pre-Shared Key |
| Roku | ECP (HTTP 8060) | – |
| Beamer (Epson, NEC, Panasonic, BenQ, Sony …) | PJLink (TCP 4352, MD5-Passwort) | optional Passwort |
| PlayStation 4/5 (Beta) | Status per DDP, Wecken mit Remote-Play-Code | – |
| Philips Hue | Bridge-API v1, Lampen + Räume | Knopf auf der Bridge |
| WiZ, Govee (LAN), Shelly Gen1/2, Tasmota, Yeelight | jeweils lokale API | – |
| PC/NAS | Wake-on-LAN | – |
| Home Assistant (Pro) | REST + Token: alles Weitere (IR-Blaster, Klima, Rollläden) | Token |

Dazu: Gerätesuche (SSDP, UDP-Rundrufe, Port-Abfrage), Szenen, Lautstärke-Weiterleitung,
Favoriten-Apps, Wisch-Modus, Haushalts-PIN, Offline-Lizenz.

## Befehle

| Befehl | Wofür |
|---|---|
| `npm start` | Hub starten (Port 8787, ändern mit `PORT=…`) |
| `npm test` | 52 Tests: alle Treiber gegen Simulatoren + HTTP-Schicht + Regressionen |
| `npm run e2e` | App im Browser gegen die Demo-Wohnung durchklicken (braucht Playwright) |
| `npm run demo` | Demo-Wohnung: App auf :8787, virtuelles Wohnzimmer auf :8790 |
| `node test/e2e/record.js` | Website-Videos und Screenshots neu aufnehmen |
| `node tools/lizenz.js init` | **Einmal vor Verkaufsstart:** eigenen Lizenzschlüssel anlegen |
| `node tools/lizenz.js neu` | Nach Zahlungseingang: Pro-Lizenz für einen Kunden erzeugen |

## Ordner

- `hub/` – Server, Gerätetreiber (`hub/drivers/`), Suche, Lizenz, Speicher
- `app/` – Handy-App (Web-App, ohne Build-Schritt)
- `website/` – Marketing-Seite, Support, Download, Rechtstexte (Entwürfe)
- `test/` – Simulatoren (`test/mocks/`), Tests, Browser-Tests, Video-Aufnahme
- `docs/` – Markt, Preise, Wirtschaftlichkeit, Recht (Vorprüfung nicht im Repo)
- `brand/` – Logo, Farben (`tokens.css`), Icon-Generator

## Daten

Der Hub speichert in `~/.vxbes-hub/` (`state.json` Geräte/Szenen, `secrets.json` Kopplungsschlüssel,
nur für den Besitzer lesbar). Nichts verlässt das Heimnetz.

## Lizenzschlüssel – wichtig vor dem Verkauf

Der Hub enthält nur den öffentlichen Schlüssel. Der private Schlüssel wurde bewusst nicht gespeichert.
Bis du `node tools/lizenz.js init` einmal ausführst, sind keine Pro-Lizenzen gültig (sicherer Zustand).
Der private Schlüssel landet in `~/.vxbes-lizenz/` und nie im Repo. Hinweis: Ein früherer Entwicklungsschlüssel
steht noch in der Git-Historie; er hat nie eine Lizenz signiert. Vor dem Verkauf `init` ausführen, dann ist er wertlos.
