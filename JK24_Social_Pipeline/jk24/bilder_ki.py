"""
KI-Bildredaktion: erzeugt realistische Motive, wenn echte Fotos fehlen (wie eine Agentur).

Anbieter: Google Gemini "Nano Banana" (Bild-Modelle der Gemini-API). Gemini-Bilder tragen
ein unsichtbares SynthID-Wasserzeichen; zusaetzlich kennzeichnen wir sichtbar.

Leitplanken, warum die Motive so aussehen, wie sie aussehen:
- KEINE Ware, kein Dampf, keine Schrift/Logos: sonst Produktwerbung (TabakerzG § 19).
- KEINE erkennbaren Gesichter: keine erfundenen "Mitarbeiter", die es nicht gibt.
- KEINE erfundenen "echten" JK24-Standorte und keine bekannten Wahrzeichen mit Automat:
  Ein Bild, das einen Standort vortaeuscht, waere irrefuehrend (UWG § 5). Motive sind
  allgemein: Wand, Werkzeug, Haende, Stadtstimmung.
- KENNZEICHNUNG: AI Act Art. 50 (seit 02.08.2026) und Instagram/TikTok verlangen bei
  realistischen KI-Bildern einen Hinweis. Die Pipeline setzt "KI-generiert" ins Bild,
  einen Satz in die Caption und erinnert in der Rechtspruefung an das Plattform-Label.

Faellt die KI aus (kein Schluessel, kein Netz, Kontingent leer), laeuft alles mit
echten Fotos bzw. Markenflaechen weiter.
"""
from __future__ import annotations

import base64
import io
import logging
import os
import random
from datetime import date, datetime
from pathlib import Path

import requests
from PIL import Image

from . import basis, fotos

log = logging.getLogger("bilder_ki")

MODELLE = ["gemini-3.1-flash-image", "gemini-3.1-flash-image-preview", "gemini-3-pro-image",
           "gemini-3-pro-image-preview", "gemini-2.5-flash-image"]
API = "https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent"

STIL = ("Photorealistic smartphone photo, vertical 9:16, natural imperfect lighting, slight grain, "
        "authentic documentary look, shallow depth of field. Subtle pink and purple neon light accents in the scene. ")
VERBOTE = ("Strictly no people's faces, no readable text, no letters, no logos, no brand names, no signs, "
           "no license plates, no products, no cigarettes, no e-cigarettes, no vapes, no smoke, no vapor, "
           "no bottles, no price tags, no famous landmarks.")

# Motive je Fotoordner (bestimmt, fuer welche Vorlagen das Bild passt, siehe fotos.ORDNER_VORLAGEN)
MOTIVE = {
    "standort": [
        "An empty, clean plastered exterior wall beside the entrance of a small corner shop in a German town at dusk, "
        "a grey electrical outlet box on the wall, cobblestone pavement, warm street lamp.",
        "A free wall section at the edge of a fuel station forecourt in Germany at night, wet asphalt reflecting light, "
        "empty space ready for installation.",
        "Empty covered entrance area of a modern apartment building, tiled floor, bare wall with a power socket, evening light.",
        "Rear courtyard of a small restaurant in a German wine village, bare sandstone wall, golden hour, empty.",
    ],
    "werkstatt": [
        "Close-up of hands in black work gloves drilling into a brick wall with a cordless drill to mount a steel bracket, "
        "dust particles in the light.",
        "Open professional toolbox with spirit level, tape measure, wall anchors and drill bits on a workbench, "
        "pink LED strip light in a dark workshop.",
        "Close-up of a yellow tape measure held against a plastered wall, pencil marks, a gloved hand.",
        "Heavy-duty anchor bolts and a torque wrench on a concrete floor next to a galvanized steel mounting post, "
        "workshop atmosphere.",
        "A plain closed white metal cabinet wrapped in grey moving blankets on a hand truck inside a delivery van, "
        "seen from the side, no display, no labels.",
    ],
    "trier": [
        "Narrow cobblestone old-town alley in a historic small city on the Moselle river at blue hour, "
        "pastel facades, glowing windows, no people.",
        "Vineyard terraces on a steep hillside above the Moselle river at sunset, river bend below.",
        "Rainy evening street in a German old town, reflections on cobblestones, bokeh lights, empty.",
    ],
    "alltag": [
        "View through a van windshield at an empty city street at dawn, dashboard with a thermos cup and work gloves.",
        "A dark van interior at night lit by a head torch, organized tool cases and cable reels, hands closing a case.",
        "Early morning, a work van parked at the curb of an empty street, mist, streetlights still on, seen from behind "
        "without readable plate.",
    ],
}
ORDNER_ZU_FOTOORDNER = {"standort": "standort", "werkstatt": "werkstatt", "trier": "trier", "alltag": "werkstatt"}


