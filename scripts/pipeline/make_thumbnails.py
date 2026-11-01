"""Small copies of the bike images for list views (catalogue table, comparison cards).

The official images (models.image_url, sql/10) are full-size marketing pictures: up to 1.7 MB
and 2560 px. Shown as 64 px catalogue thumbnails they made the catalogue load ~49 MB before
scrolling. This script writes one 480 px WebP per model to frontend/public/bike-thumbs/
(served by the site itself); the bike page keeps the original image.

  venv/Scripts/python scripts/pipeline/make_thumbnails.py          # new models only
  venv/Scripts/python scripts/pipeline/make_thumbnails.py --force  # rebuild every thumbnail

Reads data/processed/models_ready.csv (output of prepare_for_db.py). A thumbnail whose source
image cannot be loaded is skipped: the site then falls back to the original URL.
"""
import argparse
import io
import sys
import time
from pathlib import Path

import pandas as pd
import requests
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "data" / "processed" / "models_ready.csv"
OUT = ROOT / "frontend" / "public" / "bike-thumbs"
MAX_SIZE = (480, 300)        # fits the 16:10 frames at 2x for 240 px cards
QUALITY = 80
# bmw-motorcycles.vn resets connections from a bare user agent; send a browser one
HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                         "(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"}


def thumbnail(content: bytes) -> bytes:
    im = Image.open(io.BytesIO(content))
    im = im.convert("RGBA")
    # flatten transparency on white, as the site shows images on a white frame
    bg = Image.new("RGBA", im.size, "white")
    bg.alpha_composite(im)
    im = bg.convert("RGB")
    im.thumbnail(MAX_SIZE, Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=QUALITY, method=6)
    return buf.getvalue()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true", help="rebuild thumbnails that already exist")
    ap.add_argument("--only", nargs="+", metavar="MODEL_KEY",
                    help="rebuild just these models (e.g. after their image was replaced)")
    args = ap.parse_args()

    models = pd.read_csv(SRC).dropna(subset=["image_url"])
    OUT.mkdir(parents=True, exist_ok=True)
    s = requests.Session()
    made, kept, failed, total = 0, 0, [], 0
    for key, url in zip(models["model_key"], models["image_url"]):
        path = OUT / f"{key}.webp"
        if args.only and key not in args.only:
            if path.exists():
                kept += 1
                total += path.stat().st_size
            continue
        if path.exists() and not (args.force or args.only):
            kept += 1
            total += path.stat().st_size
            continue
        try:
            if url.startswith("/"):            # a copy served by the site itself (frontend/public)
                content = (ROOT / "frontend" / "public" / url.lstrip("/")).read_bytes()
            else:
                r = s.get(url, headers=HEADERS, timeout=60)
                r.raise_for_status()
                content = r.content
            path.write_bytes(thumbnail(content))
            made += 1
            total += path.stat().st_size
        except Exception as exc:          # one bad image must not stop the rest
            failed.append((key, str(exc)[:80]))
        time.sleep(0.3)

    # thumbnails of models that no longer have an image would show a stale picture
    keys = set(models["model_key"])
    stale = [p for p in OUT.glob("*.webp") if p.stem not in keys]
    for p in stale:
        p.unlink()

    print(f"thumbnails: {made} made, {kept} kept, {len(stale)} stale removed, {len(failed)} failed; "
          f"{total / 1e6:.1f} MB for {made + kept} files")
    for key, err in failed:
        print(f"  FAILED {key}: {err}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
