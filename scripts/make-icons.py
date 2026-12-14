"""Browser-tab and home-screen icons from the Sunrise mark.

Source: assets-src/logo/sunrise-logo-stacked.png (the stacked logo; the hexagonal S mark is cut from its top).
Writes public/favicon.ico (16, 32, 48 px): the orange mark on a transparent background, and
public/apple-touch-icon.png (180 px): the mark on the site's dark tile (home screens need a solid square).

    python scripts/make-icons.py      (needs Pillow)
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets-src/logo/sunrise-logo-stacked.png'
PUB = ROOT / 'public'
TILE = (28, 34, 37, 255)   # --mill-2

logo = Image.open(SRC).convert('RGBA')
# the mark is the orange part: warm, saturated pixels (the wordmark below is grey)
px = logo.load()
xs, ys = [], []
for y in range(logo.height):
    for x in range(logo.width):
        r, g, b, a = px[x, y]
        if a > 60 and r > 180 and r - b > 90:
            xs.append(x); ys.append(y)
mark = logo.crop((min(xs), min(ys), max(xs) + 1, max(ys) + 1))
# keep only the orange (drops any grey that shares the box)
m = mark.load()
for y in range(mark.height):
    for x in range(mark.width):
        r, g, b, a = m[x, y]
        if not (r > 150 and r - b > 60):
            m[x, y] = (0, 0, 0, 0)


def icon(size: int, pad: float, radius: float, tile: bool = True) -> Image.Image:
    draw_tile = tile
    big = size * 8                          # draw large, then shrink once for clean edges
    tile = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    if draw_tile: ImageDraw.Draw(tile).rounded_rectangle((0, 0, big - 1, big - 1), radius=round(big * radius), fill=TILE)
    inner = round(big * (1 - 2 * pad))
    s = inner / max(mark.width, mark.height)
    mk = mark.resize((round(mark.width * s), round(mark.height * s)), Image.LANCZOS)
    tile.alpha_composite(mk, ((big - mk.width) // 2, (big - mk.height) // 2))
    out = tile.resize((size, size), Image.LANCZOS)
    return out.filter(ImageFilter.UnsharpMask(radius=0.6, percent=60, threshold=0)) if size <= 32 else out


# small sizes: less padding so the mark is as large as possible
# tab icon: the orange mark alone on a transparent background, like the logo itself
ico = [icon(16, 0.02, 0, False), icon(32, 0.03, 0, False), icon(48, 0.04, 0, False)]
ico[2].save(PUB / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)], append_images=ico[:2])
apple = Image.new('RGBA', (180, 180), TILE)   # iOS fills transparency with black and rounds the corners itself
apple.alpha_composite(icon(180, 0.16, 0))
apple.convert('RGB').save(PUB / 'apple-touch-icon.png', optimize=True)
for f in ('favicon.ico', 'apple-touch-icon.png'):
    print(f, (PUB / f).stat().st_size, 'bytes')
print('mark source', mark.size)
