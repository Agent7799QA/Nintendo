#!/usr/bin/env python3
"""Prepare six local Nintendo 3DS cover images from seven user-provided scans.

Offline only: never downloads or uploads copyrighted game artwork.
A local image source is NOT proof of permission to publish it.
Requires Pillow: python3 -m pip install Pillow
"""
from __future__ import annotations

import argparse
from hashlib import sha256
import json
from pathlib import Path
import sys
import tempfile

try:
    from PIL import Image, ImageOps, UnidentifiedImageError
except ImportError:
    sys.exit("Pillow is required: python3 -m pip install Pillow")

INPUTS = (
    "01-super-mario-3d-land.png",
    "02-mario-kart-7.png",
    "03-animal-crossing-new-leaf.png",
    "04a-pokemon-x.png",
    "04b-pokemon-y.png",
    "05-zelda-a-link-between-worlds.png",
    "06-fire-emblem-awakening.png",
)
OUTPUTS = (
    ("01-super-mario-3d-land.png", (INPUTS[0],)),
    ("02-mario-kart-7.png", (INPUTS[1],)),
    ("03-animal-crossing-new-leaf.png", (INPUTS[2],)),
    ("04-pokemon-x-y.png", (INPUTS[3], INPUTS[4])),
    ("05-zelda-a-link-between-worlds.png", (INPUTS[5],)),
    ("06-fire-emblem-awakening.png", (INPUTS[6],)),
)
CANVAS_SIZE = (600, 900)
MAX_BYTES = 6 * 1024 * 1024
MAX_SIDE = 4096
BACKGROUND = (255, 255, 255)


class ArtworkError(ValueError):
    pass


def load_cover(path: Path) -> Image.Image:
    if not path.is_file():
        raise ArtworkError(f"Missing source image: {path}")
    if path.stat().st_size > MAX_BYTES:
        raise ArtworkError(f"Source image exceeds 6 MiB: {path}")
    try:
        with Image.open(path) as im:
            if im.format not in ("PNG", "JPEG"):
                raise ArtworkError(f"Source is not PNG/JPEG: {path}")
            w, h = im.size
            if w < 150 or h < 150 or w > MAX_SIDE or h > MAX_SIDE:
                raise ArtworkError(f"Source dimensions must be 150–4096 px: {path} ({w}x{h})")
            # Rotate by metadata, but never crop or alter the cover's aspect ratio.
            return ImageOps.exif_transpose(im).convert("RGB")
    except (OSError, UnidentifiedImageError) as exc:
        raise ArtworkError(f"Cannot decode image {path}: {exc}") from exc


def contain_center(canvas: Image.Image, cover: Image.Image, box: tuple[int, int, int, int]) -> None:
    x, y, w, h = box
    scaled = ImageOps.contain(cover, (w, h), method=Image.Resampling.LANCZOS)
    canvas.paste(scaled, (x + (w - scaled.width) // 2, y + (h - scaled.height) // 2))


def compose(covers: list[Image.Image]) -> Image.Image:
    canvas = Image.new("RGB", CANVAS_SIZE, BACKGROUND)
    if len(covers) == 1:
        contain_center(canvas, covers[0], (24, 24, 552, 852))
    elif len(covers) == 2:
        # Preserve both the complete Pokémon X and Pokémon Y covers.
        contain_center(canvas, covers[0], (24, 20, 552, 422))
        contain_center(canvas, covers[1], (24, 458, 552, 422))
    else:
        raise ArtworkError("Expected one image or a Pokémon X/Y pair.")
    return canvas


def digest(path: Path) -> str:
    return sha256(path.read_bytes()).hexdigest()


def prepare(source: Path, destination: Path, *, dry_run: bool, force: bool) -> list[dict]:
    # Check all seven originals first: no half-complete output on missing sources.
    loaded = {name: load_cover(source / name) for name in INPUTS}
    targets = [destination / target for target, _ in OUTPUTS]
    targets.append(destination / "IMPORT_MANIFEST.json")
    if not dry_run and not force:
        present = [str(path) for path in targets if path.exists()]
        if present:
            raise ArtworkError("Generated output exists. Pass --force to explicitly replace: "
                               + ", ".join(present))
    rows = [
        {
            "slot": index,
            "filename": filename,
            "sources": list(srcs),
            "sourceSha256": {n: digest(source / n) for n in srcs},
            "sourcePixels": {n: list(loaded[n].size) for n in srcs},
            "outputPixels": list(CANVAS_SIZE),
            "rights": "NOT_CLEARED_FOR_PUBLICATION",
        }
        for index, (filename, srcs) in enumerate(OUTPUTS, start=1)
    ]
    if dry_run:
        return rows

    destination.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".nintendo-3ds-cover-staging-", dir=destination) as tmp:
        stage = Path(tmp)
        for row in rows:
            image = compose([loaded[n] for n in row["sources"]])
            path = stage / row["filename"]
            image.save(path, "PNG", optimize=True)
            if path.stat().st_size > MAX_BYTES:
                raise ArtworkError(f"Generated output exceeds 6 MiB: {row['filename']}")
            row["outputBytes"] = path.stat().st_size
            row["outputSha256"] = digest(path)
        data = {
            "status": "NOT_CLEARED_FOR_PUBLICATION",
            "purpose": "Local Figma Development review; publication rights still require review",
            "canvas": list(CANVAS_SIZE),
            "files": rows,
        }
        (stage / "IMPORT_MANIFEST.json").write_text(
            json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        for name in [r["filename"] for r in rows] + ["IMPORT_MANIFEST.json"]:
            (stage / name).replace(destination / name)
    return rows


def main() -> int:
    parser = argparse.ArgumentParser(description="Create six Figma-ready PNGs from seven local sources")
    parser.add_argument("--source", type=Path, default=Path("artwork/source"))
    parser.add_argument("--output", type=Path, default=Path("artwork/ready"))
    parser.add_argument("--dry-run", action="store_true", help="Validate only; no files written")
    parser.add_argument("--force", action="store_true", help="Replace generated outputs only")
    args = parser.parse_args()
    try:
        rows = prepare(args.source, args.output, dry_run=args.dry_run, force=args.force)
    except ArtworkError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    state = "Validated" if args.dry_run else "Prepared"
    for row in rows:
        print(f'{state} #{row["slot"]}: {row["filename"]} from {", ".join(row["sources"])}')
    if not args.dry_run:
        print("Prepared offline. Publication rights are NOT verified.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
