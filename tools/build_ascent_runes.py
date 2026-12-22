"""Generate Vórago's ground inscriptions and rising flame sprites with Pillow."""
from math import cos, sin, tau
from pathlib import Path
from PIL import Image, ImageDraw

out = Path(__file__).resolve().parents[1] / "RP/textures/particle"
gold, pale, red = "#ffad38", "#fff6ba", "#ff4930"


def circle(draw, radius, color, width=1):
    draw.ellipse((64-radius, 64-radius, 64+radius, 64+radius), outline=color, width=width)


def glyphs(draw, radius, count):
    for i in range(count):
        angle = tau*i/count
        def point(x, y):
            return (round(64+(radius+y)*cos(angle)-x*sin(angle)),
                    round(64+(radius+y)*sin(angle)+x*cos(angle)))
        strokes = [[(-4, 0), (0, 6), (4, 0), (0, -6), (-4, 0)],
                   [(-4, 4), (0, -5), (4, 4), (0, 1), (0, 6)],
                   [(-4, -4), (4, 0), (-4, 4), (0, 0), (-4, -4)]]
        draw.line([point(*p) for p in strokes[i % 3]], pale if i % 2 else gold, 2)


for name in ("rune", "crown", "brand"):
    image = Image.new("RGBA", (128, 128))
    d = ImageDraw.Draw(image)
    if name == "crown":
        for r in (26, 29, 60, 63):
            circle(d, r, red if r in (29, 60) else gold, 2)
        glyphs(d, 44, 18)
        for i in range(18):
            a = tau*(i+.5)/18
            d.line([(64+r*cos(a), 64+r*sin(a)) for r in (31, 57)], red, 2)
    elif name == "rune":
        for r in (39, 43, 60, 63):
            circle(d, r, gold if r % 2 else red, 2)
        glyphs(d, 51, 16)
        for r in (35, 25):
            d.line([(64+r*cos(i*tau/4), 64+r*sin(i*tau/4)) for i in range(5)], gold, 3)
        d.polygon([(64, 42), (69, 64), (64, 86), (59, 64)], pale)
    else:
        d.line([(4, 64), (64, 4), (124, 64), (64, 124), (4, 64)], red, 10)
        d.line([(35, 46), (64, 87), (93, 46)], pale, 12)
    image.save(out / f"vorago_{name}.png")

# Stagger the tongues around a white-hot core so adjacent sprites overlap at the base.
image = Image.new("RGBA", (16, 32))
d = ImageDraw.Draw(image)
d.polygon([(0,31),(0,17),(4,21),(3,9),(7,14),(10,0),(12,12),(10,19),(15,10),(15,31)], "#da265b")
d.polygon([(0,31),(3,21),(5,24),(8,10),(11,24),(14,18),(15,31)], "#ff7626")
d.polygon([(2,31),(6,25),(8,19),(10,28),(13,24),(14,31)], "#ffdc55")
d.polygon([(4,31),(8,25),(11,31)], pale)
image.save(out / "vorago_fire.png")
