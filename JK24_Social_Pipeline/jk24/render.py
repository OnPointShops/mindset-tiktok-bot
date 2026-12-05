"""
Cutter: rendert das Video Bild fuer Bild mit Pillow und gibt die Bilder direkt an ffmpeg.

Warum kein MoviePy/Remotion: MoviePy verlangt ein veraltetes Pillow (bekannte Luecken),
Remotion braucht Node und kostet ab 4 Mitarbeitenden Lizenz (docs/TOOL_VERGLEICH.md).
Pillow + ffmpeg sind schon da, laufen auf dem Intel-Mac und in jedem Docker-Image.

Gestaltung, abgeleitet aus Reels-Praxis:
- Text sitzt in der Mitte. Oben (~220 px) und unten (~420 px) liegt die Instagram-
  Oberflaeche, rechts die Knoepfe. Dort steht nichts Wichtiges.
- Woerter erscheinen nacheinander im Lesetempo: Das ist gleichzeitig der Untertitel
  (die meisten schauen ohne Ton) und haelt den Blick bis zum Ende der Zeile.
- Langsamer Zoom auf jedes Foto (Ken-Burns): Standbilder wirken sonst wie eine Diashow.
- Duenner Fortschrittsbalken oben: zeigt, dass es kurz ist, und erhoeht das Durchschauen.
"""
from __future__ import annotations

import logging
import math
import random
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from . import basis

log = logging.getLogger("render")

UEBERBLENDUNG = 0.35  # Sekunden Kreuzblende zwischen Szenen


class Gestaltung:
    def __init__(self):
        e = basis.einstellungen()["video"]
        self.W, self.H, self.fps = e["breite"], e["hoehe"], e["fps"]
        m = basis.marke()
        self.marke = m
        f = m["farben"]
        self.hg = basis.hex_rgb(f["hintergrund"])
        self.primaer = basis.hex_rgb(f["primaer"])
        self.akzent = basis.hex_rgb(f.get("akzent", "#FFFFFF"))
        self.text = basis.hex_rgb(f["text"])
        self.schrift_fett = m["schrift_fett"]
        self.schrift_mittel = m["schrift_mittel"]
        self.logo = self._logo(130)

    def font(self, groesse: int, fett=True):
        return ImageFont.truetype(self.schrift_fett if fett else self.schrift_mittel, groesse)

    def _logo(self, hoehe: int) -> Image.Image:
        """Echtes Logo aus marke/logo.png, sonst ein sauberes Wortzeichen aus den Markenfarben."""
        pfad = Path(self.marke.get("logo") or "")
        if pfad.is_file():
            lg = Image.open(pfad).convert("RGBA")
            lg.thumbnail((hoehe * 4, hoehe))
            return lg
        name = self.marke.get("name", "JK24")
        teil1, teil2 = (name[:-2], name[-2:]) if name[-2:].isdigit() else (name, "")
        f = self.font(hoehe)
        b1 = f.getbbox(teil1)
        b2 = f.getbbox(teil2) if teil2 else (0, 0, 0, 0)
        breite = (b1[2] - b1[0]) + (b2[2] - b2[0]) + 20
        lg = Image.new("RGBA", (breite + 20, int(hoehe * 1.25)), (0, 0, 0, 0))
        d = ImageDraw.Draw(lg)
        d.text((10 - b1[0], -b1[1] + 8), teil1, font=f, fill=self.text + (255,), stroke_width=3, stroke_fill=(0, 0, 0, 160))
        if teil2:
            d.text((10 + b1[2] - b1[0] + 8 - b2[0], -b2[1] + 8), teil2, font=f, fill=self.primaer + (255,),
                   stroke_width=3, stroke_fill=(0, 0, 0, 160))
        return lg.crop(lg.getbbox())


# ── Hintergruende ────────────────────────────────────────────────────────────

def _vorbereiten_foto(pfad: Path, g: Gestaltung) -> Image.Image:
    """Foto auf Ueberformat bringen, damit der Zoom nie ueber den Rand schaut."""
    im = Image.open(pfad).convert("RGB")
    ziel_w, ziel_h = int(g.W * 1.18), int(g.H * 1.18)
    f = max(ziel_w / im.width, ziel_h / im.height)
    im = im.resize((max(ziel_w, int(im.width * f)), max(ziel_h, int(im.height * f))), Image.LANCZOS)
    l, o = (im.width - ziel_w) // 2, (im.height - ziel_h) // 2
    return im.crop((l, o, l + ziel_w, o + ziel_h))


def _abdunkeln(g: Gestaltung) -> Image.Image:
    """Verlauf oben/unten plus leichte Gesamtabdunklung: weisse Schrift bleibt auf jedem Foto lesbar."""
    maske = Image.new("L", (1, g.H))
    for y in range(g.H):
        rel = y / g.H
        oben = max(0.0, 1 - rel / 0.22) * 150
        unten = max(0.0, (rel - 0.62) / 0.38) * 190
        maske.putpixel((0, y), int(min(255, 70 + oben + unten)))
    maske = maske.resize((g.W, g.H))
    schicht = Image.new("RGBA", (g.W, g.H), (0, 0, 0, 0))
    schicht.putalpha(maske)
    return schicht


