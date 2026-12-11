#!/usr/bin/env python3
"""
JK24 Social Pipeline: aus Fotos fertige Reels, Texte und Rechtspruefung. Nichts wird
automatisch veroeffentlicht.

Befehle (alle aus dem Ordner JK24_Social_Pipeline):
  python3 jk24_social.py neu [vorlage]     ein Video bauen (ohne Vorlage: nach Wochenplan)
  python3 jk24_social.py test              drei Probevideos (Standortsuche, Team, Alltag)
  python3 jk24_social.py taeglich          der automatische Tageslauf (launchd ruft das auf)
  python3 jk24_social.py fotos             Kontaktbogen + Fotos als gesichtet markieren
  python3 jk24_social.py freigabe          offene Videos ansehen, freigeben oder verwerfen
  python3 jk24_social.py kennzahlen        Zahlen eines geposteten Videos eintragen
  python3 jk24_social.py bilder [anzahl]   realistische KI-Bilder erzeugen (gekennzeichnet, ohne Ware)
  python3 jk24_social.py montage           Cartoon-Clip: Kai und Jannek haengen einen Automaten auf
  python3 jk24_social.py clip <video> ["Zeile 1" "Zeile 2"] [--ki]   eigenes Handyvideo -> fertiges 9:16-Reel
  python3 jk24_social.py status            Ueberblick
Vorlagen: standortsuche, team, alltag, community, jugendschutz (nur nach Anwaltsfreigabe)
"""
from __future__ import annotations

import csv
import json
import platform
import shutil
import subprocess
import sys
from datetime import date, datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from jk24 import basis, bilder_ki, clip, fotos, geschichten, lernen, produktion, trends  # noqa: E402


def _melden(titel: str, text: str):
    """Mitteilung auf dem Mac-Bildschirm; anderswo nur ins Log."""
    basis.logbuch(f"{titel}: {text}")
    if platform.system() == "Darwin":
        skript = f'display notification "{text}" with title "{titel}"'
        subprocess.run(["osascript", "-e", skript], capture_output=True)


def _offene() -> list[Path]:
    return sorted(p for p in basis.ZUR_FREIGABE.iterdir() if p.is_dir() and (p / "meta.json").exists())


def _pruefe_umgebung():
    if not shutil.which("ffmpeg"):
        raise SystemExit("ffmpeg fehlt. Auf dem Mac: brew install ffmpeg")
    if not fotos.alle():
        print("Hinweis: eingabe/fotos ist leer. Videos entstehen dann nur aus Markenflaechen.")


def neu(vorlage: str | None = None) -> Path:
    _pruefe_umgebung()
    ein = basis.einstellungen()
    gesperrt = set(ein.get("gesperrt_ohne_anwalt", [])) - set(ein.get("anwalt_freigegebene_vorlagen", []))
    if vorlage in gesperrt:
        print(f"ACHTUNG: '{vorlage}' hat laut Vorpruefung Risiko 'hoch'. Ich baue es zur Ansicht, "
              "posten nur nach Anwaltsfreigabe.")
    ziel = produktion.ein_video(vorlage)
    meta = json.loads((ziel / "meta.json").read_text(encoding="utf-8"))
    print(f"\n{ziel.name}: {meta['pruefung']['gesamt']}  ->  {ziel}")
    return ziel


def test():
    for v in ("standortsuche", "team", "alltag"):
        neu(v)


def taeglich():
    """Ein Lauf pro Tag. Baut Vorrat, aber nie mehr als max_offen_zur_freigabe ungesichtete Videos."""
    ein = basis.einstellungen().get("taeglich", {})
    try:
        if date.today().weekday() == ein.get("trend_scout_wochentag", 0):
            trends.scout()
        kb = basis.einstellungen().get("ki_bilder", {})
        if kb.get("an"):
            vorhanden = sum(1 for v in fotos.manifest().values() if v.get("ki"))
            if vorhanden < kb.get("vorrat", 12):
                bilder_ki.erzeugen(kb.get("pro_lauf", 2))  # faellt still aus, wenn kein Schluessel da ist
        offen = len(_offene())
        if offen >= ein.get("max_offen_zur_freigabe", 7):
            _melden("JK24 Social", f"{offen} Videos warten auf Freigabe. Heute kein neues.")
            return
        gebaut = [produktion.ein_video() for _ in range(ein.get("videos_pro_lauf", 1))]
        _melden("JK24 Social", f"{len(gebaut)} neues Video zur Freigabe. Doppelklick auf Freigabe.command")
    except Exception as e:  # der Tageslauf darf nie still sterben: Fehler gehen ins Protokoll
        basis.logbuch(f"FEHLER taeglich: {type(e).__name__}: {e}")
        _melden("JK24 Social", f"Fehler im Tageslauf: {type(e).__name__}. Details in daten/lauf.log")
        raise


