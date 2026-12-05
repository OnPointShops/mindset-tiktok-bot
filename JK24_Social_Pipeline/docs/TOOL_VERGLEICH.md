# Werkzeug-Vergleich: Fotos → 9:16-Reels (10–20 s)

Stand: **05.12.2026**. Alle Zahlen (Versionen, Sterne, Preise) wurden an diesem Tag
abgerufen. Sterne sind gerundet und stammen von der GitHub-Projektseite; Versionen
und Release-Daten aus PyPI bzw. npm (dort sind die Daten verlässlicher als auf GitHub).

**Ziel:** Aus Fotos automatisch kurze Hochkant-Videos bauen, mit Text-Einblendungen,
Musik, Logo und Untertiteln, für Instagram-Reels eines Kleinunternehmens (kommerziell).

**Zielsystem, auf Kais Mac geprüft (05.12.2026):**

| Punkt | Befund | Folge |
|---|---|---|
| Rechner | Intel Core i5-7267U (2 Kerne/4 Threads, 2017), 8 GB RAM, **kein Apple Silicon** | Kein Metal/MLX, keine Neural Engine. Alles läuft auf der CPU. |
| macOS | 13.7.8 (Ventura) | Viele neue Python-Räder gibt es nur noch für macOS 14/15 oder arm64 (siehe unten). |
| ffmpeg | 7.1 mit `--enable-gpl --enable-nonfree`, libx264, libass, libfreetype, harfbuzz | `drawtext`, `subtitles`/`ass`, `zoompan`, `xfade`, `gblur` sind vorhanden. Alles Nötige ist da. |
| Python | 3.12.5, **Pillow 13.0.0**, **numpy 2.2.6** | Pillow 13 ist aktuell und enthält die Sicherheitsfixes von Oktober 2026. |
| `pip check` | `moviepy 2.2.1 has requirement pillow<12.0 … but you have pillow 13.0.0` | MoviePy ist auf dem Mac schon jetzt formal kaputt (siehe Kategorie A). |

Die wichtigste Folge vorweg: **Alles, was ein neuronales Netz auf der GPU braucht
(Bild-zu-Video-Modelle), fällt auf diesem Mac weg.** Was bleibt, ist klassischer
Videoschnitt mit ffmpeg plus kleine CPU-Modelle für Sprache und Untertitel.

---

## Kurzfassung: Was wir nehmen

| Kategorie | Empfehlung | Optional (nur wenn nötig) | Bewusst nicht |
|---|---|---|---|
| A. Video bauen | **ffmpeg direkt + Pillow + numpy** | – | MoviePy, Remotion, Editly, Shotstack |
| B. Sprache (TTS) | **Keine Stimme** (Text-Reels) oder **Piper + Thorsten-Stimme (CC0)** als Kommandozeilenprogramm | Kokoro nur für Englisch | edge-tts (kommerziell), Coqui XTTS (CPML) |
| C. Untertitel | **whisper.cpp** (Binary, `small`/`base`) oder Untertitel direkt aus dem Skripttext | faster-whisper (läuft schon) | openai-whisper (PyTorch) |
| D. Bild-zu-Video-KI | **Keins.** Ken-Burns/Zoom mit ffmpeg `zoompan` | später in der Cloud: Wan 2.2 (Apache-2.0) | SVD, HunyuanVideo, CogVideoX-5B, LTX lokal |
| E. Ablaufsteuerung | **Eigenes Python + launchd/cron** (wie heute) | Node-RED nur hinter Login | n8n, Windmill, Activepieces |
| F. Unschärfe (Gesichter/Kennzeichen) | **OpenCV YuNet** (MIT) für Gesichter + **manuelle Freigabe** | deface (MIT) | MediaPipe (kein Intel-Mac-Paket mehr) |
| G. Musik | **Selbst erzeugen (numpy, wie `music.py`)** und/oder **CC0-Tracks** | Pixabay mit Lizenznachweis | YouTube Audio Library, FMA ohne Einzelprüfung |

---

## A. Video zusammenbauen

