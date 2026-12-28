#!/usr/bin/env python3
"""
Turn Zey Drive app screenshots into Google Play store images.

  Phone:  each capture becomes a 1440x2560 (9:16) image with a short caption on the
          brand background, once per caption language (out/phone-am, out/phone-en).
  Tablet: each capture becomes a 9:16 (or 16:9) image on the brand background with no
          text (Google advises against extra text on large-screen screenshots):
          7-inch at 1440x2560, 10-inch at 1800x3200 (out/tablet-7, out/tablet-10).
          The size goes into the file name (01-learn.png -> 01-7-learn.png), so the
          two sets can be told apart once picked for upload.

Output is 24-bit PNG with no transparency, under 8 MB, sides within 320-3840 px,
which is what Play Console accepts.

Usage (from the repo root):
  python store-assets/play/make_screenshots.py \
      --phone store-assets/play/captures/phone \
      --tablet7 store-assets/play/captures/tablet-7 \
      --tablet10 store-assets/play/captures/tablet-10 \
      --out store-assets/play/out

Captions come from store-assets/play/captions.json, keyed by the capture's file name
without extension (for example 01-learn.png -> "01-learn").
"""
from __future__ import annotations

import argparse
import json
import pathlib
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[1]
FONT_DIR = REPO / "zey-drive-mobile/node_modules/@expo-google-fonts/noto-sans-ethiopic"

# Brand colours (zey-drive-mobile/src/config/theme.ts)
GREEN_TOP = (4, 120, 87)       # primary #047857
GREEN_BOTTOM = (6, 78, 59)     # #064E3B
GLOW = (16, 185, 129)          # primaryLight #10B981
AMBER = (245, 158, 11)         # accent #F59E0B
MINT_TEXT = (209, 250, 229)    # #D1FAE5

PORTRAIT = (1440, 2560)        # 9:16, phone and 7-inch tablet
TABLET_10 = (1800, 3200)       # 9:16, 10-inch tablet (keeps a 1600-wide capture at full size)
MAX_BYTES = 8 * 1024 * 1024


def font(weight: str, size: int) -> ImageFont.FreeTypeFont:
    path = FONT_DIR / weight / f"NotoSansEthiopic_{weight}.ttf"
    if not path.exists():
        sys.exit(f"Font not found: {path}\nRun `npm install` in zey-drive-mobile first.")
    return ImageFont.truetype(str(path), size)


def background(size: tuple[int, int]) -> Image.Image:
    w, h = size
    bg = Image.new("RGB", size)
    px = ImageDraw.Draw(bg)
    for y in range(h):
        t = y / (h - 1)
        px.line([(0, y), (w, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(GREEN_TOP, GREEN_BOTTOM)))
    # soft glow, top right
    glow = Image.new("L", size, 0)
    r = int(max(w, h) * 0.42)
    ImageDraw.Draw(glow).ellipse([w - r * 1.1, -r * 0.9, w + r * 0.9, r * 1.1], fill=120)
    glow = glow.filter(ImageFilter.GaussianBlur(r * 0.35))
    bg.paste(Image.new("RGB", size, GLOW), (0, 0), glow)
    return bg


def wrap(text: str, f: ImageFont.FreeTypeFont, max_w: int) -> list[str]:
    lines, cur = [], ""
    for word in text.split():
        trial = f"{cur} {word}".strip()
        if f.getlength(trial) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def rounded(img: Image.Image, radius: int) -> Image.Image:
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, img.width - 1, img.height - 1], radius, fill=255)
    out = Image.new("RGBA", img.size)
    out.paste(img.convert("RGB"), (0, 0), mask)
    return out


def place_screen(canvas: Image.Image, shot: Image.Image, box: tuple[int, int, int, int]) -> None:
    """Fit the screenshot inside box (x0, y0, x1, y1), centred, with rounded corners and a shadow."""
    x0, y0, x1, y1 = box
    scale = min((x1 - x0) / shot.width, (y1 - y0) / shot.height)
    w, h = round(shot.width * scale), round(shot.height * scale)
    shot = shot.convert("RGB").resize((w, h), Image.LANCZOS)
    radius = max(24, round(min(w, h) * 0.055))
    x, y = x0 + ((x1 - x0) - w) // 2, y0 + ((y1 - y0) - h) // 2

    shadow = Image.new("L", canvas.size, 0)
    ImageDraw.Draw(shadow).rounded_rectangle([x, y + 28, x + w, y + h + 28], radius, fill=110)
    shadow = shadow.filter(ImageFilter.GaussianBlur(38))
    canvas.paste(Image.new("RGB", canvas.size, (2, 44, 34)), (0, 0), shadow)

    framed = rounded(shot, radius)
    canvas.paste(framed, (x, y), framed)


