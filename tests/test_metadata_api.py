"""Release contract, integrity and traversal regression tests for the static API."""

from __future__ import annotations

import hashlib
import json
from copy import deepcopy
from pathlib import Path

import pytest
from jsonschema import Draft7Validator

from scripts import generate_metadata_api as api


def write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(api.json_bytes(value))


def get_json(path: Path):
    return json.loads(path.read_bytes())


@pytest.fixture
def release(tmp_path):
    """A small deterministic release using two unmodified canonical records."""
    source = tmp_path / "source"
    output = tmp_path / "dist"
    source.mkdir()
    # Deliberately unsorted input: listing must be sorted by canonical id.
    records = [
        get_json(api.DEFAULT_DATASETS_DIR / "wikihop.json"),
        get_json(api.DEFAULT_DATASETS_DIR / "cifar-10.json"),
    ]
    for record in records:
        write_json(source / f"{record['slug']}.json", record)
    write_json(output / api.CATALOG_PATH, records)
    catalog_bytes = (output / api.CATALOG_PATH).read_bytes()
    version = hashlib.sha256(b"test-release-version").hexdigest()
    write_json(output / api.DETAIL_MANIFEST_PATH, {
        "version": version,
        "catalog_sha256": hashlib.sha256(catalog_bytes).hexdigest(),
        "dataset_count": len(records),
    })
    for record in records:
        write_json(output / f"data/datasets/{record['slug']}.json", {
            "version": version,
            "dataset": record,
            "related": [other for other in records if other["id"] != record["id"]],
        })
    return output, source, records


def assert_descriptor(output, descriptor, path):
    assert set(descriptor) == {"path", "bytes", "sha256"} and descriptor["path"] == path
    payload = (output / path).read_bytes()
    assert descriptor["bytes"] == len(payload)
    assert descriptor["sha256"] == hashlib.sha256(payload).hexdigest()


def test_generation_reuses_catalog_detail_metadata_and_checksums(release):
    output, source, records = release
    old_data = {p: p.read_bytes() for p in (output / "data").rglob("*.json")}
    api.generate(output, source)
    assert old_data == {p: p.read_bytes() for p in old_data}, "API must not rewrite existing artifacts"
    manifest = get_json(output / api.MANIFEST_PATH)
    assert manifest["api_version"] == "1.0"
    assert manifest["schema_version"] == "1.0.0"
    assert manifest["catalog_version"] == get_json(output / api.DETAIL_MANIFEST_PATH)["version"]
    assert manifest["dataset_count"] == len(records)
    for field, path in (
        ("catalog", api.CATALOG_PATH), ("datasets", api.DATASETS_PATH),
        ("categories", api.CATEGORIES_PATH), ("release", api.RELEASE_PATH),
    ):
        assert_descriptor(output, manifest[field], path)
    assert get_json(output / manifest["catalog"]["path"]) == records
    listing = get_json(output / api.DATASETS_PATH)
    categories = get_json(output / api.CATEGORIES_PATH)
    assert len(listing) == len(records)
    assert [item["id"] for item in listing] == sorted(record["id"] for record in records)
    for record, entry in zip(sorted(records, key=lambda record: record["id"]), listing):
        assert entry["slug"] == record["slug"]
        assert entry["categories"] == api.derive_dataset_categories(record)
        assert_descriptor(
            output,
            {key: entry[key] for key in ("path", "sha256", "bytes")},
            f"data/datasets/{record['slug']}.json",
        )
        snapshot = get_json(output / entry["path"])
        assert snapshot["dataset"] == record
        assert snapshot["version"] == manifest["catalog_version"]
    assert [item["id"] for item in categories] == api.RESEARCH_CATEGORIES
    for category in categories:
        assert category["name"] and category["description"]
        assert category["dataset_count"] == sum(category["id"] in row["categories"] for row in listing)
    assert get_json(output / api.RELEASE_PATH) == {
        "api_version": manifest["api_version"],
        "schema_version": manifest["schema_version"],
        "catalog_version": manifest["catalog_version"],
        "dataset_count": manifest["dataset_count"],
        "catalog_sha256": manifest["catalog"]["sha256"],
    }


def test_generation_is_deterministic_and_verify_only_is_read_only(release):
    output, source, _ = release
    api.generate(output, source)
    original = {path: path.read_bytes() for path in (output / api.API_DIRECTORY).glob("*.json")}
    api.generate(output, source)
    assert original == {path: path.read_bytes() for path in original}
    times = {path: path.stat().st_mtime_ns for path in original}
    api.generate(output, source, verify_only=True)
    assert times == {path: path.stat().st_mtime_ns for path in original}