def _markenflaeche(g: Gestaltung, startwert: int) -> Image.Image:
    """Hintergrund fuer Szenen ohne Foto: dunkel mit diagonalen Markenstreifen (wie die Markenboards)."""
    zufall = random.Random(startwert)
    im = Image.new("RGB", (int(g.W * 1.18), int(g.H * 1.18)), g.hg)
    d = ImageDraw.Draw(im, "RGBA")
    for i in range(7):
        x = zufall.randint(-400, im.width)
        breite = zufall.randint(40, 180)
        alpha = zufall.randint(25, 90)
        d.polygon([(x, 0), (x + breite, 0), (x + breite - 900, im.height), (x - 900, im.height)],
                  fill=g.primaer + (alpha,))
    return im.filter(ImageFilter.GaussianBlur(6))


def _kenburns(quelle: Image.Image, g: Gestaltung, fortschritt: float, richtung: tuple) -> Image.Image:
    zoom_von, zoom_bis, dx, dy = richtung
    z = zoom_von + (zoom_bis - zoom_von) * (0.5 - 0.5 * math.cos(math.pi * fortschritt))  # weich an/aus
    bw, bh = quelle.width / z, quelle.height / z
    cx = quelle.width / 2 + dx * (quelle.width - bw) / 2 * (fortschritt * 2 - 1)
    cy = quelle.height / 2 + dy * (quelle.height - bh) / 2 * (fortschritt * 2 - 1)
    box = (cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2)
    return quelle.resize((g.W, g.H), Image.BILINEAR, box=box)


# ── Text ─────────────────────────────────────────────────────────────────────

def _umbrechen(woerter, font, max_b):
    zeilen, aktuell = [], []
    for w in woerter:
        probe = " ".join(aktuell + [w])
        if aktuell and font.getlength(probe) > max_b:
            zeilen.append(aktuell)
            aktuell = [w]
        else:
            aktuell.append(w)
    if aktuell:
        zeilen.append(aktuell)
    return zeilen


class TextBlock:
    """Szenentext: erste Zeile gross (Aussage), weitere Zeilen kleiner (Erklaerung)."""

    def __init__(self, text: str, g: Gestaltung, y_mitte: float, start: float, dauer: float):
        self.g = g
        teile = [t for t in text.split("\n") if t.strip()]
        self.elemente = []  # (x, y, w, h, bild, t_ein, box_farbe)
        max_b = g.W - 200
        y = 0
        reihen = []
        for i, teil in enumerate(teile):
            gross = i == 0
            groesse = 92 if gross else 62
            font = g.font(groesse, fett=gross)
            while True:
                zeilen = _umbrechen(teil.split(), font, max_b)
                if len(zeilen) <= (3 if gross else 2) or groesse <= 54:
                    break
                groesse -= 6
                font = g.font(groesse, fett=gross)
            for z in zeilen:
                reihen.append((z, font, groesse, gross))
        hoehen = [int(gr * 1.32) for (_, _, gr, _) in reihen]
        luecke = 14
        gesamt = sum(hoehen) + luecke * (len(reihen) - 1)
        y = int(g.H * y_mitte - gesamt / 2)
        alle_woerter = sum(len(r[0]) for r in reihen)
        # Lesetempo: alle Woerter sind spaetestens nach 55 % der Szene sichtbar
        takt = min(0.32, (dauer * 0.55) / max(1, alle_woerter))
        t = start + 0.12
        self.zeilen_boxen = []
        for (woerter, font, gr, gross), h in zip(reihen, hoehen):
            breite = font.getlength(" ".join(woerter))
            x = (g.W - breite) / 2
            pad = 22 if gross else 16
            farbe = g.primaer if gross else (0, 0, 0)
            self.zeilen_boxen.append(((x - pad, y - 4, x + breite + pad, y + h + 2), t, farbe, 235 if gross else 150))
            for w in woerter:
                bild = Image.new("RGBA", (int(font.getlength(w)) + 20, h + 20), (0, 0, 0, 0))
                ImageDraw.Draw(bild).text((10, 10 + int(gr * 0.10)), w, font=font, fill=g.text + (255,))
                self.elemente.append((int(x) - 10, int(y) - 10, bild, t))
                x += font.getlength(w + " ")
                t += takt
            y += h + luecke

    def zeichnen(self, leinwand: Image.Image, t: float):
        d = ImageDraw.Draw(leinwand, "RGBA")
        for (box, t_ein, farbe, alpha) in self.zeilen_boxen:
            if t >= t_ein:
                k = min(1.0, (t - t_ein) / 0.15)
                x0, y0, x1, y1 = box
                x1 = x0 + (x1 - x0) * (0.6 + 0.4 * k)  # Balken faehrt kurz aus
                d.rounded_rectangle((x0, y0, x1, y1), radius=14, fill=farbe + (int(alpha * k),))
        for (x, y, bild, t_ein) in self.elemente:
            if t >= t_ein:
                k = min(1.0, (t - t_ein) / 0.14)
                versatz = int((1 - k) * 18)
                if k < 1:
                    b = bild.copy()
                    b.putalpha(b.getchannel("A").point(lambda a: int(a * k)))
                else:
                    b = bild
                leinwand.alpha_composite(b, (x, y + versatz))