def _schluessel() -> str:
    """Schluessel aus der Umgebung oder der .env des Hauptprojekts. In der Cloud setzt ihn der Proxy ein."""
    k = os.getenv("GEMINI_API_KEY", "")
    if not k:
        env = basis.PROGRAMM.parent / ".env"
        if env.exists():
            for z in env.read_text(encoding="utf-8").splitlines():
                if z.startswith("GEMINI_API_KEY="):
                    k = z.split("=", 1)[1].strip().strip('"')
    return k or "wird-vom-proxy-ersetzt"


def _anfrage(prompt: str) -> tuple[bytes, str] | None:
    kopf = {"x-goog-api-key": _schluessel(), "Content-Type": "application/json"}
    rumpf = {"contents": [{"parts": [{"text": prompt}]}],
             "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "9:16"}}}
    for m in MODELLE:
        try:
            r = requests.post(API.format(m=m), headers=kopf, json=rumpf, timeout=120)
        except requests.RequestException as e:
            log.warning("Bild-KI nicht erreichbar: %s", e)
            return None
        if r.status_code == 404:
            continue  # Modellname gibt es (noch/nicht mehr) nicht: naechsten probieren
        if r.status_code != 200:
            log.warning("Bild-KI %s: HTTP %s %s", m, r.status_code, r.text[:200])
            if r.status_code in (400, 401, 403, 429):
                return None
            continue
        for kand in r.json().get("candidates", []):
            for teil in kand.get("content", {}).get("parts", []):
                daten = teil.get("inlineData") or teil.get("inline_data")
                if daten and daten.get("data"):
                    return base64.b64decode(daten["data"]), m
        log.warning("Bild-KI %s lieferte kein Bild (evtl. Sicherheitsfilter)", m)
    return None


def erzeugen(anzahl: int = 4, bereich: str | None = None, seed: int | None = None) -> list[Path]:
    zufall = random.Random(seed)
    m = fotos.manifest()
    neu = []
    bereiche = [bereich] if bereich else list(MOTIVE)
    for i in range(anzahl):
        b = bereiche[i % len(bereiche)]
        motiv = zufall.choice(MOTIVE[b])
        ergebnis = _anfrage(STIL + motiv + " " + VERBOTE)
        if not ergebnis:
            break
        roh, modell = ergebnis
        ordner = basis.FOTOS / ORDNER_ZU_FOTOORDNER[b]
        ordner.mkdir(parents=True, exist_ok=True)
        name = f"ki_{b}_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{i}.jpg"
        Image.open(io.BytesIO(roh)).convert("RGB").save(ordner / name, quality=92)
        neu.append(ordner / name)
        schl = str((ordner / name).relative_to(basis.FOTOS))
        m = fotos.manifest()  # traegt das neue Bild ein
        m[schl].update({"ki": True, "ki_modell": modell, "ki_motiv": motiv, "ki_datum": date.today().isoformat(),
                        "_ki": "KI-generiert: im Video gekennzeichnet; trotzdem einmal ansehen (Ware/Schrift/Gesichter?)"})
        basis.speichere_json(fotos.MANIFEST, m)
        basis.logbuch(f"KI-Bild erzeugt: {schl} ({modell})")
    return neu
