"""
Geschichten: kurze Cartoon-Clips, in denen Kai und Jannek etwas erleben (statt Foto-Hintergrund).

Erste Geschichte "montage": die beiden tragen einen Automaten herein, messen, bohren und
haengen ihn auf. Ablauf in Szenen zu je 8 Schlaegen, damit jeder Schnitt auf dem Beat liegt.

Rechtlich bewusst so gebaut:
- Der Automat ist ein neutrales weisses Gehaeuse: kein "VAPES", keine Ware, keine Preise,
  keine Herstellerschilder. Gezeigt wird Handwerk, nicht das Sortiment (TabakerzG § 19).
- Kein Ort ist erkennbar (keine echte Strasse, kein Partnername).
- Texte laufen durch denselben Filter und dieselbe Rechtspruefung wie jedes andere Video.
"""
from __future__ import annotations

import math
import random
import shutil
import subprocess
from datetime import date, datetime
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from . import basis, figuren, musik, pruefung, redaktion, render
from .render_street import (RAND, WISCH, Stil, _abschlusskarte, _ease_out, _ueberschwung, block_wort, krone, logo,
                            marker_zeile, stern, wischband, ziegelwand)

MONTAGE = {
    "vorlage": "team",
    "szenen": [
        {"text": "Montage-Tag\nZwei Mann, ein Automat.", "akt": "reintragen"},
        {"text": "Erst messen.\nZweimal messen, einmal bohren.", "akt": "messen"},
        {"text": "Dann bohren.\nSchwerlastanker, sauber gesetzt.", "akt": "bohren"},
        {"text": "Hoch damit!\nSitzt. Wackelt nicht.", "akt": "heben"},
        {"text": "Fertig montiert.\nFläche frei? Schreib uns per DM.", "akt": "ende", "abschluss": True},
    ],
    "caption": ("Montage-Tag: messen, bohren, aufhängen. So läuft ein Aufbau bei JK24, vom Anker bis zum "
                "letzten Check.\n\nDu hast eine freie Fläche in Trier oder Umgebung? Schreib uns per DM."),
    "hashtags": ["#trier", "#handwerk", "#montage", "#teamwork", "#behindthescenes"],
    "alt_text": ("Animierter Cartoon: Zwei Monteure tragen ein neutrales weißes Automatengehäuse heran, messen "
                 "mit dem Maßband, bohren mit dem Akkuschrauber und heben das Gehäuse auf einen Stahlpfosten. "
                 "Zum Schluss winken beide neben dem Logo."),
}

TAKTE = [8, 8, 8, 8, 7]        # Laenge jeder Szene in Schlaegen
FIG_H = 690                    # Hoehe einer Figur im Bild (Pixel)


