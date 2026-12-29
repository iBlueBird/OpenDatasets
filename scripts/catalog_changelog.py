#!/usr/bin/env python3
"""Compare archived canonical metadata catalogs without modifying records."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any


def digest(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def json_bytes(value: Any) -> bytes:
    return json.dumps(value, sort_keys=True, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf-8")


def unique_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def reject_constant(value: str) -> Any:
    raise ValueError(f"Invalid JSON constant: {value}")


def load_snapshot(path: Path) -> tuple[dict[str, dict[str, Any]], dict[str, Any]]:
    raw = path.read_bytes()
    records = json.loads(raw, object_pairs_hook=unique_keys, parse_constant=reject_constant)
    if not isinstance(records, list):
        raise ValueError(f"{path}: expected a canonical catalog JSON array")
    indexed: dict[str, dict[str, Any]] = {}
    slugs: set[str] = set()
    for record in records:
        if not isinstance(record, dict):
            raise ValueError(f"{path}: expected dataset object")
        identifier, slug = record.get("id"), record.get("slug")
        if not isinstance(identifier, str) or not identifier.strip():
            raise ValueError(f"{path}: missing/non-string dataset ID")
        if not isinstance(slug, str) or not slug.strip():
            raise ValueError(f"{path}: missing/non-string slug for {identifier}")
        if identifier in indexed or slug in slugs:
            raise ValueError(f"{path}: duplicate ID or slug: {identifier} / {slug}")
        indexed[identifier] = record
        slugs.add(slug)
    # Stable across insignificant JSON whitespace, object key and catalog row ordering.
    normalized = [indexed[key] for key in sorted(indexed)]
    return indexed, {
        "record_count": len(indexed),
        "file_sha256": digest(raw),
        "normalized_metadata_sha256": digest(json_bytes(normalized)),
    }


def compare_snapshots(before: Path, after: Path) -> dict[str, Any]:
    old, old_info = load_snapshot(before)
    new, new_info = load_snapshot(after)
    added = sorted(new.keys() - old.keys())
    removed = sorted(old.keys() - new.keys())
    changed = []
    for identifier in sorted(old.keys() & new.keys()):
        a, b = old[identifier], new[identifier]
        differing_fields = sorted(
            field
            for field in a.keys() | b.keys()
            if field not in a or field not in b or json_bytes(a[field]) != json_bytes(b[field])
        )
        if differing_fields:
            changed.append(
                {
                    "id": identifier,
                    "fields": differing_fields,
                    "before_sha256": digest(json_bytes(a)),
                    "after_sha256": digest(json_bytes(b)),
                }
            )
    return {
        "changelog_schema_version": "1.0.0",
        "scope": "canonical_metadata_only",
        "before": old_info,
        "after": new_info,
        "summary": {
            "added": len(added),
            "removed": len(removed),
            "changed": len(changed),
            "unchanged": len(old.keys() & new.keys()) - len(changed),
        },
        "added_ids": added,
        "removed_ids": removed,
        "changed_records": changed,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    parser.add_argument("--output", type=Path, help="Write deterministic JSON to a new file")
    args = parser.parse_args()
    try:
        report = compare_snapshots(args.before, args.after)
        output = json.dumps(report, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
        if args.output is not None:
            # Avoid accidentally overwriting a source snapshot or prior release artifact.
            with args.output.open("x", encoding="utf-8") as handle:
                handle.write(output)
        else:
            print(output, end="")
    except (OSError, ValueError) as exc:
        parser.exit(1, f"Catalog changelog: {exc}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
