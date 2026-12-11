"""
Clip-Schnitt: aus Kais eigenem Handyvideo (quer oder hoch) ein fertiges 9:16-Reel mit Slogan.

Aufbau, damit es professionell wirkt statt "Handyvideo mit Text":
- Hintergrund: derselbe Clip, gross, weichgezeichnet und abgedunkelt (fuellt 9:16 ohne schwarze Balken)
- Vorne: der Clip als Karte mit runden Ecken und pinkem Neon-Schein, langsamer Zoom
- Zeitlupe mit Bildmischung (weich statt ruckelig), Laenge auf ganze Takte gerundet
- Slogan in zwei Teilen, Woerter knallen auf dem Beat rein, am Ende Logo-Karte
- Eigener Trap-Beat, Lizenz wird mitgespeichert

Datenschutz/Recht: Fremde Marken (z. B. der Nachbarautomat) werden per Farberkennung
verfolgt und unscharf gemacht. Zeigt der Clip einen Automaten mit Sortiment oder
Produktmarke, setzt die Pruefung "nicht ok" fuer oeffentliche Kanaele (TabakerzG § 19).
"""
from __future__ import annotations

import math
import random
import shutil
import subprocess
from datetime import date, datetime
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from . import basis, musik, pruefung, render
from .render_street import (RAND, WISCH, Stil, _abschlusskarte, _ki_label, _ueberschwung, block_wort, krone, logo,
                            marker_zeile, pinselstrich, wischband)


def _lesen(pfad: Path) -> tuple[np.ndarray, float]:
    """Alle Bilder des Clips als Array (n, h, w, 3). Kurze Clips passen locker in den Speicher."""
    info = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                           "stream=width,height,r_frame_rate", "-of", "csv=p=0", str(pfad)],
                          capture_output=True, text=True, check=True).stdout.strip().split(",")
    w, h = int(info[0]), int(info[1])
    z, n = info[2].split("/")
    fps = float(z) / float(n or 1)
    roh = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(pfad), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                         capture_output=True, check=True).stdout
    bilder = np.frombuffer(roh, np.uint8)
    n_b = bilder.size // (w * h * 3)
    return bilder[: n_b * w * h * 3].reshape(n_b, h, w, 3), fps


def _fremdmarke_boxen(bilder: np.ndarray, bereich=(0.48, 0.2, 1.0, 0.75)) -> list[tuple | None]:
    """Sucht je Bild kraeftig rote Schrift (z. B. 'Hall') rechts vom eigenen Automaten.
    Gibt eine geglaettete Unschaerfe-Box je Bild zurueck. Fehlt der Treffer (verdeckt), wird interpoliert."""
    n, h, w, _ = bilder.shape
    x0, y0, x1, y1 = int(bereich[0] * w), int(bereich[1] * h), int(bereich[2] * w), int(bereich[3] * h)
    mitten = []
    for b in bilder:
        q = b[y0:y1, x0:x1].astype(np.int16)
        rot = (q[..., 0] > 150) & (q[..., 1] < 90) & (q[..., 2] < 90)
        ys, xs = np.nonzero(rot)
        mitten.append((x0 + xs.mean(), y0 + ys.mean()) if xs.size > 25 else None)
    # Luecken fuellen und glaetten, damit die Box nicht zittert
    bekannt = [i for i, m in enumerate(mitten) if m]
    if not bekannt:
        return [None] * n
    voll = []
    for i in range(n):
        if mitten[i]:
            voll.append(mitten[i])
            continue
        vor = max([j for j in bekannt if j < i], default=None)
        nach = min([j for j in bekannt if j > i], default=None)
        if vor is None or nach is None:
            voll.append(mitten[vor if vor is not None else nach])
        else:
            a = (i - vor) / (nach - vor)
            voll.append(tuple(mitten[vor][k] * (1 - a) + mitten[nach][k] * a for k in range(2)))
    glatt = []
    for i in range(n):
        fenster = voll[max(0, i - 4): i + 5]
        cx = sum(p[0] for p in fenster) / len(fenster)
        cy = sum(p[1] for p in fenster) / len(fenster)
        # ganze Front des Nachbarautomaten: Schild, Schrift, Warenfenster
        glatt.append((int(cx - 0.085 * w), int(cy - 0.24 * h), int(cx + 0.09 * w), int(cy + 0.26 * h)))
    return glatt