| Kandidat | Version / letzter Release | Sterne | Lizenz | Kommerziell? | Pflege | Sicherheit / Abhängigkeiten | RAM / Hardware | Eignung |
|---|---|---|---|---|---|---|---|---|
| **FFmpeg (direkt)** | 8.1.2 (17.06.2026); Zweig 7.1 → 7.1.5 (20.06.2026) | ~68,9k (Mirror) | LGPL-2.1+; mit `--enable-gpl` GPL; mit `--enable-nonfree` **nicht weitergebbar** | Ja (Nutzung ist frei, Pflichten nur beim Weitergeben) | sehr aktiv | Regelmäßig CVEs in Decodern (2025 u. a. CVE-2025-9951 JPEG2000, CVE-2025-59731 EXR, CVE-2025-59730 SANM, von Google Big Sleep gefunden). Keine Python-Abhängigkeiten. | 1080×1920, 15 s: wenige hundert MB; auf 2 Kernen ca. 1–3 min Renderzeit (Schätzung, abhängig von `zoompan`) | **Sehr gut.** Kann alles: Zoom/Schwenk, Übergänge, Text, Logo, Untertitel, Musik-Ducking. |
| MoviePy | 2.2.1 (21.05.2025) | ~15,3k | MIT | Ja | langsam; seit 18 Monaten kein Release | **Pinnt `pillow<12`** → zwingt zu altem Pillow mit bekannten CVEs (u. a. CVE-2026-25990, -42311, Fixes erst in 12.x/13.0). Zieht imageio, imageio-ffmpeg (eigenes ffmpeg-Binary), decorator, proglog, python-dotenv. | Rechnet jedes Frame in numpy: bei 1080×1920 schnell 1–2 GB, langsam | **Nicht mehr nehmen.** Konflikt mit Pillow 13 ist auf Kais Mac schon da. |
| Remotion | 4.0.548 (30.11.2026) | ~77,8k | Eigene „Remotion License“, **nicht Open Source** | Kostenlos nur für Einzelpersonen, Firmen **bis 3 Mitarbeitende** und Non-Profits; darüber Company License (laut Remotion-Seiten: Automators 0,01 $/Render, Mindestumsatz 100 $/Monat; Creators 25 $/Sitz/Monat; Enterprise ab 500 $/Monat) | sehr aktiv | Node.js + React + **Headless-Chrome** für jedes Rendering; großer npm-Baum | Chrome-Rendering braucht 1–2 GB+, auf altem Intel-Mac zäh | **Nein.** Schwer für den alten Mac, Lizenz bindet an Mitarbeiterzahl. |
| Shotstack (SaaS) | Cloud-API | – | proprietärer Dienst | Ja, gegen Geld | kommerziell gepflegt | Fotos verlassen das Haus (DSGVO-Auftragsverarbeitung nötig) | keine lokale Last | **Nein.** Pay-as-you-go 0,30 $/min + 75 $ Einmalgebühr, Abo ab 39 $/Monat für 200 min (0,20 $/min). Bei 30 Reels à 15 s ≈ 7,5 min/Monat lohnt das nicht; ffmpeg kostet 0 €. |
| Editly | 0.14.2 (**23.12.2022**) | ~5,7k | MIT | Ja | „maintained by me alone“; seit fast 4 Jahren kein npm-Release | Native Pakete `gl` (headless OpenGL) und `canvas` müssen kompiliert werden; 19 direkte Abhängigkeiten | OpenGL auf altem Intel-Mac/Docker heikel | **Nein.** Faktisch eingeschlafen, Build-Risiko. |
| auto-editor | 31.11.0 (28.11.2026) | ~6,3k | Unlicense (gemeinfrei) | Ja | sehr aktiv | keine Python-Abhängigkeiten (Nim-Binary) | gering | **Falsches Werkzeug.** Schneidet Stille aus vorhandenen Videos; baut keine Videos aus Fotos. |

**Empfehlung A: ffmpeg direkt, Bilder und Text-Tafeln mit Pillow, Musik/Ducking mit numpy.**
Begründung: Alles ist schon installiert, es gibt keinen neuen Abhängigkeitsbaum, ffmpeg
läuft auf dem alten Mac und in jedem Docker-Image gleich. Text-Einblendungen rendern wir
als transparente PNGs mit Pillow (volle Kontrolle über Schrift, Umbruch, Emojis) und legen
sie mit `overlay` auf; Untertitel als `.ass`-Datei über `subtitles=` (libass ist vorhanden).

Hinweise zu ffmpeg:
- **Kais ffmpeg 7.1 ist nicht auf dem neuesten Stand des eigenen Zweigs** (7.1.5). Die
  2025er Decoder-Lücken betreffen Formate, die wir nicht einlesen (JPEG2000, EXR, SANM),
  trotzdem: ffmpeg nur mit eigenen JPG/PNG/WAV füttern, nie mit fremden Video-Dateien aus
  dem Netz, und beim nächsten Update auf 7.1.5 oder 8.x gehen (`brew upgrade ffmpeg`,
  das ist Kais Entscheidung, siehe Aufgabe unten).
- **Lizenz-Falle Docker:** Kais Build hat `--enable-nonfree`. So ein Binary darf intern
  benutzt, aber **nicht weitergegeben** werden. Für ein Cloud-Image das ffmpeg-Paket der
  Distribution nehmen (Debian/Ubuntu: GPL-Build mit libx264, ohne nonfree). Solange das
  Image nur in unserer eigenen Cloud läuft und nicht verteilt wird, entstehen aus der GPL
  keine Pflichten für unseren Code.

---

## B. Text-zu-Sprache (TTS)

