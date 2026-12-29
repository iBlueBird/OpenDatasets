"""Unit tests for scripts/verify_production_catalog.py."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

import pytest

from scripts.verify_production_catalog import equal_json_values, verify_catalog_integrity, verify_detail_snapshots


def test_verify_catalog_integrity_valid(tmp_path: Path) -> None:
    """Verify that a valid catalog matching source dataset records passes cleanly."""
    datasets_dir = tmp_path / "datasets"
    datasets_dir.mkdir()
    catalog_path = tmp_path / "catalog.json"

    records = [
        {"id": "dataset-1", "name": "Dataset One"},
        {"id": "dataset-2", "name": "Dataset Two"},
        {"id": "dataset-3", "name": "Dataset Three"},
    ]
    for r in records:
        (datasets_dir / f"{r['id']}.json").write_text(json.dumps(r), encoding="utf-8")

    catalog_path.write_text(json.dumps(records), encoding="utf-8")

    code = verify_catalog_integrity(datasets_dir, catalog_path)
    assert code == 0


def test_verify_catalog_integrity_duplicate_catalog_entry(tmp_path: Path) -> None:
    """Verify that duplicate entries in production catalog are detected and rejected."""
    datasets_dir = tmp_path / "datasets"
    datasets_dir.mkdir()
    catalog_path = tmp_path / "catalog.json"

    records = [
        {"id": "dataset-1", "name": "Dataset One"},
        {"id": "dataset-2", "name": "Dataset Two"},
    ]
    for r in records:
        (datasets_dir / f"{r['id']}.json").write_text(json.dumps(r), encoding="utf-8")

    # Catalog contains duplicate item
    catalog_with_duplicate = [
        {"id": "dataset-1", "name": "Dataset One"},
        {"id": "dataset-2", "name": "Dataset Two"},
        {"id": "dataset-1", "name": "Dataset One Duplicate"},
    ]
    catalog_path.write_text(json.dumps(catalog_with_duplicate), encoding="utf-8")

    code = verify_catalog_integrity(datasets_dir, catalog_path)
    assert code != 0


def test_verify_catalog_integrity_id_mismatch(tmp_path: Path) -> None:
    """Verify that ID discrepancies between source files and catalog are rejected."""
    datasets_dir = tmp_path / "datasets"
    datasets_dir.mkdir()
    catalog_path = tmp_path / "catalog.json"

    records_source = [
        {"id": "dataset-1", "name": "Dataset One"},
        {"id": "dataset-2", "name": "Dataset Two"},
    ]
    for r in records_source:
        (datasets_dir / f"{r['id']}.json").write_text(json.dumps(r), encoding="utf-8")

    records_catalog = [
        {"id": "dataset-1", "name": "Dataset One"},
        {"id": "dataset-different", "name": "Dataset Different"},
    ]
    catalog_path.write_text(json.dumps(records_catalog), encoding="utf-8")

    code = verify_catalog_integrity(datasets_dir, catalog_path)
    assert code != 0


def test_same_ids_with_stale_metadata_fails(tmp_path: Path, capsys) -> None:
    """A matching ID list does not prove the deployed metadata is current."""
    datasets_dir = tmp_path / "datasets"
    datasets_dir.mkdir()
    record = {"id": "dataset-1", "license": {"status": "restricted"}, "tags": ["vision"]}
    (datasets_dir / "dataset-1.json").write_text(json.dumps(record), encoding="utf-8")
    catalog_path = tmp_path / "catalog.json"
    catalog_path.write_text(
        json.dumps([{**record, "license": {"status": "verified_open"}}]), encoding="utf-8"
    )
    assert verify_catalog_integrity(datasets_dir, catalog_path) == 1
    assert "metadata differs" in capsys.readouterr().err


def test_non_object_source_is_rejected_without_exception(tmp_path: Path, capsys) -> None:
    datasets_dir = tmp_path / "datasets"
    datasets_dir.mkdir()
    (datasets_dir / "dataset-1.json").write_text("[]", encoding="utf-8")
    assert verify_catalog_integrity(datasets_dir, tmp_path / "catalog.json") == 1
    assert "not a JSON object" in capsys.readouterr().err


def test_metadata_verification_ignores_object_key_order_not_types(tmp_path: Path) -> None:
    datasets_dir = tmp_path / "datasets"
    datasets_dir.mkdir()
    record = {"id": "dataset-1", "license": {"commercial": True, "code": "test"}}
    (datasets_dir / "dataset-1.json").write_text(json.dumps(record), encoding="utf-8")
    catalog_path = tmp_path / "catalog.json"
    catalog_path.write_text(
        json.dumps([{"license": {"code": "test", "commercial": True}, "id": "dataset-1"}]),
        encoding="utf-8",
    )
    assert verify_catalog_integrity(datasets_dir, catalog_path) == 0
    catalog_path.write_text(
        json.dumps([{"license": {"code": "test", "commercial": 1}, "id": "dataset-1"}]),
        encoding="utf-8",
    )
    assert verify_catalog_integrity(datasets_dir, catalog_path) == 1

@pytest.fixture
def detail_artifacts(tmp_path: Path) -> Path:
    catalog_path = tmp_path / "catalog.json"
    records = [
        {"id": "one", "slug": "one", "name": "One"},
        {"id": "two", "slug": "two", "name": "Two"},
    ]
    raw = json.dumps(records).encode()
    catalog_path.write_bytes(raw)
    details = tmp_path / "datasets"
    details.mkdir()
    version = "a" * 64
    (details / "_manifest.json").write_text(
        json.dumps({
            "version": version, "dataset_count": len(records),
            "catalog_sha256": hashlib.sha256(raw).hexdigest(),
        }), encoding="utf-8"
    )
    for record, related in zip(records, reversed(records)):
        (details / f"{record['slug']}.json").write_text(
            json.dumps({"version": version, "dataset": record, "related": [related]}), encoding="utf-8"
        )
    return catalog_path


def test_detail_snapshots_exact_match(detail_artifacts: Path) -> None:
    assert verify_detail_snapshots(detail_artifacts) == 0


@pytest.mark.parametrize("mutation", ["missing", "extra", "stale", "wrong_version", "duplicate_related", "wrong_related", "manifest"])
def test_detail_snapshot_verification_detects_inconsistent_artifacts(detail_artifacts: Path, mutation: str) -> None:
    details = detail_artifacts.parent / "datasets"
    record_path = details / "one.json"
    snapshot = json.loads(record_path.read_text(encoding="utf-8"))
    if mutation == "missing":
        record_path.unlink()
    elif mutation == "extra":
        (details / "extra.json").write_text("{}", encoding="utf-8")
    elif mutation == "manifest":
        (details / "_manifest.json").write_text("{}", encoding="utf-8")
    else:
        if mutation == "stale":
            snapshot["dataset"]["name"] = "Altered"
        elif mutation == "wrong_version":
            snapshot["version"] = "stale"
        elif mutation == "duplicate_related":
            snapshot["related"] *= 2
        else:
            snapshot["related"][0]["name"] = "Altered"
        record_path.write_text(json.dumps(snapshot), encoding="utf-8")
    assert verify_detail_snapshots(detail_artifacts) == 1

def test_detail_numeric_values_match_json_number_semantics() -> None:
    assert equal_json_values({"amount": 5000.0}, {"amount": 5000})
    assert not equal_json_values({"amount": 1}, {"amount": True})
    assert not equal_json_values({"amount": 1}, {"amount": "1"})
    assert not equal_json_values([1, True], [True, 1])
    assert not equal_json_values({"amount": 9007199254740993}, {"amount": 9007199254740992})
