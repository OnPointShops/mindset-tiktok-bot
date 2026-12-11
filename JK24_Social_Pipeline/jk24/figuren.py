"""
Figuren: Kai und Jannek als Cartoon, selbst gezeichnet (Pillow, keine KI, kein fremdes Material).

Warum selbst gezeichnet statt KI:
- laeuft auf dem alten MacBook ohne Netz und ohne Kosten,
- jede Bewegung ist steuerbar (zeigen, winken, Massband, Daumen hoch, sprechen),
- die Figuren sehen in jedem Video gleich aus (KI-Bilder schwanken von Bild zu Bild),
- eindeutig gezeichnet, also keine taeuschende KI-Darstellung echter Personen.

Stil "JK24 Street-Cartoon": flache Farben, dicke schwarze Kontur, pinkes Kantenlicht in
Markenfarbe. Bewusst erwachsen gezeichnet (Proportionen, Bart, Arbeitskleidung), nicht
niedlich: Inhalte duerfen Jugendliche nicht ansprechen (siehe REGELN_STAND.md).
Nie mit Ware, Dampf oder Zigarette: die Figuren arbeiten (messen, montieren, zeigen).

Rig: jede Figur hat Schultern, Ellbogen (berechnet per Zwei-Gelenk-IK) und Haende, die
auf Zielpunkte zeigen. Posen sind nur Zielpunkte in Abhaengigkeit von der Zeit.
"""
from __future__ import annotations

import math

from PIL import Image, ImageDraw, ImageFont

from . import basis

SS = 2                 # Supersampling: doppelt zeichnen, dann verkleinern = glatte Kanten
B, H_E = 700, 1050     # Zeichenflaeche in Figur-Einheiten
KONTUR = 6   # duenne, gleichmaessige Kontur: klassischer TV-Cartoon-Look
SCHWARZ = (14, 12, 16, 255)
PINK = (255, 45, 142, 255)

FIGUREN = {
    # Aussehen nach Kais Fotos (Dezember 2026). Aendern: nur hier.
    "kai": {
        "breite": 300, "kopf": (206, 226), "haut": (231, 186, 152), "hoodie": (24, 24, 28),
        "hose": (236, 232, 222), "schuh": (245, 245, 248), "schuh_akzent": (70, 110, 220),
        "haar_basis": (92, 70, 52), "haar_spitzen": (238, 214, 160), "bart": (124, 92, 64),
        "augen": (96, 128, 150), "tunnel": True, "tattoos": True, "muetze": None, "brust": "JK24",
        "laecheln": "schief",
    },
    "jannek": {
        "breite": 236, "kopf": (178, 218), "haut": (236, 196, 166), "hoodie": (26, 30, 44),
        "hose": (22, 22, 26), "schuh": (246, 246, 246), "schuh_akzent": (210, 210, 214),
        "haar_basis": (74, 56, 44), "haar_spitzen": None, "bart": (120, 96, 78),
        "augen": (92, 110, 96), "tunnel": False, "tattoos": False, "muetze": (168, 168, 172), "brust": "JK24",
        "laecheln": "breit",
    },
}


def _p(x, y):
    return (x * SS, y * SS)


def _rgba(c, a=255):
    return (c[0], c[1], c[2], a)


def _dunkler(c, f=0.72):
    return (int(c[0] * f), int(c[1] * f), int(c[2] * f), 255)


def _glied(d: ImageDraw.ImageDraw, pts, breite, farbe):
    """Dicker Strich mit Kontur und runden Enden (Gummischlauch-Arme, typisch Cartoon)."""
    pp = [_p(*q) for q in pts]
    d.line(pp, fill=SCHWARZ, width=int((breite + 2 * KONTUR) * SS), joint="curve")
    for q in pp:
        r = (breite / 2 + KONTUR) * SS
        d.ellipse((q[0] - r, q[1] - r, q[0] + r, q[1] + r), fill=SCHWARZ)
    d.line(pp, fill=farbe, width=int(breite * SS), joint="curve")
    for q in pp:
        r = breite / 2 * SS
        d.ellipse((q[0] - r, q[1] - r, q[0] + r, q[1] + r), fill=farbe)


