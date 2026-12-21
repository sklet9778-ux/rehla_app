#!/usr/bin/env python3
"""توليد أيقونات PNG لتطبيق رِحْلَة: قبة ذهبية وقوس وهلال على أخضر عميق (بلا وجوه)."""
from PIL import Image, ImageDraw
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "icons")
os.makedirs(OUT, exist_ok=True)

GREEN_DARK = (10, 61, 44)
GREEN = (16, 92, 64)
GOLD = (212, 175, 55)
GOLD_LIGHT = (240, 214, 130)
IVORY = (250, 246, 235)
BEIGE = (232, 220, 195)


def draw_icon(size, maskable=False):
    s = size
    img = Image.new("RGB", (s, s), GREEN_DARK)
    d = ImageDraw.Draw(img, "RGBA")
    for y in range(s):  # تدرج عمودي
        t = y / s
        c = tuple(int(GREEN_DARK[i] + (GREEN[i] - GREEN_DARK[i]) * t) for i in range(3))
        d.line([(0, y), (s, y)], fill=c)

    # إحداثيات تصميم 512×512 تُقاس داخل هامش (أكبر للـmaskable)
    pad = s * (0.19 if maskable else 0.06)
    k = (s - 2 * pad) / 512.0
    X = lambda v: pad + v * k
    Y = lambda v: pad + v * k
    box = lambda x0, y0, x1, y1: [X(x0), Y(y0), X(x1), Y(y1)]

    for (x, y, r) in [(112, 102, 6), (400, 82, 7), (338, 154, 5),
                      (154, 174, 5), (436, 196, 5), (76, 226, 5)]:
        d.ellipse(box(x - r, y - r, x + r, y + r), fill=GOLD_LIGHT)
    # هلال بقناع شفاف حتى لا تظهر دائرة القص
    mask = Image.new("L", (s, s), 0)
    md = ImageDraw.Draw(mask)
    md.ellipse(box(226, 44, 292, 110), fill=255)
    md.ellipse(box(244, 36, 310, 102), fill=0)
    img.paste(Image.new("RGB", (s, s), GOLD), (0, 0), mask)
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle(box(252, 104, 260, 140), fill=GOLD)
    # قبة
    d.pieslice(box(160, 140, 352, 332), start=180, end=360, fill=GOLD)
    d.polygon([(X(232), Y(150)), (X(280), Y(150)), (X(256), Y(120))], fill=GOLD)
    d.rectangle(box(146, 230, 366, 248), fill=GOLD_LIGHT)
    # مبنى وباب مقوس ونافذتان
    d.rectangle(box(160, 248, 352, 446), fill=IVORY)
    d.pieslice(box(222, 292, 290, 360), start=180, end=360, fill=GREEN)
    d.rectangle(box(222, 326, 290, 446), fill=GREEN)
    for x0 in (180, 300):
        d.pieslice(box(x0, 314, x0 + 32, 346), start=180, end=360, fill=BEIGE)
        d.rectangle(box(x0, 330, x0 + 32, 424), fill=BEIGE)
    d.rectangle(box(116, 446, 396, 458), fill=GOLD)
    return img


for name, size, maskable in [
    ("icon-192.png", 192, False),
    ("icon-512.png", 512, False),
    ("icon-maskable-512.png", 512, True),
    ("apple-touch-icon.png", 180, False),
]:
    draw_icon(size, maskable).save(os.path.join(OUT, name))
    print(name, size)