@pytest.mark.parametrize("path", [api.MANIFEST_PATH, api.DATASETS_PATH, api.CATEGORIES_PATH, api.RELEASE_PATH])
def test_verify_only_rejects_tampering_or_missing_artifacts(release, path):
    output, source, _ = release
    api.generate(output, source)
    artifact = output / path
    artifact.write_bytes(artifact.read_bytes() + b" ")
    with pytest.raises(ValueError, match="differs from canonical build"):
        api.generate(output, source, verify_only=True)
    artifact.unlink()
    with pytest.raises(ValueError, match="Missing or unexpected"):
        api.generate(output, source, verify_only=True)


def test_rejects_stale_catalog_and_never_publishes_manifest(release):
    output, source, records = release
    altered = deepcopy(records)
    altered[0]["description"] = "Changed description"
    write_json(output / api.CATALOG_PATH, altered)
    with pytest.raises(ValueError, match="does not match canonical"):
        api.generate(output, source)
    assert not (output / api.MANIFEST_PATH).exists()


@pytest.mark.parametrize("field", ["version", "dataset", "related"])
def test_rejects_malformed_or_stale_detail_snapshots(release, field):
    output, source, records = release
    path = output / f"data/datasets/{records[0]['slug']}.json"
    snapshot = get_json(path)
    if field == "version":
        snapshot[field] = "f" * 64
    elif field == "dataset":
        snapshot[field]["description"] = "Changed"
    else:
        snapshot[field] = [snapshot["dataset"]]
    write_json(path, snapshot)
    with pytest.raises(ValueError, match="failed integrity verification"):
        api.generate(output, source)
    assert not (output / api.MANIFEST_PATH).exists()


@pytest.mark.parametrize(
    ("field", "value", "error"),
    [
        ("schema_version", "2.0", "Unsupported"),
        ("id", "!invalid", "Invalid or duplicate dataset id"),
        ("slug", "../outside", "Invalid or duplicate dataset slug"),
        ("slug", "%2f", "Invalid or duplicate dataset slug"),
        ("slug", "valid\\subdir", "Invalid or duplicate dataset slug"),
        ("slug", "https://example.com/other", "Invalid or duplicate dataset slug"),
    ],
)
def test_unsafe_or_unsupported_records_fail_before_details(release, field, value, error):
    output, source, records = release
    records[0][field] = value
    write_json(output / api.CATALOG_PATH, records)
    with pytest.raises(ValueError, match=error):
        api.generate(output, source)


@pytest.mark.parametrize("field", ["slug", "id"])
def test_duplicate_id_or_slug_rejected(release, field):
    output, source, records = release
    records[1][field] = records[0][field]
    write_json(output / api.CATALOG_PATH, records)
    with pytest.raises(ValueError, match="Invalid or duplicate"):
        api.generate(output, source)


@pytest.mark.parametrize("relative", ["../outside", "/absolute", "data//a", "data/./a", "data/a\\b", "data/%2e"])
def test_safe_path_rejects_ambiguous_paths(tmp_path, relative):
    with pytest.raises(ValueError, match="Unsafe artifact path"):
        api.safe_path(tmp_path, relative)


def test_symlinked_detail_does_not_escape_build(release):
    output, source, records = release
    detail = output / f"data/datasets/{records[0]['slug']}.json"
    original = detail.read_bytes()
    external = source.parent / "external.json"
    external.write_bytes(original)
    detail.unlink()
    detail.symlink_to(external)
    with pytest.raises(ValueError, match="non-regular detail artifact"):
        api.generate(output, source)
    assert external.read_bytes() == original


def test_symlinked_api_destination_does_not_write_outside(release):
    output, source, _ = release
    target = output.parent / "outside"
    target.mkdir()
    (output / "api").symlink_to(target, target_is_directory=True)
    with pytest.raises(ValueError, match="Symlinked artifact"):
        api.generate(output, source)
    assert not list(target.iterdir())


def test_rejects_unexpected_existing_api_file(release):
    output, source, _ = release
    extra = output / "api/v1/not-owned.txt"
    extra.parent.mkdir(parents=True)
    extra.write_text("Do not delete me", encoding="utf-8")
    with pytest.raises(ValueError, match="Unexpected existing static API artifact"):
        api.generate(output, source)
    assert extra.read_text(encoding="utf-8") == "Do not delete me"


def test_manifest_schema_restricts_expected_paths_and_versions(release):
    output, source, _ = release
    api.generate(output, source)
    manifest = get_json(output / api.MANIFEST_PATH)
    validator = Draft7Validator(get_json(api.SCHEMA_PATH))
    assert validator.is_valid(manifest)
    for path in ("../catalog.json", "https://example.com/catalog.json", "/data/catalog.json", "data/other.json"):
        altered = deepcopy(manifest)
        altered["catalog"]["path"] = path
        assert not validator.is_valid(altered)
    altered = deepcopy(manifest)
    altered["api_version"] = "2.0"
    assert not validator.is_valid(altered)
