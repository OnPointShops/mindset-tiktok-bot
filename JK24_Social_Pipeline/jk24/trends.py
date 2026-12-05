"""
Trend-Scout: haelt die Ideen frisch.

Zwei Wege, weil keiner allein reicht:
1. Woechentlich hier lokal (taeglicher Lauf am eingestellten Wochentag): Die KI schlaegt
   neue Trend-Formate vor, jedes geht durch den Textfilter. Ergebnis: daten/trend_ideen.json.
   Ohne KI-Schluessel passiert nichts, die Hook-Bank reicht dann weiter.
2. Online-Recherche durch den Agenten "social" in einer Claude-Sitzung (echte Websuche,
   aktuelle Reels-/TikTok-Trends). Der aktualisiert vorlagen/hook_bank.json und committet.
   Das kann dieses Skript nicht selbst: Instagram und TikTok sperren automatisches
   Auslesen ohne Login, und mit Kais Login zu scrapen verstoesst gegen deren Regeln.
"""
from __future__ import annotations

import json
import logging
import re
import sys
from datetime import date

from . import basis, pruefung

log = logging.getLogger("trends")
DATEI = basis.DATEN / "trend_ideen.json"


def scout() -> int:
    if not basis.einstellungen().get("ki_texte", {}).get("an"):
        return 0
    try:
        sys.path.insert(0, str(basis.PROGRAMM.parent))
        from content_generator import generate_llm
    except Exception:
        log.info("Keine KI verfuegbar, Trend-Scout uebersprungen")
        return 0
    bank = basis.lade_json(basis.VORLAGEN / "hook_bank.json", {})
    beispiele = [f["name"] for f in bank.get("trend_formate", [])][:8]
    system = ("Du bist Social-Media-Redakteur fuer einen Automatenbetreiber in Trier. Erfinde Reels-Formate, die "
              "aktuelle Trendmuster (POV, Vorher/Nachher, Ratespiel, Mythos vs. Fakt, Zeitraffer, Checkliste) nutzen. "
              "Verboten: Produkte, Marken, Rauchen, Dampf, Geschmack, Preise, Angebote, Kaufaufforderung, 24/7 oder "
              "nachts als Verfuegbarkeit, Gesundheit, Jugendliche, Party/Lifestyle. Erlaubt: Standortsuche, Handwerk, "
              "Technik, Alltag, Trier. Antworte NUR mit JSON: [{\"name\":..., \"vorlage\": one of standortsuche|team|"
              "community|alltag, \"beschreibung\":..., \"szenen\":[3 Texte, je max 8 Woerter]}]")
    try:
        antwort = generate_llm(system, f"Bekannte Formate: {beispiele}. Schlage 6 neue vor. Datum: {date.today()}", 900)
        roh = re.search(r"\[.*\]", antwort or "", re.S)
        ideen = json.loads(roh.group(0)) if roh else []
    except Exception as e:
        log.info("Trend-Scout fehlgeschlagen (%s), weiter ohne", e)
        return 0
    email = basis.marke().get("kontakt_email", "")
    gut = []
    for i in ideen:
        szenen = [s for s in i.get("szenen", []) if isinstance(s, str)]
        if (i.get("vorlage") in ("standortsuche", "team", "community", "alltag") and len(szenen) == 3
                and all(len(s.split()) <= 8 and pruefung.text_sauber(s, email) for s in szenen)
                and pruefung.text_sauber(i.get("name", ""), email)):
            gut.append({"name": i["name"], "vorlage": i["vorlage"], "beschreibung": i.get("beschreibung", ""),
                        "szenen": szenen, "quelle": f"KI-Trend-Scout {date.today()}"})
    bestand = basis.lade_json(DATEI, [])
    basis.speichere_json(DATEI, (bestand + gut)[-60:])
    basis.logbuch(f"Trend-Scout: {len(gut)} von {len(ideen)} Ideen bestanden den Filter")
    return len(gut)
