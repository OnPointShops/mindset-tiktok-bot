"""
Cutter, Stil "street": Graffiti-Look nach Kais Markenboards.

Bildsprache: Pink-Pinselstriche, Farbspritzer mit Tropfen, Neon-Ring, Ziegelwand,
harte Versal-Schrift (Anton) mit pinkem Versatz, Marker-Schrift (Permanent Marker)
fuer Nebenzeilen. Bewegung auf dem Beat: Woerter knallen im Achteltakt rein, das
Bild ruckt beim Einschlag, Szenen wechseln mit einem Farbwischer.

Bewusst NICHT: Dampf/Rauch, Wolken, Produkt-Schriftzuege. Das waere Produktwerbung
(TabakerzG § 19) und laut Wortliste ohnehin gesperrt.

Alles wird pro Bild mit Pillow/numpy gezeichnet und roh an ffmpeg gegeben, damit es
auf dem alten Intel-Mac ohne GPU und ohne Zusatzprogramme laeuft.
"""
from __future__ import annotations

import math
import random
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from . import basis, figuren

RAND = 28          # Rand fuer das Bildwackeln: gerendert wird groesser, dann zugeschnitten
WISCH = 0.46       # Dauer des Farbwischers in Sekunden


def _ease_out(x):
    x = min(1.0, max(0.0, x))
    return 1 - (1 - x) ** 3


def _ueberschwung(x):
    """1.0 -> mit kurzem Ueberschwingen; fuer Woerter, die 'einschlagen'."""
    x = min(1.0, max(0.0, x))
    c = 1.70158 * 1.3
    return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2


class Stil:
    def __init__(self):
        e = basis.einstellungen()["video"]
        self.W, self.H, self.fps = e["breite"], e["hoehe"], e["fps"]
        self.CW, self.CH = self.W + 2 * RAND, self.H + 2 * RAND
        m = basis.marke()
        self.marke = m
        f = m["farben"]
        self.pink = basis.hex_rgb(f["primaer"])
        self.schwarz = basis.hex_rgb(f["hintergrund"])
        self.weiss = (255, 255, 255)
        fonts = basis.MARKE / "fonts"
        self.f_block = str(fonts / "Anton-Regular.ttf")
        self.f_marker = str(fonts / "PermanentMarker-Regular.ttf")
        bpm = e.get("bpm", 140)
        self.beat = 60.0 / bpm
        f_ein = basis.einstellungen().get("figuren", {})
        # Figuren (Cartoon Kai/Jannek) unten im Bild: Text rueckt dann etwas nach oben
        self.figuren = [n for n in f_ein.get("wer", []) if n in figuren.FIGUREN] if f_ein.get("an") else []

    def block(self, gr):
        return ImageFont.truetype(self.f_block, gr)

    def marker(self, gr):
        return ImageFont.truetype(self.f_marker, gr)


# ── Texturen ─────────────────────────────────────────────────────────────────

def ziegelwand(s: Stil, seed: int, w: int, h: int) -> Image.Image:
    """Dunkle Ziegelwand, von einem pink-violetten Neonlicht angestrahlt (wie im Markenbild)."""
    rng = np.random.default_rng(seed)
    img = np.zeros((h, w, 3), np.float32)
    bh, bw, fuge = 92, 210, 10
    for r, y in enumerate(range(0, h, bh)):
        versatz = (bw // 2) * (r % 2) + rng.integers(-20, 20)
        for x in range(-bw, w + bw, bw):
            hell = rng.uniform(0.55, 1.0)
            x0, x1 = max(0, x + versatz + fuge), min(w, x + versatz + bw)
            y0, y1 = y + fuge, min(h, y + bh)
            if x1 > x0 and y1 > y0:
                img[y0:y1, x0:x1] = np.array([62, 28, 88]) * hell
    img += rng.normal(0, 14, (h, w, 1))                    # Putz-Struktur
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - w * 0.5) / (w * 0.75)) ** 2 + ((yy - h * 0.42) / (h * 0.55)) ** 2)
    licht = np.clip(1.25 - d, 0.12, 1.0)[..., None]
    img = img * licht + np.array([60, 0, 50]) * np.clip(0.9 - d, 0, 1)[..., None]
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))


