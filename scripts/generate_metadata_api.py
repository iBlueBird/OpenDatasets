#!/usr/bin/env python3
"""Generate/verify the versioned, metadata-only static API for GitHub Pages."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import tempfile
from collections import Counter
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from jsonschema import Draft7Validator, ValidationError

from scripts.discovery_categories import RESEARCH_CATEGORIES, derive_dataset_categories
from scripts.verify_production_catalog import (
    DEFAULT_DATASETS_DIR,
    verify_catalog_integrity,
    verify_detail_snapshots,
)

API_VERSION = "1.0"
SCHEMA_VERSION = "1.0.0"
API_DIRECTORY = "api/v1"
CATALOG_PATH = "data/catalog.json"
DETAIL_MANIFEST_PATH = "data/datasets/_manifest.json"
DATASETS_PATH = f"{API_DIRECTORY}/datasets.json"
CATEGORIES_PATH = f"{API_DIRECTORY}/categories.json"
RELEASE_PATH = f"{API_DIRECTORY}/release.json"
MANIFEST_PATH = f"{API_DIRECTORY}/manifest.json"
SCHEMA_PATH = REPO_ROOT / "schemas" / "metadata-api.v1.schema.json"
SEO_PATH = REPO_ROOT / "frontend" / "src" / "seo" / "routes.json"
DEFAULT_OUTPUT = REPO_ROOT / "frontend" / "dist"

SLUG_PATTERN = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
ID_PATTERN = re.compile(r"[a-z0-9][a-z0-9_-]{1,62}[a-z0-9]")
HASH_PATTERN = re.compile(r"[a-f0-9]{64}")


def safe_path(root: Path, relative: str) -> Path:
    """Use only unambiguous relative components; refuse symlinked artifacts.

    This is a local release builder, not an HTTP server. Its output root is
    supplied by the trusted CLI caller. Reject links inside that root before
    reading or writing so a malformed artifact cannot escape the build.
    """
    parts = relative.split("/")
    if root.is_symlink() or any(
        not part or part in {".", ".."} or not re.fullmatch(r"[A-Za-z0-9_.-]+", part) for part in parts
    ):
        raise ValueError(f"Unsafe artifact path: {relative!r}")
    path = root
    for part in parts:
        path = path / part
        if path.is_symlink():
            raise ValueError(f"Symlinked artifact path: {relative!r}")
    return path


def descriptor(path: str, data: bytes) -> dict[str, Any]:
    return {"path": path, "sha256": hashlib.sha256(data).hexdigest(), "bytes": len(data)}


def json_bytes(value: Any) -> bytes:
    """Deterministic UTF-8 JSON, including a final newline."""
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False) + "\n").encode(
        "utf-8"
    )


def read_json_bytes(root: Path, path: str) -> tuple[bytes, Any]:
    payload = safe_path(root, path).read_bytes()
    return payload, json.loads(payload)


def build_artifacts(output: Path, datasets_dir: Path = DEFAULT_DATASETS_DIR) -> dict[str, bytes]:
    """Derive every small API artifact from the exact validated production files."""
    catalog_bytes, records = read_json_bytes(output, CATALOG_PATH)
    if not isinstance(records, list) or not records:
        raise ValueError("Expected a nonempty production catalog array")

    seen_ids: set[str] = set()
    seen_slugs: set[str] = set()
    for record in records:
        if not isinstance(record, dict) or record.get("schema_version") != SCHEMA_VERSION:
            raise ValueError("Unsupported dataset metadata schema")
        record_id, slug = record.get("id"), record.get("slug")
        if not isinstance(record_id, str) or not ID_PATTERN.fullmatch(record_id) or record_id in seen_ids:
            raise ValueError("Invalid or duplicate dataset id")
        if not isinstance(slug, str) or not SLUG_PATTERN.fullmatch(slug) or slug in seen_slugs:
            raise ValueError("Invalid or duplicate dataset slug")
        seen_ids.add(record_id)
        seen_slugs.add(slug)

    detail_dir = safe_path(output, "data/datasets")
    # Check all children before invoking the existing strict verifier.
    if not detail_dir.is_dir():
        raise ValueError("Missing production detail directory")
    for child in detail_dir.iterdir():
        if child.is_symlink() or not child.is_file():
            raise ValueError("Unexpected non-regular detail artifact")
    _, detail_manifest = read_json_bytes(output, DETAIL_MANIFEST_PATH)
    # Existing verifier compares raw catalog metadata against canonical source
    # records and each detail projection (including related records).
    if verify_catalog_integrity(datasets_dir, safe_path(output, CATALOG_PATH)):
        raise ValueError("Production catalog does not match canonical metadata")
    if verify_detail_snapshots(safe_path(output, CATALOG_PATH)):
        raise ValueError("Production detail snapshots failed integrity verification")

    catalog = descriptor(CATALOG_PATH, catalog_bytes)
    version = detail_manifest["version"]
    if not isinstance(version, str) or not HASH_PATTERN.fullmatch(version):
        raise ValueError("Invalid catalog version")

    seo = json.loads(SEO_PATH.read_text(encoding="utf-8"))
    if set(seo["categories"]) != set(RESEARCH_CATEGORIES):
        raise ValueError("Category registry differs from the site configuration")

    counts: Counter[str] = Counter()
    listing: list[dict[str, Any]] = []
    for record in sorted(records, key=lambda item: item["id"]):
        categories = derive_dataset_categories(record)
        counts.update(categories)
        detail_path = f"data/datasets/{record['slug']}.json"
        detail_bytes = safe_path(output, detail_path).read_bytes()
        listing.append({
            "id": record["id"],
            "slug": record["slug"],
            "categories": categories,
            **descriptor(detail_path, detail_bytes),
        })

    category_records = [
        {
            "id": category,
            "name": seo["categories"][category]["name"],
            "description": seo["categories"][category]["description"],
            "dataset_count": counts[category],
        }
        for category in RESEARCH_CATEGORIES
    ]

    version_info = {
        "api_version": API_VERSION,
        "schema_version": SCHEMA_VERSION,
        "catalog_version": version,
        "dataset_count": len(records),
    }
    release = {**version_info, "catalog_sha256": catalog["sha256"]}
    artifacts = {
        DATASETS_PATH: json_bytes(listing),
        CATEGORIES_PATH: json_bytes(category_records),
        RELEASE_PATH: json_bytes(release),
    }
    manifest = {
        **version_info,
        "catalog": catalog,
        "datasets": descriptor(DATASETS_PATH, artifacts[DATASETS_PATH]),
        "categories": descriptor(CATEGORIES_PATH, artifacts[CATEGORIES_PATH]),
        "release": descriptor(RELEASE_PATH, artifacts[RELEASE_PATH]),
    }

    # Validate the outward contract with the checked-in, offline JSON Schema.
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    Draft7Validator.check_schema(schema)
    Draft7Validator(schema).validate(manifest)
    for definition, value in (("listing", listing), ("categories", category_records), ("release", release)):
        Draft7Validator({
            "$schema": schema["$schema"],
            "definitions": schema["definitions"],
            "$ref": f"#/definitions/{definition}",
        }).validate(value)

    # Manifest is inserted last so any in-place regeneration publishes its
    # checksums only after the referenced files have been replaced.
    artifacts[MANIFEST_PATH] = json_bytes(manifest)
    return artifacts


def write_atomic(path: Path, payload: bytes) -> None:
    tmp: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, prefix=".metadata-", delete=False) as handle:
            tmp = Path(handle.name)
            handle.write(payload)
        os.replace(tmp, path)
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)


def verify_artifacts(output: Path, expected: dict[str, bytes]) -> None:
    """Compare generated outputs byte-for-byte; never follow manifest-supplied paths."""
    directory = safe_path(output, API_DIRECTORY)
    filenames = {Path(name).name for name in expected}
    if not directory.is_dir() or {child.name for child in directory.iterdir()} != filenames:
        raise ValueError("Missing or unexpected static API artifacts")
    for path, data in expected.items():
        actual = safe_path(output, path)
        if not actual.is_file() or actual.read_bytes() != data:
            raise ValueError(f"Static API artifact differs from canonical build: {path}")


def generate(output: Path, datasets_dir: Path = DEFAULT_DATASETS_DIR, *, verify_only: bool = False) -> None:
    expected = build_artifacts(output, datasets_dir)
    if not verify_only:
        directory = safe_path(output, API_DIRECTORY)
        if directory.exists():
            allowed = {Path(name).name for name in expected}
            if not directory.is_dir() or any(child.name not in allowed for child in directory.iterdir()):
                raise ValueError("Unexpected existing static API artifact; rebuild into a clean output directory")
        # Preflight all destinations before touching any output.
        paths = {path: safe_path(output, path) for path in expected}
        if any(path.exists() and not path.is_file() for path in paths.values()):
            raise ValueError("Unexpected non-regular static API output")
        directory.mkdir(parents=True, exist_ok=True)
        for path, payload in expected.items():
            write_atomic(paths[path], payload)
    verify_artifacts(output, expected)
    manifest = json.loads(expected[MANIFEST_PATH])
    print(f"[OK] Static metadata API v{API_VERSION}: {manifest['dataset_count']} datasets, "
          f"{len(RESEARCH_CATEGORIES)} categories, verified manifest and all references.")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT, help="Prepared Vite build directory")
    parser.add_argument("--datasets-dir", type=Path, default=DEFAULT_DATASETS_DIR, help="Canonical metadata directory")
    parser.add_argument("--verify-only", action="store_true", help="Verify without regenerating API artifacts")
    args = parser.parse_args()
    try:
        generate(args.output, args.datasets_dir, verify_only=args.verify_only)
    except (OSError, ValueError, KeyError, TypeError, ValidationError) as error:
        print(f"Static metadata API verification failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