# ── Zusammenbau ──────────────────────────────────────────────────────────────

def rendern(skript: dict, fotos: list[Path | None], ziel: Path, audio: Path | None, startwert: int,
            ki: list | None = None) -> dict:
    from .render_street import Stil, _ki_label  # ein Label fuer beide Looks
    ki = ki or []
    ki_label = _ki_label(Stil())
    g = Gestaltung()
    zufall = random.Random(startwert)
    szenen = skript["szenen"]
    starts, t = [], 0.0
    for s in szenen:
        starts.append(t)
        t += s["dauer"]
    gesamt = t
    abdunkler = _abdunkeln(g)

    quellen, wege, bloecke = [], [], []
    for i, s in enumerate(szenen):
        foto = fotos[i] if i < len(fotos) else None
        if foto and not s.get("abschluss"):
            quellen.append(_vorbereiten_foto(foto, g))
        else:
            quellen.append(_markenflaeche(g, startwert + i))
        rein = zufall.random() < 0.6
        wege.append((1.0, 1.12, zufall.choice([-0.6, 0.6]), zufall.choice([-0.3, 0.3])) if rein
                    else (1.12, 1.0, zufall.choice([-0.5, 0.5]), 0.0))
        y_mitte = 0.47 if s.get("abschluss") else 0.42
        bloecke.append(TextBlock(s["text"], g, y_mitte, starts[i], s["dauer"]))

    def szene_bild(i: int, t: float) -> Image.Image:
        fort = min(1.0, max(0.0, (t - starts[i]) / (szenen[i]["dauer"] + UEBERBLENDUNG)))
        bild = _kenburns(quellen[i], g, fort, wege[i]).convert("RGBA")
        bild.alpha_composite(abdunkler)
        if szenen[i].get("abschluss"):
            lg = g._logo(210)
            bild.alpha_composite(lg, ((g.W - lg.width) // 2, int(g.H * 0.27)))
            unter = g.marke.get("unterzeile", "")
            if unter:
                f = g.font(44, fett=False)
                d = ImageDraw.Draw(bild)
                d.text(((g.W - f.getlength(unter)) / 2, int(g.H * 0.27) + lg.height + 30), unter, font=f, fill=g.text)
        bloecke[i].zeichnen(bild, t)
        return bild

    n = int(round(gesamt * g.fps))
    befehl = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
              "-s", f"{g.W}x{g.H}", "-r", str(g.fps), "-i", "-"]
    if audio:
        befehl += ["-i", str(audio)]
    e = basis.einstellungen()["video"]
    befehl += ["-c:v", "libx264", "-preset", e.get("preset", "veryfast"), "-crf", str(e.get("crf", 21)),
               "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart"]
    if audio:
        befehl += ["-c:a", "aac", "-b:a", "160k", "-shortest"]
    befehl += [str(ziel)]
    proc = subprocess.Popen(befehl, stdin=subprocess.PIPE)
    deckblatt = None
    logo_klein = g._logo(64)
    try:
        for k in range(n):
            t = k / g.fps
            i = max(j for j in range(len(szenen)) if starts[j] <= t + 1e-9)
            bild = szene_bild(i, t)
            # Kreuzblende in die naechste Szene
            if i + 1 < len(szenen) and t > starts[i + 1] - UEBERBLENDUNG:
                a = (t - (starts[i + 1] - UEBERBLENDUNG)) / UEBERBLENDUNG
                bild = Image.blend(bild, szene_bild(i + 1, t), a)
            if not szenen[i].get("abschluss"):
                bild.alpha_composite(logo_klein, (70, 190))
                if i < len(ki) and ki[i]:  # KI-Bild sichtbar kennzeichnen (AI Act Art. 50, Plattformregeln)
                    bild.alpha_composite(ki_label, (g.W - ki_label.width - 40, g.H - ki_label.height - 230))
            d = ImageDraw.Draw(bild)
            d.rectangle((0, 0, int(g.W * t / gesamt), 9), fill=g.primaer)
            rgb = bild.convert("RGB")
            if deckblatt is None and t >= min(szenen[0]["dauer"] * 0.85, 2.5):
                deckblatt = rgb.copy()
            proc.stdin.write(rgb.tobytes())
    finally:
        proc.stdin.close()
        rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"ffmpeg ist mit Code {rc} abgebrochen")
    if deckblatt is not None:
        deckblatt.save(ziel.with_name("cover.jpg"), quality=90)
    return {"dauer": gesamt, "breite": g.W, "hoehe": g.H, "szenen_start": starts}


def srt(skript: dict, starts: list[float]) -> str:
    def zeit(s):
        ms = int(round(s * 1000))
        return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"
    teile = []
    for i, (s, st) in enumerate(zip(skript["szenen"], starts), 1):
        teile.append(f"{i}\n{zeit(st)} --> {zeit(st + s['dauer'])}\n{s['text']}\n")
    return "\n".join(teile)
