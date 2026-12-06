"""
Rechtspruefung je Video (Compliance-Pruefer der Redaktion).

Ergebnis ist immer eins von drei Woertern:
  "ok"             alles automatisch Pruefbare bestanden UND alles Menschliche bereits erledigt
  "nicht ok"       ein harter Verstoss: Video wird aussortiert, nie zur Freigabe gelegt
  "Mensch pruefen" automatisch sauber, aber ein Punkt braucht Kais Blick oder einen Anwalt

Warum fast jedes Video "Mensch pruefen" bekommt: JK24 verkauft E-Zigaretten. Nach
TabakerzG § 19/§ 2 kann schon Kommunikation mit *indirekter* Verkaufsfoerderung
verbotene Werbung sein (siehe REGELN_STAND.md, VG Muenchen 20.11.2024 zu
"Imagewerbung"). Solange kein Anwalt eine Vorlage schriftlich als zulaessig
bewertet hat (einstellungen.json -> anwalt_freigegebene_vorlagen), geben wir
nichts als "ok" frei. Vorpruefung, entscheiden muss ein Anwalt.

Die Wortlisten sind absichtlich streng: Ein falscher Alarm kostet eine neue Textwahl,
ein durchgerutschtes "Jetzt holen" kann eine Abmahnung kosten.
"""
from __future__ import annotations

import re
import unicodedata

from . import basis

# Die Wortlisten stehen als Daten in vorlagen/wortliste.json (gepflegt vom Agenten
# "recht"), damit sie ohne Code-Aenderung nachgeschaerft werden koennen.
_LISTE = None
_LEET = str.maketrans({"0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s"})


def liste() -> dict:
    global _LISTE
    if _LISTE is None:
        _LISTE = basis.lade_json(basis.VORLAGEN / "wortliste.json")
    return _LISTE


def _norm(t: str) -> str:
    t = unicodedata.normalize("NFC", t or "").lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        t = t.replace(a, b)
    return t


def _muster(wort: str) -> str:
    w = re.escape(_norm(wort))
    # Kurze Woerter nur ganz ("hit" nicht in "Hitze"), lange ab Wortanfang ("dampf" auch in "dampfen")
    return rf"(?<!\w){w}(?!\w)" if len(wort) <= 4 else rf"(?<!\w){w}"


def _suche(text: str, woerter) -> list[str]:
    funde = []
    for w in woerter:
        m = re.search(_muster(w), text)
        if m:
            funde.append(m.group(0))
    return funde


def text_treffer(text: str, email: str = "") -> dict:
    """Gibt {"hart": [...], "weich": [...]} zurueck. Die Kontaktadresse wird gesondert bewertet."""
    L = liste()
    roh = text or ""
    t = _norm(roh)
    if email:
        t = t.replace(_norm(email), " ")
    for a in sorted(L.get("ausnahmen", []), key=len, reverse=True):
        t = re.sub(rf"(?<!\w){re.escape(_norm(a))}(?!\w)", " ", t)
    t_leet = t.translate(_LEET)
    hart = sorted(set(_suche(t, L["hart"]) + _suche(t_leet, L["hart"])))
    weich = sorted(set(_suche(t, L["weich"])))
    if "€" in roh or re.search(r"\d+[,.]\d{2}", roh):
        hart.append("Preisangabe")
    hart += [f"Emoji {e}" for e in L.get("emojis", []) if e in roh]
    hart += [f"#{h}" for h in re.findall(r"#(\w+)", t) if h in L.get("hashtags", [])]
    return {"hart": hart, "weich": weich}


def text_sauber(text: str, email: str = "") -> bool:
    f = text_treffer(text, email)
    return not f["hart"] and not f["weich"]


def adresse_riskant(adresse: str) -> bool:
    a = _norm(adresse)
    return any(w in a for w in liste().get("in_adressen", []))