def foto_look(pfad: Path, s: Stil) -> Image.Image:
    """Foto in den Markenlook: kontrastreiches Duoton Schwarz/Pink-Weiss, Rest der Farbe bleibt leicht."""
    im = Image.open(pfad).convert("RGB")
    zw, zh = int(s.CW * 1.16), int(s.CH * 1.16)
    f = max(zw / im.width, zh / im.height)
    im = im.resize((max(zw, int(im.width * f)), max(zh, int(im.height * f))), Image.LANCZOS)
    l, o = (im.width - zw) // 2, (im.height - zh) // 2
    a = np.asarray(im.crop((l, o, l + zw, o + zh)), np.float32) / 255
    lum = (0.3 * a[..., 0] + 0.59 * a[..., 1] + 0.11 * a[..., 2])
    lum = np.clip((lum - 0.45) * 1.6 + 0.45, 0, 1)[..., None]  # harter Kontrast wie auf Plakaten
    # Dreiton: Schatten tief violett, Mitten magenta, Lichter fast weiss (Neon-Look der Markenboards)
    schatten = np.array([10, 2, 22]) / 255
    mitte = np.array([150, 20, 110]) / 255
    licht = np.array([255, 225, 245]) / 255
    unten = np.clip(lum * 2, 0, 1)
    oben = np.clip(lum * 2 - 1, 0, 1)
    tri = np.where(lum < 0.5, schatten * (1 - unten) + mitte * unten, mitte * (1 - oben) + licht * oben)
    out = tri * 0.72 + a * 0.28 * 0.7
    yy, xx = np.mgrid[0:zh, 0:zw]
    vign = np.clip(1.15 - np.sqrt(((xx - zw / 2) / zw) ** 2 + ((yy - zh / 2) / zh) ** 2) * 1.5, 0.35, 1)[..., None]
    return Image.fromarray(np.clip(out * vign * 255, 0, 255).astype(np.uint8))


def pinselstrich(w: int, h: int, farbe, seed: int) -> Image.Image:
    """Rauer Pinselstrich mit ausgefransten Enden und trockenen Stellen."""
    rng = random.Random(seed)
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    oben, unten = [], []
    y_o, y_u = h * 0.12, h * 0.88
    for x in range(0, w + 1, 12):
        y_o = min(h * 0.3, max(0, y_o + rng.uniform(-6, 6)))
        y_u = max(h * 0.7, min(h, y_u + rng.uniform(-6, 6)))
        oben.append((x, y_o))
        unten.append((x, y_u))
    d.polygon(oben + unten[::-1], fill=farbe + (255,))
    for _ in range(int(h * 0.9)):  # Borsten an beiden Enden
        y = rng.uniform(h * 0.1, h * 0.9)
        laenge = rng.uniform(0.03, 0.14) * w
        if rng.random() < 0.5:
            d.line((0, y, -laenge * 0.2 + rng.uniform(0, laenge * 0.4), y), fill=(0, 0, 0, 0), width=rng.randint(1, 3))
            d.line((w - laenge, y, w + 5, y), fill=(0, 0, 0, 0), width=rng.randint(1, 3))
        else:
            d.line((0, y, laenge, y), fill=(0, 0, 0, 0), width=rng.randint(1, 4))
    for _ in range(int(w * h / 3500)):  # trockene Stellen
        x, y = rng.uniform(0, w), rng.uniform(0, h)
        r = rng.uniform(1, 4)
        d.ellipse((x - r * 3, y - r, x + r * 3, y + r), fill=(0, 0, 0, 0))
    a = np.asarray(im).astype(np.float32)
    rauschen = np.random.default_rng(seed).normal(1.0, 0.07, a.shape[:2])[..., None]
    a[..., :3] = np.clip(a[..., :3] * rauschen, 0, 255)
    return Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))


