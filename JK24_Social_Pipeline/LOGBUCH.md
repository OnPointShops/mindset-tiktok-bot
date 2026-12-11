# Logbuch

## 05.12.2026: Aufbau

**Team, das gearbeitet hat:** Hauptagent (Aufbau, Code), `recht` (Rechtslage, Wortlisten),
`marketing` (Instagram/TikTok-Analyse, Hook-Bank, Wochenplan), Recherche-Agent (Tool-Vergleich).

**Entscheidungen und Gründe**
1. **Video-Technik: Pillow + ffmpeg statt MoviePy/Remotion.** MoviePy verlangt Pillow < 12, das hätte bekannte Sicherheitslücken. Remotion ist ab 4 Mitarbeitenden lizenzpflichtig und braucht Node. Auf dem Intel-Mac (macOS 13, 8 GB) ist alles schon installiert.
2. **Keine Stimme als Standard.** Reels werden meist stumm geschaut. Eine KI-Stimme wäre kennzeichnungspflichtig. edge-tts nutzt einen Microsoft-Dienst inoffiziell und ist kommerziell ungeklärt. Wer eine Stimme will: Piper mit der Thorsten-Stimme (CC0).
3. **Musik selbst komponiert.** Damit gibt es keine Rechte Dritter, keine GEMA und keine Content-ID-Sperren. Eigene Tracks werden nur mit einer Lizenzdatei daneben benutzt.
4. **Keine Bild-zu-Video-KI.** Kein Modell läuft auf dem Mac (sie brauchen 24 GB oder mehr auf einer GPU). Sie wären KI-Inhalt mit Kennzeichnungspflicht und haben teils Lizenzfallen (HunyuanVideo gilt nicht in der EU, SVD hat eine Umsatzgrenze).
5. **Kein Workflow-Tool (n8n etc.).** n8n ist nicht Open Source und hatte 2025/26 kritische Lücken. Ein launchd-Job und Python reichen.
6. **Untertitel = Wort-für-Wort-Text im Bild + .srt.** Den Text kennen wir aus dem Skript, eine Spracherkennung (Whisper) ist dafür unnötig.
7. **Recht:** `jk24vapes@gmail.com` erscheint nirgends öffentlich, Kontakt läuft per DM, bis es eine neutrale Adresse gibt. Jugendschutz-Vorlage ist gesperrt, bis ein Anwalt sie freigibt (Risiko hoch). "24/7", "rund um die Uhr" und "nachts" gelten als Grenzwörter, weil Verfügbarkeit den Verkauf fördert.
8. **Markenfarben** aus Kais Markenboards: Pink #FF2D8E, Schwarz #0D0D0D, Weiß. jk24.lovable.app war aus der Cloud gesperrt.
9. **Hashtags höchstens 5:** Diese Grenze gilt bei Instagram seit Dezember 2025.
10. **Wochenplan:** Di 09:30 Standortsuche, Do 19:00 Team/Alltag, So 18:00 Community/Standortsuche. Der Tageslauf baut täglich Vorrat, höchstens 7 offene Videos.

**Test:** Drei Probevideos aus Kais Aufbau-Fotos (Standortsuche, Team, Alltag): 11–13 s, 1080×1920, H.264/AAC, je etwa 25 s Renderzeit. Ergebnis jeweils "Mensch prüfen", weil die Fotos ungesichtet sind und keine Anwaltsfreigabe vorliegt.
Außerdem getestet: Lauf ohne Fotos (nur Markenflächen), gesperrte Vorlage (Warnung), Selbsttest des Textfilters (OK).

## 05.12.2026 (abends): Neuer Look "street"

Kai fand die ersten Videos langweilig und hat Markenbilder geschickt (Graffiti, Neon, Pink-Spritzer).
Neuer Cutter `jk24/render_street.py`, jetzt Standard (`einstellungen.json` → `video.stil`):
- Fotos im Dreiton-Look (violett/magenta/weiss) mit Filmkorn und Vignette, Ziegelwand mit Neonlicht für Szenen ohne Foto
- Versalien (Anton) mit pinkem Versatz, Woerter knallen im Achteltakt rein, Bild ruckt und zoomt auf dem Beat
- Pinselstrich mit laufenden Tropfen hinter der Schlusszeile, Farbspritzer, Lichtfunkeln
- Neon-Ring zeichnet sich um den Hook, Abschlusskarte mit Ring, Logo und Krone
- Farbwischer als Szenenwechsel, Szenen auf ganze Schlaege gerundet
- Musik: eigener Trap-Beat (140 BPM, 808, Clap, Hi-Hat-Rolls), weiter Eigenproduktion
- Bewusst nicht uebernommen: Dampf/Rauch, Schriftzug "VAPES", VXPES-Logo (Produktwerbung)
- Schriften: Anton (OFL), Permanent Marker (Apache 2.0)
Der alte ruhige Look bleibt als `stil: "clean"`.

## 05.12.2026 (spät): KI-Bilder wie eine Agentur