def pruefen(skript: dict, technik: dict, foto_infos: list[dict]) -> dict:
    """Erstellt die Checkliste. technik: {dauer, breite, hoehe, musik_lizenz, stimme, ki_texte}."""
    ein = basis.einstellungen()
    marke = basis.marke()
    email = marke.get("kontakt_email", "")
    punkte = []

    def punkt(name, ergebnis, hinweis=""):
        punkte.append({"punkt": name, "ergebnis": ergebnis, "hinweis": hinweis})

    alle_texte = {
        "Einblendungen": " | ".join(s["text"] for s in skript["szenen"]),
        "Caption": skript.get("caption", ""),
        "Hashtags": " ".join(skript.get("hashtags", [])),
        "Alt-Text": skript.get("alt_text", ""),
    }
    for wo, text in alle_texte.items():
        f = text_treffer(text, email)
        if f["hart"]:
            erg, hinweis = "nicht ok", "Sperrwoerter: " + ", ".join(f["hart"])
        elif f["weich"]:
            erg, hinweis = "Mensch prüfen", "Grenzwoerter (Verfuegbarkeit/Lifestyle): " + ", ".join(f["weich"])
        else:
            erg, hinweis = "ok", ""
        punkt(f"Text {wo}: kein Produkt, Preis, Kaufaufruf, Gesundheit, Jugendansprache", erg, hinweis)

    n_tags = len(skript.get("hashtags", []))
    max_tags = ein.get("plattform", {}).get("max_hashtags", 5)
    punkt(f"Hashtags hoechstens {max_tags} (Instagram-Grenze)", "ok" if n_tags <= max_tags else "nicht ok", f"{n_tags} Hashtags")

    v = ein["video"]
    d = technik.get("dauer", 0)
    punkt("Laenge 10-20 s", "ok" if v["min_s"] - 0.05 <= d <= v["max_s"] + 0.05 else "nicht ok", f"{d:.1f} s")
    punkt("Format 9:16, 1080x1920", "ok" if (technik.get("breite"), technik.get("hoehe")) == (v["breite"], v["hoehe"]) else "nicht ok",
          f"{technik.get('breite')}x{technik.get('hoehe')}")
    punkt("Musik lizenzfrei mit Nachweis", "ok" if technik.get("musik_lizenz") or not technik.get("musik") else "nicht ok",
          technik.get("musik_lizenz", "keine Musik"))

    punkt("Foto-Metadaten (EXIF/GPS) entfernt", "ok" if all(i.get("exif_entfernt") for i in foto_infos) else "nicht ok")
    auto = sum(i.get("auto_gesichter", 0) + i.get("auto_kennzeichen", 0) for i in foto_infos)
    ungeprueft = [i["quelle"] for i in foto_infos if not i.get("geprueft")]
    punkt("Keine Gesichter Dritter, Kennzeichen, Namen, Privatadressen",
          "ok" if not ungeprueft else "Mensch prüfen",
          (f"{auto} Stelle(n) automatisch unscharf gemacht. " if auto else "") +
          (f"Noch nicht von Kai gesichtet: {', '.join(sorted(set(ungeprueft)))}" if ungeprueft else "Alle Fotos von Kai gesichtet"))
    punkt("Keine Produkte, Displays, Preise oder Marken im Bild",
          "ok" if not ungeprueft else "Mensch prüfen",
          "Software kann Ware im Automaten nicht sicher erkennen; einmalige Sichtpruefung je Foto")

    ki_stimme = technik.get("stimme") not in (None, "", "aus")
    ki_bilder = sum(1 for i in foto_infos if i.get("ki"))
    if ki_stimme or ki_bilder:
        was = ", ".join(x for x in [f"{ki_bilder} KI-Bild(er)" if ki_bilder else "", "KI-Stimme" if ki_stimme else ""] if x)
        punkt("KI-Kennzeichnung", "Mensch prüfen",
              f"{was}. Im Video steht 'KI-generiertes Bild', in der Caption ein Hinweis. Beim Hochladen zusaetzlich "
              "Instagram 'KI-Info' bzw. TikTok 'KI-generierte Inhalte' einschalten (AI Act Art. 50, Plattformregeln). "
              "Bild ansehen: keine Ware, keine Schrift, keine echten Personen, kein vorgetaeuschter JK24-Standort.")
    else:
        punkt("KI-Kennzeichnung", "ok",
              "Keine KI-Stimme, keine KI-Bilder; Texte ggf. KI-unterstuetzt (keine Kennzeichnungspflicht fuer Text, den ein Mensch freigibt)")

    figs = technik.get("figuren") or []
    if figs:
        # Cartoon-Figuren echter Personen: Recht am eigenen Bild (KUG § 22) gilt auch fuer erkennbare Zeichnungen.
        # Cartoons koennen ausserdem Jugendliche ansprechen (TabakerzG § 21a / § 19, JuSchG) -> nie automatisch ok.
        einw = basis.einstellungen().get("figuren", {}).get("einwilligung", [])
        fehlt = [f for f in figs if f not in einw]
        punkt("Cartoon-Figuren: Einwilligung und keine Jugendansprache", "Mensch prüfen",
              (f"Schriftliche Einwilligung fehlt fuer: {', '.join(fehlt)}. " if fehlt else "Einwilligungen eingetragen. ") +
              "Figuren erwachsen, arbeitend, ohne Ware. Ob ein Cartoon-Stil bei einem E-Zigaretten-Betreiber "
              "Jugendliche anspricht: Vorpruefung, entscheiden muss ein Anwalt.")

    oeffentlich = marke.get("kontakt_oeffentlich", "")
    sichtbar = " ".join(alle_texte.values())
    if email and adresse_riskant(email) and email.lower() in sichtbar.lower():
        punkt("Kontaktadresse ohne Produktbezug", "nicht ok",
              f"'{email}' enthaelt einen Produktbegriff und darf laut Vorpruefung nicht oeffentlich stehen.")
    elif oeffentlich and adresse_riskant(oeffentlich):
        punkt("Kontaktadresse ohne Produktbezug", "nicht ok", f"'{oeffentlich}' enthaelt einen Produktbegriff.")
    else:
        punkt("Kontaktadresse ohne Produktbezug", "ok",
              f"oeffentlich: {oeffentlich}" if oeffentlich else "Kontakt nur per DM (keine Adresse mit Produktbegriff)")

    vorlage = skript["vorlage"]
    risiko = basis.lade_json(basis.VORLAGEN / "vorlagen.json").get(vorlage, {}).get("risiko", "mittel")
    if vorlage in ein.get("anwalt_freigegebene_vorlagen", []):
        punkt("Vorlage anwaltlich freigegeben", "ok", vorlage)
    else:
        punkt(f"Vorlage anwaltlich freigegeben (Risiko laut Vorpruefung: {risiko})", "Mensch prüfen",
              ("NICHT posten ohne Anwalt: Jugendschutz-Botschaften eines Anbieters aehneln BGH I ZR 137/09. " if risiko == "hoch" else "") +
              "Unternehmen mit E-Zigaretten-Sortiment: Restrisiko indirekte Werbung (TabakerzG § 19). "
              "Vorpruefung, entscheiden muss ein Anwalt.")

    ergebnisse = [p["ergebnis"] for p in punkte]
    gesamt = "nicht ok" if "nicht ok" in ergebnisse else ("Mensch prüfen" if "Mensch prüfen" in ergebnisse else "ok")
    return {"gesamt": gesamt, "punkte": punkte}


def als_markdown(pr: dict, titel: str) -> str:
    zeichen = {"ok": "✅", "nicht ok": "❌", "Mensch prüfen": "👀"}
    z = [f"# Rechtsprüfung: {titel}", "", f"**Ergebnis: {pr['gesamt']}**", "",
         "_Vorprüfung, entscheiden muss ein Anwalt._", "", "| | Punkt | Hinweis |", "|---|---|---|"]
    for p in pr["punkte"]:
        z.append(f"| {zeichen.get(p['ergebnis'], '?')} {p['ergebnis']} | {p['punkt']} | {p['hinweis'].replace('|', '/')} |")
    z += ["", "Beim Hochladen selbst prüfen: Ton ist der eingebettete (keine Trend-Musik aus der App darüberlegen, "
          "ohne die Lizenz für Business-Konten zu prüfen), Standort-Tag nur für öffentliche Orte, keine Personen markieren."]
    return "\n".join(z) + "\n"
