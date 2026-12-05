#!/usr/bin/env python3
"""
Selbsttest in 5 Sekunden: Faengt der Textfilter, was er fangen muss, und laesst er durch,
was erlaubt ist? Laeuft vor jeder Aenderung an Wortlisten oder Vorlagen.
  python3 selbsttest.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from jk24 import pruefung  # noqa: E402

MUSS_SPERREN = ["Jetzt holen!", "Nur 9,99 €", "Neue Sorte Erdbeere", "V4pe Automat", "Für Schüler", "#vapelife",
                "Gesünder als Rauchen", "Dampf ohne Ende 💨", "Elfbar jetzt da", "Angebot der Woche"]
MUSS_WARNEN = ["Rund um die Uhr für dich", "24/7 in Trier", "Nachts um drei"]
MUSS_DURCH = ["Wir suchen Flächen in Trier", "Standort gesucht? Schreib uns.", "Jugendschutz: Verkauf nur ab 18",
              "Software-Update am Gehäuse", "Hitze im Sommer: Kühlung geprüft", "Welcher Stadtteil wird unterschätzt?"]

fehler = 0
for t in MUSS_SPERREN:
    if not pruefung.text_treffer(t)["hart"]:
        print("NICHT GESPERRT:", t); fehler += 1
for t in MUSS_WARNEN:
    f = pruefung.text_treffer(t)
    if not (f["hart"] or f["weich"]):
        print("NICHT GEWARNT:", t); fehler += 1
for t in MUSS_DURCH:
    f = pruefung.text_treffer(t)
    if f["hart"] or f["weich"]:
        print("FALSCHER ALARM:", t, f); fehler += 1
sk = {"vorlage": "team", "szenen": [{"text": "Jetzt holen"}], "caption": "", "hashtags": [], "alt_text": ""}
if pruefung.pruefen(sk, {"dauer": 12, "breite": 1080, "hoehe": 1920}, [])["gesamt"] != "nicht ok":
    print("Gesamturteil falsch"); fehler += 1
print("Selbsttest:", "OK" if not fehler else f"{fehler} Fehler")
sys.exit(1 if fehler else 0)
