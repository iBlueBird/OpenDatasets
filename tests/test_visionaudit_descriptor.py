"""Cross-repository descriptor schema and existing canonical metadata compatibility."""

import json
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = ROOT / "schemas/visionaudit-descriptor.v1.schema.json"


def test_vision_records_fit_optional_descriptor_schema():
    schema = json.loads(SCHEMA.read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema)
    records = [json.loads(p.read_text(encoding="utf-8")) for p in (ROOT / "data/datasets").glob("*.json")]
    vision = [record for record in records if "vision" in record["modalities"]]
    assert vision
    for record in vision:
        descriptor = {
            "schema_version": "1.0",
            "dataset_id": record["id"],
            "dataset_slug": record["slug"],
            "catalog_version": "a" * 64,
            "catalog_url": f"https://ibluebird.github.io/OpenDatasets/dataset/{record['slug']}/",
        }
        validator.validate(descriptor)
        assert not validator.is_valid({**descriptor, "local_path": "/private/data"})
    # The other canonical records remain independently usable.
    assert len(records) > len(vision)


def test_descriptor_rejects_bad_fields_and_foreign_origin():
    validator = Draft202012Validator(json.loads(SCHEMA.read_text(encoding="utf-8")))
    value = {
        "schema_version": "1.0", "dataset_id": "example", "dataset_slug": "example",
        "catalog_version": "a" * 64,
        "catalog_url": "https://ibluebird.github.io/OpenDatasets/dataset/example/",
    }
    assert validator.is_valid(value)
    for key, invalid in (
        ("schema_version", "2.0"), ("catalog_version", "none"),
        ("dataset_id", "../example"), ("dataset_slug", "a/b"),
        ("catalog_url", "https://example.org/dataset/example/"),
    ):
        assert not validator.is_valid({**value, key: invalid})
    assert not validator.is_valid({k: v for k, v in value.items() if k != "catalog_version"})
