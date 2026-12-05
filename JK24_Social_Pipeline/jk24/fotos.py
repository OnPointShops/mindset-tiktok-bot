"""
Fotos einlesen und datenschutzsicher machen, bevor sie in ein Video kommen.

Warum so viel Aufwand fuer ein Foto:
- Handyfotos tragen GPS-Koordinaten in den EXIF-Daten. Ein Reel mit Kais
  Wohnort-Koordinaten waere ein Datenleck. Wir speichern deshalb jedes Foto neu,
  ohne Metadaten.
- Gesichter Dritter und Kennzeichen duerfen nicht erkennbar sein (DSGVO/KUG).
  OpenCV findet die meisten automatisch und macht sie unscharf. "Die meisten"
  reicht aber nicht fuer eine Garantie: Darum muss Kai jedes Foto EINMAL
  ansehen und in daten/fotos.json auf "geprueft": true setzen (oder bequemer:
  python3 jk24_social.py fotos). Danach wird das Foto beliebig oft genutzt.
- Ob Produkte im Automaten sichtbar sind, kann keine Software sicher erkennen.
  Auch das ist Teil der einmaligen Sichtpruefung.

Unterordner von eingabe/fotos bestimmen, fuer welche Vorlagen ein Foto passt:
  standort/  gehaeuse/  team/  werkstatt/  trier/   (alles andere: passt ueberall)
"""
from __future__ import annotations

import hashlib
import logging
import platform
import random
import subprocess
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps

from . import basis

log = logging.getLogger("fotos")

ENDUNGEN = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"}
MANIFEST = basis.DATEN / "fotos.json"
BEREINIGT = basis.ARBEIT / "fotos_bereinigt"

# Welche Ordner zu welcher Vorlage passen. Fotos ohne Ordner passen ueberall.
ORDNER_VORLAGEN = {
    "standort": ["standortsuche", "community", "alltag"],
    "gehaeuse": ["standortsuche", "jugendschutz", "alltag", "team"],
    "team": ["team", "alltag"],
    "werkstatt": ["team", "alltag", "standortsuche"],
    "trier": ["community", "standortsuche", "alltag"],
}


def _heic_zu_jpg(p: Path) -> Path | None:
    """iPhone-Fotos (HEIC) wandelt macOS mit dem eingebauten 'sips' um; kein Zusatzpaket noetig."""
    ziel = basis.ARBEIT / "heic" / (p.stem + ".jpg")
    if ziel.exists():
        return ziel
    if platform.system() != "Darwin":
        log.warning("HEIC wird nur auf dem Mac umgewandelt: %s uebersprungen", p.name)
        return None
    ziel.parent.mkdir(parents=True, exist_ok=True)
    r = subprocess.run(["sips", "-s", "format", "jpeg", str(p), "--out", str(ziel)], capture_output=True)
    return ziel if r.returncode == 0 and ziel.exists() else None


def alle() -> list[Path]:
    return sorted(p for p in basis.FOTOS.rglob("*") if p.suffix.lower() in ENDUNGEN and p.is_file())


def manifest() -> dict:
    """Liest daten/fotos.json und traegt neue Fotos mit 'geprueft': false ein."""
    m = basis.lade_json(MANIFEST, {})
    geaendert = False
    for p in alle():
        k = str(p.relative_to(basis.FOTOS))
        if k not in m:
            ordner = p.relative_to(basis.FOTOS).parts[0].lower() if len(p.relative_to(basis.FOTOS).parts) > 1 else ""
            m[k] = {
                "geprueft": False,
                "_pruefen": "Keine Gesichter Dritter, keine Kennzeichen, keine Produkte/Preise/Marken im Bild, keine Privatadressen",
                "vorlagen": ORDNER_VORLAGEN.get(ordner, []),
                "unschaerfe": [],
                "_unschaerfe": "Zusaetzliche Bereiche [x, y, breite, hoehe]: Anteile 0..1 vom Bild (z. B. [0.1, 0.5, 0.2, 0.1]) oder Pixel des Originals",
            }
            geaendert = True
    for k in [k for k in m if not (basis.FOTOS / k).exists()]:
        del m[k]
        geaendert = True
    if geaendert:
        basis.speichere_json(MANIFEST, m)
    return m