def _ellipse(d, box, farbe, kontur=KONTUR):
    x0, y0, x1, y1 = box
    d.ellipse((x0 * SS, y0 * SS, x1 * SS, y1 * SS), fill=farbe, outline=SCHWARZ if kontur else None,
              width=int(kontur * SS))


def _poly(d, pts, farbe, kontur=KONTUR):
    d.polygon([_p(*q) for q in pts], fill=farbe, outline=SCHWARZ if kontur else None, width=int(kontur * SS))


def _ik(s, t, l1, l2, knick):
    """Ellbogen aus Schulter s, Hand t und Armlaengen; knick = +1/-1 legt die Biegerichtung fest."""
    dx, dy = t[0] - s[0], t[1] - s[1]
    dist = max(1e-3, min(math.hypot(dx, dy), l1 + l2 - 1))
    a = math.acos(max(-1, min(1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist))))
    basis_w = math.atan2(dy, dx)
    w = basis_w + knick * a
    ell = (s[0] + l1 * math.cos(w), s[1] + l1 * math.sin(w))
    if math.hypot(dx, dy) > l1 + l2:  # Ziel zu weit: Hand landet am Ende des gestreckten Arms
        t = (s[0] + (l1 + l2 - 1) * math.cos(basis_w), s[1] + (l1 + l2 - 1) * math.sin(basis_w))
    return ell, t


