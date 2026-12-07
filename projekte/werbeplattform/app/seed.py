#!/usr/bin/env python3
"""Baut die Veröffentlichungs-Kopie von Flächenwerk.

Warum es das gibt: Besucher mit öffentlichem Link sind meist nicht bei claude.ai
angemeldet und bekommen dann keine Datenbank. Damit sie trotzdem echte Flächen,
Kontaktdaten und das Impressum sehen, wird beides beim Veröffentlichen fest in die
Seite geschrieben (Platzhalter <script id="seed">).

Die Datei im Repo bleibt immer leer ({}), denn Kais Kontaktdaten gehören nicht ins
Git. Die gefüllte Kopie landet nur im Ausgabeordner (Scratchpad) und von dort im
Artifact.

Aufruf:  python3 seed.py <seed.json> <ausgabeordner>
seed.json: {"kontakt": {...}, "flaechen": [...], "stand": "ISO-Zeit"}
"""
import json
import shutil
import sys
from pathlib import Path

HIER = Path(__file__).resolve().parent
PLATZHALTER = '<script id="seed" type="application/json">{}</script>'
# Nur diese Felder gehen in die öffentliche Seite. Alles andere (z. B. interne
# Notizen oder Status) bleibt in der Datenbank.
KONTAKT_FELDER = ("name", "telefon", "whatsapp", "email", "adresse", "ustid")
FLAECHEN_FELDER = ("id", "titel", "art", "ort", "lage", "preis", "kontakte",
                   "format", "laufzeit", "beschreibung")


def sauber(seed: dict) -> dict:
    k = {f: str(seed.get("kontakt", {}).get(f, "")).strip()
         for f in KONTAKT_FELDER if seed.get("kontakt", {}).get(f)}
    fl = [{f: x[f] for f in FLAECHEN_FELDER if f in x}
          for x in seed.get("flaechen", []) if x.get("status", "frei") != "pruefung"]
    return {"kontakt": k, "flaechen": fl, "stand": seed.get("stand", "")}


def main() -> None:
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    seed = sauber(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")))
    aus = Path(sys.argv[2])
    aus.mkdir(parents=True, exist_ok=True)
    for name in ("index.html", "recht.html"):
        quelle = HIER / name
        if not quelle.exists():
            continue
        html = quelle.read_text(encoding="utf-8")
        if PLATZHALTER not in html:
            sys.exit(f"Platzhalter fehlt in {name}, nichts gebaut.")
        # "<" als <, damit ein Wert wie "</script>" die Seite nicht aufbricht.
        daten = json.dumps(seed, ensure_ascii=False).replace("<", "\\u003c")
        html = html.replace(PLATZHALTER, PLATZHALTER.replace("{}", daten))
        (aus / name).write_text(html, encoding="utf-8")
    # Schriften und Bilder liegen neben der Seite (keine fremden Server beim Aufruf), also mit ausliefern.
    for name in ("montserrat.woff2", "montserrat-italic.woff2", "opensans.woff2", "SCHRIFT_LIZENZ.txt"):
        if (HIER / name).exists():
            shutil.copy2(HIER / name, aus / name)
    if (HIER / "bilder").is_dir():
        shutil.copytree(HIER / "bilder", aus / "bilder", dirs_exist_ok=True)
    print(f"Gebaut nach {aus}: {len(seed['flaechen'])} Flächen, "
          f"Kontakt {'ja' if seed['kontakt'] else 'fehlt'}.")


if __name__ == "__main__":
    main()