def passende(vorlage: str, anzahl: int, zufall: random.Random) -> list[str]:
    """Waehlt Fotos fuer eine Vorlage: erst geprueft+passend, dann passend, dann irgendwas."""
    m = {k: e for k, e in manifest().items() if "_gesperrt" not in (e.get("vorlagen") or [])}
    if not m:
        return []
    def passt(k):
        v = m[k].get("vorlagen") or []
        return not v or vorlage in v
    stufen = [
        [k for k in m if passt(k) and m[k].get("geprueft")],
        [k for k in m if passt(k)],
        list(m),
    ]
    for kandidaten in stufen:
        if kandidaten:
            zufall.shuffle(kandidaten)
            # Bei wenigen Fotos wiederholen statt abbrechen
            return [kandidaten[i % len(kandidaten)] for i in range(anzahl)]
    return []


def _kaskaden():
    try:
        import cv2  # optional: ohne OpenCV gibt es nur die manuellen Bereiche
    except ImportError:
        return None, []
    if not hasattr(cv2, "CascadeClassifier"):  # OpenCV 5 hat die Haar-Kaskaden ausgelagert
        return None, []
    pfad = cv2.data.haarcascades
    namen = ["haarcascade_frontalface_default.xml", "haarcascade_profileface.xml",
             "haarcascade_russian_plate_number.xml"]
    k = []
    for n in namen:
        c = cv2.CascadeClassifier(pfad + n)
        if not c.empty():
            k.append((n, c))
    return cv2, k


