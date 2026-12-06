# Was ich noch von Kai brauche

Sortiert nach Wichtigkeit. Nur was nur du kannst.

1. **Anwaltstermin (Wettbewerbsrecht), bevor das erste Video online geht.** Fragenliste und Unterlagen: `REGELN_STAND.md`, Abschnitt 8. Danach die freigegebenen Vorlagen in `einstellungen.json` eintragen. Es läuft keine Frist, aber jeder Post vorher ist ein Risiko.
2. **Neutrale E-Mail und neutralen Instagram-Namen anlegen**, z. B. `jk24.standorte@gmail.com` und `@jk24.automaten`. Kein "vape" im Namen, in der Bio oder im Impressum. Die neue Adresse trage ich in `marke/marke.json` → `kontakt_oeffentlich` ein.
3. **Impressum** im Instagram-Profil verlinken (§ 5 DDG, höchstens zwei Klicks). Es darf selbst nicht werben.
4. **Die 5 Aufbau-Fotos einmal sichten:** `Fotos_pruefen.command`. Ich habe Gesichter, Kennzeichen, die Werbung auf dem LKW, den Hall-Automaten, das Gehäuseschild und den Innenraum unkenntlich gemacht. Prüf, ob dir noch etwas auffällt.
5. **Einwilligung der Leute auf den Fotos** (alle Mithelfer), wenn sie erkennbar bleiben sollen. Bis dahin bleiben die Gesichter unscharf.
6. **LKW mit Fremdwerbung:** Klär, ob du den LKW für JK24 nutzen und zeigen darfst. Ich zeige ihn nur verwischt, aber fremde Firmenwerbung gehört nicht in JK24-Videos.
7. **JK24-Logo ohne "Vapes & More"** als PNG mit transparentem Hintergrund nach `marke/logo.png`. Bis dahin nutze ich ein Wortzeichen in den Markenfarben.
8. **Mehr Fotos, wöchentlich ca. 30 Minuten** (Liste je Woche in `docs/WOCHENPLAN.md`): freie Flächen und Wände, Werkzeug, Hände bei der Montage, Gehäuse von außen ohne Ware und ohne Herstellerschild, Trier-Motive. Ohne Kennzeichen und ohne fremde Werbung.
9. **Wie prüfen deine Automaten das Alter genau** (Ausweis-Chip, Bankkarte, App)? Das brauche ich für korrekte Texte, sobald der Anwalt Jugendschutz freigibt.
10. **10 Minuten am Handy:** die 5 größten Instagram-Accounts zu "Trier" und "Automat Trier" notieren. Instagram lässt mich ohne Login nicht hinein.
11. **48 Stunden nach jedem Post die Zahlen eintragen** (`python3 jk24_social.py kennzahlen`). Ohne sie lernt das System nichts.
12. **Gemini-Schlüssel für KI-Bilder auf dem Mac:** Steht in der `.env` des Hauptprojekts schon `GEMINI_API_KEY=...`, musst du nichts tun. Sonst kostenlos bei aistudio.google.com anlegen und selbst in die `.env` eintragen, nie in den Chat. Hinweis: Im kostenlosen Kontingent darf Google Eingaben zur Verbesserung nutzen; unsere Prompts enthalten nichts Persönliches.

**Zu deinen hochgeladenen Bildern:** Der Flyer "JK24 Vapes & More – Stellplatz gesucht" (Vape-Automat, "24/7 für dich da", Handynummer) darf so nicht online. Das ist genau die verbotene Werbung. Auch für den Druck sollte der Anwalt ihn ansehen. Die VXPES-Entwürfe ("Pure Flavor", Dampf, Packungen) sind für Social Media tabu. VXBES ("More than vibes", Snacks/Drinks) könnte eine neutrale Dachmarke sein, sieht VXPES aber sehr ähnlich. Auch das ist eine Frage für den Anwalt.
13. **Jannek muss schriftlich zustimmen**, bevor er als Cartoon-Figur öffentlich erscheint (ein Satz per Mail oder WhatsApp genügt als Nachweis). Danach trage ich `jannek` in `einstellungen.json` → `figuren.einwilligung` ein.
14. **Kartenfotos:** Auf `karte_autorisierung.jpg` ist eine IBAN lesbar. So ein Bild nie posten. Ich habe es nur lokal abgelegt.
