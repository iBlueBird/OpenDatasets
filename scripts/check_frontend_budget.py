#!/usr/bin/env python3
"""Fail CI on substantial deterministic regressions in eager JS/CSS payload."""
from __future__ import annotations

import argparse
import gzip
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

# Phase 7 home: 336,002 JS bytes and 88,695 CSS bytes (gzip 103,254 / 13,562).
# Explicit guardrails, not a claim about measured network latency.
LIMITS = {"js": {"raw": 420 * 1024, "gzip": 130 * 1024},
          "css": {"raw": 120 * 1024, "gzip": 24 * 1024}}


class EagerAssets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.assets: set[tuple[str, str]] = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script" and attrs.get("src"):
            self.assets.add(("js", attrs["src"]))
        elif tag == "link" and attrs.get("href"):
            rel = (attrs.get("rel") or "").split()
            if "stylesheet" in rel:
                self.assets.add(("css", attrs["href"]))
            if "modulepreload" in rel:
                self.assets.add(("js", attrs["href"]))


def measure(dist: Path) -> dict:
    dist = dist.resolve()
    parser = EagerAssets()
    parser.feed((dist / "index.html").read_text(encoding="utf-8"))
    totals = {key: {"raw": 0, "gzip": 0, "files": 0} for key in LIMITS}
    seen: set[Path] = set()
    for kind, url in sorted(parser.assets):
        parts = urlsplit(url)
        if parts.scheme or parts.netloc or parts.query or parts.fragment:
            raise ValueError("Eager script/style must be a local generated asset")
        name = parts.path.removeprefix("/OpenDatasets/").lstrip("/")
        path = (dist / name).resolve()
        if not path.is_relative_to(dist / "assets") or path.suffix != f".{kind}" or not path.is_file():
            raise ValueError(f"Invalid or missing eager asset: {name}")
        if path in seen:
            continue
        seen.add(path)
        raw = path.read_bytes()
        totals[kind]["files"] += 1
        totals[kind]["raw"] += len(raw)
        totals[kind]["gzip"] += len(gzip.compress(raw, mtime=0))
    if any(totals[kind]["files"] == 0 for kind in LIMITS):
        raise ValueError("Expected generated eager JS and stylesheet")
    return totals


def enforce(totals: dict) -> None:
    for kind, metrics in LIMITS.items():
        for metric, limit in metrics.items():
            if totals[kind][metric] > limit:
                raise ValueError(f"Eager {kind} {metric}: {totals[kind][metric]} bytes exceeds {limit}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", type=Path, default=Path("frontend/dist"))
    args = parser.parse_args()
    totals = measure(args.dist)
    print(json.dumps({"eager_assets": totals, "limits": LIMITS}, indent=2))
    enforce(totals)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
