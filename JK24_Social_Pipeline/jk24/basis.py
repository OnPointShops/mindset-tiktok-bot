"""
Gemeinsame Grundlagen: Pfade, Einstellungen, Marke, Logbuch.

Alles ist relativ zum Ordner JK24_Social_Pipeline, damit dieselbe Kopie auf dem
MacBook, in einem Docker-Container oder in einer Cloud-Sitzung laeuft, ohne dass
jemand Pfade anpassen muss. Ueber JK24_BASIS kann man den Arbeitsordner trotzdem
verlegen (z. B. auf ein Cloud-Volume).
"""
from __future__ import annotations

import json
import logging
import os
from datetime import datetime
from pathlib import Path

PROGRAMM = Path(__file__).resolve().parent.parent
BASIS = Path(os.getenv("JK24_BASIS", PROGRAMM)).resolve()

FOTOS = BASIS / "eingabe" / "fotos"
ZUR_FREIGABE = BASIS / "zur_freigabe"
FREIGEGEBEN = BASIS / "freigegeben"
AUSSORTIERT = BASIS / "aussortiert"
ARBEIT = BASIS / "arbeit"
DATEN = BASIS / "daten"
MUSIK = BASIS / "musik"
VORLAGEN = PROGRAMM / "vorlagen"
MARKE = PROGRAMM / "marke"

for _d in (FOTOS, ZUR_FREIGABE, FREIGEGEBEN, AUSSORTIERT, ARBEIT, DATEN, MUSIK):
    _d.mkdir(parents=True, exist_ok=True)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s: %(message)s", datefmt="%H:%M:%S")


def lade_json(pfad: Path, standard=None):
    try:
        return json.loads(Path(pfad).read_text(encoding="utf-8"))
    except FileNotFoundError:
        return standard if standard is not None else {}


def speichere_json(pfad: Path, daten) -> None:
    pfad = Path(pfad)
    pfad.parent.mkdir(parents=True, exist_ok=True)
    tmp = pfad.with_suffix(pfad.suffix + ".tmp")
    tmp.write_text(json.dumps(daten, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(pfad)  # atomar: ein Absturz hinterlaesst nie eine halbe Datei


def einstellungen() -> dict:
    return lade_json(PROGRAMM / "einstellungen.json")


def marke() -> dict:
    m = lade_json(MARKE / "marke.json")
    for k in ("logo", "schrift_fett", "schrift_mittel", "schrift_normal"):
        if m.get(k):
            m[k] = str(PROGRAMM / m[k])
    return m


def hex_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def logbuch(text: str) -> None:
    """Eine Zeile ins Fehler-/Laufprotokoll. Bleibt lokal (daten/ ist nicht im Repo)."""
    with open(DATEN / "lauf.log", "a", encoding="utf-8") as f:
        f.write(f"{datetime.now().isoformat(timespec='seconds')}  {text}\n")