| Kandidat | Version / Release | Sterne | Lizenz Code | Lizenz Stimme/Modell | Kommerziell? | Deutsch? | Pflege / Sicherheit | RAM / Intel-Mac |
|---|---|---|---|---|---|---|---|---|
| Piper (rhasspy/piper) | – | ~11,3k | MIT | je Stimme | – | ja | **Archiviert seit 06.10.2025**, read-only | – |
| **Piper (OHF-Voice/piper1-gpl)**, PyPI `piper-tts` | 1.9.0 (03.12.2026) | ~6,5k | **GPL-3.0-or-later** (bettet espeak-ng ein, das selbst GPL ist) | je Stimme, `MODEL_CARD` prüfen | Ja; GPL greift nur beim **Weitergeben** von Software, nicht beim Erzeugen von Audio | ja (`de_DE-thorsten`, u. a.) | aktiv (Open Home Foundation); Laufzeit-Abhängigkeit nur `onnxruntime`, `pathvalidate` | ca. 100–300 MB, schneller als Echtzeit auf CPU; Intel-Mac-Rad vorhanden |
| Thorsten-Stimme (Datensatz) | 2021.02 / 2022.10 | – | – | **CC0** (Datensatz und Piper-Modellkarte) | Ja, ohne Namensnennung (Nennung trotzdem nett) | ja, männlich | – | – |
| Kokoro-82M / kokoro-onnx | kokoro 0.9.4 (05.04.2025); kokoro-onnx 0.6.1 (19.08.2026) | 10,6k / 3,0k | Apache-2.0 / MIT | Apache-2.0 | Ja | **Nein** (offiziell: en, es, fr, hi, it, ja, pt-BR, zh). Deutsche Stimmen nur als Community-Fine-Tunes mit unklarer Herkunft | kokoro-onnx zieht `phonemizer` + `espeakng-loader` (espeak-ng = GPL) | ~300 MB Modell (quantisiert ~80 MB) |
| edge-tts | 7.4.2 (30.11.2026) | ~12,7k | LGPL-3.0 + MIT | **Microsoft-Dienst**, kein Lizenzvertrag | **Rechtlich ungeklärt bis riskant.** Nutzt inoffiziell den Vorlese-Endpunkt von Microsoft Edge. Microsoft-Mitarbeiter verweisen für kommerzielle Nutzung auf den bezahlten Azure Speech; Microsoft blockiert bereits eigenes SSML. Kann jederzeit abgeschaltet werden. | ja, sehr gut | aktiv; Text geht an Microsoft-Server | gering |
| Coqui XTTS-v2 (Fork `coqui-tts`) | coqui-tts 0.28.0 (19.10.2026); Original `TTS` 0.22.0 (12/2023, verwaist, Firma Coqui Anfang 2024 geschlossen) | 46,3k (Original) / 2,4k (Fork) | MPL-2.0 | **Coqui Public Model License (CPML): nur nicht-kommerziell**, gilt auch für die erzeugten Audios. Lizenzgeber existiert nicht mehr → keine kommerzielle Lizenz kaufbar | **Nein** | ja | Fork aktiv, aber PyTorch-Baum (torch, librosa, matplotlib …), Stimmklonen = Missbrauchsrisiko | 2–4 GB+, auf alter CPU sehr langsam |

**Empfehlung B:** Für Instagram-Reels aus Fotos braucht es meist **gar keine Stimme**:
Text-Einblendungen + Musik funktionieren ohne Ton (die meisten Reels laufen stumm an).
Wenn eine Stimme gewünscht ist: **Piper mit `de_DE-thorsten` (CC0)**, aufgerufen als
eigenes Programm per `subprocess` (so macht es `tts_engine.py` schon). Dann bleibt unser
Code vom GPL-Programm getrennt, und weil wir die Software nicht verteilen, entstehen ohnehin
keine Copyleft-Pflichten. Für englische Videos ist Kokoro (Apache-2.0) die bessere Stimme.

**Warnung für das bestehende Repo:** `tts_engine.py` hat `TTS_BACKEND="edge"` als Standard
und `requirements.txt` listet `edge-tts` als „Default-TTS“. Für kommerzielle Firmen-Reels
sollte der Standard auf `piper` wechseln (Code-Änderung, nicht Teil dieses Dokuments;
vorher `recht` gegenprüfen lassen).

---

## C. Untertitel (Spracherkennung)

| Kandidat | Version / Release | Sterne | Lizenz (Code + Modell) | Pflege | Abhängigkeiten / Risiko | RAM (CPU) | Intel-Mac macOS 13 |
|---|---|---|---|---|---|---|---|
| **whisper.cpp** | Binary; Python-Bindung `pywhispercpp` 1.5.1 (22.08.2026) | ~55,9k | MIT / Whisper-Modelle MIT | sehr aktiv (ggml-org) | Ein C++-Programm, keine Python-Pakete. Modelle 75 MB–1,5 GB | tiny ~273 MB, base ~388 MB, **small ~852 MB**, medium ~2,1 GB | ja (Intel und Arm) |
| faster-whisper | 1.2.1 (31.10.2025) | ~27,2k | MIT / MIT | aktiv, aber seit 13 Monaten kein Release | ctranslate2, huggingface-hub, tokenizers, **onnxruntime**, av (PyAV mit eigenem ffmpeg) | small int8 ~1,5 GB | läuft (ist installiert), aber **onnxruntime ist auf Intel/macOS 13 bei 1.23.2 eingefroren**: ab 1.24 nur noch macOS 14 arm64 → keine Sicherheitsupdates mehr auf dem Mac |
| openai-whisper | 20250625 (26.06.2025) | ~114k | MIT / MIT | ruhig | **PyTorch** (+ numba, tiktoken), mehrere GB Installation | small ~2 GB, medium ~5 GB | langsam |

