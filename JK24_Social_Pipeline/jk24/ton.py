"""
Tonspur: Musik plus (optional) Sprecher.

Standard ist OHNE Stimme: Die meisten Reels werden stumm geschaut, der Text im Bild
traegt die Botschaft, und eine synthetische Stimme waere KI-Inhalt mit
Kennzeichnungspflicht (AI Act Art. 50, Plattform-Labels). Wer sie trotzdem will,
stellt in einstellungen.json "stimme.engine" auf "piper" (lokales Programm,
Stimme "Thorsten", CC0). Faellt Piper aus, geht es ohne Stimme weiter.
"""
from __future__ import annotations

import logging
import shutil
import subprocess
from pathlib import Path

from . import basis, musik

log = logging.getLogger("ton")


def _piper(text: str, ziel: Path, ein: dict) -> Path | None:
    prog = shutil.which(ein.get("piper_programm") or "piper")
    modell = ein.get("piper_modell")
    if not prog or not modell or not Path(modell).exists():
        log.info("Piper nicht eingerichtet, Video ohne Stimme")
        return None
    r = subprocess.run([prog, "--model", modell, "--output_file", str(ziel)], input=text.encode(), capture_output=True)
    return ziel if r.returncode == 0 and ziel.exists() else None


def bauen(skript: dict, dauer: float, startwert: int, ordner: Path) -> dict:
    ein = basis.einstellungen()
    info = {"musik": False, "musik_lizenz": "", "stimme": "aus", "pfad": None}
    spuren = []
    if ein.get("musik", {}).get("an", True):
        m = musik.waehle(dauer, startwert, ordner)
        info.update(musik=True, musik_lizenz=m["lizenz"])
        spuren.append((m["pfad"], ein["musik"].get("lautstaerke", 0.55)))
    st = ein.get("stimme", {})
    if st.get("engine") == "piper":
        text = ". ".join(s["text"].replace("\n", ". ") for s in skript["szenen"])
        stimme = _piper(text, ordner / "stimme.wav", st)
        if stimme:
            info["stimme"] = "piper"
            spuren = [(p, v * 0.45) for p, v in spuren] + [(str(stimme), 1.0)]
    if not spuren:
        return info
    ziel = ordner / "ton.m4a"
    befehl = ["ffmpeg", "-y", "-loglevel", "error"]
    for p, _ in spuren:
        befehl += ["-i", p]
    filter_teile = [f"[{i}:a]volume={v},apad[a{i}]" for i, (_, v) in enumerate(spuren)]
    mix = "".join(f"[a{i}]" for i in range(len(spuren)))
    filter_teile.append(f"{mix}amix=inputs={len(spuren)}:normalize=0,atrim=0:{dauer:.2f},"
                        f"afade=t=out:st={max(0, dauer - 0.8):.2f}:d=0.8[aus]")
    befehl += ["-filter_complex", ";".join(filter_teile), "-map", "[aus]", "-c:a", "aac", "-b:a", "160k", str(ziel)]
    subprocess.run(befehl, check=True)
    info["pfad"] = ziel
    return info
