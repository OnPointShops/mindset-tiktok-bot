"""
Musik ohne Lizenzrisiko.

Standard: Die Pipeline komponiert jedes Mal einen eigenen kurzen Track (Akkorde,
Bass, Beat) aus Zufallszahlen mit festem Startwert. Das ist Eigenproduktion: keine
Rechte Dritter, kein GEMA-Werk, keine Content-ID-Sperre. Der Lizenznachweis wird
mit Startwert gespeichert, sodass jeder Track jederzeit nachgebaut werden kann.

Optional: Eigene Tracks in den Ordner musik/ legen. Ein Track wird NUR benutzt, wenn
daneben eine Datei <name>.lizenz.txt liegt (Quelle, Lizenz, Abrufdatum, ggf.
Namensnennung). Ohne Nachweis wird er ignoriert, das verhindert "irgendwas aus dem
Netz geladen". Trend-Sounds aus der Instagram-App koennen wir nicht einbetten; die
legt Kai, wenn ueberhaupt, beim Hochladen in der App darueber.
"""
from __future__ import annotations

import random
import wave
from datetime import date
from pathlib import Path

import numpy as np

from . import basis

SR = 44100
ENDUNGEN = {".mp3", ".wav", ".m4a", ".aac", ".flac"}

# Halbtonabstaende relativ zum Grundton fuer Dur-/Moll-Dreiklaenge mit Septime
_PROGRESSIONEN = [
    [(0, "dur"), (7, "dur"), (9, "moll"), (5, "dur")],    # I-V-vi-IV: hell, zuversichtlich
    [(9, "moll"), (5, "dur"), (0, "dur"), (7, "dur")],    # vi-IV-I-V: modern, leicht melancholisch
    [(0, "dur"), (9, "moll"), (5, "dur"), (7, "dur")],    # I-vi-IV-V: klassisch freundlich
]
_INTERVALLE = {"dur": [0, 4, 7, 11], "moll": [0, 3, 7, 10]}


def _hz(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def _huelle(n: int, a=0.005, r=0.25) -> np.ndarray:
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / r)


def _pluck(freq, dauer, r=0.35):
    n = int(dauer * SR)
    t = np.arange(n) / SR
    ton = np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * 2 * freq * t) + 0.12 * np.sin(2 * np.pi * 3 * freq * t)
    return ton * _huelle(n, 0.004, r)


def _pad(freqs, dauer):
    n = int(dauer * SR)
    t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * t + np.sin(2 * np.pi * 0.3 * t) * 0.6) for f in freqs) / len(freqs)
    an = np.minimum(1, t / 0.4)
    ab = np.minimum(1, (dauer - t) / 0.3).clip(0, 1)
    return s * an * ab


def _kick(n_len=0.35):
    n = int(n_len * SR)
    t = np.arange(n) / SR
    f = 50 + 90 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)


def _hat(rng, n_len=0.06):
    n = int(n_len * SR)
    rausch = rng.standard_normal(n)
    rausch = np.diff(rausch, prepend=0)  # einfacher Hochpass: nur Zischen, kein Rumpeln
    return rausch * np.exp(-np.arange(n) / SR * 60) * 0.25


def _lege(spur, klang, start_s, lautst=1.0):
    i = int(start_s * SR)
    if i >= len(spur):
        return
    j = min(len(spur), i + len(klang))
    spur[i:j] += klang[: j - i] * lautst


def komponiere(dauer: float, startwert: int, ziel: Path) -> dict:
    rng = np.random.default_rng(startwert)
    zufall = random.Random(startwert)
    bpm = zufall.choice([96, 100, 104, 108, 112, 116])
    grund = zufall.choice([57, 58, 60, 62, 63, 65])  # A3..F4
    prog = zufall.choice(_PROGRESSIONEN)
    schlag = 60 / bpm
    takt = 4 * schlag
    n = int((dauer + 0.5) * SR)
    akk, bass, beat, mel = (np.zeros(n) for _ in range(4))

    t = 0.0
    i = 0
    while t < dauer + 0.5:
        stufe, art = prog[i % len(prog)]
        wurzel = grund + stufe
        freqs = [_hz(wurzel + x) for x in _INTERVALLE[art]]
        _lege(akk, _pad(freqs, takt), t, 0.22)
        for s in range(8):  # Achtel-Bass mit leichtem Swing auf den Offbeats
            versatz = (s * schlag / 2) + (0.02 if s % 2 else 0)
            _lege(bass, _pluck(_hz(wurzel - 24), schlag / 2, r=0.12), t + versatz, 0.5 if s % 2 == 0 else 0.3)
        for s in range(8):  # Arpeggio: gibt dem Track Bewegung, ohne aufdringlich zu sein
            if zufall.random() < 0.7:
                ton = wurzel + 12 + zufall.choice(_INTERVALLE[art])
                _lege(mel, _pluck(_hz(ton), schlag / 2, r=0.18), t + s * schlag / 2, 0.16)
        if t > takt * 0.99 or dauer < 8:  # erster Takt ohne Beat: weicher Einstieg
            for s in range(4):
                _lege(beat, _kick(), t + s * schlag, 0.9)
            for s in range(8):
                _lege(beat, _hat(rng), t + s * schlag / 2 + schlag / 4, 0.8)
        t += takt
        i += 1

    mix = akk + bass + beat + mel
    mix = mix[: int(dauer * SR)]
    mix /= max(1e-6, np.max(np.abs(mix)))
    aus = int(min(1.2, dauer / 4) * SR)
    mix[-aus:] *= np.linspace(1, 0, aus)  # sauberes Ende statt Abriss
    stereo = np.stack([mix, np.roll(mix, int(0.012 * SR))], axis=1) * 0.85  # minimal breit
    ziel.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(ziel), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((stereo * 32767).astype("<i2").tobytes())
    return {
        "datei": ziel.name,
        "lizenz": ("Eigenproduktion: algorithmisch erzeugt von der JK24-Social-Pipeline am "
                   f"{date.today().isoformat()} (Startwert {startwert}, {bpm} BPM). Keine Werke oder Samples Dritter, "
                   "keine GEMA-Werke. Nutzungsrechte vollstaendig beim Betreiber."),
        "startwert": startwert,
    }


