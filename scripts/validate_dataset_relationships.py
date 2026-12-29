#!/usr/bin/env python3
"""Validate supplemental curated relationship evidence against canonical record identities."""

from __future__ import annotations

import json
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "frontend/src/data/datasetRelationships.json"
KINDS = {"version_of", "subset_of", "extension_of", "benchmark_family"}
FIELDS = {
    "source_id",
    "target_id",
    "source_slug",
    "target_slug",
    "source_name",
    "target_name",
    "kind",
    "description",
    "evidence",
}


def valid_evidence_url(url: object) -> bool:
    if not isinstance(url, str) or any(ord(char) <= 32 or ord(char) == 127 for char in url):
        return False
    try:
        parts = urlsplit(url)
        return (
            parts.scheme == "https"
            and bool(parts.hostname)
            and parts.username is None
            and parts.password is None
            and "\\" not in url
            and parts.port in (None, 443)
        )
    except ValueError:
        return False


def validate_relationships(manifest: dict, canonical: dict) -> None:
    if set(manifest) != {"schema_version", "relationships"} or manifest["schema_version"] != "1.0.0":
        raise ValueError("Unsupported relationship manifest")
    if not isinstance(manifest["relationships"], list):
        raise ValueError("Relationships must be a list")
    pairs: set[frozenset[str]] = set()
    ancestry: dict[str, set[str]] = {}
    for edge in manifest["relationships"]:
        if not isinstance(edge, dict) or set(edge) != FIELDS:
            raise ValueError("Unexpected relationship fields")
        if not all(isinstance(edge[key], str) and edge[key].strip() for key in FIELDS - {"evidence"}):
            raise ValueError("Relationship metadata must be nonempty strings")
        src, dst = edge["source_id"], edge["target_id"]
        if src == dst or src not in canonical or dst not in canonical:
            raise ValueError(f"Unknown or self-referential dataset identity: {src}, {dst}")
        for side in ("source", "target"):
            record = canonical[edge[f"{side}_id"]]
            if edge[f"{side}_slug"] != record["slug"] or edge[f"{side}_name"] != record["name"]:
                raise ValueError(f"Stale dataset identity: {edge[f'{side}_id']}")
        if edge["kind"] not in KINDS:
            raise ValueError(f"Unknown relationship type: {edge['kind']}")
        pair = frozenset((src, dst))
        if pair in pairs:
            raise ValueError(f"Duplicate relationship: {src}, {dst}")
        pairs.add(pair)
        if edge["kind"] != "benchmark_family":
            ancestry.setdefault(src, set()).add(dst)
        evidence = edge["evidence"]
        if not isinstance(evidence, list) or not evidence:
            raise ValueError(f"No evidence: {src}, {dst}")
        for item in evidence:
            if (
                not isinstance(item, dict)
                or set(item) != {"title", "url"}
                or not isinstance(item["title"], str)
                or not item["title"].strip()
                or not valid_evidence_url(item["url"])
            ):
                raise ValueError(f"Invalid evidence: {src}, {dst}")

    def visit(node: str, visiting: set[str], visited: set[str]) -> None:
        if node in visiting:
            raise ValueError(f"Directional relationship cycle at {node}")
        if node in visited:
            return
        visiting.add(node)
        for successor in ancestry.get(node, set()):
            visit(successor, visiting, visited)
        visiting.remove(node)
        visited.add(node)

    visited: set[str] = set()
    for identifier in ancestry:
        visit(identifier, set(), visited)


def main() -> None:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    records = [json.loads(path.read_text(encoding="utf-8")) for path in (ROOT / "data/datasets").glob("*.json")]
    validate_relationships(manifest, {record["id"]: record for record in records})
    print(f"Validated {len(manifest['relationships'])} curated relationships against {len(records)} dataset records.")


if __name__ == "__main__":
    main()