def wischband(s: Stil, seed: int) -> Image.Image:
    """Riesiger Pinselstrich fuer den Szenenwechsel: deckt in der Mitte das ganze Bild ab."""
    bw, bh = int(s.CW * 1.9), s.CH + 300
    rng = random.Random(seed)
    im = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    links, rechts = [], []
    xl, xr = bw * 0.10, bw * 0.90
    for y in range(0, bh + 1, 16):
        xl = min(bw * 0.2, max(0, xl + rng.uniform(-10, 10)))
        xr = max(bw * 0.8, min(bw, xr + rng.uniform(-10, 10)))
        schraeg = (y / bh - 0.5) * bw * 0.12
        links.append((xl + schraeg, y))
        rechts.append((xr + schraeg, y))
    d.polygon(links + rechts[::-1], fill=s.pink + (255,))
    for _ in range(50):  # Spritzer an den Kanten
        y = rng.uniform(0, bh)
        for kante, rich in ((links, -1), (rechts, 1)):
            x = kante[min(len(kante) - 1, int(y / 16))][0] + rich * rng.uniform(10, 120)
            r = rng.uniform(4, 22)
            d.ellipse((x - r, y - r, x + r, y + r), fill=s.pink + (255,))
    return im


def stern(gr: int) -> Image.Image:
    """Lichtfunkeln (4-strahliger Stern mit Glanz), wie auf dem Neon-Markenbild."""
    im = Image.new("RGBA", (gr, gr), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    m = gr / 2
    d.polygon([(m, 0), (m + gr * 0.04, m), (m, gr), (m - gr * 0.04, m)], fill=(255, 255, 255, 255))
    d.polygon([(0, m), (m, m - gr * 0.03), (gr, m), (m, m + gr * 0.03)], fill=(255, 255, 255, 255))
    glanz = Image.new("RGBA", (gr, gr), (0, 0, 0, 0))
    ImageDraw.Draw(glanz).ellipse((m - gr * 0.16, m - gr * 0.16, m + gr * 0.16, m + gr * 0.16), fill=(255, 210, 240, 200))
    glanz = glanz.filter(ImageFilter.GaussianBlur(gr * 0.08))
    glanz.alpha_composite(im)
    return glanz


def krone(gr: int, farbe) -> Image.Image:
    im = Image.new("RGBA", (gr, int(gr * 0.75)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    p = [(0.08, 0.85), (0.02, 0.2), (0.3, 0.5), (0.5, 0.05), (0.7, 0.5), (0.98, 0.2), (0.92, 0.85), (0.08, 0.85)]
    d.line([(x * gr, y * gr * 0.75) for x, y in p], fill=farbe + (255,), width=max(6, gr // 14), joint="curve")
    for x in (0.25, 0.5, 0.75):  # Tropfen an der Krone
        d.line((x * gr, 0.84 * gr * 0.75, x * gr, gr * 0.74), fill=farbe + (255,), width=max(4, gr // 24))
    return im


# ── Text-Bausteine ───────────────────────────────────────────────────────────

def block_wort(s: Stil, wort: str, gr: int) -> Image.Image:
    """Versalwort weiss, mit pinkem Versatzschatten und schwarzer Kontur (wie das Markenbild)."""
    f = s.block(gr)
    l, o, r, u = f.getbbox(wort)
    v = max(6, gr // 16)
    im = Image.new("RGBA", (r - l + v + 24, u - o + v + 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.text((12 - l + v, 12 - o + v), wort, font=f, fill=s.pink + (255,), stroke_width=4, stroke_fill=(0, 0, 0, 255))
    d.text((12 - l, 12 - o), wort, font=f, fill=(255, 255, 255, 255), stroke_width=4, stroke_fill=(0, 0, 0, 255))
    return im


def marker_zeile(s: Stil, text: str, gr: int, farbe=None) -> Image.Image:
    f = s.marker(gr)
    l, o, r, u = f.getbbox(text)
    im = Image.new("RGBA", (r - l + 30, u - o + 30), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((15 - l, 15 - o), text, font=f, fill=(farbe or s.weiss) + (255,),
                            stroke_width=3, stroke_fill=(0, 0, 0, 230))
    return im.rotate(4, resample=Image.BICUBIC, expand=True)


def logo(s: Stil, gr: int) -> Image.Image:
    pfad = Path(s.marke.get("logo") or "")
    if pfad.is_file():
        lg = Image.open(pfad).convert("RGBA")
        lg.thumbnail((gr * 4, gr))
        return lg
    name = s.marke.get("name", "JK24")
    a, b = (name[:-2], name[-2:]) if name[-2:].isdigit() else (name, "")
    f = s.marker(gr)
    wa = f.getlength(a)
    im = Image.new("RGBA", (int(wa + f.getlength(b) + 40), int(gr * 1.5)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.text((10, 0), a, font=f, fill=(255, 255, 255, 255), stroke_width=max(3, gr // 22), stroke_fill=(0, 0, 0, 255))
    d.text((10 + wa - gr * 0.05, -gr * 0.12), b, font=f, fill=s.pink + (255,), stroke_width=max(3, gr // 22),
           stroke_fill=(0, 0, 0, 255))
    return im.crop(im.getbbox())


# ── Szene ────────────────────────────────────────────────────────────────────

class Szene:
    def __init__(self, s: Stil, sz: dict, start: float, bild: Image.Image, seed: int, abschluss: bool, erste: bool = False):
        self.s, self.start, self.dauer, self.abschluss = s, start, sz["dauer"], abschluss
        self.bild = bild
        rng = random.Random(seed)
        self.rng = rng
        self.kb = (1.0, 1.10, rng.choice([-0.5, 0.5]), rng.choice([-0.3, 0.3])) if rng.random() < 0.6 \
            else (1.10, 1.0, rng.choice([-0.4, 0.4]), 0.0)
        teile = [t for t in sz["text"].split("\n") if t.strip()]
        haupt, neben = teile[0], teile[1:]
        achtel = s.beat / 2
        self.woerter = []    # (bild, cx, cy, t_ein)
        self.einschlaege = []
        # Hauptzeile: Versalien, so gross wie moeglich, hoechstens 3 Zeilen
        woerter = haupt.upper().split()
        gr = 190
        while True:
            f = s.block(gr)
            zeilen, akt = [], []
            for w in woerter:
                if akt and f.getlength(" ".join(akt + [w])) > s.W - 170:
                    zeilen.append(akt)
                    akt = [w]
                else:
                    akt.append(w)
            zeilen.append(akt)
            if len(zeilen) <= 3 or gr <= 96:
                break
            gr -= 12
        zeilen_h = int(gr * 1.08)
        y_mitte = s.CH * ((0.50 if s.figuren else 0.62) if abschluss else (0.33 if s.figuren else 0.40))
        y = y_mitte - zeilen_h * len(zeilen) / 2 + (0 if not neben else -60)
        t = start + 0.06
        self.strich = None
        for zi, z in enumerate(zeilen):
            bilder = [block_wort(s, w, gr) for w in z]
            luecke = gr * 0.22
            breite = sum(b.width for b in bilder) + luecke * (len(bilder) - 1)
            x = (s.CW - breite) / 2
            if zi == len(zeilen) - 1 and not abschluss:
                # Pinselstrich hinter der letzten Hauptzeile: zieht sich beim ersten Wort der Zeile auf
                bw, bh = int(breite + 140), int(gr * 1.3)
                self.strich = (pinselstrich(bw, bh, s.pink, seed).rotate(-2.5, expand=True, resample=Image.BICUBIC),
                               int(x - 70), int(y - zeilen_h * 0.12), t,
                               [(rng.uniform(0.08, 0.92), rng.uniform(80, 260), rng.uniform(5, 12)) for _ in range(5)])
            for b in bilder:
                self.woerter.append((b, x + b.width / 2, y + zeilen_h / 2, t))
                self.einschlaege.append(t)
                x += b.width + luecke
                t += achtel
            y += zeilen_h
        # Nebenzeilen in Marker-Schrift, werden "geschrieben" (Aufdecken von links nach rechts)
        self.neben = []
        y += 40
        stuecke = []
        for n in neben:
            f = s.marker(76)
            akt = []
            for w in n.split():
                if akt and f.getlength(" ".join(akt + [w])) > s.W - 200:
                    stuecke.append(" ".join(akt))
                    akt = [w]
                else:
                    akt.append(w)
            stuecke.append(" ".join(akt))
        for n in stuecke:
            mz = marker_zeile(s, n, 76)
            self.neben.append((mz, int((s.CW - mz.width) / 2), int(y), t + 0.05))
            y += mz.height - 6
            t += 0.4
        # Farbspritzer rund um den Text, poppen beim ersten Einschlag auf
        self.spritzer = []
        t0 = start + 0.06
        for _ in range(26):
            seite = rng.choice([-1, 1])
            cx = s.CW / 2 + seite * rng.uniform(s.W * 0.36, s.W * 0.5)
            cy = y_mitte + rng.uniform(-520, 300 if s.figuren else 520)
            r = rng.choice([rng.uniform(4, 12)] * 3 + [rng.uniform(16, 34)])
            farbe = s.pink if rng.random() < 0.7 else s.weiss
            tropfen = rng.uniform(40, 200) if r > 14 and rng.random() < 0.6 else 0
            self.spritzer.append((cx, cy, r, farbe, t0 + rng.uniform(0, 0.25), tropfen))
        self.ring = (s.CW / 2, y_mitte - 10, 500) if (erste and not abschluss) else None
        self.sterne = [(rng.uniform(80, s.CW - 80), rng.uniform(300, s.CH - 500), rng.uniform(70, 150),
                        rng.uniform(0, 6.28)) for _ in range(4)]

    def hintergrund(self, t: float) -> Image.Image:
        s = self.s
        fort = min(1.0, max(0.0, (t - self.start) / (self.dauer + WISCH)))
        z0, z1, dx, dy = self.kb
        z = z0 + (z1 - z0) * (0.5 - 0.5 * math.cos(math.pi * fort))
        for te in self.einschlaege[:1] + self.einschlaege[1::2]:  # Zoom-Punch: Bild "atmet" auf dem Beat
            a = t - te
            if 0 <= a < 0.25:
                z *= 1 + 0.04 * (1 - a / 0.25) ** 2
        q = self.bild
        bw, bh = q.width / z, q.height / z
        cx = q.width / 2 + dx * (q.width - bw) / 2 * (fort * 2 - 1)
        cy = q.height / 2 + dy * (q.height - bh) / 2 * (fort * 2 - 1)
        return q.resize((s.CW, s.CH), Image.BILINEAR,
                        box=(cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2)).convert("RGBA")

    def zeichnen(self, c: Image.Image, t: float, stern_bild: Image.Image):
        s = self.s
        d = ImageDraw.Draw(c, "RGBA")
        lokal = t - self.start
        if self.ring:
            rx, ry, rr = self.ring
            k = _ease_out(lokal / 0.5)
            flackern = 0.5 if int(lokal * 30) in (4, 7, 19) else 1.0
            for breite, alpha in ((64, 18), (40, 38), (22, 80), (9, 255)):
                farbe = s.pink if breite > 9 else (255, 200, 235)
                d.arc((rx - rr, ry - rr, rx + rr, ry + rr), 120, 120 + 360 * k, fill=farbe + (int(alpha * flackern),), width=breite)
        for (cx, cy, r, farbe, t_ein, tropfen) in self.spritzer:
            if t >= t_ein:
                k = _ueberschwung((t - t_ein) / 0.12)
                rr = r * k
                d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=farbe + (255,))
                if tropfen:
                    l = tropfen * _ease_out((t - t_ein - 0.1) / 1.6)
                    d.line((cx, cy, cx, cy + l), fill=farbe + (255,), width=max(3, int(r * 0.45)))
                    d.ellipse((cx - r * 0.35, cy + l - r * 0.35, cx + r * 0.35, cy + l + r * 0.35), fill=farbe + (255,))
        if self.strich:
            bild, x, y, t_ein, tropfen = self.strich
            k = _ease_out((t - t_ein) / 0.28)
            if k > 0:
                sichtbar = bild.crop((0, 0, max(1, int(bild.width * k)), bild.height))
                c.alpha_composite(sichtbar, (max(0, x), max(0, y)))
                for (fx, laenge, breite) in tropfen:  # Farbe laeuft langsam nach unten
                    px = x + fx * bild.width
                    if fx <= k:
                        l = laenge * _ease_out((t - t_ein - 0.3) / 2.2)
                        oy = y + bild.height * 0.82
                        d.line((px, oy, px, oy + l), fill=s.pink + (255,), width=int(breite))
                        d.ellipse((px - breite * 0.8, oy + l - breite * 0.8, px + breite * 0.8, oy + l + breite * 0.8),
                                  fill=s.pink + (255,))
        for (b, cx, cy, t_ein) in self.woerter:
            if t >= t_ein:
                x = (t - t_ein) / 0.13
                sk = 1.0 + 0.9 * (1 - _ueberschwung(x)) if x < 1 else 1.0
                if abs(sk - 1.0) > 0.01:
                    bb = b.resize((max(1, int(b.width * sk)), max(1, int(b.height * sk))), Image.BILINEAR)
                else:
                    bb = b
                c.alpha_composite(bb, (int(cx - bb.width / 2), int(cy - bb.height / 2)))
        for (mz, x, y, t_ein) in self.neben:
            k = _ease_out((t - t_ein) / 0.4)
            if k > 0:
                c.alpha_composite(mz.crop((0, 0, max(1, int(mz.width * k)), mz.height)), (x, y))
        for (sx, sy, gr, phase) in self.sterne:
            hell = 0.5 + 0.5 * math.sin(lokal * 5 + phase)
            if hell > 0.35:
                st = stern_bild.resize((int(gr * hell), int(gr * hell)), Image.BILINEAR)
                c.alpha_composite(st, (int(sx - st.width / 2), int(sy - st.height / 2)))

    def wackeln(self, t: float) -> tuple[int, int]:
        """Kurzer Ruck bei jedem Einschlag, staerker beim ersten Wort der Szene."""
        dx = dy = 0.0
        for i, te in enumerate(self.einschlaege):
            a = t - te
            if 0 <= a < 0.18:
                staerke = (22 if i == 0 else 9) * (1 - a / 0.18)
                dx += self.rng.uniform(-1, 1) * staerke
                dy += self.rng.uniform(-1, 1) * staerke
        return int(max(-RAND, min(RAND, dx))), int(max(-RAND, min(RAND, dy)))


def _abschlusskarte(s: Stil, c: Image.Image, t_lokal: float, logo_bild, krone_bild):
    """Neon-Ring zeichnet sich auf, Logo in der Mitte, Krone obendrauf."""
    d = ImageDraw.Draw(c, "RGBA")
    cx, cy, r = s.CW / 2, s.CH * 0.29, 250
    k = _ease_out(t_lokal / 0.7)
    flackern = 0.55 if int(t_lokal * 30) in (9, 11, 25) else 1.0
    winkel = -90 + 360 * k
    for breite, alpha in ((60, 18), (38, 40), (20, 90), (9, 255)):
        farbe = s.pink if breite > 9 else (255, 190, 230)
        d.arc((cx - r, cy - r, cx + r, cy + r), -90, winkel, fill=farbe + (int(alpha * flackern),), width=breite)
    lg_k = _ueberschwung((t_lokal - 0.25) / 0.2)
    if t_lokal > 0.25:
        lg = logo_bild.resize((max(1, int(logo_bild.width * lg_k)), max(1, int(logo_bild.height * lg_k))), Image.BILINEAR)
        c.alpha_composite(lg, (int(cx - lg.width / 2), int(cy - lg.height / 2)))
    if t_lokal > 0.5:
        kr_k = _ueberschwung((t_lokal - 0.5) / 0.2)
        kr = krone_bild.resize((max(1, int(krone_bild.width * kr_k)), max(1, int(krone_bild.height * kr_k))))
        c.alpha_composite(kr, (int(cx - logo_bild.width * 0.42 - kr.width / 2), int(cy - logo_bild.height * 0.5 - kr.height * 0.8)))


def _ki_label(s: Stil) -> Image.Image:
    """Kleines, gut lesbares Schild "KI-generiertes Bild". Bewusst nicht versteckt: Es soll gesehen werden."""
    f = ImageFont.truetype(str(s.marke["schrift_fett"]), 34) if s.marke.get("schrift_fett") else ImageFont.load_default()
    text = "KI-generiertes Bild"
    x0, y0, x1, y1 = ImageDraw.Draw(Image.new("L", (1, 1))).textbbox((0, 0), text, font=f)
    im = Image.new("RGBA", (x1 - x0 + 36, y1 - y0 + 22), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=12, fill=(0, 0, 0, 170))
    d.text((18 - x0, 11 - y0), text, font=f, fill=(255, 255, 255, 235))
    return im


def _figuren_zeichnen(s: Stil, c: Image.Image, figs, posen, i: int, sz, t: float):
    """Kai links, Jannek rechts, Fuesse am unteren Rand. Wer gerade 'spricht', bewegt den Mund im Wortrhythmus."""
    lokal = t - sz.start
    abschluss = sz.abschluss
    hoehe = 560 if abschluss else 690
    rein = _ueberschwung(t / 0.55) if t < 0.55 else 1.0          # beim Videostart von unten einspringen
    sprecher = i % len(figs)
    for k, f in enumerate(figs):
        seite = -1 if k == 0 else 1
        innen = -seite
        if abschluss:
            pose = "winken"
        else:
            paar = posen[i % len(posen)]
            pose = paar[k % len(paar)]
        sprechen = 0.0
        if k == sprecher and not abschluss:
            # Mund klappt auf jedem Achtel, solange die Woerter der Szene reinkommen
            letzte = sz.einschlaege[-1] if sz.einschlaege else sz.start
            if t <= letzte + 0.3:
                sprechen = abs(math.sin((t - sz.start) * math.pi / (s.beat / 2)))
        hop = 18 * max(0.0, 1 - lokal / 0.25) if lokal < 0.25 else 0   # kleiner Hopser beim Szenenwechsel
        bild = f.bild(pose, t + k * 0.7, sprechen=sprechen, innen=innen, hoehe=hoehe)
        x = int(RAND + s.W * (0.23 if seite < 0 else 0.77) - bild.width / 2 + (seite * 40 if abschluss else 0))
        y = int(RAND + s.H - hoehe + 10 - hop + (1 - rein) * (hoehe + 60))
        schatten = Image.new("RGBA", (int(bild.width * 0.8), 40), (0, 0, 0, 0))
        ImageDraw.Draw(schatten).ellipse((0, 0, schatten.width - 1, 39), fill=(0, 0, 0, 110))
        c.alpha_composite(schatten, (x + int(bild.width * 0.1), RAND + s.H - 34))
        c.alpha_composite(bild, (x, y))


def rendern(skript: dict, fotos: list, ziel: Path, audio: Path | None, startwert: int, ki: list | None = None) -> dict:
    s = Stil()
    rng = random.Random(startwert)
    szenen_roh = skript["szenen"]
    starts, t = [], 0.0
    for sz in szenen_roh:
        starts.append(t)
        t += sz["dauer"]
    gesamt = t
    wand = ziegelwand(s, startwert, int(s.CW * 1.16), int(s.CH * 1.16))
    szenen = []
    for i, sz in enumerate(szenen_roh):
        foto = fotos[i] if i < len(fotos) else None
        abschluss = bool(sz.get("abschluss"))
        bild = foto_look(foto, s) if (foto and not abschluss) else wand
        szenen.append(Szene(s, sz, starts[i], bild, startwert + i * 7, abschluss, erste=(i == 0)))
    band = wischband(s, startwert)
    stern_bild = stern(160)
    logo_klein = logo(s, 70)
    logo_gross = logo(s, 200)
    krone_bild = krone(120, s.pink)
    ki = ki or []
    ki_label = _ki_label(s)
    unter = s.marke.get("unterzeile", "")
    unter_bild = marker_zeile(s, unter, 46) if unter else None
    figs = [figuren.Figur(n) for n in s.figuren]
    posen = figuren.POSEN.get(skript.get("vorlage", ""), [("stehen", "stehen")])
    koerner = [Image.fromarray(np.random.default_rng(k).integers(0, 255, (s.CH // 2, s.CW // 2), np.uint8), "L")
               .resize((s.CW, s.CH)) for k in range(3)]
    koerner = [Image.merge("RGBA", (k, k, k, k.point(lambda v: 14))) for k in koerner]  # feines Filmkorn

    e = basis.einstellungen()["video"]
    befehl = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{s.W}x{s.H}",
              "-r", str(s.fps), "-i", "-"]
    if audio:
        befehl += ["-i", str(audio)]
    befehl += ["-c:v", "libx264", "-preset", e.get("preset", "veryfast"), "-crf", str(e.get("crf", 21)),
               "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart"]
    if audio:
        befehl += ["-c:a", "aac", "-b:a", "160k", "-shortest"]
    befehl += [str(ziel)]
    proc = subprocess.Popen(befehl, stdin=subprocess.PIPE)
    deckblatt = None
    n = int(round(gesamt * s.fps))
    try:
        for k in range(n):
            t = k / s.fps
            i = max(j for j in range(len(szenen)) if starts[j] <= t + 1e-9)
            sz = szenen[i]
            c = sz.hintergrund(t)
            if sz.abschluss:
                _abschlusskarte(s, c, t - sz.start, logo_gross, krone_bild)
                if unter_bild and t - sz.start > 0.6:
                    c.alpha_composite(unter_bild, (int((s.CW - unter_bild.width) / 2), int(s.CH * 0.29 + 270)))
            if figs:
                _figuren_zeichnen(s, c, figs, posen, i, sz, t)
            sz.zeichnen(c, t, stern_bild)
            if not sz.abschluss:
                c.alpha_composite(logo_klein, (RAND + 60, RAND + 175))
                if i < len(ki) and ki[i]:  # AI Act Art. 50 / Plattformregeln: KI-Bild sichtbar kennzeichnen
                    c.alpha_composite(ki_label, (RAND + s.W - ki_label.width - 40, RAND + s.H - ki_label.height - 230))
            c.alpha_composite(koerner[k % 3])
            # Farbwischer: Band faehrt von rechts nach links, deckt beim Szenenwechsel alles ab
            for j in range(1, len(szenen)):
                a = (t - (starts[j] - WISCH / 2)) / WISCH
                if 0 <= a <= 1:
                    x = int(s.CW - (s.CW + band.width) * a)
                    if x < s.CW:
                        c.alpha_composite(band, dest=(max(0, x), 0), source=(max(0, -x), 150))
            dx, dy = sz.wackeln(t)
            bild = c.crop((RAND + dx, RAND + dy, RAND + dx + s.W, RAND + dy + s.H))
            dr = ImageDraw.Draw(bild)
            dr.rectangle((0, 0, int(s.W * t / gesamt), 10), fill=s.pink)
            rgb = bild.convert("RGB")
            if deckblatt is None and t >= min(szenen_roh[0]["dauer"] * 0.8, 2.2):
                deckblatt = rgb.copy()
            proc.stdin.write(rgb.tobytes())
    finally:
        proc.stdin.close()
        rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"ffmpeg ist mit Code {rc} abgebrochen")
    if deckblatt is not None:
        deckblatt.save(ziel.with_name("cover.jpg"), quality=90)
    return {"dauer": gesamt, "breite": s.W, "hoehe": s.H, "szenen_start": starts}
