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