**Empfehlung C:** Bei Foto-Reels **ist der Text schon bekannt** (wir schreiben ihn selbst).
Dann erzeugen wir die Untertitel-Datei direkt aus dem Skript und den Längen der
Sprach-Abschnitte, ganz ohne Spracherkennung: null Abhängigkeiten, null Fehler.
Nur wenn freie Sprache transkribiert werden muss: **whisper.cpp** mit `small` (oder `base`
bei Zeitdruck) als Kommandozeilenprogramm. Es braucht weniger RAM als faster-whisper und
hängt nicht an onnxruntime. faster-whisper kann bleiben, solange es läuft, ist aber kein
Ausbauziel.

---

## D. Bild-zu-Video-KI-Modelle

| Modell | Lizenz (Gewichte) | Kommerziell? | Fallen | Bedarf laut Hersteller | 8-GB-Intel-Mac? |
|---|---|---|---|---|---|
| Stable Video Diffusion (img2vid-xt) | Ursprünglich „SVD Non-Commercial“ (11/2023); inzwischen „Stability AI Community License“ | nur mit **Registrierung** und unter **1 Mio. $ Jahresumsatz**; SVD 1.1 hat eigene, nicht-kommerzielle Lizenz | Version genau prüfen; Lizenzwechsel möglich | NVIDIA-GPU, ≥ 16 GB VRAM üblich | **Nein** |
| LTX-Video / LTX-2.x (Lightricks) | Code Apache-2.0; Gewichte „LTX-2.x Community License“ (kein OSI-Open-Source) | unter **10 Mio. $ Firmenumsatz** frei | Repo LTX-Video ist seit LTX-2.5 (11.08.2026) „legacy“; Lizenz je Version anders | CUDA-GPU; Community: 8 GB VRAM mit 8-bit | **Nein** (MPS nur Apple Silicon) |
| **Wan 2.2** (TI2V-5B) | **Apache-2.0**, keine Umsatz- oder Gebietsgrenze; Hersteller beansprucht keine Rechte an Ergebnissen | **Ja** | – | ≥ 24 GB VRAM (offiziell, mit Offloading); Mac-Berichte ab 24–32 GB Unified Memory (Apple Silicon) | **Nein** |
| CogVideoX | 2B: Apache-2.0; **5B: „CogVideoX License“** (kommerziell nur nach Registrierung bei Zhipu) | 2B ja; 5B mit Registrierung | Lizenz je Größe verschieden | 2B: 4 GB VRAM mit allen Optimierungen (CUDA) | **Nein** (praktisch nur CUDA) |
| HunyuanVideo | Tencent Hunyuan Community License | **In der EU nicht lizenziert** (Gebiet schließt EU, UK, Südkorea aus) | Für eine deutsche Firma ausgeschlossen | 45–60 GB GPU, 80 GB empfohlen | **Nein** |

**Empfehlung D: Kein KI-Video-Modell.** Auf einem Intel-Mac ohne GPU läuft keins davon
in brauchbarer Zeit, und die Ergebnisse (verformte Gesichter, Hände, Schrift) sind für
Firmen-Reels mit echten Produkt- oder Kundenfotos ein Risiko. Bewegung erzeugen wir mit
ffmpeg `zoompan` (Ken-Burns-Effekt), `xfade`-Übergängen und leichtem Parallax aus
Pillow-Ebenen. Das sieht ruhig und professionell aus und kostet nichts.
Falls später in der Cloud mit gemieteter GPU: **nur Wan 2.2** (Apache-2.0). HunyuanVideo
ist für uns rechtlich ausgeschlossen, SVD/LTX/CogVideoX-5B binden an Umsatzgrenzen oder
Registrierungen.

---

## E. Ablaufsteuerung (Workflow-Tools)

