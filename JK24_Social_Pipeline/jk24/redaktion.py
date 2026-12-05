"""
Redaktion: baut aus Vorlage, Hook-Bank und Kennzahlen das Skript eines Videos.

Reihenfolge der Quellen (jede Stufe faellt auf die naechste zurueck, nie auf Stillstand):
  1. KI-Variante eines Hooks (nur wenn ein KI-Schluessel da ist), streng gefiltert
  2. Trend-Formate aus hook_bank.json und daten/trend_ideen.json (Trend-Scout)
  3. Hooks und Mittelszenen aus der Hook-Bank / vorlagen.json

Jeder Text muss den Textfilter OHNE Treffer passieren, auch ohne "weiche" Treffer:
Es gibt genug saubere Alternativen, also nehmen wir keine Grenzfaelle.
"""
from __future__ import annotations

import logging
import random
import sys
from datetime import date, datetime

from . import basis, lernen, pruefung

log = logging.getLogger("redaktion")
VERLAUF = basis.DATEN / "verlauf.json"
TREND_IDEEN = basis.DATEN / "trend_ideen.json"


def _bank() -> dict:
    return basis.lade_json(basis.VORLAGEN / "hook_bank.json", {"vorlagen": {}, "trend_formate": []})


def _vorlagen() -> dict:
    return {k: v for k, v in basis.lade_json(basis.VORLAGEN / "vorlagen.json").items() if not k.startswith("_")}


def _sauber(t: str) -> bool:
    return pruefung.text_sauber(t, basis.marke().get("kontakt_email", ""))


def _verlauf() -> list[dict]:
    return basis.lade_json(VERLAUF, [])


def merke(skript: dict):
    v = _verlauf()
    v.append({"datum": datetime.now().isoformat(timespec="seconds"), "id": skript["id"],
              "vorlage": skript["vorlage"], "hook": skript["hook"], "format": skript.get("format", "")})
    basis.speichere_json(VERLAUF, v[-300:])


def _gewichtet(optionen: list[str], gewichte: dict, zufall: random.Random, zuletzt: set) -> str:
    frisch = [o for o in optionen if o not in zuletzt] or optionen
    if zufall.random() < 0.2:  # Erkundung: auch Schwaches bekommt eine Chance
        return zufall.choice(frisch)
    w = [max(0.2, gewichte.get(o, 1.0)) for o in frisch]
    return zufall.choices(frisch, weights=w, k=1)[0]


def vorlage_fuer_heute(zufall: random.Random, heute: date | None = None) -> str:
    """Wochenplan zuerst; an freien Tagen die Vorlage mit den besten Zahlen (mit Erkundung)."""
    heute = heute or date.today()
    ein = basis.einstellungen()
    plan = ein.get("wochenplan", {})
    tag = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][heute.weekday()]
    gesperrt = set(ein.get("gesperrt_ohne_anwalt", [])) - set(ein.get("anwalt_freigegebene_vorlagen", []))
    if isinstance(plan.get(tag), list) and plan[tag]:
        optionen = [o for o in plan[tag] if o not in gesperrt] or ["standortsuche"]
        return optionen[heute.isocalendar()[1] % len(optionen)]  # woechentlich abwechseln
    alle = [k for k in _vorlagen() if k not in gesperrt]
    return _gewichtet(alle, lernen.gewichte("vorlage"), zufall, set())


def _ki_hooks(vorlage: str, beispiele: list[str]) -> list[str]:
    """Bittet die KI um neue Hooks. Faellt still auf [] zurueck: kein Schluessel, kein Netz, kein Problem."""
    if not basis.einstellungen().get("ki_texte", {}).get("an"):
        return []
    try:
        sys.path.insert(0, str(basis.PROGRAMM.parent))
        from content_generator import generate_llm  # Gemini -> Groq -> Claude, wie im Hauptprojekt
    except Exception:
        return []
    system = ("Du schreibst Overlay-Texte fuer Instagram-Reels eines Automatenbetreibers in Trier. "
              "Streng verboten: Produkte, Marken, Rauchen, Dampf, Geschmack, Preise, Angebote, Kaufaufforderung, "
              "Verfuegbarkeit (24/7, rund um die Uhr, nachts), Gesundheit, Ansprache von Jugendlichen, Lifestyle/Party. "
              "Erlaubt: Standortsuche fuer Flaechen, Handwerk und Technik, Alltag, Fragen zu Trier. "
              "Antworte nur mit einer Liste, ein Text pro Zeile, hoechstens 8 Woerter, ohne Emojis und Hashtags.")
    nutzer = f"Vorlage: {vorlage}. Beispiele: {' | '.join(beispiele[:6])}. Schreibe 8 neue, ueberraschende Hooks auf Deutsch."
    try:
        antwort = generate_llm(system, nutzer, max_tokens=300) or ""
    except Exception as e:
        log.info("KI nicht verfuegbar (%s), weiter mit Hook-Bank", e)
        return []
    zeilen = [z.strip(" -•*\"'0123456789.").strip() for z in antwort.splitlines()]
    return [z for z in zeilen if 2 <= len(z.split()) <= 8 and _sauber(z)]


