# Fehlerprotokoll

Laufende Fehler schreibt die Pipeline selbst nach `daten/lauf.log` (lokal). Hier stehen die
Fehler aus dem Aufbau und wie sie gelöst wurden.

| Datum | Fehler | Ursache | Lösung |
|---|---|---|---|
| 05.12.2026 | jk24.lovable.app nicht abrufbar (403 / DNS) | Netzwerk-Sperre der Cloud-Sitzung | Farben aus Kais Markenboards übernommen; Logo-Datei fehlt noch (Liste "Was ich von Kai brauche") |
| 05.12.2026 | Gesetzesseiten (gesetze-im-internet.de, it-recht-kanzlei.de) gesperrt | Netzwerk-Sperre | Recht hat über Websuche gearbeitet, jede Aussage ist markiert [V]/[S]/[E]. Volltext prüft der Anwalt |
| 05.12.2026 | Instagram-/TikTok-Profile nicht einsehbar | Login-Sperre der Plattformen | Analyse aus Berichten und Suchergebnissen, Lücken in `docs/MARKT_UND_TRENDS.md` markiert. Kai notiert 10 Min. am Handy die größten Trier-Accounts |
| 05.12.2026 | `cv2.CascadeClassifier` fehlt | OpenCV 5 hat die Haar-Kaskaden ausgelagert | Auf 4.12 festgelegt (wie auf Kais Mac). Fehlt die Funktion, läuft der Code ohne Automatik weiter |
| 05.12.2026 | Kennzeichen-Erkennung verwischte halben Automaten | Haar-Fehltreffer, große Ränder | Treffer über 22 % Bildbreite verworfen, Kennzeichen nur bei Seitenverhältnis 2–6, manuelle Bereiche ohne Zusatzrand |
| 05.12.2026 | Textfilter sperrte "gesucht" und "Software" | Muster ohne Wortgrenze ("sucht", "ware") | Kurze Wörter nur als ganzes Wort, lange ab Wortanfang; Selbsttest `selbsttest.py` |
| 05.12.2026 | Caption mit "Link in der Bio", obwohl es keinen Link gibt | CTA aus der Hook-Bank | CTAs mit "Bio/Link" nur, wenn in `marke.json` eine Webseite steht |
| 05.12.2026 | Keine Automatenfotos auf dem Mac gefunden | Fotos lagen nur auf dem Handy | Kai hat 16 Bilder hochgeladen. 5 Aufbau-Fotos sind nutzbar, 11 nicht (Produkt, "VAPES", VXPES-Material, Flyer) |
