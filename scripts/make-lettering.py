"""Turn words into single-stroke handwriting paths the site can draw in order.

Needs: pip install hershey-fonts
Run:   npm run lettering
"""
import json
from pathlib import Path
from HersheyFonts import HersheyFonts

WORDS = {"create": "Create.", "communicate": "Communicate.", "signoff": "Byte Vault"}
OUT = Path(__file__).resolve().parent.parent / "src/content/lettering.json"


def smooth(points):
    """Catmull-Rom through the plotted points, written as cubic beziers."""
    d = f"M{points[0][0]:.1f} {points[0][1]:.1f}"
    for i in range(len(points) - 1):
        p0 = points[max(i - 1, 0)]
        p1, p2 = points[i], points[i + 1]
        p3 = points[min(i + 2, len(points) - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f"C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]:.1f} {p2[1]:.1f}"
    return d


font = HersheyFonts()
font.load_default_font("scripts")
result = {}
for key, text in WORDS.items():
    strokes = [[(x * 4, y * 4) for x, y in s] for s in font.strokes_for_text(text)]
    strokes = [s for s in strokes if len(s) > 1]
    if " " in text:  # the font's word space is too wide for a logo-size line
        edges = sorted((min(x for x, _ in s), max(x for x, _ in s)) for s in strokes)
        reach, gap, start = edges[0][1], 0.0, 0.0
        for left, right in edges[1:]:
            if left - reach > gap:
                gap, start = left - reach, left
            reach = max(reach, right)
        strokes = [[(x - gap * 0.6 if s[0][0] >= start - 0.01 else x, y) for x, y in s] for s in strokes]
    xs = [x for s in strokes for x, _ in s]
    ys = [y for s in strokes for _, y in s]
    x0, y0 = min(xs), min(ys)
    strokes = [[(x - x0, y - y0) for x, y in s] for s in strokes]
    lengths = [
        sum(((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5 for a, b in zip(s, s[1:]))
        for s in strokes
    ]
    total, at, out = sum(lengths), 0.0, []
    for s, n in zip(strokes, lengths):
        out.append({"d": smooth(s), "from": round(at / total, 4), "to": round((at + n) / total, 4)})
        at += n
    result[key] = {
        "text": text,
        "width": round(max(xs) - x0, 1),
        "height": round(max(ys) - y0, 1),
        "strokes": out,
    }
OUT.write_text(json.dumps(result, separators=(",", ":")) + "\n")
print({k: (v["width"], v["height"], len(v["strokes"])) for k, v in result.items()})
