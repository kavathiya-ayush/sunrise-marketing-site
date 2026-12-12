"""Plant photos: assets-src/plant/*.jpg -> public/img/plant/<name>-<w>.webp at several widths.

The site picks a width with srcset (Home's furnace doors) and uses the widest in the lightbox.
Run after adding or swapping a photo:  python scripts/make-photos.py   (needs Pillow)
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets-src' / 'plant'
OUT = ROOT / 'public' / 'img' / 'plant'
WIDTHS = (800, 1200, 1600)  # keep in step with PHOTO_WIDTHS in src/data/site.ts

OUT.mkdir(parents=True, exist_ok=True)
for src in sorted(SRC.glob('*.jp*g')):
    im = Image.open(src).convert('RGB')
    for w in WIDTHS:
        h = round(im.height * w / im.width)
        out = OUT / f'{src.stem}-{w}.webp'
        im.resize((w, h), Image.LANCZOS).save(out, 'WEBP', quality=78, method=6)
        print(f'{out.relative_to(ROOT)}  {out.stat().st_size // 1024} KB')