def _dauern(szenen: list[dict], min_s: float, max_s: float) -> None:
    """Lesezeit statt fester Laenge: ~0,33 s pro Wort plus Grundzeit, dann in 10-20 s einpassen."""
    for s in szenen:
        woerter = len(s["text"].split())
        s["dauer"] = 2.8 if s.get("abschluss") else min(4.6, max(2.4, 1.3 + 0.36 * woerter))
    gesamt = sum(s["dauer"] for s in szenen)
    ziel = min(max(gesamt, min_s + 1.0), max_s - 1.5)
    f = ziel / gesamt
    beat = 60.0 / basis.einstellungen()["video"].get("bpm", 140)
    for s in szenen:
        # Auf ganze Schlaege runden: Szenenwechsel landen dann genau auf dem Beat der Musik
        s["dauer"] = round(max(4, round(s["dauer"] * f / beat)) * beat, 4)


def skript(vorlage: str, zufall: random.Random, ki: bool = True) -> dict:
    bank = _bank()
    vl = _vorlagen()[vorlage]
    b = bank["vorlagen"].get(vorlage, {})
    zuletzt = {e["hook"] for e in _verlauf()[-20:]}
    marke = basis.marke()
    ein = basis.einstellungen()

    hooks = [h for h in b.get("hooks", []) if _sauber(h)]
    formate = [f for f in bank.get("trend_formate", []) + basis.lade_json(TREND_IDEEN, [])
               if f.get("vorlage") == vorlage and all(_sauber(s) for s in f.get("szenen", []))]
    format_name = ""
    if formate and zufall.random() < 0.4:
        f = zufall.choice(formate)
        format_name = f["name"]
        texte = list(f["szenen"])
        hook = texte[0]
    else:
        quelle = "bank"
        if ki and zufall.random() < 0.35:
            neu = [h for h in _ki_hooks(vorlage, hooks) if h not in zuletzt]
            if neu:
                hooks = neu + hooks
                quelle = "ki"
        hook = _gewichtet(hooks or [vl["titel"]], lernen.gewichte("hook"), zufall, zuletzt)
        format_name = "ki-hook" if quelle == "ki" and hook not in b.get("hooks", []) else ""
        mitte = [m for m in vl["mitte"] if all(_sauber(x) for x in m)]
        zufall.shuffle(mitte)
        texte = [hook] + ["\n".join(m) for m in mitte[: zufall.choice([1, 2])]]

    abschluss = "\n".join(x.format(marke=marke["name"]) for x in vl["abschluss"])
    szenen = [{"text": t} for t in texte] + [{"text": abschluss, "abschluss": True}]
    _dauern(szenen, ein["video"]["min_s"], ein["video"]["max_s"])

    captions = [c for c in b.get("captions", []) if _sauber(c)] or [hook + "."]
    ctas = [c for c in b.get("cta", []) if _sauber(c)]
    if not marke.get("webseite"):  # ohne Webseite gibt es keinen "Link in der Bio"
        ctas = [c for c in ctas if "bio" not in c.lower() and "link" not in c.lower()]
    kontakt = marke.get("kontakt_oeffentlich") or ""
    caption = zufall.choice(captions)
    if ctas:
        caption += "\n\n" + zufall.choice(ctas)
    if vorlage == "standortsuche":
        if kontakt:
            caption += f"\n\nKontakt: {kontakt}"
        elif "dm" not in caption.lower():
            caption += "\n\nKontakt per DM."
    max_tags = ein.get("plattform", {}).get("max_hashtags", 5)
    tags = [t if t.startswith("#") else "#" + t for t in b.get("hashtags", []) if _sauber(t)]
    fest = [t for t in tags if t == "#trier"]
    rest = [t for t in tags if t not in fest]
    zufall.shuffle(rest)
    hashtags = (fest + rest)[:max_tags] or ["#trier"]
    alt = vl.get("alt_text", "").format(marke=marke["name"]) + " Texte im Video: " + \
        " / ".join(s["text"].replace("\n", " ") for s in szenen) + "."

    kennung = f"{date.today().isoformat()}_{vorlage}_{zufall.randrange(16**4):04x}"
    return {"id": kennung, "vorlage": vorlage, "hook": hook, "format": format_name, "szenen": szenen,
            "caption": caption, "hashtags": hashtags, "alt_text": alt}
