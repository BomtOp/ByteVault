"""Draw the stand-in frames used until real event photographs arrive.

These are generated pictures, not photographs. Needs: pip install pillow numpy
Run: npm run samples
"""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

W, H = 1600, 1000
OUT = Path(__file__).resolve().parent.parent / "public/samples"
NIGHT = (13, 11, 18)


def gradient(top, bottom, power=1.0):
    t = (np.linspace(0, 1, H) ** power)[:, None, None]
    a = np.array(top) * (1 - t) + np.array(bottom) * t
    return Image.fromarray(np.broadcast_to(a, (H, W, 3)).astype("uint8"))


def light(base, draw_fn, blur):
    """Add soft light, blurred at quarter size."""
    small = Image.new("RGB", (W // 4, H // 4))
    draw_fn(ImageDraw.Draw(small), 0.25)
    small = small.filter(ImageFilter.GaussianBlur(blur / 4)).resize((W, H), Image.BICUBIC)
    return ImageChops.screen(base, small)


def beam(base, x, y, angle, spread, colour, length=1500, blur=14):
    def go(d, s):
        pts = [(x * s, y * s)]
        for a in (angle - spread, angle + spread):
            pts.append(((x + math.sin(a) * length) * s, (y + math.cos(a) * length) * s))
        d.polygon(pts, fill=colour)
    return light(base, go, blur)


def glow(base, x, y, r, colour, blur=60):
    return light(base, lambda d, s: d.ellipse([(x - r) * s, (y - r) * s, (x + r) * s, (y + r) * s], fill=colour), blur)


def bokeh(base, rng, n, colours, y0, y1, rmin=10, rmax=46):
    layer = Image.new("RGB", (W, H))
    for _ in range(n):
        dot = layer
        d = ImageDraw.Draw(dot)
        r = rng.uniform(rmin, rmax)
        x, y = rng.uniform(0, W), rng.uniform(y0, y1)
        k = rng.uniform(0.25, 0.8)
        c = tuple(int(v * k) for v in rng.choice(colours))
        d.ellipse([x - r, y - r, x + r, y + r], fill=c, outline=tuple(min(255, int(v * 1.35)) for v in c), width=2)
    return ImageChops.screen(base, layer.filter(ImageFilter.GaussianBlur(2.2)))


def figure(d, x, y, s, rng, fill, pose):
    """A plain standing silhouette, feet at y, s is the height."""
    head = s * 0.075
    d.ellipse([x - head, y - s, x + head, y - s + head * 2.3], fill=fill)
    d.rounded_rectangle([x - s * 0.12, y - s * 0.83, x + s * 0.12, y - s * 0.42], s * 0.06, fill=fill)
    w = max(2, int(s * 0.062))
    for side in (-1, 1):
        d.line([(x + side * s * 0.055, y - s * 0.46), (x + side * s * (0.07 + 0.05 * pose), y)], fill=fill, width=int(w * 1.35))
        sh = (x + side * s * 0.1, y - s * 0.79)
        if pose > 0.6 or (pose > 0.3 and side > 0):
            el = (x + side * s * 0.2, y - s * 0.9)
            ha = (x + side * s * rng.uniform(0.12, 0.26), y - s * 1.14)
        else:
            el = (x + side * s * 0.17, y - s * 0.62)
            ha = (x + side * s * 0.1, y - s * 0.52)
        d.line([sh, el, ha], fill=fill, width=w, joint="curve")
        d.ellipse([ha[0] - w * 0.6, ha[1] - w * 0.6, ha[0] + w * 0.6, ha[1] + w * 0.6], fill=fill)


def crowd(im, rng, y, size, fill, raise_p=0.4, step=0.62):
    d = ImageDraw.Draw(im)
    x = -size
    while x < W + size:
        s = size * rng.uniform(0.85, 1.15)
        top = y + rng.uniform(-0.16, 0.16) * size
        d.ellipse([x - s * 0.24, top, x + s * 0.24, top + s * 0.6], fill=fill)
        d.rounded_rectangle([x - s * 0.5, top + s * 0.56, x + s * 0.5, H + 50], s * 0.3, fill=fill)
        if rng.random() < raise_p:
            side = rng.choice((-1, 1))
            hx, hy = x + side * s * rng.uniform(0.35, 0.6), top - s * rng.uniform(0.4, 0.95)
            d.line([(x + side * s * 0.42, top + s * 0.85), (x + side * s * 0.56, top + s * 0.25), (hx, hy)], fill=fill, width=int(s * 0.16), joint="curve")
            d.ellipse([hx - s * 0.12, hy - s * 0.16, hx + s * 0.12, hy + s * 0.1], fill=fill)
        x += size * step * rng.uniform(0.8, 1.25)


def finish(im, seed, name):
    noise = np.random.default_rng(seed).normal(0, 1, (H, W, 1))
    a = np.asarray(im).astype("int16") + (noise * 7).astype("int16")
    yy, xx = np.ogrid[:H, :W]
    v = 1 - 0.42 * (((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2) / 2
    im = Image.fromarray(np.clip(a * v[..., None], 0, 255).astype("uint8"))
    im.save(OUT / f"{name}.webp", quality=55, method=6)
    im.resize((640, 400), Image.LANCZOS).save(OUT / f"{name}-s.webp", quality=74, method=4)


GOLD, RED, CREAM, PLUM, TEAL = (247, 172, 44), (214, 34, 36), (255, 226, 180), (120, 60, 200), (40, 130, 150)
dim = lambda c, k: tuple(int(v * k) for v in c)


def stage(seed, a, b, performers, name, top=(30, 12, 26)):
    rng = random.Random(seed)
    im = gradient(top, (70, 26, 22))
    for i in range(7):
        x = 120 + i * 230
        im = beam(im, x, -60, (800 - x) / 1500 + rng.uniform(-0.25, 0.25), 0.07, dim(a if i % 2 else b, 0.55))
    im = glow(im, 800, 700, 420, dim(a, 0.75), 160)
    d = ImageDraw.Draw(im)
    for i in range(7):
        x = 120 + i * 230
        d.ellipse([x - 16, 14, x + 16, 46], fill=CREAM)
    d.rectangle([0, 716, W, H], fill=(16, 9, 13))
    d.rectangle([0, 712, W, 718], fill=dim(a, 0.8))
    for x, s, p in performers:
        figure(d, x, 718, s, rng, (12, 7, 11), p)
    im = glow(im, 800, 730, 500, dim(a, 0.16), 90)
    crowd(im, rng, 850, 120, (7, 5, 9), 0.55)
    finish(im, seed, name)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    stage(1, GOLD, RED, [(800, 330, 0.9)], "01")
    stage(2, PLUM, TEAL, [(520, 270, 0.4), (800, 300, 0.8), (1080, 270, 0.4)], "02", (12, 14, 34))

    rng = random.Random(3)  # hands against a light wall
    im = glow(gradient((120, 44, 16), (240, 150, 40), 0.8), 800, 420, 360, CREAM, 170)
    crowd(im, rng, 640, 210, (120, 50, 14), 0.8); crowd(im, rng, 790, 270, (18, 9, 10), 0.75)
    finish(im, 3, "03")

    rng = random.Random(4)  # string lights at dusk
    im = bokeh(gradient((16, 20, 48), (120, 62, 70)), rng, 60, [GOLD, CREAM, RED], 80, 620)
    d = ImageDraw.Draw(im)
    for x, s, p in [(420, 420, 0.1), (560, 400, 0.4), (1080, 430, 0.1)]:
        figure(d, x, 960, s, rng, (12, 10, 18), p)
    d.rectangle([0, 950, W, H], fill=(10, 9, 14)); finish(im, 4, "04")

    rng = random.Random(5)  # floodlit ground
    im = gradient((8, 16, 28), (26, 66, 62))
    for x in (180, 1420):
        im = beam(im, x, 90, (800 - x) / 1000, 0.34, (70, 96, 96), 1500, 40); im = glow(im, x, 90, 60, CREAM, 40)
    d = ImageDraw.Draw(im); d.polygon([(0, 640), (W, 640), (W, H), (0, H)], fill=(20, 58, 48))
    for k in range(-6, 9):
        d.line([(800 + k * 60, 640), (800 + k * 420, H)], fill=(34, 82, 68), width=5)
    for x, y, s, p in [(470, 830, 330, 0.7), (760, 760, 240, 0.9), (1130, 860, 360, 0.4)]:
        figure(d, x, y, s, rng, (6, 12, 14), p)
    d.ellipse([862, 402, 902, 442], fill=CREAM); finish(im, 5, "05")

    rng = random.Random(6)  # window light in a corridor
    im = gradient((26, 20, 24), (44, 32, 30))
    for i in range(4):
        x = 160 + i * 370
        im = light(im, lambda d, s, x=x: d.polygon([(x * s, 120 * s), ((x + 210) * s, 120 * s), ((x + 210) * s, 600 * s), (x * s, 600 * s)], fill=(250, 190, 110)), 5)
        im = light(im, lambda d, s, x=x: d.polygon([(x * s, 760 * s), ((x + 210) * s, 760 * s), ((x + 420) * s, H * s), ((x + 130) * s, H * s)], fill=(130, 84, 40)), 16)
        ImageDraw.Draw(im).line([(x + 105, 118), (x + 105, 602)], fill=(40, 28, 26), width=9)
    d = ImageDraw.Draw(im); figure(d, 1010, 900, 560, rng, (12, 9, 12), 0.1); figure(d, 1190, 890, 520, rng, (12, 9, 12), 0.1)
    finish(im, 6, "06")

    stage(7, RED, GOLD, [(430, 280, 0.9), (640, 300, 0.9), (960, 300, 0.9), (1170, 280, 0.9)], "07", (34, 8, 14))

    rng = random.Random(8)  # screen glow in a lab
    im = gradient((8, 12, 22), (14, 22, 34)); d = ImageDraw.Draw(im)
    for r, (y, s) in enumerate([(430, 0.7), (610, 1.0)]):
        for i in range(6):
            x = 60 + i * 280 - r * 60
            im = glow(im, x + 90 * s, y, 90 * s, (30, 110, 130), 50); d = ImageDraw.Draw(im)
            d.rounded_rectangle([x, y - 60 * s, x + 190 * s, y + 60 * s], 8, fill=(120, 205, 210) if (i + r) % 3 else GOLD)
    crowd(im, rng, 700, 170, (6, 8, 14), 0.0, 1.5); finish(im, 8, "08")

    rng = random.Random(9)  # low sun over the quad
    im = glow(glow(gradient((94, 40, 66), (250, 150, 70), 0.9), 1100, 560, 190, (255, 220, 150), 24), 1100, 560, 420, (150, 80, 40), 150)
    d = ImageDraw.Draw(im); d.polygon([(0, 700), (0, 430), (380, 430), (380, 520), (640, 520), (640, 700)], fill=(56, 24, 42))
    for r in range(3):
        for c in range(8): d.rectangle([40 + c * 74, 462 + r * 78, 72 + c * 74, 506 + r * 78], fill=(240, 160, 84) if (r * c) % 3 == 1 and c < 5 else (74, 34, 52))
    d.rectangle([0, 700, W, H], fill=(30, 14, 26))
    for x, s, p in [(760, 230, 0.9), (870, 240, 0.4), (1000, 230, 0.9), (1240, 250, 0.7)]:
        figure(d, x, 880, s, rng, (14, 8, 16), p)
    finish(im, 9, "09")

    rng = random.Random(10)  # one figure in a spotlight
    im = beam(gradient((10, 8, 14), (24, 16, 24)), 800, -200, 0, 0.17, (210, 180, 130), 1300, 26)
    im = light(im, lambda d, s: d.ellipse([500 * s, 800 * s, 1100 * s, 920 * s], fill=(220, 180, 120)), 14)
    figure(ImageDraw.Draw(im), 800, 860, 520, rng, (16, 10, 14), 0.9); finish(im, 10, "10")


main()