| Kandidat | Version / Release | Sterne | Lizenz | Kommerziell intern? | Sicherheit | Ressourcen |
|---|---|---|---|---|---|---|
| n8n | 2.50.7 (04.12.2026) | ~213k | **Sustainable Use License** („fair-code“, **nicht Open Source**) + Enterprise License | Intern ja; **nicht** als Dienst für Kunden anbieten oder weiterverkaufen | **Serie kritischer Lücken 2025/26:** CVE-2025-68613 (9,9), CVE-2026-21858 „Ni8mare“ (10,0, ohne Login), CVE-2026-1470 (9,9), CVE-2026-25049 (9,4), CVE-2026-25056, CVE-2026-27498. 172 direkte npm-Abhängigkeiten | Node.js-Server, 1 GB+ RAM |
| Node-RED | 5.0.10 (17.11.2026) | ~23,9k | Apache-2.0 | Ja | **Editor ist ohne Login offen, wenn `adminAuth` nicht gesetzt ist**: CVE-2025-41656 (CVSS 10), CVE-2026-58115 wird seit Ende Oktober 2026 aktiv ausgenutzt | Node.js, ~100–200 MB |
| Activepieces | – | ~25,9k | MIT (Community) + kommerzielle `packages/ee` | Ja (Community Edition) | Mischlizenz im selben Repo: aufpassen, keine EE-Teile zu nutzen | Docker mit Postgres/Redis, mehrere GB |
| Windmill | CLI 1.899.0 (04.12.2026) | ~19,0k | **AGPLv3** (ohne `enterprise`-Flag), Clients Apache-2.0 | Intern ja; Weiterverkauf/Dienst für Dritte braucht kommerzielle Lizenz | – | Rust-Server + Postgres; 1–2 GB je Worker |

**Empfehlung E: Kein Workflow-Tool.** Unser Ablauf ist linear (Fotos rein → Video raus →
zur Freigabe) und läuft schon mit Python + `launchd`/Autopilot. Jedes der vier Werkzeuge
bringt einen dauerhaft laufenden Webserver mit Login, Datenbank und hunderten
Abhängigkeiten auf einen 8-GB-Mac, und gerade n8n und Node-RED waren 2025/26 Ziel ernster
Angriffe. Falls später Kai selbst Abläufe zusammenklicken soll: **Node-RED** (Apache-2.0,
klein), aber nur mit `adminAuth`, nur auf `localhost` und nie offen im Internet.

---

## F. Gesichter und Kennzeichen unkenntlich machen

| Kandidat | Version / Release | Sterne | Lizenz (Code + Modell) | Was es kann | Abhängigkeiten / Intel-Mac |
|---|---|---|---|---|---|
| **OpenCV + YuNet** | opencv-python 5.1.0.95 (17.11.2026) | ~91,8k | Apache-2.0 / **YuNet MIT** | Gesichter, schnell, auch kleine Gesichter (WIDER Face AP ~0,88/0,87/0,75) | Nur `numpy`. **Achtung:** opencv 5.x braucht macOS 15; letzte Version für Intel/macOS 13 ist **4.12.0.88** (07.07.2025). Dafür das ältere Modell `face_detection_yunet_2023mar.onnx` nehmen (läuft mit OpenCV 4) |
| OpenCV Haar-Kaskaden | in OpenCV enthalten | – | Apache-2.0 / BSD | Gesichter frontal, Kennzeichen (`haarcascade_russian_plate_number`) | Viele Fehltreffer und übersehene Gesichter, nur als Notlösung |
| deface (ORB-HD) | 1.5.0 (15.10.2023) | ~1,7k | MIT / CenterFace (MIT laut Upstream) | Gesichter, fertiges Kommandozeilenprogramm | zieht scikit-image, imageio, opencv; seit 2023 kein Release |
| MediaPipe | 1.3.0 (03.12.2026) | ~38k | Apache-2.0 | Gesichter, sehr gut | **Kein Paket für Intel-Macs** (nur arm64); zieht opencv-contrib, matplotlib, sounddevice |

**Kennzeichen:** Es gibt kein kleines, sauber lizenziertes Kennzeichen-Modell, das ohne
schwere Abhängigkeiten (YOLO/Ultralytics = AGPL-3.0, Vorsicht!) auf dem alten Mac läuft.

**Empfehlung F:** **OpenCV 4.12 (headless) + YuNet 2023mar** als optionales Modul für
Gesichter, als **Vorschlag** mit starkem Weichzeichner (ffmpeg `gblur` bzw. Pillow).
Kennzeichen und übersehene Gesichter fängt die **manuelle Freigabe** ab (Ordner
`zur_freigabe/`): Jedes Reel geht erst nach Kais Ja raus. Automatik ist eine Hilfe, keine
Garantie; die Verantwortung nach DSGVO/KUG bleibt beim Menschen. Ohne OpenCV fällt die
Pipeline auf „ohne Unschärfe weiter, aber Hinweis in der Freigabe“ zurück.

---

## G. Musik