def _erkennen(bild: Image.Image) -> list[tuple[int, int, int, int, str]]:
    cv2, kaskaden = _kaskaden()
    if cv2 is None:
        return []
    import numpy as np
    grau = cv2.cvtColor(np.array(bild), cv2.COLOR_RGB2GRAY)
    kurz = min(grau.shape)
    treffer = []
    for name, c in kaskaden:
        gesicht = "face" in name
        for (x, y, w, h) in c.detectMultiScale(grau, scaleFactor=1.1, minNeighbors=6 if gesicht else 9,
                                               minSize=(max(24, kurz // 40),) * 2):
            # Plausibilitaet: Gesichter und Kennzeichen sind klein; riesige Treffer sind Fehlalarme,
            # die sonst den halben Automaten verwischen. Kennzeichen sind 2-6x so breit wie hoch.
            if w > 0.22 * grau.shape[1]:
                continue
            if not gesicht and not (2.0 <= w / max(h, 1) <= 6.0):
                continue
            treffer.append((int(x), int(y), int(w), int(h), "gesicht" if gesicht else "kennzeichen"))
    return treffer


def _verwischen(bild: Image.Image, boxen) -> Image.Image:
    for (x, y, w, h, art) in boxen:
        # Automatische Treffer grosszuegig (Haaransatz, Rahmen), manuelle Bereiche genau wie angegeben
        rand = int(max(w, h) * 0.25) if art != "manuell" else 4
        box = (max(0, x - rand), max(0, y - rand), min(bild.width, x + w + rand), min(bild.height, y + h + rand))
        teil = bild.crop(box)
        klein = teil.resize((max(1, teil.width // 18), max(1, teil.height // 18)), Image.BILINEAR)
        teil = klein.resize(teil.size, Image.NEAREST).filter(ImageFilter.GaussianBlur(max(4, w // 10)))
        bild.paste(teil, box[:2])
    return bild


def bereinigt(schluessel: str, automatisch: bool = True) -> tuple[Path, dict]:
    """Gibt den Pfad zur datenschutzsicheren Fassung zurueck (ohne EXIF, unkenntlich gemacht)."""
    m = manifest()
    eintrag = m.get(schluessel, {})
    quelle = basis.FOTOS / schluessel
    if quelle.suffix.lower() in (".heic", ".heif"):
        quelle = _heic_zu_jpg(quelle) or quelle
    roh = quelle.read_bytes()
    kennung = hashlib.sha1(roh + repr(eintrag.get("unschaerfe")).encode() + bytes([automatisch])).hexdigest()[:16]
    ziel = BEREINIGT / f"{kennung}.jpg"
    info_pfad = ziel.with_suffix(".json")
    if ziel.exists() and info_pfad.exists():
        info = basis.lade_json(info_pfad)
        info.update({"geprueft": bool(eintrag.get("geprueft")), "ki": bool(eintrag.get("ki"))})
        return ziel, info

    with Image.open(quelle) as im:
        bild = ImageOps.exif_transpose(im).convert("RGB")  # Drehung uebernehmen, danach EXIF verwerfen
    # Fuer die Erkennung und das Video reichen 2200 px; spart RAM auf dem 8-GB-Mac
    if max(bild.size) > 2200:
        bild.thumbnail((2200, 2200), Image.LANCZOS)
        faktor = bild.width / Image.open(quelle).width if quelle.suffix.lower() not in (".heic", ".heif") else 1
    else:
        faktor = 1
    treffer = _erkennen(bild) if automatisch else []
    manuell = []
    for (x, y, w, h) in eintrag.get("unschaerfe", []):
        if max(x, y, w, h) <= 1.0:  # Anteile (0..1) statt Pixel: bequemer und unabhaengig von der Aufloesung
            manuell.append((int(x * bild.width), int(y * bild.height), int(w * bild.width), int(h * bild.height), "manuell"))
        else:
            manuell.append((int(x * faktor), int(y * faktor), int(w * faktor), int(h * faktor), "manuell"))
    bild = _verwischen(bild, treffer + manuell)
    BEREINIGT.mkdir(parents=True, exist_ok=True)
    bild.save(ziel, "JPEG", quality=92)  # ohne exif=... -> keine Metadaten im Ergebnis
    info = {
        "quelle": schluessel,
        "exif_entfernt": True,
        "auto_gesichter": sum(1 for t in treffer if t[4] == "gesicht"),
        "auto_kennzeichen": sum(1 for t in treffer if t[4] == "kennzeichen"),
        "manuell": len(manuell),
        "opencv": _kaskaden()[0] is not None,
        "geprueft": bool(eintrag.get("geprueft")),
        "ki": bool(eintrag.get("ki")),
    }
    basis.speichere_json(info_pfad, info)
    return ziel, info


def kontaktbogen(ziel: Path) -> Path:
    """Alle Fotos auf einem Blatt, damit Kai sie in einer Minute durchsehen kann."""
    keys = list(manifest())
    if not keys:
        raise SystemExit("Keine Fotos in eingabe/fotos")
    spalten, kachel = 4, 360
    zeilen = (len(keys) + spalten - 1) // spalten
    blatt = Image.new("RGB", (spalten * kachel, zeilen * (kachel + 40)), "white")
    from PIL import ImageDraw, ImageFont
    zeichnen = ImageDraw.Draw(blatt)
    schrift = ImageFont.truetype(basis.marke()["schrift_normal"], 18)
    for i, k in enumerate(keys):
        pfad, info = bereinigt(k)
        with Image.open(pfad) as b:
            b.thumbnail((kachel - 10, kachel - 10))
            x, y = (i % spalten) * kachel, (i // spalten) * (kachel + 40)
            blatt.paste(b, (x + 5, y + 5))
        zeichnen.text((x + 6, y + kachel), f"{i + 1}. {k[:34]}", fill="black", font=schrift)
    blatt.save(ziel, quality=88)
    return ziel
