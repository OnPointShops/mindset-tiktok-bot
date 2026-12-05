"""
Analyst: lernt aus echten Zahlen, welche Vorlagen und Hooks wirken.

Kai (oder spaeter die Instagram-API) traegt 48 Stunden nach dem Posten die Zahlen in
daten/kennzahlen.csv ein. Bewertet wird NICHT nach Aufrufen, sondern nach dem, was
der Instagram-Chef selbst als staerkstes Signal nennt (Sends/Shares je Reichweite)
und nach dem, was JK24 eigentlich will: Anfragen von Standortpartnern.

Damit das System nicht nur das wiederholt, was zufaellig am Anfang lief, bleibt
immer ein Anteil Erkundung (20 %): Auch schwache Vorlagen kommen ab und zu dran.
"""
from __future__ import annotations

import csv
from collections import defaultdict

from . import basis

DATEI = basis.DATEN / "kennzahlen.csv"
SPALTEN = ["datum", "video_id", "vorlage", "hook", "plattform", "aufrufe", "reichweite", "wiedergabe_s",
           "likes", "kommentare", "shares", "saves", "profilbesuche", "anfragen_standort"]


def anlegen():
    if not DATEI.exists():
        with open(DATEI, "w", newline="", encoding="utf-8") as f:
            csv.writer(f).writerow(SPALTEN)


def _zahl(x) -> float:
    try:
        return float(str(x).replace(",", ".") or 0)
    except ValueError:
        return 0.0


def zeilen() -> list[dict]:
    anlegen()
    with open(DATEI, encoding="utf-8") as f:
        return [z for z in csv.DictReader(f) if z.get("video_id")]


def wert(z: dict) -> float:
    reichweite = max(_zahl(z.get("reichweite")) or _zahl(z.get("aufrufe")), 1)
    signal = 3 * _zahl(z.get("shares")) + 2 * _zahl(z.get("saves")) + _zahl(z.get("kommentare")) + 0.3 * _zahl(z.get("likes"))
    return 1000 * signal / reichweite + 25 * _zahl(z.get("anfragen_standort"))


def gewichte(schluessel: str) -> dict[str, float]:
    """Durchschnittswert je Vorlage oder Hook, normiert auf 1.0 = Mittel."""
    summe, anzahl = defaultdict(float), defaultdict(int)
    for z in zeilen():
        summe[z.get(schluessel, "")] += wert(z)
        anzahl[z.get(schluessel, "")] += 1
    if not summe:
        return {}
    mittel = sum(summe.values()) / max(1, sum(anzahl.values()))
    return {k: (summe[k] / anzahl[k]) / mittel if mittel else 1.0 for k in summe}


def bericht() -> str:
    z = zeilen()
    if not z:
        return "Noch keine Kennzahlen. Nach dem Posten in daten/kennzahlen.csv eintragen (Spalten siehe Kopfzeile)."
    g = gewichte("vorlage")
    anfragen = sum(_zahl(x.get("anfragen_standort")) for x in z)
    reihen = ", ".join(f"{k}: {v:.2f}" for k, v in sorted(g.items(), key=lambda kv: -kv[1]))
    return f"{len(z)} Videos ausgewertet · Anfragen Standortpartner gesamt: {anfragen:.0f} · Vorlagen (1.0 = Mittel): {reihen}"