class Figur:
    def __init__(self, name: str):
        self.name = name
        self.m = FIGUREN[name]
        self._schrift = ImageFont.truetype(str(basis.MARKE / "fonts" / "Anton-Regular.ttf"), 34 * SS)

    # ── Posen: Handziele je Seite (s = -1 Bildlinks, +1 Bildrechts) ────────────────────────
    def _ziele(self, pose: str, t: float, innen: int, sh_y: float, w: float, cx: float):
        """Gibt Zielpunkte beider Haende und Zusatzinfos (Finger, Requisit) zurueck."""
        schwing = math.sin(t * 2.2)
        haende, extra = {}, {}
        for s in (-1, 1):
            haende[s] = (cx + s * (w / 2 + 18), 610 + 10 * schwing * s)
        if pose == "zeigen":
            haende[innen] = (cx + innen * 250, 70 + 12 * math.sin(t * 6))
            extra["finger"] = innen
        elif pose == "winken":
            haende[-innen] = (cx - innen * (w / 2 + 120) + 34 * math.sin(t * 9), 150)
            extra["offen"] = -innen
        elif pose == "daumen":
            haende[innen] = (cx + innen * 70, 410 + 8 * math.sin(t * 5))
            extra["daumen"] = innen
        elif pose == "massband":
            auf = 0.5 + 0.5 * math.sin(t * 2.6)
            haende[-1] = (cx - 95 - 70 * auf, 470)
            haende[1] = (cx + 95 + 70 * auf, 470)
            extra["massband"] = True
        elif pose == "tragen":  # beide Haende zur Bildmitte, auf Brusthoehe: halten eine Kante
            haende[innen] = (cx + innen * 200, 470)
            haende[-innen] = (cx + innen * 150, 540)
        elif pose == "heben":   # Arme hoch zur Mitte: Last ueber Kopf stemmen
            haende[innen] = (cx + innen * 150, 40 + 6 * math.sin(t * 7))   # ueber dem Kopf: Gesicht bleibt frei
            haende[-innen] = (cx + innen * 25, 20 + 6 * math.sin(t * 7))
        elif pose == "bohren":  # Bohrmaschine waagerecht zur Mitte, Zittern vom Bohren
            zit = 3 * math.sin(t * 90)
            haende[innen] = (cx + innen * 205, 380 + zit)
            haende[-innen] = (cx + innen * 135, 410 + zit)
            extra["bohrer"] = innen
        elif pose == "schulterzucken":
            hoch = 0.5 + 0.5 * math.sin(t * 3)
            for s in (-1, 1):
                haende[s] = (cx + s * (w / 2 + 105), 455 - 25 * hoch)
            extra["offen"] = 0
        return haende, extra

    def bild(self, pose: str = "stehen", t: float = 0.0, sprechen: float = 0.0, innen: int = 1,
             hoehe: int = 700) -> Image.Image:
        """Ein Einzelbild der Figur. sprechen 0..1 = Mundoeffnung, innen = Seite zur Bildmitte."""
        m = self.m
        im = Image.new("RGBA", (B * SS, H_E * SS), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        cx = B / 2
        w = m["breite"]
        atmen = 5 * math.sin(t * 2 * math.pi / 1.7)
        sh_y = 330 + atmen
        hals_y = sh_y - 36
        kw, kh = m["kopf"]
        k_y = hals_y - kh * 0.55 + 6
        neig = 4 * math.sin(t * 1.3) + (6 * innen if pose == "zeigen" else 0)

        # Beine und Schuhe
        for s in (-1, 1):
            huefte = (cx + s * w * 0.2, 600)
            fuss = (cx + s * w * 0.27, 948)
            _glied(d, [huefte, ((huefte[0] + fuss[0]) / 2 + s * 4, 780), fuss], 84 if self.name == "kai" else 70,
                   _rgba(m["hose"]))
            if m["hose"][0] > 150:  # Cargotasche an der hellen Arbeitshose
                d.rounded_rectangle((*_p(huefte[0] + s * 30 - 22, 690), *_p(huefte[0] + s * 30 + 22, 750)), radius=6 * SS,
                                    outline=_dunkler(m["hose"], 0.8), width=4 * SS)
            sx = fuss[0] + s * 22
            _ellipse(d, (sx - 66, fuss[1] - 18, sx + 66, fuss[1] + 46), _rgba(m["schuh"]))
            d.line([_p(sx - 50, fuss[1] + 22), _p(sx + 50, fuss[1] + 22)], fill=_rgba(m["schuh_akzent"]), width=8 * SS)

        # Arme hinter dem Koerper vorbereiten
        haende, extra = self._ziele(pose, t, innen, sh_y, w, cx)
        arme = {}
        for s in (-1, 1):
            schulter = (cx + s * (w / 2 - 26), sh_y + 26)
            # Beide Biegerichtungen rechnen, die mit dem Ellbogen weiter aussen nehmen:
            # sonst kreuzen die Arme vor dem Bauch.
            a, b = _ik(schulter, haende[s], 165, 150, 1), _ik(schulter, haende[s], 165, 150, -1)
            ell, hand = max(a, b, key=lambda e: s * e[0][0])
            arme[s] = (schulter, ell, hand)

        # Kapuze hinter dem Kopf, Rumpf (Hoodie) mit Kantenlicht
        _ellipse(d, (cx - w * 0.36, sh_y - 52, cx + w * 0.36, sh_y + 40), _dunkler(m["hoodie"], 1.25))
        rumpf = [(cx - w / 2, sh_y + 10), (cx + w / 2, sh_y + 10), (cx + w / 2 + 8, 610), (cx - w / 2 - 8, 610)]
        _poly(d, rumpf, _rgba(m["hoodie"]))
        d.line([_p(cx + w / 2 - 12, sh_y + 30), _p(cx + w / 2 - 6, 590)], fill=PINK, width=7 * SS)  # Neonkante
        d.rounded_rectangle((*_p(cx - w * 0.32, 520), *_p(cx + w * 0.32, 585)), radius=14 * SS,
                            outline=_dunkler(m["hoodie"], 1.6), width=4 * SS)  # Kaenguru-Tasche
        for s in (-1, 1):  # Kordeln
            d.line([_p(cx + s * 24, sh_y + 6), _p(cx + s * 28, sh_y + 92)], fill=(225, 225, 230, 255), width=5 * SS)
        if m.get("brust"):
            d.text(_p(cx + w * 0.08, sh_y + 46), m["brust"], font=self._schrift, fill=PINK)

        # Hals und Kopf
        _glied(d, [(cx, hals_y + 34), (cx, hals_y - 4)], 64 if self.name == "kai" else 54, _rgba(m["haut"]))
        if m["tattoos"]:  # Halstattoo (nur angedeutet)
            for i in range(3):
                d.arc((*_p(cx - 26 + i * 8, hals_y - 6), *_p(cx + 10 + i * 8, hals_y + 26)), 200, 340,
                      fill=(70, 70, 82, 255), width=4 * SS)
        kx0, ky0 = cx - kw / 2 + neig, k_y - kh / 2
        kx1, ky1 = kx0 + kw, ky0 + kh
        # Ohren
        for s in (-1, 1):
            ox = kx0 - 10 if s < 0 else kx1 + 10
            _ellipse(d, (ox - 22, k_y - 26, ox + 22, k_y + 30), _rgba(m["haut"]))
            if m["tunnel"]:
                _ellipse(d, (ox - 12, k_y + 4, ox + 12, k_y + 28), SCHWARZ, kontur=0)
                _ellipse(d, (ox - 5, k_y + 11, ox + 5, k_y + 21), _rgba(m["haut"]), kontur=0)
        if m["muetze"]:  # Cap rueckwaerts: Schirm ragt hinten heraus
            _poly(d, [(kx0 + kw * 0.75, ky0 + 26), (kx1 + 58, ky0 + 6), (kx1 + 62, ky0 + 32), (kx1 - 4, ky0 + 52)],
                  _dunkler(m["muetze"], 0.85))
        d.rounded_rectangle((kx0 * SS, ky0 * SS, kx1 * SS, ky1 * SS), radius=int(kw * 0.42 * SS),
                            fill=_rgba(m["haut"]), outline=SCHWARZ, width=KONTUR * SS)
        # Haare / Cap
        if m["muetze"]:
            _poly(d, [(kx0 - 6, ky0 + kh * 0.36), (kx0 + 6, ky0 + 14), (cx + neig, ky0 - 34), (kx1 - 6, ky0 + 14),
                      (kx1 + 6, ky0 + kh * 0.36), (cx + neig, ky0 + kh * 0.26)], _rgba(m["muetze"]))
            d.arc((*_p(cx + neig - 34, ky0 + kh * 0.16), *_p(cx + neig + 34, ky0 + kh * 0.34)), 180, 360,
                  fill=SCHWARZ, width=6 * SS)  # Verschlussoeffnung ueber der Stirn
            for s in (-1, 1):  # kurze Koteletten unter der Cap
                xr = kx0 + 4 if s < 0 else kx1 - 22
                d.rectangle((*_p(xr, ky0 + kh * 0.34), *_p(xr + 18, ky0 + kh * 0.5)), fill=_rgba(m["haar_basis"]))
        else:
            _poly(d, [(kx0 - 4, ky0 + kh * 0.42), (kx0 + 2, ky0 + 20), (cx + neig, ky0 - 22), (kx1 - 2, ky0 + 20),
                      (kx1 + 4, ky0 + kh * 0.42), (kx1 - 14, ky0 + kh * 0.3), (kx0 + 14, ky0 + kh * 0.3)],
                  _rgba(m["haar_basis"]))
            if m["haar_spitzen"]:  # blonde Locken oben, Seiten kurz (Fade)
                # Lockenkopf: erst dunkler Ansatz aus dichten Kreisen, dann helle Spitzen obenauf
                for lage, (farbe, r0, n) in enumerate([(m["haar_basis"], 22, 26), (m["haar_spitzen"], 15, 30)]):
                    for i in range(n):
                        fx = -0.4 + ((i * 0.618 + lage * 0.3) % 1) * 0.8
                        fy = -0.2 + ((i * 0.381 + lage * 0.5) % 1) * (0.24 if lage == 0 else 0.17)
                        r = r0 + (i * 7 % 6)
                        hx, hy = cx + neig + fx * kw * (1 - abs(fy) * 0.8), ky0 + fy * kh + 12
                        f = _rgba(farbe) if (lage == 0 or i % 3) else _dunkler(farbe, 0.8)
                        d.ellipse((*_p(hx - r, hy - r), *_p(hx + r, hy + r)), fill=f,
                                  outline=_dunkler(m["haar_basis"], 0.6), width=3 * SS)
        # Bart
        if self.name == "kai":
            _poly(d, [(kx0 + 6, k_y - 6), (kx0 + 14, ky1 - 40), (cx + neig, ky1 + 22), (kx1 - 14, ky1 - 40),
                      (kx1 - 6, k_y - 6), (kx1 - 34, k_y + 40), (kx0 + 34, k_y + 40)], _rgba(m["bart"]), kontur=7)
        else:  # leichter Dreitagebart
            for i in range(60):
                bx = kx0 + 22 + (i * 37 % 100) / 100 * (kw - 44)
                by = k_y + 34 + (i * 53 % 100) / 100 * (kh * 0.42)
                d.ellipse((*_p(bx - 1.6, by - 1.6), *_p(bx + 1.6, by + 1.6)), fill=_rgba(m["bart"], 200))
        # Gesicht
        zu = (t % 3.3) < 0.12  # blinzeln
        for s in (-1, 1):
            # Grosse runde Kulleraugen, die sich fast beruehren, mit kleinem Punkt als Pupille
            ar = 31
            ax, ay = cx + neig + s * (ar - 2), k_y - 14
            if zu:
                _ellipse(d, (ax - ar, ay - ar, ax + ar, ay + ar), _rgba(m["haut"]), kontur=5)
                d.line([_p(ax - ar, ay), _p(ax + ar, ay)], fill=SCHWARZ, width=5 * SS)
            else:
                _ellipse(d, (ax - ar, ay - ar, ax + ar, ay + ar), (255, 255, 255, 255), kontur=5)
                px = ax + innen * 9
                _ellipse(d, (px - 7, ay - 7, px + 7, ay + 7), SCHWARZ, kontur=0)
                if self.name == "kai":  # halb geschlossene Lider: Kais "Ich hab's im Griff"-Blick
                    d.chord((*_p(ax - ar, ay - ar), *_p(ax + ar, ay + ar)), 180, 360, fill=_rgba(m["haut"]),
                            outline=SCHWARZ, width=5 * SS)
            hebe = 6 if pose in ("schulterzucken", "winken") else 0
            d.line([_p(ax - 24, ay - 40 - hebe + (4 if s * innen > 0 else 0)), _p(ax + 22, ay - 44 - hebe)],
                   fill=_rgba(m["haar_basis"] if not m["haar_spitzen"] else m["bart"]), width=11 * SS)
        d.line([_p(cx + neig + 2, k_y + 2), _p(cx + neig + 10, k_y + 34), _p(cx + neig - 4, k_y + 38)],
               fill=_dunkler(m["haut"], 0.6), width=5 * SS)  # Nase
        mx, my = cx + neig, k_y + 66
        if sprechen > 0.05:
            oe = 6 + 22 * sprechen
            _ellipse(d, (mx - 22, my - oe / 2, mx + 22, my + oe / 2), (110, 20, 40, 255), kontur=5)
        elif m["laecheln"] == "schief":
            d.arc((*_p(mx - 30, my - 26), *_p(mx + 34, my + 12)), 15, 150, fill=SCHWARZ, width=6 * SS)
            d.line([_p(mx + 26, my - 6), _p(mx + 34, my - 14)], fill=SCHWARZ, width=6 * SS)
        else:
            d.chord((*_p(mx - 30, my - 22), *_p(mx + 30, my + 18)), 10, 170, fill=(255, 255, 255, 255),
                    outline=SCHWARZ, width=5 * SS)

        # Requisit Massband (gelbes Band zwischen den Haenden)
        if extra.get("massband"):
            l, r = arme[-1][2], arme[1][2]
            d.rectangle((*_p(l[0], l[1] - 12), *_p(r[0], r[1] + 12)), fill=(255, 205, 40, 255), outline=SCHWARZ,
                        width=4 * SS)
            x = l[0] + 10
            while x < r[0] - 6:
                d.line([_p(x, l[1] - 12), _p(x, l[1] - 2)], fill=SCHWARZ, width=3 * SS)
                x += 14
            d.rounded_rectangle((*_p(l[0] - 46, l[1] - 40), *_p(l[0] + 14, l[1] + 40)), radius=12 * SS,
                                fill=(255, 205, 40, 255), outline=SCHWARZ, width=KONTUR * SS)
        # Arme vorne
        for s in (-1, 1):
            schulter, ell, hand = arme[s]
            _glied(d, [schulter, ell, hand], 62 if self.name == "kai" else 54, _rgba(m["hoodie"]))
            _ellipse(d, (hand[0] - 28, hand[1] - 28, hand[0] + 28, hand[1] + 28), _rgba(m["haut"]))
            if m["tattoos"]:
                for k in range(3):  # Handtattoo: ein paar Linien reichen als Andeutung
                    d.line([_p(hand[0] - 14, hand[1] - 10 + k * 9), _p(hand[0] + 10, hand[1] - 14 + k * 9)],
                           fill=(70, 70, 82, 255), width=3 * SS)
            rx, ry = hand[0] - ell[0], hand[1] - ell[1]
            n = math.hypot(rx, ry) or 1
            if extra.get("finger") == s:
                fx, fy = hand[0] + rx / n * 52, hand[1] + ry / n * 52
                _glied(d, [hand, (fx, fy)], 18, _rgba(m["haut"]))
            if extra.get("daumen") == s:
                _glied(d, [(hand[0], hand[1] - 8), (hand[0], hand[1] - 56)], 20, _rgba(m["haut"]))
            if extra.get("bohrer") == s:  # Akkubohrer in Markenfarbe, Bohrer zeigt zur Mitte
                hx, hy = hand
                _poly(d, [(hx - 22, hy - 4), (hx - 6, hy - 4), (hx - 2, hy + 62), (hx - 26, hy + 62)], (40, 40, 46, 255))
                d.rounded_rectangle((*_p(hx - 20 if s > 0 else hx - 100, hy - 46),
                                     *_p(hx + 100 if s > 0 else hx + 20, hy - 6)), radius=12 * SS,
                                    fill=PINK, outline=SCHWARZ, width=KONTUR * SS)
                spitze = hx + s * 150
                d.line([_p(hx + s * 100, hy - 26), _p(spitze, hy - 26)], fill=(190, 190, 200, 255), width=7 * SS)
                _ellipse(d, (hand[0] - 26, hand[1] - 26, hand[0] + 26, hand[1] + 26), _rgba(m["haut"]))
            if extra.get("offen") in (s, 0):  # Cartoon-Hand: Daumen + 3 Finger
                _glied(d, [(hand[0] - s * 22, hand[1]), (hand[0] - s * 40, hand[1] - 22)], 12, _rgba(m["haut"]))
                for k in (-1, 0, 1):
                    _glied(d, [(hand[0] + k * 14, hand[1] - 14), (hand[0] + k * 18, hand[1] - 44)], 12, _rgba(m["haut"]))

        ziel_b = int(B * hoehe / H_E)
        return im.resize((ziel_b, hoehe), Image.LANCZOS)


# Welche Pose in welcher Vorlage (je Szene reihum). Erste Figur = links im Bild.
POSEN = {
    "standortsuche": [("zeigen", "massband"), ("schulterzucken", "zeigen"), ("daumen", "massband")],
    "team": [("daumen", "winken"), ("zeigen", "daumen"), ("winken", "massband")],
    "alltag": [("stehen", "zeigen"), ("massband", "daumen"), ("zeigen", "stehen")],
    "community": [("schulterzucken", "schulterzucken"), ("zeigen", "winken"), ("daumen", "zeigen")],
    "jugendschutz": [("zeigen", "stehen"), ("daumen", "daumen")],
}