| Quelle | Lizenz | Kommerziell in Reels? | Namensnennung | Fallen |
|---|---|---|---|---|
| **Selbst erzeugt (numpy-Synthese)** | eigenes Werk | **Ja, uneingeschränkt** | nein | Klingt einfacher als Studio-Musik. `music.py` macht das schon („epic_dark“, „soft_pad“). |
| CC0-Tracks (z. B. ältere Pixabay-Inhalte vor 09.01.2019, Einzeltracks auf FMA/Freesound mit CC0) | CC0 | Ja | nein | CC0 schützt nicht vor fremden Rechten in einem Track (Sample); Herkunft dokumentieren |
| Pixabay Music | **Pixabay Content License** (nicht CC0) | Ja, im Video verarbeitet | nein | Darf nicht „standalone“ weitergegeben werden. **Content-ID-Ansprüche** auf YouTube/Meta kommen vor; dann mit Lizenznachweis widersprechen. Lizenzzertifikat beim Download speichern. |
| Incompetech (Kevin MacLeod) | **CC BY 4.0** | Ja | **Pflicht** (Titel, Künstler, Lizenzlink) | Bei Reels muss der Nachweis in die Caption; fehlt er, ist es ein Lizenzverstoß. Einzelne Tracks auf filmmusic.io unter anderer Lizenz. |
| Free Music Archive | **je Track verschieden** (CC BY, BY-SA, **BY-NC**, ND, teils „nur privat“) | nur Tracks ohne NC | meist ja | Kein Filter für kommerzielle Nutzung; leicht greift man einen NC-Track. |
| YouTube Audio Library | YouTube-eigene Bedingungen bzw. CC je Track | **Für Instagram unsicher**: gedacht für YouTube, keine pauschale Erlaubnis außerhalb | je Track | Für Reels nicht nehmen. |
| Meta Sound Collection | Meta-Bedingungen | nur innerhalb von Facebook/Instagram | nein | Nicht in eine Datei einbaubar, nur in der App |

**Empfehlung G:** **Standard ist selbst erzeugte Musik** (wie heute in `music.py`): null
Lizenzrisiko, keine Content-ID-Treffer, keine Abhängigkeit. Für mehr Qualität eine
**kleine, kuratierte Liste** von CC0- oder Pixabay-Tracks in `JK24_Social_Pipeline/musik/`,
**je Track eine Textdatei mit Quelle, Lizenz, Download-Datum und Screenshot/Zertifikat**.
CC-BY-Tracks nur, wenn die Pipeline die Namensnennung automatisch in die Caption schreibt.

---

## Was wir bewusst NICHT nehmen

| Werkzeug | Grund |
|---|---|
| **MoviePy** | Verlangt `pillow<12`, auf Kais Mac schon im Konflikt mit Pillow 13; altes Pillow hätte offene CVEs. Langsam, seit 05/2025 kein Release. ffmpeg kann alles direkt. |
| **Remotion** | Keine Open-Source-Lizenz; kostenlos nur bis 3 Mitarbeitende; braucht Headless-Chrome. |
| **Shotstack** | Laufende Kosten, Fotos gehen an Dritte, kein Mehrwert gegenüber ffmpeg. |
| **Editly** | Seit 12/2022 kein Release, ein Maintainer, native OpenGL-Abhängigkeiten. |
| **auto-editor** | Gutes Werkzeug, aber für eine andere Aufgabe (Stille schneiden). |
| **edge-tts** | Inoffizielle Nutzung eines Microsoft-Dienstes; kommerziell ungeklärt, kann jederzeit wegfallen; Text geht an Microsoft. |
| **Coqui XTTS-v2** | CPML = nur nicht-kommerziell, auch für die Audios; Lizenzgeber existiert nicht mehr. |
| **Kokoro für Deutsch** | Keine offizielle deutsche Stimme; Community-Stimmen mit unklarer Herkunft der Trainingsdaten. |
| **openai-whisper** | Zieht PyTorch (GB-große Installation) für eine Aufgabe, die whisper.cpp mit < 1 GB RAM löst. |
| **Alle Bild-zu-Video-Modelle lokal** | Brauchen NVIDIA-GPU oder Apple Silicon mit 24 GB+; HunyuanVideo ist in der EU gar nicht lizenziert. |
| **n8n** | Keine Open-Source-Lizenz (SUL) und mehrere kritische RCE-Lücken 2025/26, eine davon ohne Login. |
| **Windmill / Activepieces** | Server + Datenbank für einen linearen Ablauf; AGPL bzw. Mischlizenz. |
| **MediaPipe** | Keine Pakete mehr für Intel-Macs. |
| **YOLO/Ultralytics für Kennzeichen** | AGPL-3.0, großer PyTorch-Baum. |
| **YouTube Audio Library, FMA ohne Einzelprüfung** | Keine klare Erlaubnis für Instagram bzw. NC-Tracks gemischt mit freien. |

---

## Lizenz- und Sicherheitsfallen auf einen Blick

1. **edge-tts ist heute Standard im Repo** (`tts_engine.py`, `requirements.txt`). Für
   kommerzielle Reels auf Piper/Thorsten (CC0) umstellen oder ohne Stimme arbeiten.
2. **MoviePy ↔ Pillow 13**: `pip check` meldet den Konflikt schon. MoviePy ausbauen, nicht
   Pillow zurückstufen.
3. **Remotion** ist ab 4 Mitarbeitenden kostenpflichtig. **n8n** und **Windmill** sind
   intern frei, aber nicht als Dienst für Kunden.
4. **HunyuanVideo** gilt in der EU nicht. **Coqui XTTS** ist nicht-kommerziell.
   **SVD/LTX/CogVideoX-5B** haben Umsatzgrenzen oder Registrierungspflicht.
