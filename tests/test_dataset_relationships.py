"""Regression tests for independent curated relationship metadata."""

import copy
import json
from pathlib import Path

import pytest

from scripts.validate_dataset_relationships import MANIFEST, validate_relationships

ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="module")
def canonical():
    records = [json.loads(path.read_text()) for path in (ROOT / "data/datasets").glob("*.json")]
    return {record["id"]: record for record in records}


def test_curated_manifest_matches_records(canonical):
    manifest = json.loads(MANIFEST.read_text())
    validate_relationships(manifest, canonical)
    assert {edge["kind"] for edge in manifest["relationships"]} == {
        "version_of",
        "subset_of",
        "extension_of",
        "benchmark_family",
    }


@pytest.mark.parametrize("defect", ["self", "unknown", "duplicate", "kind", "empty", "url", "stale", "cycle"])
def test_invalid_relationships_rejected(canonical, defect):
    manifest = json.loads(MANIFEST.read_text())
    first = manifest["relationships"][0]
    if defect == "self":
        first["target_id"] = first["source_id"]
    elif defect == "unknown":
        first["target_id"] = "missing"
    elif defect == "duplicate":
        manifest["relationships"].append(copy.deepcopy(first))
    elif defect == "kind":
        first["kind"] = "inferred"
    elif defect == "empty":
        first["evidence"] = []
    elif defect == "url":
        first["evidence"][0]["url"] = "javascript:alert(1)"
    elif defect == "stale":
        first["target_slug"] = "incorrect"
    else:
        # Explicit three-way cycle with otherwise canonical identities.
        template = copy.deepcopy(first)
        manifest["relationships"] = []
        for source, target in [("mnist", "emnist"), ("emnist", "fashion-mnist"), ("fashion-mnist", "mnist")]:
            edge = copy.deepcopy(template)
            edge["kind"] = "extension_of"
            for side, identifier in (("source", source), ("target", target)):
                for key in ("id", "slug", "name"):
                    edge[f"{side}_{key}"] = canonical[identifier][key]
            manifest["relationships"].append(edge)
    with pytest.raises(ValueError):
        validate_relationships(manifest, canonical)
