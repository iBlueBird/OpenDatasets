#!/usr/bin/env python3
"""Emit static entry points so GitHub Pages can serve SPA deep links directly."""

import argparse
import json
from pathlib import Path

CATEGORIES = (
    "computer-vision", "natural-language-processing", "audio-speech",
    "tabular-time-series", "multimodal-generative", "evaluation-benchmarks",
)


REPO_ROOT = Path(__file__).resolve().parent.parent
COLLECTIONS_PATH = REPO_ROOT / "frontend" / "src" / "data" / "researchCollections.json"


def load_collections() -> list[dict]:
    return json.loads(COLLECTIONS_PATH.read_text(encoding="utf-8"))


def validate_collection_membership(collections: list[dict], dataset_slugs: set[str]) -> None:
    seen_collections = set()
    for collection in collections:
        slug = collection["slug"]
        if not slug or any(c not in "abcdefghijklmnopqrstuvwxyz0123456789-" for c in slug):
            raise ValueError(f"Unsafe collection slug: {slug!r}")
        if slug in seen_collections:
            raise ValueError(f"Duplicate collection slug: {slug!r}")
        seen_collections.add(slug)
        entries = [entry["datasetSlug"] for entry in collection["entries"]]
        if not entries or len(entries) != len(set(entries)):
            raise ValueError(f"Empty or duplicate entries in collection {slug!r}")
        missing = set(entries) - dataset_slugs
        if missing:
            raise ValueError(f"Collection {slug!r} references absent datasets: {sorted(missing)}")


def prepare_pages(output: Path, slugs: list[str]) -> int:
    index = output / "index.html"
    if not index.is_file():
        raise ValueError(f"Build output is missing: {index}")
    shell = index.read_bytes()
    routes = {"explore", "datasets", "about", "submit", "compare", "collections"}
    collection_slugs = [collection["slug"] for collection in load_collections()]
    for slug in collection_slugs:
        if not slug or any(c not in "abcdefghijklmnopqrstuvwxyz0123456789-" for c in slug):
            raise ValueError(f"Unsafe collection slug: {slug!r}")
        routes.add(f"collections/{slug}")
    routes.update(f"datasets/{category}" for category in CATEGORIES)
    for slug in slugs:
        # Catalog validation normally guarantees this; keep file writes bounded too.
        if not slug or any(c not in "abcdefghijklmnopqrstuvwxyz0123456789-" for c in slug):
            raise ValueError(f"Unsafe dataset slug: {slug!r}")
        routes.update((f"dataset/{slug}", f"datasets/{slug}"))
    for route in sorted(routes):
        target = output / route / "index.html"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(shell)
    # Unknown slugs still reach the app's accessible not-found view (HTTP 404).
    (output / "404.html").write_bytes(shell)
    (output / ".nojekyll").touch()
    return len(routes)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=REPO_ROOT / "frontend" / "dist")
    parser.add_argument(
        "--catalog",
        type=Path,
        default=REPO_ROOT / "frontend" / "dist" / "data" / "catalog.json",
    )
    args = parser.parse_args()
    output_dir = args.output if args.output.is_absolute() else (REPO_ROOT / args.output)
    catalog_path = args.catalog if args.catalog.is_absolute() else (REPO_ROOT / args.catalog)

    if not catalog_path.is_file():
        raise FileNotFoundError(f"Production catalog not found at {catalog_path}")
    records = json.loads(catalog_path.read_text(encoding="utf-8"))
    slugs = [record["slug"] for record in records]
    validate_collection_membership(load_collections(), set(slugs))
    count = prepare_pages(output_dir, slugs)
    print(f"Prepared {count} deep-link entry points and 404.html in {output_dir}")