Kai wollte erfundene, realistische Bilder statt nur eigener Fotos. Neues Modul `jk24/bilder_ki.py`:
- Gemini-Bildmodelle („Nano Banana 2“ `gemini-3.1-flash-image`, Rückfall auf Pro und ältere Namen), Format 9:16. Gemini-Bilder tragen zusätzlich das unsichtbare SynthID-Wasserzeichen.
- Motivbibliothek nach Fotoordnern (standort, werkstatt, trier, alltag). Erlaubt: leere Flächen, Werkzeug, Hände mit Handschuhen, Transporter, Mosel- und Altstadtstimmung.
- Verboten im Prompt: Gesichter, Schrift, Logos, Kennzeichen, Ware, Dampf, Preise, Wahrzeichen. Grund: Produktwerbung (TabakerzG § 19), erfundene Personen und vorgetäuschte Standorte (UWG § 5) wären täuschend.
- Kennzeichnung dreifach: Schild „KI-generiertes Bild“ im Video, Satz in Caption und Alt-Text, Rechtsprüfung „Mensch prüfen“ mit Erinnerung an das Plattform-Label (Instagram „KI-Info“, TikTok „KI-generierte Inhalte“; AI Act Art. 50).
- Tageslauf füllt einen Vorrat von 12 KI-Bildern auf (2 pro Lauf). Ohne `GEMINI_API_KEY` in der `.env` passiert nichts, die Pipeline läuft mit echten Fotos weiter.
- Test in der Cloud: kein Schlüssel vorhanden, Rückfall funktioniert. Label im Bild geprüft. Echte KI-Bilder entstehen erst auf dem Mac.
Quellen: ai.google.dev/gemini-api/docs/image-generation (abgerufen 05.12.2026).

## 06.12.2026: Cartoon-Figuren Kai und Jannek

Kai wollte Figuren, die aussehen wie er und Jannek, in allen Videos, dazu einen eigenen Cartoon-Stil. Später kam der Wunsch „Simpsons-Stil“.
- Neues Modul `jk24/figuren.py`: Figuren aus einfachen Formen gezeichnet (Pillow), Arme mit Zwei-Gelenk-IK. Sechs Posen: stehen, zeigen, winken, Daumen hoch, Maßband, Schulterzucken. Dazu Blinzeln, Atmen und ein Mund, der im Achteltakt spricht.
- Kai: Locken mit hellen Spitzen, Vollbart, Ohrtunnel, Tattoos, schwarzer Hoodie, helle Cargohose. Jannek: Cap rückwärts, Dreitagebart, schlank, dunkle Kleidung.
- Stil an TV-Cartoons angelehnt (Kulleraugen, dünne Kontur, Hände mit 4 Fingern). **Bewusst kein Simpsons-Nachbau:** Gelbe Haut, Überbiss und Kopfformen sind geschützte Gestaltung von Disney/Fox, das gäbe eine Abmahnung.
- Rechtsprüfung neu: „Cartoon-Figuren“ steht immer auf „Mensch prüfen“. Grund 1: Jannek muss schriftlich einwilligen (KUG § 22). Grund 2: Ein Cartoon könnte Jugendliche ansprechen, das ist eine Frage für den Anwalt.
- Kais Bilder vom 06.12. liegen lokal in `eingabe/marketing/Vince/` (nicht im Repo). Fast alle zeigen Ware, Preise oder den Schriftzug „VAPES“. Die beiden KI-Bilder (Dampf, Models, „VAPE IT. LOVE IT.“) sind klare Tabakwerbung und dürfen nicht veröffentlicht werden.

## 07.12.2026: Cartoon-Geschichte „Montage“
`jk24/geschichten.py`, Befehl `python3 jk24_social.py montage`: Kai und Jannek tragen ein neutrales Gehäuse herein (ohne „VAPES“, ohne Ware), messen, bohren, heben es auf den Pfosten. Dazu kommen die Logo-Karte und neue Posen in `figuren.py` (tragen, bohren, heben). 16,3 s, Ergebnis „Mensch prüfen“ (Einwilligung Jannek, Anwalt).

## 11.12.2026: Eigene Clips schneiden
`jk24/clip.py`, Befehl `python3 jk24_social.py clip <video> ["Zeile 1" "Zeile 2"] [--ki]`. Aus jedem Handyvideo wird ein 9:16-Reel: weicher Hintergrund, Clip als Karte mit Neon-Schein, Zeitlupe auf ganze Takte, Slogan im Beat, Logo-Karte, eigene Musik. Rote Fremdmarken (z. B. der Nachbarautomat) werden verfolgt und unscharf gemacht.
Erster Lauf: Kais Clip mit dem neuen VXBES-Design, Slogan „Neues Design. Neue Standorte.“, 10,3 s. **Ergebnis „nicht ok“ für öffentliche Kanäle:** Automat mit Produktmarke und Warenfenster, jemand bedient ihn, dazu „Neue Standorte“. Das ist nach Vorprüfung Online-Werbung für E-Zigaretten (TabakerzG § 19). Nutzbar zum Direktversand an einzelne Standortpartner, nach Rücksprache mit dem Anwalt. Im Clip steht ein „CapCut AI“-Wasserzeichen, deshalb ist „KI-bearbeitet“ eingeblendet.