def _unscharf(bild: Image.Image, box) -> Image.Image:
    if not box:
        return bild
    x0, y0, x1, y1 = [max(0, v) for v in box]
    x1, y1 = min(bild.width, x1), min(bild.height, y1)
    if x1 - x0 < 4 or y1 - y0 < 4:
        return bild
    teil = bild.crop((x0, y0, x1, y1))
    klein = teil.resize((max(1, teil.width // 14), max(1, teil.height // 14)), Image.BILINEAR)
    teil = klein.resize(teil.size, Image.BILINEAR).filter(ImageFilter.GaussianBlur(6))
    maske = Image.new("L", teil.size, 0)
    ImageDraw.Draw(maske).rounded_rectangle((0, 0, teil.width - 1, teil.height - 1), radius=24, fill=255)
    bild.paste(teil, (x0, y0), maske.filter(ImageFilter.GaussianBlur(8)))
    return bild


def _abgerundet(bild: Image.Image, r: int) -> Image.Image:
    m = Image.new("L", bild.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, bild.width - 1, bild.height - 1), radius=r, fill=255)
    out = bild.convert("RGBA")
    out.putalpha(m)
    return out


def schneiden(quelle: Path, zeile1: str = "Neues Design.", zeile2: str = "Neue Standorte.",
              zeigt_automat: bool = True, ki_bearbeitet: bool = False, startwert: int | None = None) -> Path:
    startwert = startwert if startwert is not None else int(datetime.now().timestamp()) % 2**31
    rng = random.Random(startwert)
    s = Stil()
    bilder, fps_q = _lesen(quelle)
    boxen = _fremdmarke_boxen(bilder)
    n_q = len(bilder)
    dauer_q = n_q / fps_q

    # Clip auf 18 Schlaege dehnen (Zeitlupe), Abschluss 6 Schlaege: Schnitte liegen auf dem Beat
    takte_clip = max(12, round(dauer_q / 0.66 / s.beat))
    d_clip = takte_clip * s.beat
    d_ende = 6 * s.beat
    gesamt = d_clip + d_ende
    tempo = dauer_q / d_clip

    kennung = f"{date.today().isoformat()}_clip_{rng.randrange(16**4):04x}"
    arbeit = basis.ARBEIT / kennung
    arbeit.mkdir(parents=True, exist_ok=True)
    ton = musik.komponiere_street(gesamt, startwert, arbeit / "musik.wav", bpm=int(round(60 / s.beat)))
    audio = arbeit / "ton.m4a"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(arbeit / "musik.wav"), "-af",
                    f"volume={basis.einstellungen()['musik'].get('lautstaerke', 0.95)},afade=t=out:st={gesamt - 0.6:.2f}:d=0.6",
                    "-c:a", "aac", "-b:a", "160k", str(audio)], check=True)

    # Karte vorne: Breite 1000 px, Hoehe nach Seitenverhaeltnis des Clips (hoch oder quer)
    qh, qw = bilder.shape[1:3]
    kb = 1000 if qw >= qh else 820
    kh = int(kb * qh / qw)
    kh = min(kh, int(s.H * 0.56))
    kb = int(kh * qw / qh)
    glow = Image.new("RGBA", (kb + 160, kh + 160), (0, 0, 0, 0))
    ImageDraw.Draw(glow).rounded_rectangle((80, 80, 80 + kb, 80 + kh), radius=44, fill=s.pink + (200,))
    glow = glow.filter(ImageFilter.GaussianBlur(34))
    rahmen = Image.new("RGBA", (kb + 12, kh + 12), (0, 0, 0, 0))
    ImageDraw.Draw(rahmen).rounded_rectangle((0, 0, kb + 11, kh + 11), radius=42, fill=(255, 255, 255, 235))

    band = wischband(s, startwert)
    logo_klein, logo_gross, krone_bild = logo(s, 64), logo(s, 200), krone(120, s.pink)
    unter = basis.marke().get("unterzeile", "")
    unter_bild = marker_zeile(s, unter, 46) if unter else None
    ki_bild = _ki_label(s) if ki_bearbeitet else None
    if ki_bild is not None:  # Text des Labels: bearbeitet, nicht komplett erzeugt
        ki_bild = _ki_label_text(s, "KI-bearbeitet")
    koerner = [Image.fromarray(np.random.default_rng(k).integers(0, 255, (s.CH // 2, s.CW // 2), np.uint8), "L")
               .resize((s.CW, s.CH)) for k in range(3)]
    koerner = [Image.merge("RGBA", (k, k, k, k.point(lambda v: 9))) for k in koerner]

    def worte(text, gr, y, t0):
        bl = [block_wort(s, w, gr) for w in text.upper().split()]
        breite = sum(b.width for b in bl) + int(gr * 0.22) * (len(bl) - 1)
        x, liste = (s.CW - breite) / 2, []
        for k, b in enumerate(bl):
            liste.append((b, x + b.width / 2, y + b.height / 2, t0 + k * s.beat / 2))
            x += b.width + int(gr * 0.22)
        return liste, breite, bl[0].height

    oben_y = int(s.CH * 0.5 - kh / 2) - 250
    unten_y = int(s.CH * 0.5 + kh / 2) + 90
    w1, _, _ = worte(zeile1, 150, oben_y, 0.06)
    w2, b2, h2 = worte(zeile2, 150, unten_y, 8 * s.beat + 0.06)
    strich = pinselstrich(int(b2 + 140), int(h2 * 1.15), s.pink, startwert).rotate(-2.5, expand=True, resample=Image.BICUBIC)
    e1, _, eh = worte(zeile1, 118, int(s.CH * 0.56), d_clip + 0.35)
    e2, _, _ = worte(zeile2, 118, int(s.CH * 0.56) + eh + 10, d_clip + 0.35 + 2 * s.beat)

    befehl = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{s.W}x{s.H}",
              "-r", str(s.fps), "-i", "-", "-i", str(audio), "-c:v", "libx264", "-preset",
              basis.einstellungen()["video"].get("preset", "veryfast"), "-crf", "19", "-pix_fmt", "yuv420p",
              "-profile:v", "high", "-movflags", "+faststart", "-c:a", "aac", "-b:a", "160k", "-shortest",
              str(arbeit / "video.mp4")]
    proc = subprocess.Popen(befehl, stdin=subprocess.PIPE)
    deckblatt = None
    n = int(round(gesamt * s.fps))
    letzte_q = None
    try:
        for f in range(n):
            t = f / s.fps
            wackel = 0.0
            if t < d_clip:
                # Zeitlupe mit Bildmischung zwischen zwei Quellbildern
                pos = min(n_q - 1.001, t * tempo * fps_q)
                i0 = int(pos)
                a = pos - i0
                q = bilder[i0].astype(np.float32) * (1 - a) + bilder[min(n_q - 1, i0 + 1)].astype(np.float32) * a
                q = Image.fromarray(q.astype(np.uint8))
                q = _unscharf(q, boxen[i0])
                letzte_q = q
            else:
                q = letzte_q
            # Hintergrund: Clip gross, weich, dunkel, leicht pink
            sk = max(s.CW / q.width, s.CH / q.height)
            klein = q.resize((max(1, int(q.width * sk / 6)), max(1, int(q.height * sk / 6))), Image.BILINEAR)
            klein = klein.filter(ImageFilter.GaussianBlur(5))
            hg = klein.resize((int(q.width * sk), int(q.height * sk)), Image.BILINEAR)
            hg = hg.crop(((hg.width - s.CW) // 2, (hg.height - s.CH) // 2, (hg.width - s.CW) // 2 + s.CW,
                          (hg.height - s.CH) // 2 + s.CH)).convert("RGBA")
            hg = Image.blend(hg, Image.new("RGBA", hg.size, (24, 6, 30, 255)), 0.62)
            c = hg
            if t < d_clip:
                # Karte: faehrt am Anfang mit Ueberschwingen ein, zoomt langsam
                rein = _ueberschwung((t - 0.15) / 0.5) if t < 0.65 else 1.0
                zoom = 1.0 + 0.05 * (t / d_clip)
                bw, bh = int(kb * zoom), int(kh * zoom)
                ausschnitt = q.resize((int(bw), int(bh)), Image.BICUBIC)
                ausschnitt = ausschnitt.crop(((bw - kb) // 2, (bh - kh) // 2, (bw - kb) // 2 + kb, (bh - kh) // 2 + kh))
                karte = _abgerundet(ausschnitt, 38)
                kx = int((s.CW - kb) / 2)
                ky = int((s.CH - kh) / 2 + (1 - rein) * 900)
                c.alpha_composite(glow, (kx - 80, ky - 80))
                c.alpha_composite(rahmen, (kx - 6, ky - 6))
                c.alpha_composite(karte, (kx, ky))
                if ki_bild is not None:
                    c.alpha_composite(ki_bild, (kx + kb - ki_bild.width - 18, ky + kh - ki_bild.height - 18))
                # Slogan Teil 1 oben, Teil 2 unten mit Pinselstrich
                for liste in (w1, w2):
                    for (b, wx, wy, te) in liste:
                        if t >= te:
                            g = _ueberschwung((t - te) / 0.18)
                            wb = b.resize((max(1, int(b.width * g)), max(1, int(b.height * g))), Image.BILINEAR)
                            c.alpha_composite(wb, (int(wx - wb.width / 2), int(wy - wb.height / 2)))
                            if t - te < 0.1:
                                wackel = 9
                    if liste is w2 and t >= w2[0][3] - 0.05:
                        k = min(1.0, (t - w2[0][3] + 0.05) / 0.25)
                        sicht = strich.crop((0, 0, max(1, int(strich.width * k)), strich.height))
                        c.alpha_composite(sicht, (int((s.CW - b2) / 2 - 70), int(unten_y - h2 * 0.08)))
                        for (b, wx, wy, te) in w2:  # Woerter ueber den Strich legen
                            if t >= te:
                                g = _ueberschwung((t - te) / 0.18)
                                wb = b.resize((max(1, int(b.width * g)), max(1, int(b.height * g))), Image.BILINEAR)
                                c.alpha_composite(wb, (int(wx - wb.width / 2), int(wy - wb.height / 2)))
                c.alpha_composite(logo_klein, (RAND + 56, RAND + 150))
            else:
                lok = t - d_clip
                dunkel = Image.new("RGBA", c.size, (13, 13, 13, int(200 * min(1, lok / 0.3))))
                c.alpha_composite(dunkel)
                _abschlusskarte(s, c, lok, logo_gross, krone_bild)
                if unter_bild and lok > 0.6:
                    c.alpha_composite(unter_bild, (int((s.CW - unter_bild.width) / 2), int(s.CH * 0.29 + 270)))
                for liste in (e1, e2):
                    for (b, wx, wy, te) in liste:
                        if t >= te:
                            g = _ueberschwung((t - te) / 0.18)
                            wb = b.resize((max(1, int(b.width * g)), max(1, int(b.height * g))), Image.BILINEAR)
                            c.alpha_composite(wb, (int(wx - wb.width / 2), int(wy - wb.height / 2)))
            c.alpha_composite(koerner[f % 3])
            a = (t - (d_clip - WISCH / 2)) / WISCH
            if 0 <= a <= 1:
                x = int(s.CW - (s.CW + band.width) * a)
                if x < s.CW:
                    c.alpha_composite(band, dest=(max(0, x), 0), source=(max(0, -x), 150))
            dx = int(rng.uniform(-wackel, wackel)) if wackel else 0
            dy = int(rng.uniform(-wackel, wackel)) if wackel else 0
            rgb = c.crop((RAND + dx, RAND + dy, RAND + dx + s.W, RAND + dy + s.H)).convert("RGB")
            if deckblatt is None and t > 8 * s.beat + 0.8:
                deckblatt = rgb.copy()
            proc.stdin.write(rgb.tobytes())
    finally:
        proc.stdin.close()
        rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"ffmpeg ist mit Code {rc} abgebrochen")

    skript = {
        "id": kennung, "vorlage": "standortsuche", "hook": zeile1, "format": "eigener-clip",
        "szenen": [{"text": f"{zeile1}\n{zeile2}", "dauer": d_clip}, {"text": f"{zeile1}\n{zeile2}", "dauer": d_ende, "abschluss": True}],
        "caption": (f"{zeile1} {zeile2}\n\nUnsere Automaten bekommen ein neues Gesicht, und wir wachsen in Trier "
                    "und Umgebung.\n\nDu hast eine Fläche für uns? Schreib uns per DM."),
        "hashtags": ["#trier", "#neuesdesign", "#trierundumgebung", "#standortgesucht", "#smartretail"],
        "alt_text": (f"Hochformat-Video: Ein Verkaufsautomat im neuen Design an einer Straßenecke, eine Person "
                     f"steht davor. Texte: {zeile1} {zeile2} Am Ende das JK24-Logo."),
    }
    technik = {"dauer": gesamt, "breite": s.W, "hoehe": s.H, "musik": "Eigenproduktion", "musik_lizenz": ton["lizenz"],
               "stimme": "aus", "ki_bilder": 0, "figuren": []}
    pr = pruefung.pruefen(skript, technik, [])
    if ki_bearbeitet:
        pr["punkte"].append({"punkt": "KI-Bearbeitung des Ausgangsclips", "ergebnis": "Mensch prüfen",
                             "hinweis": "Im Clip steht ein Wasserzeichen 'CapCut AI'. Im Video ist 'KI-bearbeitet' eingeblendet; "
                                        "beim Hochladen das KI-Label der Plattform einschalten (AI Act Art. 50)."})
    if zeigt_automat:
        pr["punkte"].append({"punkt": "Automat mit Produktmarke / Sortiment im Bild", "ergebnis": "nicht ok",
                             "hinweis": "Der Clip zeigt den Automaten mit Markenschriftzug und Warenfenster und jemanden, der ihn "
                                        "bedient. Zusammen mit 'Neue Standorte' ist das nach Vorpruefung Werbung fuer "
                                        "E-Zigaretten im Internet (TabakerzG § 19, BGH I ZR 117/16). Nicht oeffentlich posten. "
                                        "Moeglich: direkt an einzelne Standortpartner schicken (B2B). Vorpruefung, entscheiden muss ein Anwalt."})
    rang = {"nicht ok": 2, "Mensch prüfen": 1, "ok": 0}
    pr["gesamt"] = max((p["ergebnis"] for p in pr["punkte"]), key=lambda e: rang.get(e, 0))
    ziel_basis = basis.AUSSORTIERT if pr["gesamt"] == "nicht ok" else basis.ZUR_FREIGABE
    ziel = ziel_basis / kennung
    ziel.mkdir(parents=True, exist_ok=True)
    shutil.move(str(arbeit / "video.mp4"), ziel / f"{kennung}.mp4")
    if deckblatt is not None:
        deckblatt.save(ziel / "cover.jpg", quality=92)
    (ziel / "caption.txt").write_text(skript["caption"] + "\n\n" + " ".join(skript["hashtags"]) + "\n", encoding="utf-8")
    (ziel / "hashtags.txt").write_text(" ".join(skript["hashtags"]) + "\n", encoding="utf-8")
    (ziel / "alt_text.txt").write_text(skript["alt_text"] + "\n", encoding="utf-8")
    (ziel / "untertitel.srt").write_text(render.srt(skript, [0.0, d_clip]), encoding="utf-8")
    (ziel / "musik_lizenz.txt").write_text(ton["lizenz"] + "\n", encoding="utf-8")
    (ziel / "rechtspruefung.md").write_text(pruefung.als_markdown(pr, kennung), encoding="utf-8")
    basis.speichere_json(ziel / "meta.json", {"skript": skript, "pruefung": pr, "technik": technik, "quelle": quelle.name,
                                              "startwert": startwert, "erstellt": datetime.now().isoformat(timespec="seconds")})
    shutil.rmtree(arbeit, ignore_errors=True)
    basis.logbuch(f"CLIP {kennung} aus {quelle.name} ({pr['gesamt']}, {gesamt:.1f}s)")
    return ziel


def _ki_label_text(s: Stil, text: str) -> Image.Image:
    from PIL import ImageFont
    f = ImageFont.truetype(str(s.marke["schrift_fett"]), 30)
    x0, y0, x1, y1 = ImageDraw.Draw(Image.new("L", (1, 1))).textbbox((0, 0), text, font=f)
    im = Image.new("RGBA", (x1 - x0 + 32, y1 - y0 + 20), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=10, fill=(0, 0, 0, 170))
    d.text((16 - x0, 10 - y0), text, font=f, fill=(255, 255, 255, 235))
    return im
