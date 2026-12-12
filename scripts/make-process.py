"""Process-page photos: assets-src/process/<n>-<stage>.jpg -> public/img/process/<stage>-<w>.webp

Free Unsplash photos (Unsplash License), not the Wankaner plant; swap in plant photos when they exist.
Sources are listed in PROCESS_FILM in src/data/site.ts. Run:  python scripts/make-process.py  (needs Pillow)
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets-src' / 'process'
OUT = ROOT / 'public' / 'img' / 'process'
WIDTHS = (720, 1280, 2048)   # 720 for the Home page strip
ASPECT = 3 / 2
# optional crop centre (0..1, 0..1) for photos that are not already 3:2
FOCUS = {'testing': (0.5, 0.49)}

OUT.mkdir(parents=True, exist_ok=True)
for src in sorted(SRC.glob('*.jpg')):
    name = src.stem.split('-', 1)[1]
    im = Image.open(src).convert('RGB')
    w, h = im.size
    if abs(w / h - ASPECT) > 0.02:
        fx, fy = FOCUS.get(name, (0.5, 0.5))
        if w / h > ASPECT:
            cw, ch = round(h * ASPECT), h
        else:
            cw, ch = w, round(w / ASPECT)
        x = min(max(0, round(fx * w - cw / 2)), w - cw)
        y = min(max(0, round(fy * h - ch / 2)), h - ch)
        im = im.crop((x, y, x + cw, y + ch))
    for tw in WIDTHS:
        if tw > im.width * 1.3:
            continue
        out = OUT / f'{name}-{tw}.webp'
        im.resize((tw, round(tw / ASPECT)), Image.LANCZOS).save(out, 'WEBP', quality=80, method=6)
        print(f'{out.relative_to(ROOT)}  {out.stat().st_size // 1024} KB')