5. **ffmpeg mit `--enable-nonfree`** nie in ein weitergegebenes Docker-Image packen.
6. **Intel-Mac + macOS 13 friert Pakete ein:** onnxruntime bei 1.23.2, opencv bei 4.12,
   MediaPipe gar nicht mehr. Neue Module nur, wenn sie ohne diese auskommen oder die alte
   Version ausreicht. In Docker (Linux x86_64) gilt das nicht.
7. **CC BY braucht Namensnennung in der Caption**, Pixabay braucht gespeicherten
   Lizenznachweis gegen Content-ID-Ansprüche.
8. **Gesichter/Kennzeichen**: Automatik übersieht immer etwas. Freigabe durch einen
   Menschen bleibt Pflicht.

## Für die Cloud später (Docker)

- Basis: `python:3.12-slim` + `apt-get install ffmpeg fonts-…` (Debian-ffmpeg ist GPL ohne
  nonfree, darf auch weitergegeben werden, solange die GPL-Hinweise beiliegen).
- Pillow + numpy aus PyPI, Versionen fest pinnen und Hashes prüfen (`pip install --require-hashes`).
- Optional: `piper-tts` + Thorsten-Modell (CC0), whisper.cpp als eigenes Binary,
  `opencv-python-headless` + YuNet. Unter Linux gibt es dafür jeweils aktuelle Pakete.
- RAM-Bedarf des Containers: 1–2 GB reichen für ffmpeg + Piper + whisper.cpp `small`.

---

## Quellen (alle abgerufen am 05.12.2026)

**Eigene Prüfung**
- Kais Mac: `ffmpeg -version`, `ffmpeg -filters`, `pip list`, `pip check`, `sw_vers`, `sysctl` (05.12.2026)
- PyPI-JSON-API für Versionen, Release-Daten, Abhängigkeiten und verfügbare Mac-Räder: https://pypi.org/pypi/&lt;paket&gt;/json (moviepy, auto-editor, piper-tts, kokoro, kokoro-onnx, edge-tts, coqui-tts, TTS, faster-whisper, openai-whisper, pywhispercpp, deface, mediapipe, opencv-python(-headless), pillow, numpy, ctranslate2, onnxruntime)
- npm-Registry: https://registry.npmjs.org/ (remotion, editly, n8n, node-red, windmill-cli)

