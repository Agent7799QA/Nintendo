#!/usr/bin/env python3
"""Fetch the seven indexed Nintendo 3DS box-art scans to local ignored storage.

This is an explicit, user-initiated retrieval for private Figma Development
review; it does NOT establish permission to republish third-party artwork.
No game-art binary is stored in Git.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, build_opener, HTTPRedirectHandler

CATALOG = Path(__file__).resolve().parents[1] / "content/game-cover-source-catalog.json"
DEFAULT_OUT = Path("artwork/source")
MAX_BYTES = 6 * 1024 * 1024
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
TRUSTED_HOST = "thumbnails.libretro.com"


class DownloadError(RuntimeError):
    pass


class SafeRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        parsed = urlparse(newurl)
        if parsed.scheme != "https" or parsed.hostname != TRUSTED_HOST:
            raise DownloadError(f"Redirect refused: {newurl}")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def validate_url(url: str) -> str:
    parsed = urlparse(url)
    if (parsed.scheme != "https" or parsed.hostname != TRUSTED_HOST
            or not parsed.path.startswith("/Nintendo%20-%20Nintendo%203DS/Named_Boxarts/")
            or not parsed.path.lower().endswith(".png")):
        raise DownloadError(f"Unexpected image source: {url}")
    return url


def catalog_sources() -> list[dict]:
    data = json.loads(CATALOG.read_text(encoding="utf-8"))
    if data.get("schemaVersion") != 1:
        raise DownloadError("Unknown source catalog schema")
    sources = data.get("sources")
    if not isinstance(sources, list) or len(sources) != 7:
        raise DownloadError("Expected exactly seven indexed originals")
    seen = set()
    for entry in sources:
        name = entry.get("localFilename")
        if not isinstance(name, str) or not name.endswith(".png"):
            raise DownloadError("Invalid local file name")
        if Path(name).name != name or name in seen:
            raise DownloadError("Unsafe or duplicate local file name")
        seen.add(name)
        validate_url(entry["imageReferenceUrl"])
    return sources


def read_limited(response) -> bytes:
    result = bytearray()
    while True:
        chunk = response.read(min(65536, MAX_BYTES + 1 - len(result)))
        if not chunk:
            break
        result.extend(chunk)
        if len(result) > MAX_BYTES:
            raise DownloadError("Artwork image exceeds 6 MiB")
    data = bytes(result)
    if not data.startswith(PNG_SIGNATURE):
        raise DownloadError("Source was not a PNG image")
    return data


def download_one(url: str, destination: Path, *, force: bool, opener=None) -> dict:
    validate_url(url)
    if destination.exists() and not force:
        return {"status": "exists", "name": destination.name,
                "bytes": destination.stat().st_size}
    opener = opener or build_opener(SafeRedirects())
    req = Request(url, headers={"User-Agent": "Nintendo3DS-educational-local-preview/1.0"})
    try:
        with opener.open(req, timeout=20) as response:
            final_url = response.geturl()
            validate_url(final_url)
            body = read_limited(response)
    except (HTTPError, URLError, TimeoutError, OSError) as exc:
        raise DownloadError(f"Could not retrieve {destination.name}: {exc}") from exc

    destination.parent.mkdir(parents=True, exist_ok=True)
    temp = destination.with_name("." + destination.name + ".partial")
    try:
        with temp.open("wb") as out:
            out.write(body)
            out.flush()
            os.fsync(out.fileno())
        if destination.exists() and not force:
            return {"status": "exists", "name": destination.name,
                    "bytes": destination.stat().st_size}
        temp.replace(destination)
    finally:
        if temp.exists():
            temp.unlink()
    return {"status": "downloaded", "name": destination.name, "bytes": len(body),
            "sha256": hashlib.sha256(body).hexdigest()}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Fetch 7 Nintendo 3DS cover references into local-only ignored files")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--dry-run", action="store_true",
                        help="List verified reference URLs without downloading")
    parser.add_argument("--force", action="store_true",
                        help="Explicitly overwrite existing local source images")
    args = parser.parse_args(argv)
    try:
        sources = catalog_sources()
        for entry in sources:
            target = args.output / entry["localFilename"]
            if args.dry_run:
                print(f'[REFERENCE] {target}: {entry["imageReferenceUrl"]}')
                continue
            item = download_one(entry["imageReferenceUrl"], target, force=args.force)
            print(f'[{item["status"]}] {item["name"]} ({item["bytes"]} bytes)')
        if not args.dry_run:
            print("All sources are local, ignored by Git. Publication rights still require review.")
    except (DownloadError, OSError, ValueError, KeyError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
