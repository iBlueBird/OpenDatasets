#!/usr/bin/env python3
"""Prepare or verify an immutable, metadata-only offline catalog release ZIP."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import tomllib
import zipfile
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts import generate_metadata_api as api
from scripts.catalog_changelog import compare_snapshots, load_snapshot

SNAPSHOT_MANIFEST = "snapshot-manifest.json"
SCHEMAS = ("schemas/dataset.v1.schema.json", "schemas/metadata-api.v1.schema.json")


def sha256(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def snapshot_payloads(dist: Path, datasets_dir: Path, commit: str, previous: Path | None = None) -> dict[str, bytes]:
    """Validate source-derived API artifacts before collecting the exact served bytes."""
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise ValueError("Expected full source commit SHA")
    expected = api.build_artifacts(dist, datasets_dir)
    api.verify_artifacts(dist, expected)
    manifest = json.loads(expected[api.MANIFEST_PATH])
    listing = json.loads(expected[api.DATASETS_PATH])
    payloads = dict(expected)
    for path in (api.CATALOG_PATH, api.DETAIL_MANIFEST_PATH, *(item["path"] for item in listing)):
        payloads[path] = api.safe_path(dist, path).read_bytes()
    _, catalog_info = load_snapshot(api.safe_path(dist, api.CATALOG_PATH))
    if catalog_info["file_sha256"] != manifest["catalog"]["sha256"] or any(
        sha256(payloads[item["path"]]) != item["sha256"] for item in listing
    ):
        raise ValueError("Catalog or detail artifact changed while collecting snapshot")
    for schema in SCHEMAS:
        payloads[schema] = api.safe_path(ROOT, schema).read_bytes()
    version = tomllib.loads((ROOT / "sdk/pyproject.toml").read_text(encoding="utf-8"))["project"]["version"]
    if previous is not None:
        report = compare_snapshots(previous, api.safe_path(dist, api.CATALOG_PATH))
        if report["after"] != catalog_info:
            raise ValueError("Catalog changed while preparing changelog")
        payloads["metadata-changelog.json"] = api.json_bytes(report)

    payloads[SNAPSHOT_MANIFEST] = api.json_bytes(
        {
            "snapshot_schema_version": "1.0.0",
            "scope": "metadata_only",
            "source_commit": commit,
            "sdk_version": version,
            "api_version": manifest["api_version"],
            "schema_version": manifest["schema_version"],
            "catalog_version": manifest["catalog_version"],
            "catalog_sha256": manifest["catalog"]["sha256"],
            "normalized_metadata_sha256": catalog_info["normalized_metadata_sha256"],
            "dataset_count": manifest["dataset_count"],
            "artifacts": [api.descriptor(path, payloads[path]) for path in sorted(payloads)],
        }
    )
    return payloads


def write_snapshot(output: Path, payloads: dict[str, bytes]) -> None:
    """Write a deterministic ZIP (fixed entry metadata); never replace an existing archive."""
    temporary: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(dir=output.parent, prefix=".snapshot-", delete=False) as handle:
            temporary = Path(handle.name)
        with zipfile.ZipFile(temporary, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
            for path, payload in sorted(payloads.items()):
                info = zipfile.ZipInfo(path, date_time=(1980, 1, 1, 0, 0, 0))
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                archive.writestr(info, payload, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        verify_snapshot(temporary)
        # An exclusive hard link performs same-directory atomic publication without overwrite.
        os.link(temporary, output)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def valid_archive_path(path: object) -> bool:
    if not isinstance(path, str):
        return False
    return bool(
        path
        in {
            api.CATALOG_PATH,
            api.DETAIL_MANIFEST_PATH,
            api.MANIFEST_PATH,
            api.RELEASE_PATH,
            api.DATASETS_PATH,
            api.CATEGORIES_PATH,
            *SCHEMAS,
            "metadata-changelog.json",
        }
        or re.fullmatch(r"data/datasets/[a-z0-9]+(?:-[a-z0-9]+)*\.json", path)
    )


def verify_snapshot(path: Path) -> dict[str, Any]:
    """Verify archive membership and every declared digest; does not extract files."""
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        if len(set(names)) != len(names) or SNAPSHOT_MANIFEST not in names:
            raise ValueError("Missing manifest or duplicate ZIP entries")
        if sum(info.file_size for info in archive.infolist()) > 1024 * 1024 * 1024:
            raise ValueError("Snapshot exceeds the 1 GiB uncompressed verification limit")
        for info in archive.infolist():
            if info.filename != SNAPSHOT_MANIFEST and not valid_archive_path(info.filename):
                raise ValueError(f"Unsafe snapshot member: {info.filename}")
            if info.is_dir() or info.file_size > 256 * 1024 * 1024:
                raise ValueError(f"Unexpected or oversized snapshot member: {info.filename}")
            if (info.external_attr >> 16) & 0o170000 not in (0, 0o100000):
                raise ValueError(f"Non-regular snapshot member: {info.filename}")
        result = json.loads(archive.read(SNAPSHOT_MANIFEST))
        if (
            not isinstance(result, dict)
            or result.get("snapshot_schema_version") != "1.0.0"
            or result.get("scope") != "metadata_only"
        ):
            raise ValueError("Unknown release snapshot schema")
        artifacts = result["artifacts"]
        descriptors = {item["path"]: item for item in artifacts}
        if (
            len(descriptors) != len(artifacts)
            or set(descriptors) != set(names) - {SNAPSHOT_MANIFEST}
            or not {
                api.CATALOG_PATH,
                api.DETAIL_MANIFEST_PATH,
                api.MANIFEST_PATH,
                api.DATASETS_PATH,
                api.RELEASE_PATH,
                api.CATEGORIES_PATH,
                *SCHEMAS,
            }.issubset(descriptors)
        ):
            raise ValueError("Snapshot manifest file membership differs")
        for name, item in descriptors.items():
            if api.descriptor(name, archive.read(name)) != item:
                raise ValueError(f"Snapshot checksum mismatch: {name}")
        manifest = json.loads(archive.read(api.MANIFEST_PATH))
        listing = json.loads(archive.read(api.DATASETS_PATH))
        release = json.loads(archive.read(api.RELEASE_PATH))
        if not isinstance(listing, list):
            raise ValueError("Invalid archived API dataset listing")
        detail_paths = {item["path"] for item in listing}
        expected_paths = {
            api.CATALOG_PATH,
            api.DETAIL_MANIFEST_PATH,
            api.MANIFEST_PATH,
            api.DATASETS_PATH,
            api.RELEASE_PATH,
            api.CATEGORIES_PATH,
            *SCHEMAS,
        } | detail_paths
        if "metadata-changelog.json" in descriptors:
            expected_paths.add("metadata-changelog.json")
        if (
            len(detail_paths) != len(listing)
            or len({item["id"] for item in listing}) != len(listing)
            or any(item["path"] != f"data/datasets/{item['slug']}.json" for item in listing)
            or expected_paths != set(descriptors)
        ):
            raise ValueError("Snapshot has unexpected/missing detail artifacts")
        if (
            len(listing) != result["dataset_count"]
            or manifest["dataset_count"] != result["dataset_count"]
            or manifest["catalog"]["sha256"] != result["catalog_sha256"]
            or result["catalog_sha256"] != descriptors[api.CATALOG_PATH]["sha256"]
            or any(manifest[key] != result[key] for key in ("api_version", "schema_version", "catalog_version"))
            or release["catalog_sha256"] != result["catalog_sha256"]
            or any(
                release[key] != result[key]
                for key in ("api_version", "schema_version", "catalog_version", "dataset_count")
            )
            or any(
                descriptors[item["path"]] != {key: item[key] for key in ("path", "bytes", "sha256")} for item in listing
            )
        ):
            raise ValueError("Snapshot and API manifest disagree")
        for field in ("catalog", "datasets", "categories", "release"):
            artifact = manifest[field]
            if descriptors[artifact["path"]] != artifact:
                raise ValueError(f"Snapshot and API {field} descriptor disagree")
        if "metadata-changelog.json" in descriptors:
            changelog = json.loads(archive.read("metadata-changelog.json"))
            if changelog["after"]["file_sha256"] != result["catalog_sha256"]:
                raise ValueError("Snapshot changelog does not match catalog")
    return result


def git_commit() -> str:
    return subprocess.run(
        ["git", "rev-parse", "HEAD"], cwd=ROOT, check=True, text=True, capture_output=True
    ).stdout.strip()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", type=Path, default=api.DEFAULT_OUTPUT)
    parser.add_argument("--previous-catalog", type=Path, help="Optional prior canonical catalog for changelog")
    parser.add_argument("--output", type=Path, help="Create new release ZIP; never overwrite")
    parser.add_argument("--verify", type=Path, help="Verify a previously prepared ZIP instead")
    args = parser.parse_args()
    if (args.verify is None) == (args.output is None):
        parser.error("Specify exactly one of --output or --verify")
    try:
        if args.verify is not None:
            path = args.verify
        else:
            # Attribution to a commit assumes the operator built the dist from that exact commit.
            # Reject tracked source edits, but permit generated ignored build output.
            status = subprocess.run(
                [
                    "git",
                    "status",
                    "--porcelain",
                    "--untracked-files=normal",
                    "--",
                    "data",
                    "schemas",
                    "frontend",
                    "sdk",
                    "scripts/generate_catalog.py",
                    "scripts/generate_metadata_api.py",
                ],
                cwd=ROOT,
                check=True,
                text=True,
                capture_output=True,
            )
            if status.stdout.strip():
                raise ValueError("Release build inputs must be clean and tracked")
            path = args.output
            write_snapshot(
                path, snapshot_payloads(args.dist, api.DEFAULT_DATASETS_DIR, git_commit(), args.previous_catalog)
            )
        info = verify_snapshot(path)
        with path.open("rb") as handle:
            archive_sha256 = hashlib.file_digest(handle, "sha256").hexdigest()
        print(f"[OK] {info['dataset_count']} metadata records; catalog {info['catalog_sha256']}; ZIP {archive_sha256}")
    except (OSError, ValueError, TypeError, KeyError, zipfile.BadZipFile, subprocess.CalledProcessError) as exc:
        parser.exit(1, f"Catalog snapshot: {exc}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
