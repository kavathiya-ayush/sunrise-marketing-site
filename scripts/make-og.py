"""Link-preview images (1200 x 630) for every page, in public/og/.

These are what WhatsApp, LinkedIn, Facebook and X show when someone shares a page. Each one is the
page's own line in Archivo (the site's font) on the mill-dark background, with a photo or the product
cut-out on the right. src/data/seo.ts points each page at its image.

    python scripts/make-og.py

Needs Pillow and fontTools with brotli (to read the site's woff2 font): pip install pillow fonttools brotli
Rerun after changing a product's name or range, a page's headline, or a photo.
"""
from __future__ import annotations

import io
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / 'public'
OUT = PUB / 'og'
FONT = ROOT / 'node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2'

W, H = 1200, 630
BG = (28, 34, 37)            # --mill-2
PAPER = (248, 249, 248)
MUTED = (183, 192, 195)
HEAT = (245, 150, 18)        # --heat
GLOW = (255, 210, 122)

# Same names, ranges and grades as src/data/site.ts (PRODUCTS).
PRODUCTS = [
    ('billets', 'Billets', '100 × 100 to 200 × 200 mm', 'MS, EN8D'),
    ('round-bars', 'Round Bars', '22 to 130 mm diameter', 'MS, EN8D'),
    ('square-bars', 'Square Bars', '25 to 75 mm', 'MS, EN8D'),
    ('hexagonal-bars', 'Hexagonal Bars', '25 to 63 mm across flats', 'MS, EN8D'),
    ('angles', 'Angles', '45 × 45 to 110 × 110 mm', 'MS'),
    ('channels', 'Channels', '75 × 40 to 200 × 75 mm', 'MS'),
    ('i-beams', 'I Beams', '75 × 40 to 200 × 75 mm', 'MS'),
]

# page name -> (headline, line under it, picture on the right)
PAGES = {
    'home': ('From melt to mill, under one roof.', 'Billets, bars and sections from our plant near Wankaner, Gujarat', ('photo', 'img/process/melting-2048.webp', (0.55, 0.5))),
    'about': ('We melt it. We cast it. We roll it.', 'One plant near Wankaner, with its own lab', ('photo', 'img/plant/billet-1600.webp', (0.5, 0.5))),
    'md-desk': ("From the MD's desk", 'Sanjay V. Pan, Managing Director', ('photo', 'img/md-sanjay-pan.jpg', (0.5, 0.4))),
    'products': ('Seven profiles from one plant', 'Billets, round, square and hex bars, angles, channels and I beams', ('lineup', None, None)),
    'process': ('Follow one heat.', 'From the test furnace to the dispatch yard, in seven stages', ('photo', 'img/process/ladle-2048.webp', (0.5, 0.45))),
    'enquiry': ('Name the steel. Get the price.', 'Give the size and tonnage; our Rajkot team replies with a price', ('cutout', 'billets', None)),
    'contact': ('Talk straight to the mill.', 'Call or WhatsApp +91 93139 22950', ('photo', 'img/plant/rolling-1600.webp', (0.5, 0.5))),
}


def load_font() -> Path:
    """The site's variable Archivo (width and weight axes) as a TTF Pillow can read."""
    ttf = ROOT / 'node_modules/.cache/og/archivo-wdth.ttf'
    if not ttf.exists():
        ttf.parent.mkdir(parents=True, exist_ok=True)
        f = TTFont(FONT)
        f.flavor = None
        f.save(ttf)
    return ttf


TTF = load_font()


def font(size: int, weight: int, width: int = 100) -> ImageFont.FreeTypeFont:
    """Archivo at a given weight (100-900) and width (62-125 %)."""
    f = ImageFont.truetype(str(TTF), size)
    values = []
    for a in f.get_variation_axes():
        n = (a['name'] if isinstance(a['name'], str) else a['name'].decode()).lower()
        values.append(width if n.startswith('wid') else weight if n.startswith('wei') else a['default'])
    f.set_variation_by_axes(values)
    return f


def wrap(draw: ImageDraw.ImageDraw, text: str, f: ImageFont.FreeTypeFont, max_w: int) -> list[str]:
    lines, cur = [], ''
    for word in text.split():
        trial = f'{cur} {word}'.strip()
        if draw.textlength(trial, font=f) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def cover(img: Image.Image, w: int, h: int, focus: tuple[float, float]) -> Image.Image:
    s = max(w / img.width, h / img.height)
    img = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    x = int((img.width - w) * focus[0])
    y = int((img.height - h) * focus[1])
    return img.crop((x, y, x + w, y + h))


