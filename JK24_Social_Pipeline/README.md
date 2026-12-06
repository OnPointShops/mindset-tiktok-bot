# JK24 Social Pipeline

Aus Fotos von Standorten und Automaten werden fertige Instagram-Reels (9:16, 10–20 s),
mit Texten im Bild, Musik, Logo, Untertiteln, Caption, Hashtags, Alt-Text und einer
Rechtsprüfung je Video. **Nichts wird automatisch veröffentlicht.** Jedes Video landet in
`zur_freigabe/`, du schaust es an, gibst es frei und postest es selbst.

> Vorprüfung, entscheiden muss ein Anwalt. JK24 verkauft E-Zigaretten. Online-Werbung dafür
> ist verboten (TabakerzG § 19), und das kann auch neutrale Firmenbeiträge treffen.
> Bevor das erste Video online geht: Anwaltstermin (Fragenliste in `REGELN_STAND.md`, Abschnitt 8).

## Bedienung

| Was | Wie |
|---|---|
| Einmal einrichten (Mac) | Terminal öffnen, in diesen Ordner gehen, `./install_mac.sh`. Danach baut der Mac jeden Morgen um 06:40 ein Video. |
| Neue Fotos sichten | Doppelklick `Fotos_pruefen.command`. Einmal pro Foto, danach wird es beliebig oft genutzt. |
| Videos freigeben | Doppelklick `Freigabe.command`. Die Caption liegt danach in der Zwischenablage. |
| Sofort ein Video bauen | Doppelklick `JK24_Social.command` |
| Zahlen nach dem Posten eintragen | `python3 jk24_social.py kennzahlen` (48 Stunden nach dem Post, Werte aus Instagram-Insights) |
| KI-Bilder auf Vorrat erzeugen | `python3 jk24_social.py bilder 4` (macht der Tageslauf auch selbst, bis 12 auf Vorrat liegen) |
| Überblick | `python3 jk24_social.py status` |

## Ordner

```
eingabe/fotos/       deine Fotos (Unterordner: standort, gehaeuse, team, werkstatt, trier)
zur_freigabe/<id>/   Video, cover.jpg, caption.txt, hashtags.txt, alt_text.txt,
                     untertitel.srt, musik_lizenz.txt, rechtspruefung.md, meta.json
freigegeben/         was du freigegeben hast
aussortiert/         was die Prüfung gesperrt hat (mit Grund)
daten/               fotos.json (Sichtung), kennzahlen.csv, verlauf.json, lauf.log
vorlagen/            hook_bank.json (Marketing), vorlagen.json, wortliste.json (Recht)
marke/               Farben, Schriften (Inter, OFL-Lizenz), später logo.png
docs/                Tool-Vergleich, Markt und Trends, Wochenplan
```
`eingabe/fotos`, Videos und `daten/` kommen nie ins Git-Repo (Datenschutz).

## Das Team in der Pipeline

Jede Rolle ist ein eigenes Modul in `jk24/`. So kann man eine Rolle verbessern, ohne die anderen anzufassen.