**Video**
- [FFmpeg auf GitHub (Mirror)](https://github.com/FFmpeg/FFmpeg)
- [FFmpeg Download-Seite (Mirror mit Release-Liste)](https://roundup.ffmpeg.org/download.html)
- [CVE-2025-9951 (Debian)](https://security-tracker.debian.org/tracker/CVE-2025-9951), [CVE-2025-59731 (OSV)](https://osv.dev/vulnerability/CVE-2025-59731), [CVE-2025-59730 (OSV)](https://osv.dev/vulnerability/CVE-2025-59730), [USN-7830-1](https://ubuntu.com/security/notices/USN-7830-1)
- [MoviePy](https://github.com/Zulko/moviepy)
- [Remotion](https://github.com/remotion-dev/remotion), [Remotion LICENSE.md](https://raw.githubusercontent.com/remotion-dev/remotion/HEAD/LICENSE.md), [Remotion Preise](https://www.remotion.dev/docs/license/pricing), [Remotion Terms](https://www.remotion.dev/docs/terms)
- [Shotstack Preise](https://www.shotstack.io/pricing)
- [Editly](https://github.com/mifi/editly)
- [auto-editor](https://github.com/WyattBlue/auto-editor)
- [Pillow 12.2.0 Release Notes](https://pillow.readthedocs.io/en/stable/releasenotes/12.2.0.html), [Pillow-CVEs (OX Radar)](https://www.ox.security/ox-radar/pypi/pillow/), [CVE-2026-25990](https://security-tracker.debian.org/tracker/CVE-2026-25990), [CVE-2026-42311](https://security-tracker.debian.org/tracker/CVE-2026-42311)

**Sprache**
- [rhasspy/piper (archiviert)](https://github.com/rhasspy/piper)
- [OHF-Voice/piper1-gpl](https://github.com/OHF-Voice/piper1-gpl), [VOICES.md](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/VOICES.md), [piper1-gpl Releases](https://github.com/OHF-Voice/piper1-gpl/releases)
- [Thorsten-Voice](https://github.com/thorstenMueller/Thorsten-Voice), [Datensatz 2022.10 (CC0)](https://datacollective.mozillafoundation.org/datasets/cmm4b8y6100nomk07w678zb9d), [OpenSLR 95](https://www.openslr.org/95), [Piper-Modellkarte Thorsten](https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/thorsten/medium/MODEL_CARD) (Inhalt laut Suchergebnis; huggingface.co war aus der Sitzung nicht direkt abrufbar)
- [hexgrad/kokoro](https://github.com/hexgrad/kokoro), [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx), [Kokoro Issue #290 (Deutsch)](https://github.com/hexgrad/kokoro/issues/290)
- [edge-tts](https://github.com/rany2/edge-tts), [Microsoft Q&A: edge-tts kommerziell](https://learn.microsoft.com/en-us/answers/questions/2088770/are-opensource-edge-tts-free-for-commercial-use), [Microsoft Q&A: Unofficial Edge TTS API](https://learn.microsoft.com/en-us/answers/questions/2392491/unofficial-edge-tts-api)
- [coqui-ai/TTS](https://github.com/coqui-ai/TTS), [idiap/coqui-ai-TTS](https://github.com/idiap/coqui-ai-TTS), [XTTS-v2 LICENSE (CPML)](https://huggingface.co/coqui/XTTS-v2/commits/v2.0.3/LICENSE.txt), [Diskussion Coqui-Schließung](https://github.com/coqui-ai/TTS/discussions/4145)

**Untertitel**
- [whisper.cpp](https://github.com/ggml-org/whisper.cpp)
- [faster-whisper](https://github.com/SYSTRAN/faster-whisper)
- [openai/whisper](https://github.com/openai/whisper)

**Bild-zu-Video**
- [Stability AI Lizenzen](https://stability.ai/license), [SVD img2vid-xt README](https://huggingface.co/stabilityai/stable-video-diffusion-img2vid-xt/blob/main/README.md)
- [Lightricks/LTX-Video](https://github.com/Lightricks/LTX-Video), [LTX Lizenz erklärt](https://ltx.io/model/model-blog/ltx-licensing-explained)
- [Wan-Video/Wan2.2](https://github.com/Wan-Video/Wan2.2), [Wan 2.2 auf dem Mac (modelfit)](https://modelfit.io/blog/wan-2-2-on-mac/)
- [zai-org/CogVideo](https://github.com/zai-org/CogVideo)
- [Tencent-Hunyuan/HunyuanVideo](https://github.com/Tencent-Hunyuan/HunyuanVideo), [HunyuanVideo Notice (Gebiet)](https://huggingface.co/tencent/HunyuanVideo/blob/main/Notice), [DeepWiki: Lizenz HunyuanVideo](https://deepwiki.com/Tencent/HunyuanVideo/5-license-and-legal)

**Workflow**
- [n8n](https://github.com/n8n-io/n8n), [Sustainable Use License](https://docs.n8n.io/n8n-community-license/sustainable-use-license), [n8n Lizenz-FAQ](https://docs.n8n.io/n8n-community-license/community-license/license-faq)
- [The Hacker News: CVE-2026-25049](https://thehackernews.com/2026/02/critical-n8n-flaw-cve-2026-25049.html), [The Register: n8n security woes](https://www.theregister.com/2026/02/05/n8n_security_woes_roll_on/), [CSA Singapur AL-2026-011](https://www.csa.gov.sg/alerts-and-advisories/alerts/al-2026-011/), [heise: n8n](https://heise.de/-11136363)
- [Node-RED](https://github.com/node-red/node-red), [CVE-2025-41656 (Tenable)](https://www.tenable.com/cve/CVE-2025-41656), [Help Net Security: CVE-2026-58115](https://www.helpnetsecurity.com/2026/11/03/node-red-cve-2026-58115-exploitation/), [CSO Online](https://www.csoonline.com/article/4244307/node-red-authentication-hole-being-exploited-in-the-wild.html)
- [Activepieces](https://github.com/activepieces/activepieces), [Activepieces Lizenz](https://activepieces.com/docs/about/license)
- [Windmill](https://github.com/windmill-labs/windmill)

**Unschärfe**
- [OpenCV](https://github.com/opencv/opencv), [YuNet (OpenCV Zoo)](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet)
- [deface](https://github.com/ORB-HD/deface)
- [MediaPipe](https://github.com/google-ai-edge/mediapipe)

**Musik**
- [Pixabay Content License](https://pixabay.com/en/service/license/), [Pixabay Terms](https://pixabay.com/es/service/terms/)
- [Incompetech FAQ (CC BY 4.0)](https://incompetech.com/music/royalty-free/faq.html), [Incompetech Content ID](https://incompetech.com/music/royalty-free/youtube-contentid.html)
- [Free Music Archive (Wikipedia)](https://en.wikipedia.com/wiki/Free_Music_Archive), [Soundstripe: Creative Commons Music](https://www.soundstripe.com/blogs/creative-commons-music)
- [YouTube Hilfe: Creator Music / Audio Library](https://support.google.com/youtube/answer/11611019), [Third Chair: YouTube Audio Library auf Instagram](https://usethirdchair.com/blog/can-you-use-youtube-audio-library-music-on-instagram)

**Einschränkungen dieser Recherche:** huggingface.co, coqui.ai, ffmpeg.org und remotion.dev
waren aus der Cloud-Sitzung nicht direkt abrufbar; Angaben dazu stammen aus Suchergebnissen
und Spiegeln. Preise von Remotion und Shotstack vor einer Kaufentscheidung auf der
Herstellerseite bestätigen. Dies ist eine technische Vorprüfung, keine Rechtsberatung.