def fade_left(w: int, h: int, start: float, end: float) -> Image.Image:
    """Alpha mask: transparent at the left edge of the picture, opaque from `end`."""
    m = Image.new('L', (w, 1))
    for x in range(w):
        t = min(1, max(0, (x / w - start) / (end - start)))
        m.putpixel((x, 0), int(255 * t * t * (3 - 2 * t)))
    return m.resize((w, h))


def heat_line(canvas: Image.Image) -> None:
    """A hot strip along the bottom edge, white-hot at the left, cooling to the right."""
    d = ImageDraw.Draw(canvas)
    stops = [(0, (255, 246, 220)), (0.12, GLOW), (0.3, HEAT), (0.55, (194, 65, 12)), (1, (60, 22, 10))]
    for x in range(W):
        t = x / W
        for (a, ca), (b, cb) in zip(stops, stops[1:]):
            if a <= t <= b:
                k = (t - a) / (b - a)
                col = tuple(round(ca[i] + (cb[i] - ca[i]) * k) for i in range(3))
                break
        d.line([(x, H - 8), (x, H)], fill=col)


def right_picture(canvas: Image.Image, kind: str, src, focus) -> None:
    if kind == 'photo':
        pw = 640
        img = cover(Image.open(PUB / src).convert('RGB'), pw, H, focus)
        img = Image.blend(img, Image.new('RGB', img.size, BG), 0.12)
        canvas.paste(img, (W - pw, 0), fade_left(pw, H, 0.0, 0.42))
    elif kind == 'cutout':
        shot = Image.open(PUB / f'products/{src}.webp').convert('RGBA')
        shot.thumbnail((500, 380), Image.LANCZOS)
        x, y = W - shot.width - 50, (H - shot.height) // 2 - 10
        glow = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
        ImageDraw.Draw(glow).ellipse((x + 40, y + 60, x + shot.width - 40, y + shot.height - 20), fill=(245, 150, 18, 70))
        canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(70)))
        canvas.alpha_composite(shot, (x, y))
    elif kind == 'lineup':
        # billet first (it feeds the rest), then the bars, then the sections: a 2 x 4 grid, last cell empty
        slugs = ['billets', 'round-bars', 'square-bars', 'hexagonal-bars', 'angles', 'channels', 'i-beams']
        cw, ch, x0, y0 = 250, 138, 680, 34
        for k, slug in enumerate(slugs):
            shot = Image.open(PUB / f'products/{slug}.webp').convert('RGBA')
            shot.thumbnail((cw - 24, ch - 18), Image.LANCZOS)
            cx, cy = x0 + (k % 2) * cw, y0 + (k // 2) * ch
            canvas.alpha_composite(shot, (cx + (cw - shot.width) // 2, cy + (ch - shot.height) // 2))


def card(name: str, headline: str, sub: str, picture, extra: str | None = None, big: bool = False) -> None:
    canvas = Image.new('RGBA', (W, H), BG + (255,))
    right_picture(canvas, *picture)
    d = ImageDraw.Draw(canvas)

    logo = Image.open(PUB / 'logo-sunrise-white.png').convert('RGBA')
    canvas.alpha_composite(logo, (72, 60))

    col_w = 520 if picture[0] == 'cutout' else 540
    size = 92 if big else 78
    while True:   # shrink until it fits in three lines and no single word runs into the picture
        hf = font(size, 860, 112)
        lines = wrap(d, headline, hf, col_w)
        if (len(lines) <= 3 and max(d.textlength(l, font=hf) for l in lines) <= col_w) or size <= 52:
            break
        size -= 2
    sf = font(28, 450)
    sub_lines = wrap(d, sub, sf, col_w + 60)
    lh = round(size * 0.98)
    block = len(lines) * lh + 26 + len(sub_lines) * 38 + (44 if extra else 0)
    y = H - 74 - block
    for line in lines:
        d.text((70, y), line, font=hf, fill=PAPER)
        y += lh
    y += 26
    for line in sub_lines:
        d.text((72, y), line, font=sf, fill=MUTED)
        y += 38
    if extra:
        d.text((72, y + 10), extra, font=font(26, 650), fill=HEAT)

    heat_line(canvas)
    OUT.mkdir(parents=True, exist_ok=True)
    canvas.convert('RGB').save(OUT / f'{name}.jpg', quality=84, optimize=True, progressive=True)


def main() -> None:
    for name, (headline, sub, picture) in PAGES.items():
        card(name, headline, sub, picture)
    for slug, pname, rng, grades in PRODUCTS:
        card(slug, pname, rng, ('cutout', slug, None), extra=f'Grades {grades}', big=True)
    for p in sorted(OUT.glob('*.jpg')):
        print(f'{p.name:24} {p.stat().st_size // 1024:4} KB')


if __name__ == '__main__':
    main()