| Rolle | Modul | Aufgabe |
|---|---|---|
| Redaktion | `redaktion.py` | Hook, Szenen, Caption, Hashtags (max. 5), Alt-Text. Quellen: Trend-Formate, Hook-Bank, optional KI. Jeder Text muss ohne Treffer durch den Filter. |
| Figuren | `figuren.py` | Kai und Jannek als TV-Cartoon (selbst gezeichnet, keine KI): große Kulleraugen, dünne Kontur, flache Farben. Sie zeigen, messen, winken und sprechen im Takt. Ein- und ausschalten in `einstellungen.json` → `figuren`. Kein Simpsons-Nachbau: Gelbe Haut und Disney-Kopfformen wären fremde Markenrechte. |
| KI-Bildredaktion | `bilder_ki.py` | Realistische Motive per Gemini („Nano Banana“), wenn echte Fotos knapp sind: leere Wände, Werkzeug, Hände, Stadtstimmung. Nie Ware, Schrift, Gesichter oder ein vorgetäuschter JK24-Standort. Jedes KI-Bild trägt im Video „KI-generiertes Bild“, die Caption einen Hinweis. Ohne Schlüssel geht es ohne KI-Bilder weiter. |
| Fotoredaktion | `fotos.py` | EXIF/GPS entfernen, Gesichter und Kennzeichen automatisch unscharf (OpenCV), zusätzliche Bereiche aus `daten/fotos.json`, iPhone-HEIC umwandeln |
| Ton | `musik.py`, `ton.py` | Eigener Trap-Beat (140 BPM), Schnitte liegen auf dem Beat. Eigenproduktion, Lizenznachweis wird gespeichert. Stimme standardmäßig aus. |
| Cutter | `render_street.py` (Standard), `render.py` (ruhig) | Graffiti-Look: Dreiton-Fotos, Versalien im Beat, Pinselstriche mit Tropfen, Spritzer, Neon-Ring, Farbwischer, Abschlusskarte mit Logo |
| Compliance-Prüfer | `pruefung.py` | Checkliste je Video: **ok / nicht ok / Mensch prüfen**. Wortlisten in `vorlagen/wortliste.json`. |
| Analyst | `lernen.py` | Bewertet nach Shares, Saves und Anfragen von Standortpartnern, nicht nach Aufrufen. Gute Vorlagen und Hooks kommen öfter dran, 20 % bleiben zum Ausprobieren. |
| Trend-Scout | `trends.py` + Agent `social` | Wöchentlich neue Formate. Lokal per KI, falls ein Schlüssel da ist; echte Online-Recherche macht der Agent `social` in einer Claude-Sitzung. |

## Warum "Mensch prüfen" fast immer kommt

Zwei Punkte kann keine Software für dich entscheiden:
1. **Fotos:** Ob Ware, Displays oder fremde Personen erkennbar sind. Das prüfst du einmal je Foto (`Fotos_pruefen.command`).
2. **Recht:** Solange kein Anwalt eine Vorlage schriftlich als zulässig bewertet hat, bleibt sie auf "Mensch prüfen". Nach der Freigabe den Namen der Vorlage in `einstellungen.json` → `anwalt_freigegebene_vorlagen` eintragen. Danach kann ein Video mit gesichteten Fotos auf "ok" kommen.

"Nicht ok" wird nie zur Freigabe gelegt. Die Pipeline versucht es dann bis zu dreimal mit anderem Text.

## Technik

- Läuft mit python3, Pillow, numpy und ffmpeg. Das ist auf dem Mac alles schon da. OpenCV 4.12 ist optional, nur für die automatische Unschärfe.
- Ein Video braucht in der Cloud etwa 25 Sekunden, auf dem Intel-Mac geschätzt 1–2 Minuten. Der Speicherbedarf liegt unter 1 GB.
- Fällt die KI aus, geht es mit der Hook-Bank weiter. Fehlt OpenCV, gibt es nur die eingetragenen Unschärfe-Bereiche. Fehlen Fotos, entstehen Szenen aus Markenflächen.
- Cloud: `docker build -t jk24-social . && docker run -v $PWD/arbeit:/arbeit jk24-social test`
- Selbsttest Textfilter: `python3 selbsttest.py`
- Warum diese Werkzeuge und keine anderen (MoviePy, Remotion, n8n, edge-tts …): `docs/TOOL_VERGLEICH.md`

## Instagram automatisch posten? (Stufe 2, bewusst noch aus)

Technisch geht das über die Instagram-Graph-API (Business-Konto, Meta-App, öffentliche Video-URL).
Das Hauptprojekt hat dafür schon `uploader_instagram.py`. Freigeschaltet wird es erst, wenn
(1) ein Anwalt die Vorlagen freigegeben hat und (2) vier Wochen Videos ohne Beanstandung gelaufen sind.
Selbst dann sollte jedes Video weiter durch `Freigabe.command`: Das kostet 30 Sekunden und
kann eine Abmahnung verhindern.