def phone_image(shot: Image.Image, headline: str, sub: str | None) -> Image.Image:
    W, H = PORTRAIT
    canvas = background(PORTRAIT)
    d = ImageDraw.Draw(canvas)
    head_f, sub_f = font("700Bold", 84), font("500Medium", 48)
    text_w = W - 2 * 130

    y = 120
    d.rounded_rectangle([W // 2 - 48, y, W // 2 + 48, y + 12], 6, fill=AMBER)
    y += 12 + 44
    for line in wrap(headline, head_f, text_w):
        d.text((W // 2, y), line, font=head_f, fill="white", anchor="ma")
        y += round(84 * 1.38)
    if sub:
        y += 14
        for line in wrap(sub, sub_f, text_w):
            d.text((W // 2, y), line, font=sub_f, fill=MINT_TEXT, anchor="ma")
            y += round(48 * 1.45)

    place_screen(canvas, shot, (110, y + 70, W - 110, H - 90))
    return canvas


def tablet_image(shot: Image.Image, portrait: tuple[int, int]) -> Image.Image:
    size = (portrait[1], portrait[0]) if shot.width > shot.height else portrait  # 16:9 for landscape captures
    canvas = background(size)
    m = round(min(size) * 0.076)
    place_screen(canvas, shot, (m, m, size[0] - m, size[1] - m))
    return canvas


def save(img: Image.Image, path: pathlib.Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    img.convert("RGB").save(path, "PNG", optimize=True)
    size = path.stat().st_size
    if size > MAX_BYTES:
        print(f"  WARNING {path.name} is {size / 1e6:.1f} MB; Play allows 8 MB", file=sys.stderr)
    shown = path.resolve()
    shown = shown.relative_to(REPO) if shown.is_relative_to(REPO) else shown
    print(f"  {shown}  {img.width}x{img.height}  {size / 1e6:.1f} MB")


def captures(folder: str | None) -> list[pathlib.Path]:
    if not folder:
        return []
    p = pathlib.Path(folder)
    files = sorted(f for f in p.glob("*") if f.suffix.lower() in (".png", ".jpg", ".jpeg") and ".preview" not in f.name)
    if not files:
        print(f"No .png/.jpg files in {p}", file=sys.stderr)
    return files


def crop_top(img: Image.Image, px: int) -> Image.Image:
    return img.crop((0, px, img.width, img.height)) if px > 0 else img


def tablet_name(stem: str, inches: int) -> str:
    """01-learn -> 01-7-learn: the size follows the number, so the order stays."""
    number, dash, rest = stem.partition("-")
    return f"{number}-{inches}-{rest}" if dash and number.isdigit() else f"{inches}-{stem}"


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--phone", help="folder with phone captures (portrait)")
    ap.add_argument("--tablet7", help="folder with 7-inch tablet captures (for example 1200x1920)")
    ap.add_argument("--tablet10", help="folder with 10-inch tablet captures (for example 1600x2560)")
    ap.add_argument("--out", default=str(HERE / "out"), help="output folder")
    ap.add_argument("--captions", default=str(HERE / "captions.json"))
    ap.add_argument("--crop-top", type=int, default=0, help="pixels to cut from the top of each capture (status bar)")
    args = ap.parse_args()

    out = pathlib.Path(args.out)
    caps = json.loads(pathlib.Path(args.captions).read_text(encoding="utf-8"))
    langs = sorted({lang for c in caps.values() if isinstance(c, dict) for lang in c})

    for f in captures(args.phone):
        shot = crop_top(Image.open(f), args.crop_top)
        entry = caps.get(f.stem)
        if not entry:
            print(f"  skip {f.name}: no caption for '{f.stem}' in {pathlib.Path(args.captions).name}", file=sys.stderr)
            continue
        for lang in langs:
            c = entry.get(lang)
            if c:
                save(phone_image(shot, c["headline"], c.get("sub")), out / f"phone-{lang}" / f"{f.stem}.png")

    for folder, inches, size in ((args.tablet7, 7, PORTRAIT), (args.tablet10, 10, TABLET_10)):
        for f in captures(folder):
            image = tablet_image(crop_top(Image.open(f), args.crop_top), size)
            save(image, out / f"tablet-{inches}" / f"{tablet_name(f.stem, inches)}.png")


if __name__ == "__main__":
    main()
