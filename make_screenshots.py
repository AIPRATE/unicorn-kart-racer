#!/usr/bin/env python3
"""Render the three entry screenshots for Unicorn Kart GP.

No headless browser is available in this environment, so the scenes are
drawn with PIL mirroring the game's own canvas art style and HUD layout
(the game itself can pose the same scenes via ?shot=start|play|end).
Each shot is composed at 2x and downscaled to 1280x800: big subjects,
saturated colour, gameplay readable at thumbnail size.
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFont

SS = 2  # supersample factor
W, H = 1280, 800
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "screenshots")
random.seed(20261223)

RACERS = [
    # name, kart, dark, hair, skin, kind
    ("Mia",    "#ff5fa2", "#c2185b", "#ff9ecb", "#ffd9c0", "unicorn"),
    ("Bolt",   "#29b6f6", "#0277bd", "#eceff1", "#cfd8dc", "rabbit"),
    ("Pepper", "#ff7043", "#d84315", "#37474f", "#ffb74d", "cat"),
    ("Moss",   "#66bb6a", "#2e7d32", "#1b5e20", "#a5d6a7", "frog"),
    ("Vio",    "#ab47bc", "#6a1b9a", "#4a148c", "#e1bee7", "cat"),
    ("Sunny",  "#ffee58", "#f9a825", "#ff8f00", "#ffe082", "bear"),
    ("Frost",  "#4dd0e1", "#00838f", "#e0f7fa", "#ffffff", "bear"),
    ("Cocoa",  "#8d6e63", "#4e342e", "#3e2723", "#d7ccc8", "bear"),
]
CONFETTI = ["#ff5fa2", "#ffd54f", "#4fc3f7", "#81c784", "#ba68c8", "#ff8a65"]


def font(size):
    return ImageFont.truetype(FONT, int(size * SS))


def canvas():
    return Image.new("RGB", (W * SS, H * SS), "#58b368")


def finish(img, name):
    img = img.resize((W, H), Image.LANCZOS)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name)
    img.save(path, optimize=True)
    if os.path.getsize(path) > 256 * 1024:
        img.quantize(colors=256).save(path, optimize=True)
    print(name, os.path.getsize(path), "bytes")


def grass(d, trees=(), pond=None):
    d.rectangle([0, 0, W * SS, H * SS], fill="#58b368")
    for x in range(-H, W, 220):
        d.polygon([(x * SS, 0), ((x + 110) * SS, 0),
                   ((x + 110 + H) * SS, H * SS), ((x + H) * SS, H * SS)], fill="#4da75f")
    for _ in range(260):
        x, y = random.uniform(0, W), random.uniform(0, H)
        c = random.choice(["#fff59d", "#f8bbd0", "#ffffff", "#c5e1a5"])
        r = random.uniform(2, 4.5)
        d.ellipse([(x - r) * SS, (y - r) * SS, (x + r) * SS, (y + r) * SS], fill=c)
    if pond:
        x, y, rx, ry = pond
        d.ellipse([(x - rx - 16) * SS, (y - ry - 12) * SS, (x + rx + 16) * SS, (y + ry + 12) * SS], fill="#ffe0b2")
        d.ellipse([(x - rx) * SS, (y - ry) * SS, (x + rx) * SS, (y + ry) * SS], fill="#4fc3f7")
        d.ellipse([(x - rx * 0.55) * SS, (y - ry * 0.5) * SS, (x + rx * 0.1) * SS, (y - ry * 0.05) * SS], fill="#b3e5fc")
    for (x, y, r) in trees:
        tree(d, x, y, r)


def tree(d, x, y, r):
    d.ellipse([(x - r + 8) * SS, (y - r * 0.8 + 10) * SS, (x + r + 8) * SS, (y + r * 0.8 + 10) * SS], fill="#3f9151")
    d.ellipse([(x - r) * SS, (y - r) * SS, (x + r) * SS, (y + r) * SS], fill="#2e7d32")
    d.ellipse([(x - r * 0.95) * SS, (y - r * 0.95) * SS, (x + r * 0.35) * SS, (y + r * 0.35) * SS], fill="#43a047")
    d.ellipse([(x - r * 0.7) * SS, (y - r * 0.75) * SS, (x - r * 0.05) * SS, (y - r * 0.1) * SS], fill="#66bb6a")


def smooth(points, samples=140):
    """Catmull-Rom through points -> dense polyline (in 1x coords)."""
    pts = [points[0]] + list(points) + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        seg = max(4, samples // (len(points) - 1))
        for j in range(seg):
            t = j / seg
            t2, t3 = t * t, t * t * t
            out.append(tuple(
                0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t
                       + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
                       + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)
                for k in (0, 1)))
    out.append(points[-1])
    return out


def track(d, points, half=170):
    """Kerbs, asphalt, edge lines, centre dashes along a centerline.

    Thick bands are stamped as overlapping discs: PIL wide polylines leave
    hairline gaps at segment joints that show the grass through the road.
    """
    line = smooth(points, samples=420)
    acc = [0.0]
    for i in range(1, len(line)):
        acc.append(acc[-1] + math.dist(line[i - 1], line[i]))

    def stamp(radius, color, dash=None):
        for (x, y), a in zip(line, acc):
            if dash and int(a // dash) % 2 == 1:
                continue
            d.ellipse([(x - radius) * SS, (y - radius) * SS,
                       (x + radius) * SS, (y + radius) * SS], fill=color)

    stamp(half + 18, "#f5f5f5")
    for side in (1, -1):
        for i in range(1, len(line)):
            if int(acc[i] // 46) % 2 == 1:
                continue
            quad = []
            for (x, y), j in ((line[i - 1], i - 1), (line[i], i)):
                k = min(j + 1, len(line) - 1)
                dx, dy = line[k][0] - line[max(j - 1, 0)][0], line[k][1] - line[max(j - 1, 0)][1]
                ln = math.hypot(dx, dy) or 1
                nx, ny = -dy / ln * side, dx / ln * side
                quad.append((x, y, nx, ny))
            pts = [((quad[0][0] + quad[0][2] * (half - 2)) * SS, (quad[0][1] + quad[0][3] * (half - 2)) * SS),
                   ((quad[1][0] + quad[1][2] * (half - 2)) * SS, (quad[1][1] + quad[1][3] * (half - 2)) * SS),
                   ((quad[1][0] + quad[1][2] * (half + 18)) * SS, (quad[1][1] + quad[1][3] * (half + 18)) * SS),
                   ((quad[0][0] + quad[0][2] * (half + 18)) * SS, (quad[0][1] + quad[0][3] * (half + 18)) * SS)]
            d.polygon(pts, fill="#e53935")
    stamp(half, "#4a4f5a")
    stamp(half - 13, "#565c68")
    for side in (1, -1):
        edge = []
        for i, (x, y) in enumerate(line):
            j = min(i + 1, len(line) - 1)
            dx, dy = line[j][0] - line[max(i - 1, 0)][0], line[j][1] - line[max(i - 1, 0)][1]
            ln = math.hypot(dx, dy) or 1
            edge.append(((x - dy / ln * side * (half - 9)) * SS,
                         (y + dx / ln * side * (half - 9)) * SS))
        d.line(edge, fill="#ffffff", width=int(6 * SS), joint="curve")
    for (x, y), a in zip(line, acc):
        if int(a // 38) % 2 == 0:
            d.ellipse([(x - 3) * SS, (y - 3) * SS, (x + 3) * SS, (y + 3) * SS], fill="#ffeb3b")
    return line


def checkered(d, cx, cy, angle_deg, half=170, sq=25):
    """Start/finish checker band across the track."""
    a = math.radians(angle_deg)
    ux, uy = math.cos(a), math.sin(a)      # along track
    nx, ny = -uy, ux                        # across track
    cols = int(half * 2 // sq)
    for r in range(2):
        for c in range(cols):
            along = -sq + r * sq
            across = -half + c * sq
            corners = []
            for da, dc in [(0, 0), (sq, 0), (sq, sq), (0, sq)]:
                corners.append(((cx + ux * (along + da) + nx * (across + dc)) * SS,
                                (cy + uy * (along + da) + ny * (across + dc)) * SS))
            d.polygon(corners, fill="#212121" if (r + c) % 2 else "#ffffff")


def star(d, cx, cy, r, fill="#ffeb3b", rot=-math.pi / 2):
    pts = []
    for i in range(10):
        rr = r if i % 2 == 0 else r * 0.45
        a = rot + i * math.pi / 5
        pts.append(((cx + math.cos(a) * rr) * SS, (cy + math.sin(a) * rr) * SS))
    d.polygon(pts, fill=fill)


def driver_head(d, cx, cy, s, racer):
    """Top-down driver head; s = scale (head radius ~15*s)."""
    name, kart, dark, hair, skin, kind = racer
    if kind == "unicorn":
        d.ellipse([(cx - 31 * s) * SS, (cy - 14 * s) * SS, (cx - 3 * s) * SS, (cy + 14 * s) * SS], fill=hair)
        d.ellipse([(cx - 37 * s) * SS, (cy + 1 * s) * SS, (cx - 15 * s) * SS, (cy + 15 * s) * SS], fill=hair)
        d.ellipse([(cx - 37 * s) * SS, (cy - 15 * s) * SS, (cx - 15 * s) * SS, (cy - 1 * s) * SS], fill=hair)
    if kind == "rabbit":
        for sg in (1, -1):
            d.ellipse([(cx - 34 * s) * SS, (cy + sg * 8 * s - 5.5 * s) * SS,
                       (cx - 4 * s) * SS, (cy + sg * 8 * s + 5.5 * s) * SS], fill=hair)
            d.ellipse([(cx - 28 * s) * SS, (cy + sg * 8 * s - 2.8 * s) * SS,
                       (cx - 10 * s) * SS, (cy + sg * 8 * s + 2.8 * s) * SS], fill="#f8bbd0")
    elif kind in ("cat", "bear"):
        r = 6 * s if kind == "cat" else 7.5 * s
        for sg in (1, -1):
            d.ellipse([(cx - 3 * s - r) * SS, (cy + sg * 12 * s - r) * SS,
                       (cx - 3 * s + r) * SS, (cy + sg * 12 * s + r) * SS], fill=hair)
    elif kind == "frog":
        for sg in (1, -1):
            d.ellipse([(cx + 2 * s) * SS, (cy + sg * 10 * s - 6 * s) * SS,
                       (cx + 14 * s) * SS, (cy + sg * 10 * s + 6 * s) * SS], fill="#ffffff")
            d.ellipse([(cx + 7 * s) * SS, (cy + sg * 10 * s - 3 * s) * SS,
                       (cx + 13 * s) * SS, (cy + sg * 10 * s + 3 * s) * SS], fill="#212121")
    d.ellipse([(cx - 14.5 * s) * SS, (cy - 14.5 * s) * SS,
               (cx + 14.5 * s) * SS, (cy + 14.5 * s) * SS], fill=skin)
    d.ellipse([(cx - 19 * s) * SS, (cy - 13.5 * s) * SS,
               (cx - 1 * s) * SS, (cy + 13.5 * s) * SS], fill=hair)
    if kind == "unicorn":
        d.polygon([((cx + 6 * s) * SS, (cy - 4 * s) * SS),
                   ((cx + 27 * s) * SS, cy * SS),
                   ((cx + 6 * s) * SS, (cy + 4 * s) * SS)], fill="#ffd54f", outline="#f9a825")
        star(d, cx - 2 * s, cy - 11 * s, 6 * s)
    eye = "#1565c0" if kind == "unicorn" else "#263238"
    for sg in (1, -1):
        d.ellipse([(cx + 4.4 * s) * SS, (cy + sg * 5.5 * s - 3.6 * s) * SS,
                   (cx + 11.6 * s) * SS, (cy + sg * 5.5 * s + 3.6 * s) * SS], fill="#ffffff")
        d.ellipse([(cx + 7.1 * s) * SS, (cy + sg * 5.5 * s - 2.1 * s) * SS,
                   (cx + 11.3 * s) * SS, (cy + sg * 5.5 * s + 2.1 * s) * SS], fill=eye)
        d.ellipse([(cx + 2.6 * s) * SS, (cy + sg * 10 * s - 3.4 * s) * SS,
                   (cx + 9.4 * s) * SS, (cy + sg * 10 * s + 3.4 * s) * SS], fill="#ff9ebb")


def podium_head(img, cx, cy, s, racer):
    """Front-facing driver head for the podium (horn/ears up, eyes to camera)."""
    layer = Image.new("RGBA", (int(160 * s * SS), int(160 * s * SS)), (0, 0, 0, 0))
    driver_head(ImageDraw.Draw(layer), 80 * s, 80 * s, s, racer)
    layer = layer.rotate(90, resample=Image.BICUBIC)
    img.paste(layer, (int((cx - 80 * s) * SS), int((cy - 80 * s) * SS)), layer)


def kart_layer(racer, s=1.6, boost=False, drift=False, star_aura=False):
    """One kart drawn facing +x on its own transparent layer."""
    name, color, dark, hair, skin, kind = racer
    size = int(340 * s)
    img = Image.new("RGBA", (size * SS, size * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx = cy = size / 2

    def P(x, y):
        return ((cx + x * s) * SS, (cy + y * s) * SS)

    def box(x, y, w, h, **kw):
        d.rounded_rectangle([P(x, y), P(x + w, y + h)], radius=int(8 * s * SS), **kw)

    # shadow
    d.ellipse([P(-38, -18), P(44, 30)], fill=(0, 0, 0, 70))
    if boost:
        for sg in (1, -1):
            d.polygon([P(-32, sg * 11 - 8), P(-108, sg * 11), P(-32, sg * 11 + 8)], fill="#ff8f00")
            d.polygon([P(-32, sg * 11 - 5), P(-82, sg * 11), P(-32, sg * 11 + 5)], fill="#ffd54f")
            d.polygon([P(-32, sg * 11 - 2.5), P(-56, sg * 11), P(-32, sg * 11 + 2.5)], fill="#fff9c4")
    if drift:
        for sg in (1, -1):
            star(d, cx - 30 * s, cy + sg * 24 * s, 9 * s, fill="#ea80fc")
    # wheels
    for (x, y) in [(24, -21), (24, 21), (-24, -22), (-24, 22)]:
        box(x - 11, y - 7, 22, 14, fill="#263238")
        d.ellipse([P(x - 5.5, y - 5.5), P(x + 5.5, y + 5.5)], fill="#eceff1")
        d.ellipse([P(x - 2.6, y - 2.6), P(x + 2.6, y + 2.6)], fill=dark)
    # body
    box(-34, -20, 72, 40, fill=color, outline=dark, width=int(3 * SS))
    d.ellipse([P(14, -15), P(46, 15)], fill=color, outline=dark, width=int(3 * SS))
    box(8, -6, 34, 12, fill="#ffffff")
    box(-16, -25, 34, 10, fill=dark)
    box(-16, 15, 34, 10, fill=dark)
    box(-24, -15, 26, 30, fill="#37474f")
    box(-42, -24, 10, 48, fill=dark)
    box(-42, -24, 10, 9, fill="#ffffff")
    box(-42, 15, 10, 9, fill="#ffffff")
    for sg in (1, -1):
        d.ellipse([P(-39.6, sg * 11 - 4.6), P(-30.4, sg * 11 + 4.6)], fill="#90a4ae")
    d.ellipse([P(3.5, -8.5), P(20.5, 8.5)], outline="#263238", width=int(4 * SS))
    # driver (drawn in layer coords)
    sub = Image.new("RGBA", img.size, (0, 0, 0, 0))
    driver_head(ImageDraw.Draw(sub), cx - 6 * s, cy, s, racer)
    img.alpha_composite(sub)
    d = ImageDraw.Draw(img)
    if star_aura:
        d.ellipse([P(-52, -38), P(52, 38)], outline="#ea80fc", width=int(5 * SS))
        for i in range(5):
            a = i * math.pi * 2 / 5 + 0.6
            star(d, cx + math.cos(a) * 52 * s, cy + math.sin(a) * 38 * s, 9 * s, fill="#fff59d")
    return img


def place_kart(img, racer, x, y, angle_deg, s=1.6, **kw):
    layer = kart_layer(racer, s, **kw)
    layer = layer.rotate(angle_deg, resample=Image.BICUBIC, expand=False)
    img.paste(layer, (int((x - layer.width / (2 * SS)) * SS),
                      int((y - layer.height / (2 * SS)) * SS)), layer)


def item_box(d, x, y, r=30):
    d.ellipse([(x - r) * SS, (y + r * 0.72) * SS, (x + r) * SS, (y + r * 1.05) * SS], fill="#3f9151")
    bands = ["#ff8a80", "#ffd180", "#a7ffeb", "#82b1ff"]
    for i, c in enumerate(bands):
        d.rounded_rectangle([(x - r + i * r / 2) * SS, (y - r) * SS,
                             (x + r) * SS, (y + r) * SS], radius=int(12 * SS), fill=c)
    d.rounded_rectangle([(x - r) * SS, (y - r) * SS, (x + r) * SS, (y + r) * SS],
                        radius=int(12 * SS), outline="#ffffff", width=int(4 * SS))
    big_text(d, "?", x, y + 2, 46)


def banana(d, x, y, s=1.0):
    d.ellipse([(x - 20 * s) * SS, (y - 4 * s) * SS, (x + 22 * s) * SS, (y + 14 * s) * SS], fill="#3f9151")
    for a in (-0.9, 0, 0.9):
        ex, ey = x + math.cos(a) * 15 * s, y + math.sin(a) * 15 * s
        d.line([(x * SS, y * SS), (ex * SS, ey * SS)], fill="#fdd835", width=int(11 * s * SS))
        d.ellipse([(ex - 6 * s) * SS, (ey - 6 * s) * SS, (ex + 6 * s) * SS, (ey + 6 * s) * SS], fill="#fdd835")
    d.ellipse([(x - 5 * s) * SS, (y - 5 * s) * SS, (x + 5 * s) * SS, (y + 5 * s) * SS], fill="#8d6e63")
    star(d, x + 16 * s, y - 16 * s, 8 * s, fill="#fff59d")


def big_text(d, text, x, y, size, fill="#ffffff", anchor="mm"):
    d.text((x * SS, y * SS), text, font=font(size), fill=fill, anchor=anchor,
           stroke_width=max(3, int(size / 7 * SS)), stroke_fill="#26143c")


def panel(d, x, y, w, h, fill=(30, 18, 64, 185)):
    overlay = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.rounded_rectangle([x * SS, y * SS, (x + w) * SS, (y + h) * SS],
                         radius=int(16 * SS), fill=fill, outline=(255, 255, 255, 220),
                         width=int(3 * SS))
    return overlay


def hud(img, lap_text, time_text, place_text, kmh, item=None, dots=None):
    d = ImageDraw.Draw(img)
    img.alpha_composite(panel(d, 18, 16, 196, 76)) if img.mode == "RGBA" else None
    d = ImageDraw.Draw(img)
    # lap panel
    d.rounded_rectangle([18 * SS, 16 * SS, 214 * SS, 92 * SS], radius=int(16 * SS),
                        fill="#24124d", outline="#ffffff", width=int(3 * SS))
    big_text(d, lap_text, 116, 44, 42)
    big_text(d, time_text, 116, 74, 19, fill="#b3e5fc")
    # standings dots
    d.rounded_rectangle([18 * SS, 102 * SS, 214 * SS, 142 * SS], radius=int(16 * SS),
                        fill="#24124d", outline="#ffffff", width=int(3 * SS))
    order = dots or list(range(8))
    for i, ri in enumerate(order):
        x = 42 + i * 22
        d.ellipse([(x - 9) * SS, 113 * SS, (x + 9) * SS, 131 * SS],
                  fill=RACERS[ri][1], outline="#ffffff" if ri == 0 else "#26143c",
                  width=int((3 if ri == 0 else 1.5) * SS))
    # position panel
    d.rounded_rectangle([(W - 214) * SS, 16 * SS, (W - 18) * SS, 108 * SS], radius=int(16 * SS),
                        fill="#24124d", outline="#ffffff", width=int(3 * SS))
    big_text(d, place_text, W - 116, 54, 58, fill="#ffd54f" if place_text.startswith("1") else "#ffffff")
    big_text(d, "/ 8", W - 116, 90, 19, fill="#cfd8dc")
    # minimap
    mx, my, mw, mh = W // 2 - 105, 16, 210, 148
    d.rounded_rectangle([mx * SS, my * SS, (mx + mw) * SS, (my + mh) * SS], radius=int(16 * SS),
                        fill="#18301f", outline="#ffffff", width=int(3 * SS))
    loop = [(0.18, 0.78), (0.42, 0.82), (0.66, 0.78), (0.84, 0.62), (0.88, 0.40),
            (0.76, 0.26), (0.84, 0.12), (0.64, 0.08), (0.48, 0.16), (0.40, 0.34),
            (0.28, 0.24), (0.18, 0.10), (0.08, 0.20), (0.06, 0.44), (0.16, 0.58), (0.10, 0.72)]
    pts = [((mx + 12 + px * (mw - 24)) * SS, (my + 12 + py * (mh - 24)) * SS) for px, py in loop]
    d.line(pts + [pts[0]], fill="#ffffff", width=int(7 * SS), joint="curve")
    d.line(pts + [pts[0]], fill="#546e7a", width=int(4 * SS), joint="curve")
    for i, ri in enumerate(order):
        px, py = loop[(i * 2 + 3) % len(loop)]
        x, y = mx + 12 + px * (mw - 24), my + 12 + py * (mh - 24)
        r = 7.5 if ri == 0 else 5.5
        d.ellipse([(x - r) * SS, (y - r) * SS, (x + r) * SS, (y + r) * SS],
                  fill=RACERS[ri][1], outline="#ffffff", width=int(2 * SS))
    # item slot
    d.rounded_rectangle([18 * SS, (H - 122) * SS, 122 * SS, (H - 18) * SS], radius=int(16 * SS),
                        fill="#4a148c" if item else "#24124d", outline="#ffffff", width=int(3 * SS))
    if item == "star":
        star(d, 70, H - 76, 34, fill="#ffeb3b")
        big_text(d, "STARLIGHT", 70, H - 32, 15, fill="#ffe082")
    else:
        big_text(d, "?", 70, H - 76, 52, fill="#9e9ec9")
        big_text(d, "E / click", 70, H - 32, 15, fill="#b0b0d8")
    # speedometer
    sx, sy = W - 112, H - 72
    d.rounded_rectangle([(sx - 92) * SS, (sy - 52) * SS, (sx + 92) * SS, (sy + 52) * SS],
                        radius=int(16 * SS), fill="#24124d", outline="#ffffff", width=int(3 * SS))
    ratio = min(1.0, kmh / 245)
    d.arc([(sx - 56) * SS, (sy - 30) * SS, (sx + 56) * SS, (sy + 82) * SS],
          start=171, end=369, fill="#5a5a7a", width=int(13 * SS))
    if ratio > 0.02:
        d.arc([(sx - 56) * SS, (sy - 30) * SS, (sx + 56) * SS, (sy + 82) * SS],
              start=171, end=171 + 198 * ratio,
              fill="#ff5252" if ratio > 0.82 else "#ffb300" if ratio > 0.55 else "#69f0ae",
              width=int(13 * SS))
    big_text(d, str(kmh), sx, sy - 12, 44)
    big_text(d, "km/h", sx, sy + 22, 17, fill="#cfd8dc")


def rainbow_arch(d, cx, cy, half=170, angle_deg=0):
    """Rainbow band across the track with banner + star pillars."""
    a = math.radians(angle_deg)
    ux, uy = math.cos(a), math.sin(a)
    nx, ny = -uy, ux
    bands = ["#ef5350", "#ffa726", "#ffee58", "#66bb6a", "#42a5f5", "#ab47bc"]
    for i, c in enumerate(bands):
        inset = i * 15
        wdt = 34 - inset * 0.4
        ext = half + 46 - inset
        corners = [((cx + ux * da + nx * dc) * SS, (cy + uy * da + ny * dc) * SS)
                   for da, dc in [(-wdt, -ext), (wdt, -ext), (wdt, ext), (-wdt, ext)]]
        d.polygon(corners, fill=c)
    # banner
    corners = [((cx + ux * da + nx * dc) * SS, (cy + uy * da + ny * dc) * SS)
               for da, dc in [(-46, -190), (46, -190), (46, 190), (-46, 190)]]
    d.polygon(corners, fill="#ffffff", outline="#e91e63", width=int(6 * SS))
    # banner lettering, reading bottom-to-top across the track
    return_banner = (cx, cy, angle_deg)
    for sg in (1, -1):
        px, py = cx + nx * sg * (half + 40), cy + ny * sg * (half + 40)
        d.ellipse([(px - 40) * SS, (py - 40) * SS, (px + 40) * SS, (py + 40) * SS], fill="#ffffff")
        star(d, px, py, 26, fill="#ffca28")


def arch_text(img, cx, cy):
    layer = Image.new("RGBA", (430 * SS, 68 * SS), (0, 0, 0, 0))
    big_text(ImageDraw.Draw(layer), "UNICORN KART GP", 215, 34, 37, fill="#c2185b")
    layer = layer.rotate(90, resample=Image.BICUBIC, expand=True)
    img.paste(layer, (int((cx - layer.width / (2 * SS)) * SS),
                      int((cy - layer.height / (2 * SS)) * SS)), layer)


def confetti(d, n=140, region=(0, 0, W, H)):
    for _ in range(n):
        x = random.uniform(region[0], region[2])
        y = random.uniform(region[1], region[3])
        c = random.choice(CONFETTI)
        if random.random() < 0.3:
            star(d, x, y, random.uniform(6, 13), fill=c, rot=random.uniform(0, 3))
        else:
            w, h = random.uniform(9, 18), random.uniform(5, 9)
            a = random.uniform(0, math.pi)
            pts = []
            for da, db in [(-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2)]:
                pts.append(((x + da * math.cos(a) - db * math.sin(a)) * SS,
                            (y + da * math.sin(a) + db * math.cos(a)) * SS))
            d.polygon(pts, fill=c)


def grandstand(d, x, y, w=460):
    for i in range(11):
        d.rectangle([(x + i * w / 11) * SS, y * SS, (x + (i + 1) * w / 11) * SS, (y + 34) * SS],
                    fill="#ffffff" if i % 2 else "#e91e63")
    crowd = ["#ff5fa2", "#29b6f6", "#ffee58", "#66bb6a", "#ab47bc", "#ff7043", "#ffffff"]
    for row in range(4):
        d.rectangle([x * SS, (y + 34 + row * 24) * SS, (x + w) * SS, (y + 58 + row * 24) * SS],
                    fill=["#eceff1", "#cfd8dc", "#b0bec5", "#90a4ae"][row])
        for i in range(46):
            cx = x + 12 + i * (w - 24) / 45 + random.uniform(-3, 3)
            cy = y + 46 + row * 24 + random.uniform(-3, 3)
            d.ellipse([(cx - 5) * SS, (cy - 5) * SS, (cx + 5) * SS, (cy + 5) * SS],
                      fill=random.choice(crowd))


# ---------------------------------------------------------------------------
# Scene 1: the start grid under the rainbow arch, GO! just flashed.
# ---------------------------------------------------------------------------

def shot_start():
    img = canvas().convert("RGBA")
    d = ImageDraw.Draw(img)
    grass(d, trees=[(90, 640, 52), (190, 715, 40), (1140, 690, 56), (1210, 600, 38),
                    (60, 300, 34)], pond=(1120, 120, 130, 62))
    grandstand(d, 400, 118)
    track(d, [(-60, 470), (300, 445), (640, 452), (980, 430), (1340, 405)], half=165)
    checkered(d, 972, 433, -3, half=165)
    # grid slots
    for slot in range(8):
        gx = 812 - (slot // 2) * 168
        gy = 436 + (-82 if slot % 2 == 0 else 82)
        d.rounded_rectangle([(gx - 62) * SS, (gy - 44) * SS, (gx + 62) * SS, (gy + 44) * SS],
                            radius=int(8 * SS), outline="#ffffff", width=int(5 * SS))
    # item boxes waiting down the straight
    for bx, by in [(1120, 350), (1120, 432), (1120, 514)]:
        item_box(d, bx, by, 28)
    slots = [3, 0, 1, 2, 4, 5, 6, 7]
    for i, racer in enumerate(RACERS):
        slot = slots[i]
        gx = 812 - (slot // 2) * 168
        gy = 436 + (-82 if slot % 2 == 0 else 82)
        place_kart(img, racer, gx, gy, 3, s=1.55, boost=(i == 0))
    d = ImageDraw.Draw(img)
    rainbow_arch(d, 905, 436, half=165, angle_deg=-3)
    arch_text(img, 905, 436)
    d = ImageDraw.Draw(img)
    # YOU marker over the player (slot 3)
    px, py = 812 - 168, 436 + 82
    d.polygon([((px - 13) * SS, (py - 72) * SS), ((px + 13) * SS, (py - 72) * SS),
               (px * SS, (py - 50) * SS)], fill="#e91e63")
    big_text(d, "YOU", px, py - 90, 26, fill="#ffe082")
    # traffic lights + GO!
    for i in range(3):
        cx = W // 2 - 92 + i * 92
        d.ellipse([(cx - 34) * SS, 176 * SS, (cx + 34) * SS, 244 * SS],
                  fill="#00e676", outline="#26143c", width=int(5 * SS))
    big_text(d, "GO!", W // 2, 300, 92, fill="#69f0ae")
    hud(img, "LAP 1/3", "0:00.00", "4th", 0, dots=[1, 2, 3, 0, 4, 5, 6, 7])
    finish(img.convert("RGB"), "1-start.png")


# ---------------------------------------------------------------------------
# Scene 2: mid-race drift boost, lap 2, fighting for 2nd.
# ---------------------------------------------------------------------------

def shot_play():
    img = canvas().convert("RGBA")
    d = ImageDraw.Draw(img)
    grass(d, trees=[(110, 120, 48), (230, 60, 36), (1180, 130, 52), (1090, 60, 34),
                    (90, 700, 44), (1210, 720, 50)], pond=(128, 345, 82, 128))
    track(d, [(-80, 720), (260, 600), (520, 470), (760, 330), (1020, 300), (1360, 380)], half=175)
    # dirt shortcut hint top-left of the bend
    d.polygon([(x * SS, y * SS) for x, y in
               [(290, 345), (555, 375), (645, 220), (470, 140), (315, 180)]], fill="#c49a63")
    for _ in range(60):
        x, y = random.uniform(340, 630), random.uniform(140, 295)
        d.ellipse([(x - 5) * SS, (y - 5) * SS, (x + 5) * SS, (y + 5) * SS],
                  fill=random.choice(["#b3895a", "#d3ab74"]))
    d.rounded_rectangle([286 * SS, 100 * SS, 478 * SS, 152 * SS], radius=int(10 * SS),
                        fill="#ffca28", outline="#5d4037", width=int(5 * SS))
    big_text(d, "SHORTCUT >", 382, 127, 30, fill="#4e342e")
    # item box row across the road ahead
    for bx, by in [(880, 215), (905, 300), (930, 385)]:
        item_box(d, bx, by, 30)
    banana(d, 806, 428, 1.9)
    # rivals: leader ahead top-right, two chasing behind
    place_kart(img, RACERS[1], 1062, 352, -8, s=1.7, boost=True)
    place_kart(img, RACERS[2], 330, 615, 38, s=1.75)
    place_kart(img, RACERS[4], 205, 700, 42, s=1.6)
    # drift smoke behind the player
    d = ImageDraw.Draw(img)
    for i in range(11):
        x = 470 - i * 17 + random.uniform(-9, 9)
        y = 520 + i * 8 + random.uniform(-12, 12)
        r = 13 + i * 2.2
        d.ellipse([(x - r) * SS, (y - r * 0.75) * SS, (x + r) * SS, (y + r * 0.75) * SS],
                  fill="#f2f2f2" if i % 2 else "#dcdcdc")
    # player: big, centre, drifting with boost flames + star aura
    place_kart(img, RACERS[0], 620, 440, 18, s=2.35, boost=True, drift=True, star_aura=True)
    d = ImageDraw.Draw(img)
    d.polygon([(606 * SS, 318 * SS), (634 * SS, 318 * SS), (620 * SS, 344 * SS)], fill="#e91e63")
    big_text(d, "YOU", 620, 296, 28, fill="#ffe082")
    big_text(d, "DRIFT BOOST!", 620, 640, 44, fill="#ea80fc")
    hud(img, "LAP 2/3", "1:14.32", "2nd", 212, item="star", dots=[1, 0, 2, 4, 3, 5, 6, 7])
    finish(img.convert("RGB"), "2-play.png")


# ---------------------------------------------------------------------------
# Scene 3: crossing the line first — confetti, podium, results.
# ---------------------------------------------------------------------------

def shot_end():
    img = canvas().convert("RGBA")
    d = ImageDraw.Draw(img)
    grass(d, trees=[(80, 130, 46), (1190, 120, 52), (110, 430, 38), (1180, 450, 42)])
    track(d, [(-60, 330), (340, 300), (700, 315), (1040, 290), (1340, 270)], half=150)
    checkered(d, 812, 306, -2, half=150)
    # rivals trailing behind the line
    place_kart(img, RACERS[1], 470, 250, 2, s=1.5, boost=True)
    place_kart(img, RACERS[2], 430, 385, 2, s=1.5)
    place_kart(img, RACERS[3], 255, 300, 2, s=1.4)
    # player crossing first, big and centre-right
    place_kart(img, RACERS[0], 880, 308, 2, s=2.1, boost=True)
    d = ImageDraw.Draw(img)
    rainbow_arch(d, 745, 308, half=150, angle_deg=-2)
    arch_text(img, 745, 308)
    d = ImageDraw.Draw(img)
    confetti(d, 170)
    # headline banner
    d.rounded_rectangle([290 * SS, 22 * SS, 990 * SS, 152 * SS], radius=int(28 * SS),
                        fill="#24124d", outline="#ffd54f", width=int(6 * SS))
    star(d, 368, 76, 34, fill="#ffd54f")
    star(d, 912, 76, 34, fill="#ffd54f")
    big_text(d, "1st PLACE!", W // 2, 74, 76, fill="#ffd54f")
    big_text(d, "Race time 2:48.45  ·  Best lap 0:54.20", W // 2, 128, 25, fill="#b3e5fc")
    # podium
    base = 742
    steps = [(1, W // 2 - 200, 104, "#cfd8dc"), (0, W // 2, 148, "#ffd54f"), (2, W // 2 + 200, 76, "#ffab91")]
    for rank, x, hgt, color in steps:
        d.rounded_rectangle([(x - 88) * SS, (base - hgt) * SS, (x + 88) * SS, base * SS],
                            radius=int(10 * SS), fill=color, outline="#26143c", width=int(4 * SS))
        big_text(d, str(rank + 1), x, base - hgt / 2, 58, fill="#5a4a2a")
        podium_head(img, x, base - hgt - 48, 2.1, RACERS[rank])
        d = ImageDraw.Draw(img)
        big_text(d, RACERS[rank][0], x, base - hgt - 104, 30,
                 fill="#ffd54f" if rank == 0 else "#ffffff")
    # race again button
    d.rounded_rectangle([(W // 2 - 170) * SS, (H - 52) * SS, (W // 2 + 170) * SS, (H - 6) * SS],
                        radius=int(23 * SS), fill="#e91e63", outline="#ffffff", width=int(4 * SS))
    big_text(d, "RACE AGAIN", W // 2, H - 29, 30)
    finish(img.convert("RGB"), "3-end.png")


if __name__ == "__main__":
    shot_start()
    shot_play()
    shot_end()