def _808(freq, dauer):
    """Langer Sub-Bass mit Anschlag und leichter Saettigung: das Fundament von Trap/Drill."""
    n = int(dauer * SR)
    t = np.arange(n) / SR
    f = freq * (1 + 0.9 * np.exp(-t * 40))  # kurzer Pitch-Drop am Anfang = 'Punch'
    ton = np.sin(2 * np.pi * np.cumsum(f) / SR)
    ton = np.tanh(ton * 2.2) / np.tanh(2.2)
    return ton * np.minimum(1, t / 0.004) * np.exp(-t * 1.6)


def _clap(rng):
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    rausch = np.diff(rng.standard_normal(n), prepend=0)
    huelle = np.exp(-t * 28) + 0.6 * np.exp(-np.maximum(0, t - 0.012) * 30) * (t > 0.012)
    return rausch * huelle * 0.5


def komponiere_street(dauer: float, startwert: int, ziel: Path, bpm: int = 140) -> dict:
    """Dunkler Trap-Beat im Halftime-Feel: 808, Clap auf der 3, Hi-Hats mit Rolls, Glocken-Arpeggio.
    Tempo fest, damit der Cutter Woerter und Szenenwechsel auf den Beat legen kann."""
    rng = np.random.default_rng(startwert)
    zufall = random.Random(startwert)
    schlag = 60 / bpm
    takt = 4 * schlag
    grund = zufall.choice([33, 34, 36, 37, 38])  # A1..D2: tiefe 808-Lage
    prog = zufall.choice([[0, 8, 3, 10], [0, 5, 8, 7], [0, 3, 8, 10]])  # Moll-Stufen, dunkel
    n = int((dauer + 0.5) * SR)
    bass, drums, glocke = (np.zeros(n) for _ in range(3))
    t, i = 0.0, 0
    muster_kick = [0, 1.5, 2.75] if zufall.random() < 0.5 else [0, 0.75, 2.5]
    while t < dauer + 0.5:
        wurzel = grund + prog[i % len(prog)]
        for pos in muster_kick:
            _lege(drums, _kick(0.3), t + pos * schlag, 0.9)
            _lege(bass, _808(_hz(wurzel), schlag * 1.4), t + pos * schlag, 0.85)
        _lege(drums, _clap(rng), t + 2 * schlag, 0.9)  # Halftime: Clap nur auf der 3
        for s8 in range(8):
            _lege(drums, _hat(rng, 0.045), t + s8 * schlag / 2, 0.55)
        if zufall.random() < 0.6:  # Hi-Hat-Roll am Taktende: typisches Trap-Element, treibt nach vorn
            for r in range(6):
                _lege(drums, _hat(rng, 0.03), t + 3.5 * schlag + r * schlag / 12, 0.35 + r * 0.05)
        for s8 in range(8):
            if zufall.random() < 0.55:
                ton = wurzel + 36 + zufall.choice([0, 3, 7, 10, 12])
                _lege(glocke, _pluck(_hz(ton), schlag, r=0.25), t + s8 * schlag / 2, 0.12)
        t += takt
        i += 1
    mix = (bass * 0.9 + drums + glocke)[: int(dauer * SR)]
    mix /= max(1e-6, np.max(np.abs(mix)))
    aus = int(min(1.0, dauer / 5) * SR)
    mix[-aus:] *= np.linspace(1, 0, aus)
    stereo = np.stack([mix, np.roll(mix, int(0.008 * SR))], axis=1) * 0.9
    ziel.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(ziel), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((stereo * 32767).astype("<i2").tobytes())
    return {"datei": ziel.name, "startwert": startwert,
            "lizenz": ("Eigenproduktion: algorithmisch erzeugter Trap-Beat der JK24-Social-Pipeline vom "
                       f"{date.today().isoformat()} (Startwert {startwert}, {bpm} BPM). Keine Werke oder Samples Dritter, "
                       "keine GEMA-Werke. Nutzungsrechte vollstaendig beim Betreiber.")}


def eigene_tracks() -> list[tuple[Path, str]]:
    """Nur Tracks mit Lizenznachweis daneben."""
    paare = []
    for p in sorted(basis.MUSIK.iterdir()):
        if p.suffix.lower() in ENDUNGEN:
            nachweis = p.with_name(p.stem + ".lizenz.txt")
            if nachweis.exists() and nachweis.read_text(encoding="utf-8").strip():
                paare.append((p, nachweis.read_text(encoding="utf-8").strip()))
    return paare


def waehle(dauer: float, startwert: int, arbeitsordner: Path) -> dict:
    eigene = eigene_tracks()
    if eigene and random.Random(startwert).random() < 0.5:
        pfad, lizenz = random.Random(startwert).choice(eigene)
        return {"pfad": str(pfad), "lizenz": f"Fremdtrack '{pfad.name}': {lizenz}"}
    ziel = arbeitsordner / "musik.wav"
    video = basis.einstellungen()["video"]
    if video.get("stil", "street") == "street":
        info = komponiere_street(dauer, startwert, ziel, video.get("bpm", 140))
    else:
        info = komponiere(dauer, startwert, ziel)
    return {"pfad": str(ziel), "lizenz": info["lizenz"]}
