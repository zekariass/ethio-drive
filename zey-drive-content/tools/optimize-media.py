#!/usr/bin/env python3
"""Shrink content images in place so packs stay small for offline use.

Every image ends up in the app (bundled or downloaded on mobile data), so keep
them small. This script:
  * resizes images whose longest side exceeds --max (default 384 px),
  * re-encodes PNGs as optimized palette PNGs (signs are flat-colour artwork),
  * re-encodes JPEG/WebP at quality 80.
File names and formats stay the same, so no media key in YAML/Markdown changes.
It is idempotent: already-small files are left alone unless re-encoding saves >10%.

Usage (from zey-drive-content/):
    python tools/optimize-media.py              # whole media/ folder
    python tools/optimize-media.py media/signs  # one folder
    python tools/optimize-media.py --max 512 --dry-run

Originals live in ../materials/, so this is safe to run on media/.
"""
import argparse
import io
import os
import sys

from PIL import Image

EXTS = {".png", ".jpg", ".jpeg", ".webp"}


def encode(im: Image.Image, ext: str) -> bytes:
    buf = io.BytesIO()
    if ext == ".png":
        if im.mode not in ("RGB", "RGBA", "P", "L"):
            im = im.convert("RGBA")
        if im.mode in ("RGB", "RGBA"):
            # 128 colours keeps sign artwork crisp; FASTOCTREE supports alpha.
            im = im.quantize(colors=128, method=Image.Quantize.FASTOCTREE)
        im.save(buf, "PNG", optimize=True)
    elif ext in (".jpg", ".jpeg"):
        im.convert("RGB").save(buf, "JPEG", quality=80, optimize=True, progressive=True)
    else:
        im.save(buf, "WEBP", quality=80, method=6)
    return buf.getvalue()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("paths", nargs="*", default=["media"])
    ap.add_argument("--max", type=int, default=None,
                    help="longest side in px (default 384; 768 for media/figures, which are diagrams)")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    before = after = changed = 0
    for root_arg in a.paths:
        for root, _, files in os.walk(root_arg):
            for name in files:
                ext = os.path.splitext(name)[1].lower()
                if ext not in EXTS:
                    continue
                path = os.path.join(root, name)
                size = os.path.getsize(path)
                before += size
                limit = a.max or (768 if "figures" in path.replace("\\", "/").split("/") else 384)
                with Image.open(path) as im:
                    im.load()
                    if "ZeyPlaceholder" in (getattr(im, "text", None) or {}):
                        after += size  # tools/figures.py placeholder: leave it (and its marker) alone
                        continue
                    if max(im.size) > limit:
                        im.thumbnail((limit, limit), Image.Resampling.LANCZOS)
                    data = encode(im, ext)
                if len(data) < size * 0.9:
                    after += len(data)
                    changed += 1
                    if not a.dry_run:
                        with open(path, "wb") as f:
                            f.write(data)
                else:
                    after += size
    print(f"{changed} file(s) optimized: {before/1e6:.1f} MB -> {after/1e6:.1f} MB"
          + (" (dry run)" if a.dry_run else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
