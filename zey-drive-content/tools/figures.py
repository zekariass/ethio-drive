#!/usr/bin/env python3
"""Figures (diagrams/photos) in the book: placeholders now, real images later.

The pattern
-----------
* Every figure in a section is linked with a fixed media key:
      ![<short Amharic caption>](media:figures/<section>/<NN>.png)
  where <section> and <NN> come from the figure's ID in the transcription
  (materials/transcribed/*.md, "Pictures" table): FIG-3.1-06 -> figures/3.1/06.png.
* If the real image isn't ready, this script writes a placeholder PNG at that path
  ("ምስሉ በቅርቡ ይጨመራል" + caption + key), so the importer accepts the text and the
  app shows a clear "coming soon" box.
* To add the real image later: save it (as PNG) over the same path, run
  `python tools/optimize-media.py media/figures`, import, and publish a release.
  The text does not change; phones download the new file because its checksum changes.

Usage (from zey-drive-content/):
    python tools/figures.py          # create missing placeholders, write FIGURES.md
    python tools/figures.py --check  # write nothing; exit 1 if a linked file is missing
"""
import argparse
import os
import re
import sys
from collections import defaultdict

from PIL import Image, ImageDraw, ImageFont
from PIL.PngImagePlugin import PngInfo

MARKER = "ZeyPlaceholder"
LINK = re.compile(r"!\[([^\]]*)\]\(media:(figures/[^)\s]+)\)")
W, H = 768, 432


def font(size: int, ethiopic: bool = True):
    names = ["nyala.ttf", "ebrima.ttf", "NotoSansEthiopic-Regular.ttf"] if ethiopic else ["arial.ttf", "DejaVuSans.ttf"]
    dirs = [os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts"), "/usr/share/fonts/truetype/noto",
            "/usr/share/fonts/truetype/dejavu", "/Library/Fonts"]
    for d in dirs:
        for n in names:
            p = os.path.join(d, n)
            if os.path.exists(p):
                return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def wrap(draw, text, fnt, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=fnt) <= width:
            cur = t
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines[:3]


def make_placeholder(path: str, caption: str, key: str) -> None:
    im = Image.new("RGB", (W, H), (238, 242, 245))
    d = ImageDraw.Draw(im)
    # dashed border
    c = (154, 165, 177)
    for x in range(12, W - 12, 18):
        d.line([(x, 12), (x + 9, 12)], fill=c, width=3)
        d.line([(x, H - 13), (x + 9, H - 13)], fill=c, width=3)
    for y in range(12, H - 12, 18):
        d.line([(12, y), (12, y + 9)], fill=c, width=3)
        d.line([(W - 13, y), (W - 13, y + 9)], fill=c, width=3)
    # simple "picture" icon
    cx, top = W // 2, 70
    d.rounded_rectangle([cx - 46, top, cx + 46, top + 70], radius=8, outline=c, width=4)
    d.polygon([(cx - 36, top + 60), (cx - 8, top + 28), (cx + 12, top + 50), (cx + 22, top + 40), (cx + 38, top + 60)], fill=c)
    d.ellipse([cx + 14, top + 10, cx + 28, top + 24], fill=c)
    title_f, cap_f, key_f = font(34), font(26), font(18, ethiopic=False)
    y = top + 95
    t = "ምስሉ በቅርቡ ይጨመራል"
    d.text((cx - d.textlength(t, font=title_f) / 2, y), t, font=title_f, fill=(71, 85, 105))
    y += 52
    for line in wrap(d, caption, cap_f, W - 120):
        d.text((cx - d.textlength(line, font=cap_f) / 2, y), line, font=cap_f, fill=(100, 116, 139))
        y += 36
    k = f"media/{key}"
    d.text((cx - d.textlength(k, font=key_f) / 2, H - 48), k, font=key_f, fill=(148, 163, 184))
    info = PngInfo()
    info.add_text(MARKER, "1")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.quantize(colors=64, method=Image.Quantize.FASTOCTREE).save(path, "PNG", optimize=True, pnginfo=info)


def is_placeholder(path: str) -> bool:
    try:
        with Image.open(path) as im:
            return MARKER in (getattr(im, "text", None) or {})
    except OSError:
        return False


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="write nothing; exit 1 if any linked file is missing")
    a = ap.parse_args()

    uses = defaultdict(list)   # key -> [section numbers]
    captions = {}
    for root, _, files in os.walk("book"):
        for name in sorted(files):
            if not name.endswith(".md"):
                continue
            with open(os.path.join(root, name), encoding="utf-8") as f:
                text = f.read()
            m = re.search(r'^number:\s*"([^"]+)"', text, re.M)
            sec = m.group(1) if m else name[:-3]
            for alt, key in LINK.findall(text):
                uses[key].append(sec)
                captions.setdefault(key, alt.strip())

    missing, created = [], []
    for key in sorted(uses):
        path = os.path.join("media", *key.split("/"))
        if not os.path.exists(path):
            if a.check:
                missing.append(key)
            else:
                make_placeholder(path, captions[key] or key, key)
                created.append(key)

    if a.check:
        for k in missing:
            print(f"MISSING media/{k} (used in {', '.join(uses[k])})")
        print(f"{len(uses)} figure link(s), {len(missing)} missing file(s)")
        return 1 if missing else 0

    rows, todo = [], 0
    for key in sorted(uses, key=lambda k: [int(p) if p.isdigit() else p for p in re.split(r"[./]", k)]):
        ph = is_placeholder(os.path.join("media", *key.split("/")))
        todo += ph
        rows.append(f"| {'⏳ placeholder' if ph else '✅ done'} | `media/{key}` | {captions[key]} | {', '.join(sorted(set(uses[key])))} |")
    with open("FIGURES.md", "w", encoding="utf-8") as f:
        f.write("# Figures: status\n\n")
        f.write("Generated by `python tools/figures.py`; do not edit by hand. "
                "To add a real image, save it as PNG over the path below, run "
                "`python tools/optimize-media.py media/figures`, then `python tools/figures.py`, import, and publish a release. "
                "The section text never changes. Figure IDs and descriptions of the printed originals are in the "
                "\"Pictures\" tables of `materials/transcribed/*.md`.\n\n")
        f.write(f"**{todo} of {len(rows)} figures still need a real image.**\n\n")
        f.write("| Status | File | Caption | Used in section |\n|---|---|---|---|\n")
        f.write("\n".join(rows) + "\n")
    for k in created:
        print(f"placeholder created: media/{k}")
    print(f"{len(rows)} figure(s), {todo} placeholder(s) -> FIGURES.md")
    return 0


if __name__ == "__main__":
    sys.exit(main())