def fotos_pruefen():
    m = fotos.manifest()
    if not m:
        print("Keine Fotos in eingabe/fotos. Unterordner: standort, gehaeuse, team, werkstatt, trier")
        return
    bogen = fotos.kontaktbogen(basis.ARBEIT / "kontaktbogen.jpg")
    print(f"Kontaktbogen (bereinigte Fassungen): {bogen}")
    if platform.system() == "Darwin":
        subprocess.run(["open", str(bogen)])
    print("Pruefe je Foto: keine fremden Gesichter, keine Kennzeichen, keine Ware/Preise/Marken, keine Privatadresse.")
    for i, (k, e) in enumerate(m.items(), 1):
        if e.get("geprueft"):
            continue
        a = input(f"{i}. {k} in Ordnung? [j = ja / n = nein, Foto sperren / Enter = spaeter] ").strip().lower()
        if a == "j":
            e["geprueft"] = True
        elif a == "n":
            e["vorlagen"] = ["_gesperrt"]
    basis.speichere_json(fotos.MANIFEST, m)
    print("Gespeichert.")


def freigabe():
    offen = _offene()
    if not offen:
        print("Nichts offen.")
        return
    for p in offen:
        meta = json.loads((p / "meta.json").read_text(encoding="utf-8"))
        pr = meta["pruefung"]
        print("\n" + "=" * 60)
        print(f"{p.name}   Rechtspruefung: {pr['gesamt']}")
        for punkt in pr["punkte"]:
            if punkt["ergebnis"] != "ok":
                print(f"  - [{punkt['ergebnis']}] {punkt['punkt']}: {punkt['hinweis']}")
        print("\nCaption:\n" + (p / "caption.txt").read_text(encoding="utf-8"))
        if platform.system() == "Darwin":
            subprocess.run(["open", str(next(p.glob("*.mp4")))])
        a = input("Freigeben? [j = ja / v = verwerfen / Enter = spaeter] ").strip().lower()
        if a == "j":
            if pr["gesamt"] == "Mensch prüfen":
                ok = input("Alle 'Mensch pruefen'-Punkte gesehen und in Ordnung? Tippe JA: ").strip()
                if ok != "JA":
                    print("Nicht freigegeben.")
                    continue
            meta.update(status="freigegeben", freigegeben=datetime.now().isoformat(timespec="seconds"))
            basis.speichere_json(p / "meta.json", meta)
            ziel = basis.FREIGEGEBEN / p.name
            shutil.move(str(p), ziel)
            if platform.system() == "Darwin":  # Caption gleich in die Zwischenablage: Posten in 30 Sekunden
                subprocess.run(["pbcopy"], input=(ziel / "caption.txt").read_bytes())
                print("Caption liegt in der Zwischenablage.")
            print(f"Freigegeben: {ziel}. Posten machst du selbst in der Instagram-App.")
        elif a == "v":
            shutil.move(str(p), basis.AUSSORTIERT / p.name)
            print("Verworfen.")


def kennzahlen():
    lernen.anlegen()
    fertig = sorted(p.name for p in basis.FREIGEGEBEN.iterdir() if p.is_dir())
    if not fertig:
        print("Noch keine freigegebenen Videos.")
        return
    for i, n in enumerate(fertig[-10:], 1):
        print(f"{i}. {n}")
    wahl = input("Welches Video (Nummer)? ").strip()
    if not wahl.isdigit():
        return
    name = fertig[-10:][int(wahl) - 1]
    meta = json.loads((basis.FREIGEGEBEN / name / "meta.json").read_text(encoding="utf-8"))
    zeile = {"datum": date.today().isoformat(), "video_id": name, "vorlage": meta["skript"]["vorlage"],
             "hook": meta["skript"]["hook"], "plattform": "instagram"}
    for f in lernen.SPALTEN[5:]:
        zeile[f] = input(f"{f} (aus Instagram-Insights, leer = 0): ").strip() or "0"
    with open(lernen.DATEI, "a", newline="", encoding="utf-8") as f:
        csv.DictWriter(f, fieldnames=lernen.SPALTEN).writerow(zeile)
    print("Eingetragen. " + lernen.bericht())


def status():
    m = fotos.manifest()
    print(f"Fotos: {len(m)} (gesichtet: {sum(1 for e in m.values() if e.get('geprueft'))})")
    print(f"Zur Freigabe: {len(_offene())}   Freigegeben: {len(list(basis.FREIGEGEBEN.glob('*/meta.json')))}   "
          f"Aussortiert: {len(list(basis.AUSSORTIERT.glob('*/meta.json')))}")
    print(lernen.bericht())
    log = basis.DATEN / "lauf.log"
    if log.exists():
        print("Letzte Eintraege:\n" + "".join(log.read_text(encoding="utf-8").splitlines(True)[-5:]))


if __name__ == "__main__":
    befehl = sys.argv[1] if len(sys.argv) > 1 else "status"
    arg = sys.argv[2] if len(sys.argv) > 2 else None
    {"neu": lambda: neu(arg), "test": test, "taeglich": taeglich, "fotos": fotos_pruefen,
     "freigabe": freigabe,
     "clip": lambda: print(clip.schneiden(Path(arg), *[a for a in sys.argv[3:5] if not a.startswith("--")] or [],
                                          ki_bearbeitet="--ki" in sys.argv)), "montage": lambda: print(geschichten.montage()), "bilder": lambda: print(len(bilder_ki.erzeugen(int(arg or 4))), "KI-Bilder erzeugt"), "kennzahlen": kennzahlen, "status": status,
     "trends": lambda: print(trends.scout(), "neue Trend-Ideen")}.get(befehl, lambda: print(__doc__))()
