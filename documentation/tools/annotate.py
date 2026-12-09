#!/usr/bin/env python3
"""Draws numbered callouts on real screenshots (the original file is never changed).

Usage: python3 annotate.py spec.json
spec.json = [{"src": "...png", "dst": "...png", "scale": 1, "markers": [{"x":..,"y":..,"w":..,"h":..}, ...]}, ...]
Marker boxes are in CSS pixels of the captured page; `scale` is the device pixel ratio of the image.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RED = (225, 29, 72)
FONT_PATHS = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"]


def font(size):
    for p in FONT_PATHS:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def annotate(item):
    im = Image.open(item["src"]).convert("RGB")
    s = item.get("scale", 1)
    overlay = Image.new("RGBA", im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    r = int(14 * max(1, s * 0.75))
    f = font(int(r * 1.2))
    for i, m in enumerate(item["markers"], 1):
        x, y, w, h = (m["x"] * s, m["y"] * s, m["w"] * s, m["h"] * s)
        x2, y2 = min(x + w, im.width - 2), min(y + h, im.height - 2)
        d.rectangle([x, y, x2, y2], outline=RED + (255,), width=max(2, int(2 * s)))
        # number badge on the top-right corner of the box (start side of an RTL page), kept inside the image
        cx = min(max(x2, r + 2), im.width - r - 2)
        cy = min(max(y, r + 2), im.height - r - 2)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=RED + (255,), outline=(255, 255, 255, 255), width=max(2, int(2 * s)))
        t = str(i)
        bb = d.textbbox((0, 0), t, font=f)
        d.text((cx - (bb[2] - bb[0]) / 2 - bb[0], cy - (bb[3] - bb[1]) / 2 - bb[1]), t, fill=(255, 255, 255, 255), font=f)
    out = Image.alpha_composite(im.convert("RGBA"), overlay).convert("RGB")
    Path(item["dst"]).parent.mkdir(parents=True, exist_ok=True)
    out.quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(item["dst"], optimize=True)


if __name__ == "__main__":
    for it in json.load(open(sys.argv[1], encoding="utf-8")):
        annotate(it)
    print("annotated", len(json.load(open(sys.argv[1], encoding="utf-8"))))
