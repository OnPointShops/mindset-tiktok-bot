"""
Produktionsleitung: ein Video von der Idee bis zum Ordner "zur_freigabe".

Ablauf (jede Rolle ist ein eigenes Modul, damit man sie einzeln verbessern kann):
  Redaktion (Text)  ->  Fotoredaktion (Auswahl, Datenschutz)  ->  Ton  ->  Cutter
  ->  Compliance-Pruefer  ->  Ablage

Ein "nicht ok" fuehrt zu einem neuen Versuch mit anderem Text (max. 3). Bleibt es
dabei, landet das Video mit Begruendung in aussortiert/ und nie bei Kai zur Freigabe.
"""
from __future__ import annotations

import json
import logging
import random
import shutil
import time
from datetime import datetime
from pathlib import Path

from . import basis, fotos, pruefung, redaktion, render, render_street, ton

log = logging.getLogger("produktion")


def _fotos_fuer(skript: dict, zufall: random.Random) -> tuple[list[Path | None], list[dict]]:
    n = len([s for s in skript["szenen"] if not s.get("abschluss")])
    auswahl = fotos.passende(skript["vorlage"], n, zufall)
    automatisch = basis.einstellungen().get("unschaerfe_automatisch", True)
    pfade, infos = [], []
    for k in auswahl:
        p, info = fotos.bereinigt(k, automatisch)
        pfade.append(p)
        infos.append(info)
    return pfade, infos


def _texte(skript: dict) -> dict[str, str]:
    caption = skript["caption"] + "\n\n" + " ".join(skript["hashtags"])
    return {
        "caption.txt": caption + "\n",
        "hashtags.txt": " ".join(skript["hashtags"]) + "\n",
        "alt_text.txt": skript["alt_text"] + "\n",
    }


def ein_video(vorlage: str | None = None, startwert: int | None = None, ki: bool = True) -> Path:
    startwert = startwert if startwert is not None else int(time.time() * 1000) % 2**31
    zufall = random.Random(startwert)
    vorlage = vorlage or redaktion.vorlage_fuer_heute(zufall)
    letzter = None
    for versuch in range(3):
        skript = redaktion.skript(vorlage, zufall, ki=ki)
        arbeit = basis.ARBEIT / skript["id"]
        arbeit.mkdir(parents=True, exist_ok=True)
        foto_pfade, foto_infos = _fotos_fuer(skript, zufall)
        dauer = sum(s["dauer"] for s in skript["szenen"])
        tonspur = ton.bauen(skript, dauer, startwert + versuch, arbeit)
        video = arbeit / "video.mp4"
        cutter = render_street if basis.einstellungen()["video"].get("stil", "street") == "street" else render
        ki_flags = [bool(i.get("ki")) for i in foto_infos]
        if any(ki_flags) and "KI-generiert" not in skript["caption"]:
            # Kennzeichnung auch im Text: Wer stumm scrollt oder das Label uebersieht, liest es hier
            skript["caption"] += "\n\nHinweis: Bilder in diesem Video sind KI-generiert."
            skript["alt_text"] += " Die Hintergrundbilder sind KI-generiert."
        technik = cutter.rendern(skript, foto_pfade, video, tonspur.get("pfad"), startwert + versuch, ki=ki_flags)
        technik.update({k: tonspur[k] for k in ("musik", "musik_lizenz", "stimme")})
        technik["ki_bilder"] = sum(ki_flags)
        f_ein = basis.einstellungen().get("figuren", {})
        technik["figuren"] = f_ein.get("wer", []) if (f_ein.get("an") and cutter is render_street) else []
        pr = pruefung.pruefen(skript, technik, foto_infos)
        letzter = (skript, arbeit, technik, pr, foto_infos)
        if pr["gesamt"] != "nicht ok":
            break
        log.warning("Versuch %d nicht ok: %s", versuch + 1,
                    "; ".join(p["hinweis"] for p in pr["punkte"] if p["ergebnis"] == "nicht ok"))
        basis.logbuch(f"NICHT OK {skript['id']}: " + "; ".join(p["punkt"] for p in pr["punkte"] if p["ergebnis"] == "nicht ok"))

    skript, arbeit, technik, pr, foto_infos = letzter
    ziel_basis = basis.AUSSORTIERT if pr["gesamt"] == "nicht ok" else basis.ZUR_FREIGABE
    ziel = ziel_basis / skript["id"]
    ziel.mkdir(parents=True, exist_ok=True)
    shutil.move(str(arbeit / "video.mp4"), ziel / f"{skript['id']}.mp4")
    if (arbeit / "cover.jpg").exists():
        shutil.move(str(arbeit / "cover.jpg"), ziel / "cover.jpg")
    for name, inhalt in _texte(skript).items():
        (ziel / name).write_text(inhalt, encoding="utf-8")
    (ziel / "untertitel.srt").write_text(render.srt(skript, technik["szenen_start"]), encoding="utf-8")
    (ziel / "musik_lizenz.txt").write_text((technik.get("musik_lizenz") or "Keine Musik") + "\n", encoding="utf-8")
    (ziel / "rechtspruefung.md").write_text(pruefung.als_markdown(pr, skript["id"]), encoding="utf-8")
    meta = {"skript": skript, "pruefung": pr, "fotos": foto_infos, "erstellt": datetime.now().isoformat(timespec="seconds"),
            "startwert": startwert, "status": "zur_freigabe" if ziel_basis == basis.ZUR_FREIGABE else "aussortiert",
            "technik": {k: v for k, v in technik.items() if k != "szenen_start"}}
    basis.speichere_json(ziel / "meta.json", meta)
    shutil.rmtree(arbeit, ignore_errors=True)
    redaktion.merke(skript)
    basis.logbuch(f"{meta['status'].upper()} {skript['id']} ({pr['gesamt']}, {technik['dauer']:.1f}s)")
    log.info("Fertig: %s -> %s (%s)", skript["id"], ziel, pr["gesamt"])
    return ziel