class Automat:
    """Neutrales Gehaeuse, einmal gezeichnet. Bewusst ohne Schrift und ohne Ware."""

    def __init__(self, s: Stil, b: int = 400, h: int = 560):
        im = Image.new("RGBA", (b + 40, h + 40), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        k = 6
        d.rounded_rectangle((20, 20, 20 + b, 20 + h), radius=18, fill=(244, 244, 248, 255), outline=(14, 12, 16, 255), width=k)
        d.rectangle((20, 20, 20 + b, 52), fill=(60, 62, 70, 255), outline=(14, 12, 16, 255), width=k)   # Dach
        d.rounded_rectangle((48, 80, 48 + int(b * 0.52), 80 + int(h * 0.6)), radius=10, fill=(52, 30, 72, 255),
                            outline=(14, 12, 16, 255), width=4)                                           # leere Front
        d.arc((70, 110, 48 + int(b * 0.52) - 22, 80 + int(h * 0.6) - 30), 0, 360, fill=s.pink + (255,), width=6)
        px = 48 + int(b * 0.52) + 30
        d.rounded_rectangle((px, 92, px + 90, 170), radius=8, fill=(30, 30, 34, 255))                       # Kartenleser
        d.ellipse((px + 36, 120, px + 54, 138), fill=(80, 230, 120, 255))
        d.rounded_rectangle((px, 200, px + 120, 236), radius=6, fill=(200, 200, 208, 255), outline=(14, 12, 16, 255), width=3)
        d.rounded_rectangle((70, h - 90, 70 + int(b * 0.42), h - 30), radius=8, fill=(40, 42, 48, 255))       # Ausgabe
        self.bild = im


def _boden(s: Stil, seed: int) -> Image.Image:
    """Ziegelwand mit Neonlicht oben, Pflaster unten: die Cartoon-Buehne."""
    bg = ziegelwand(s, seed, s.CW, s.CH).convert("RGBA")
    d = ImageDraw.Draw(bg, "RGBA")
    y0 = int(s.CH * 0.78)
    d.rectangle((0, y0, s.CW, s.CH), fill=(46, 32, 58, 255))
    d.line((0, y0, s.CW, y0), fill=(14, 12, 16, 255), width=8)
    rng = random.Random(seed)
    for r in range(6):
        y = y0 + 24 + r * 70
        off = (r % 2) * 60
        for x in range(-60 + off, s.CW + 60, 120):
            d.rounded_rectangle((x + 4, y + 4, x + 112 + rng.randint(-6, 6), y + 62), radius=10,
                                fill=(70 + r * 3, 50, 86, 255))
    return bg


def _pfosten(c: Image.Image, s: Stil, y_oben: int):
    d = ImageDraw.Draw(c)
    x = s.CW // 2
    d.rectangle((x - 34, y_oben, x + 34, int(s.CH * 0.8)), fill=(170, 176, 186, 255), outline=(14, 12, 16, 255), width=6)
    d.line((x - 12, y_oben + 10, x - 12, int(s.CH * 0.8) - 10), fill=(220, 226, 236, 255), width=8)  # Glanzkante
    d.rectangle((x - 70, int(s.CH * 0.8) - 18, x + 70, int(s.CH * 0.8) + 6), fill=(130, 134, 144, 255),
                outline=(14, 12, 16, 255), width=5)                                                     # Fussplatte


def _figur_bei(c, bild, mitte_x, fuss_y):
    """Setzt die Figur so, dass ihre Fuesse auf fuss_y stehen. Gibt Bild-Ursprung und Massstab zurueck."""
    k = bild.height / figuren.H_E
    x = int(mitte_x - bild.width / 2)
    y = int(fuss_y - 975 * k)
    schatten = Image.new("RGBA", (int(bild.width * 0.75), 36), (0, 0, 0, 0))
    ImageDraw.Draw(schatten).ellipse((0, 0, schatten.width - 1, 35), fill=(0, 0, 0, 120))
    c.alpha_composite(schatten, (x + int(bild.width * 0.125), int(fuss_y - 14)))
    c.alpha_composite(bild, (x, y))
    return x, y, k


def _hand(x, y, k, ux, uy):
    return x + ux * k, y + uy * k


def _staub(c, punkt, t, seed):
    """Bohrstaub und Funken an der Bohrerspitze."""
    d = ImageDraw.Draw(c, "RGBA")
    rng = random.Random(seed + int(t * 30))
    for _ in range(14):
        a = rng.uniform(-2.6, -0.5) if rng.random() < 0.5 else rng.uniform(0.4, 1.6)
        r = rng.uniform(10, 90)
        px, py = punkt[0] + math.cos(a) * r * 0.6, punkt[1] + math.sin(a) * r * 0.6
        g = rng.uniform(4, 12)
        farbe = (255, 220, 120, 230) if rng.random() < 0.35 else (220, 210, 225, 170)
        d.ellipse((px - g, py - g, px + g, py + g), fill=farbe)


def montage(startwert: int | None = None) -> Path:
    startwert = startwert if startwert is not None else int(datetime.now().timestamp()) % 2**31
    s = Stil()
    rng = random.Random(startwert)
    skript = {k: v for k, v in MONTAGE.items()}
    skript["szenen"] = [dict(x) for x in MONTAGE["szenen"]]
    marke = basis.marke()
    for sz, n in zip(skript["szenen"], TAKTE):
        sz["dauer"] = round(n * s.beat, 4)
    skript["id"] = f"{date.today().isoformat()}_montage_{rng.randrange(16**4):04x}"
    skript["hook"] = skript["szenen"][0]["text"].split("\n")[0]
    skript["format"] = "geschichte-montage"
    starts, t0 = [], 0.0
    for sz in skript["szenen"]:
        starts.append(t0)
        t0 += sz["dauer"]
    gesamt = t0

    arbeit = basis.ARBEIT / skript["id"]
    arbeit.mkdir(parents=True, exist_ok=True)
    ton = musik.komponiere_street(gesamt, startwert, arbeit / "musik.wav", bpm=int(round(60 / s.beat)))
    audio = arbeit / "ton.m4a"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(arbeit / "musik.wav"), "-filter:a",
                    f"volume={basis.einstellungen()['musik'].get('lautstaerke', 0.95)}", "-c:a", "aac", "-b:a", "160k",
                    str(audio)], check=True)

    buehne = _boden(s, startwert)
    automat = Automat(s).bild
    kai, jannek = figuren.Figur("kai"), figuren.Figur("jannek")
    band = wischband(s, startwert)
    logo_klein, logo_gross, krone_bild, stern_bild = logo(s, 70), logo(s, 200), krone(120, s.pink), stern(140)
    unter = marke.get("unterzeile", "")
    unter_bild = marker_zeile(s, unter, 46) if unter else None
    koerner = [Image.fromarray(np.random.default_rng(k).integers(0, 255, (s.CH // 2, s.CW // 2), np.uint8), "L")
               .resize((s.CW, s.CH)) for k in range(3)]
    koerner = [Image.merge("RGBA", (k, k, k, k.point(lambda v: 12))) for k in koerner]

    # Texte je Szene vorbereiten: Versalien knallen im Achteltakt rein, Nebenzeile in Marker-Schrift
    texte = []
    for i, sz in enumerate(skript["szenen"]):
        haupt, *neben = sz["text"].split("\n")
        woerter = [block_wort(s, w, 150 if not sz.get("abschluss") else 130) for w in haupt.upper().split()]
        breite = sum(w.width for w in woerter) + 30 * (len(woerter) - 1)
        y = int(s.CH * (0.17 if not sz.get("abschluss") else 0.5))
        x = (s.CW - breite) / 2
        liste, t = [], starts[i] + 0.06
        for w in woerter:
            liste.append((w, x + w.width / 2, y + w.height / 2, t))
            x += w.width + 30
            t += s.beat / 2
        nb = marker_zeile(s, neben[0], 64) if neben else None
        texte.append((liste, nb, y + woerter[0].height + 10, t + 0.1))

    fuss_y = int(s.CH * 0.86)
    mitte = s.CW / 2
    befehl = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{s.W}x{s.H}",
              "-r", str(s.fps), "-i", "-", "-i", str(audio), "-c:v", "libx264", "-preset",
              basis.einstellungen()["video"].get("preset", "veryfast"), "-crf", "21", "-pix_fmt", "yuv420p",
              "-movflags", "+faststart", "-c:a", "aac", "-b:a", "160k", "-shortest", str(arbeit / "video.mp4")]
    proc = subprocess.Popen(befehl, stdin=subprocess.PIPE)
    deckblatt = None
    n = int(round(gesamt * s.fps))
    # Endposition des Automaten: Unterkante auf Hoehe der Haende in der Pose "heben"
    k_fig = FIG_H / figuren.H_E
    hand_oben = fuss_y - 975 * k_fig + 30 * k_fig
    oben_y = int(hand_oben - automat.height + 30)
    trag_y = int(fuss_y - 975 * k_fig + 500 * k_fig - automat.height * 0.55)
    abstand = automat.width / 2 + 160 * k_fig        # Figurmitte zur Automatenmitte beim Tragen
    try:
        for f in range(n):
            t = f / s.fps
            i = max(j for j in range(len(starts)) if starts[j] <= t + 1e-9)
            sz = skript["szenen"][i]
            lok = t - starts[i]
            fort = lok / sz["dauer"]
            c = buehne.copy()
            akt = sz["akt"]
            wackel = 0
            if akt != "ende":
                montiert = akt in ("messen", "bohren") or (akt == "heben" and fort > 0.55)
                if akt != "reintragen":
                    _pfosten(c, s, oben_y + automat.height - 120 if montiert or akt == "heben" else int(s.CH * 0.45))
                if akt == "reintragen":
                    k = _ease_out(fort / 0.65)
                    dx = -(s.CW + 400) * (1 - k)
                    hops = abs(math.sin(lok * math.pi / s.beat)) * 16 * (1 - k * 0.8)
                    ax = mitte + dx
                    c.alpha_composite(automat, (int(ax - automat.width / 2), int(trag_y - hops)))
                    _figur_bei(c, kai.bild("tragen", t, innen=1, hoehe=FIG_H), ax - abstand, fuss_y - hops)
                    _figur_bei(c, jannek.bild("tragen", t + 0.6, innen=-1, hoehe=FIG_H), ax + abstand, fuss_y - hops)
                elif akt == "messen":
                    # Automat steht noch am Boden daneben, Jannek misst am Pfosten, Kai zeigt
                    klein = automat.resize((int(automat.width * 0.62), int(automat.height * 0.62)))
                    c.alpha_composite(klein, (int(s.CW * 0.74 - klein.width / 2), fuss_y - klein.height + 10))
                    _figur_bei(c, kai.bild("zeigen", t, innen=1, hoehe=FIG_H, sprechen=_mund(t, texte[i], s)), s.CW * 0.22, fuss_y)
                    _figur_bei(c, jannek.bild("massband", t + 0.6, innen=-1, hoehe=FIG_H), mitte + 40, fuss_y + 6)
                elif akt == "bohren":
                    bild = kai.bild("bohren", t, innen=1, hoehe=FIG_H)
                    x_k = mitte - 34 - (350 + 205 + 150 - 350) * k_fig - 0
                    x0, y0, k = _figur_bei(c, bild, x_k, fuss_y)
                    spitze = _hand(x0, y0, k, 350 + 205 + 150, 380 - 26)
                    if 0.15 < fort < 0.85:
                        _staub(c, spitze, t, startwert)
                        wackel = 4
                    _figur_bei(c, jannek.bild("daumen", t + 0.6, innen=-1, hoehe=FIG_H, sprechen=_mund(t, texte[i], s)),
                               s.CW * 0.78, fuss_y)
                elif akt == "heben":
                    k = _ease_out((fort - 0.1) / 0.45)
                    ay = trag_y + (oben_y - trag_y) * k
                    if fort > 0.55:  # einrasten: kleiner Ueberschwinger und Funkeln
                        ay = oben_y - 14 * math.sin(min(1, (fort - 0.55) / 0.12) * math.pi)
                    pose = "tragen" if fort < 0.12 else "heben"
                    # Gehaeuse zuerst, Figuren davor: so liegen die Haende sichtbar an den Kanten
                    c.alpha_composite(automat, (int(mitte - automat.width / 2), int(ay)))
                    ab = abstand if pose == "tragen" else automat.width / 2 - 20 + 150 * k_fig
                    _figur_bei(c, kai.bild(pose, t, innen=1, hoehe=FIG_H), mitte - ab, fuss_y)
                    _figur_bei(c, jannek.bild(pose, t + 0.6, innen=-1, hoehe=FIG_H), mitte + ab, fuss_y)
                    if fort > 0.58:
                        hell = max(0.0, 1 - (fort - 0.58) / 0.3)
                        for (sx, sy) in ((mitte - 230, oben_y + 40), (mitte + 240, oben_y + 120), (mitte + 180, oben_y - 30)):
                            g = int(140 * hell) + 2
                            c.alpha_composite(stern_bild.resize((g, g)), (int(sx - g / 2), int(sy - g / 2)))
                        wackel = 10 * hell
                c.alpha_composite(logo_klein, (RAND + 60, RAND + 175))
            else:
                # Abschluss: Automat haengt, Logo-Karte, beide winken
                _abschlusskarte(s, c, lok, logo_gross, krone_bild)
                if unter_bild and lok > 0.6:
                    c.alpha_composite(unter_bild, (int((s.CW - unter_bild.width) / 2), int(s.CH * 0.29 + 270)))
                for k_i, (fig, seite) in enumerate(((kai, -1), (jannek, 1))):
                    b = fig.bild("winken", t + k_i * 0.6, innen=-seite, hoehe=560)
                    _figur_bei(c, b, s.CW * (0.2 if seite < 0 else 0.8), fuss_y + 40)
            # Texte
            liste, nb, ny, nt = texte[i]
            for (w, wx, wy, te) in liste:
                if t >= te:
                    g = _ueberschwung((t - te) / 0.18)
                    wb = w.resize((max(1, int(w.width * g)), max(1, int(w.height * g))), Image.BILINEAR)
                    c.alpha_composite(wb, (int(wx - wb.width / 2), int(wy - wb.height / 2)))
                    if t - te < 0.12:
                        wackel = max(wackel, 10)
            if nb is not None and t >= nt:
                k = min(1.0, (t - nt) / 0.5)
                sicht = nb.crop((0, 0, max(1, int(nb.width * k)), nb.height))
                c.alpha_composite(sicht, (int((s.CW - nb.width) / 2), int(ny)))
            c.alpha_composite(koerner[f % 3])
            for j in range(1, len(starts)):
                a = (t - (starts[j] - WISCH / 2)) / WISCH
                if 0 <= a <= 1:
                    x = int(s.CW - (s.CW + band.width) * a)
                    if x < s.CW:
                        c.alpha_composite(band, dest=(max(0, x), 0), source=(max(0, -x), 150))
            dx = int(rng.uniform(-wackel, wackel)) if wackel else 0
            dy = int(rng.uniform(-wackel, wackel)) if wackel else 0
            bild = c.crop((RAND + dx, RAND + dy, RAND + dx + s.W, RAND + dy + s.H))
            ImageDraw.Draw(bild).rectangle((0, 0, int(s.W * t / gesamt), 10), fill=s.pink)
            rgb = bild.convert("RGB")
            if deckblatt is None and akt == "heben" and fort > 0.75:
                deckblatt = rgb.copy()
            proc.stdin.write(rgb.tobytes())
    finally:
        proc.stdin.close()
        rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"ffmpeg ist mit Code {rc} abgebrochen")

    technik = {"dauer": gesamt, "breite": s.W, "hoehe": s.H, "musik": "Eigenproduktion",
               "musik_lizenz": ton["lizenz"], "stimme": "aus", "ki_bilder": 0, "figuren": ["kai", "jannek"]}
    pr = pruefung.pruefen(skript, technik, [])
    ziel_basis = basis.AUSSORTIERT if pr["gesamt"] == "nicht ok" else basis.ZUR_FREIGABE
    ziel = ziel_basis / skript["id"]
    ziel.mkdir(parents=True, exist_ok=True)
    shutil.move(str(arbeit / "video.mp4"), ziel / f"{skript['id']}.mp4")
    if deckblatt is not None:
        deckblatt.save(ziel / "cover.jpg", quality=90)
    (ziel / "caption.txt").write_text(skript["caption"] + "\n\n" + " ".join(skript["hashtags"]) + "\n", encoding="utf-8")
    (ziel / "hashtags.txt").write_text(" ".join(skript["hashtags"]) + "\n", encoding="utf-8")
    (ziel / "alt_text.txt").write_text(skript["alt_text"] + "\n", encoding="utf-8")
    (ziel / "untertitel.srt").write_text(render.srt(skript, starts), encoding="utf-8")
    (ziel / "musik_lizenz.txt").write_text(ton["lizenz"] + "\n", encoding="utf-8")
    (ziel / "rechtspruefung.md").write_text(pruefung.als_markdown(pr, skript["id"]), encoding="utf-8")
    basis.speichere_json(ziel / "meta.json", {"skript": skript, "pruefung": pr, "technik": technik, "startwert": startwert,
                                              "erstellt": datetime.now().isoformat(timespec="seconds"),
                                              "status": "zur_freigabe" if ziel_basis == basis.ZUR_FREIGABE else "aussortiert"})
    shutil.rmtree(arbeit, ignore_errors=True)
    redaktion.merke(skript)
    basis.logbuch(f"GESCHICHTE montage {skript['id']} ({pr['gesamt']}, {gesamt:.1f}s)")
    return ziel


def _mund(t, text, s):
    """Mund auf im Achteltakt, solange die Woerter der Szene reinkommen."""
    liste = text[0]
    if not liste or t < liste[0][3] or t > liste[-1][3] + 0.3:
        return 0.0
    return abs(math.sin((t - liste[0][3]) * math.pi / (s.beat / 2)))
