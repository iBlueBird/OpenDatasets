"""Metadata-only changelog regression tests."""

import json

import pytest

from scripts.catalog_changelog import compare_snapshots, load_snapshot


def write(path, records):
    path.write_text(json.dumps(records))
    return path


def test_changelog_detects_change_and_preserves_unknown_vs_missing(tmp_path):
    before = write(
        tmp_path / "a.json",
        [
            {"id": "b", "slug": "b", "license": None, "year": 2020},
            {"id": "a", "slug": "a"},
        ],
    )
    after = write(
        tmp_path / "b.json",
        [
            {"id": "b", "slug": "b", "year": 2021},
            {"id": "c", "slug": "c"},
        ],
    )
    result = compare_snapshots(before, after)
    assert result["added_ids"] == ["c"]
    assert result["removed_ids"] == ["a"]
    assert result["changed_records"][0]["fields"] == ["license", "year"]
    assert result["summary"] == {"added": 1, "removed": 1, "changed": 1, "unchanged": 0}
    assert result["before"]["file_sha256"] != result["after"]["file_sha256"]


def test_normalized_digest_stable_for_insignificant_order(tmp_path):
    a = write(tmp_path / "a.json", [{"id": "a", "slug": "a", "nested": {"a": 1, "b": 2}}, {"id": "b", "slug": "b"}])
    b = write(tmp_path / "b.json", [{"slug": "b", "id": "b"}, {"nested": {"b": 2, "a": 1}, "slug": "a", "id": "a"}])
    result = compare_snapshots(a, b)
    assert result["summary"]["changed"] == 0
    assert result["summary"]["unchanged"] == 2
    assert result["before"]["normalized_metadata_sha256"] == result["after"]["normalized_metadata_sha256"]
    assert result["before"]["file_sha256"] != result["after"]["file_sha256"]


@pytest.mark.parametrize(
    "raw",
    [
        "{}",
        '[{"id":"a","slug":"b"},{"id":"a","slug":"c"}]',
        '[{"id":"a","slug":"c"},{"id":"b","slug":"c"}]',
        '[{"id":"a","slug":"b","id":"x"}]',
        '[{"id":"a","slug":"b","value":NaN}]',
        '[{"id":"a","slug":"b","value":1e999}]',
        '[{"id":"a"}]',
        "[null]",
    ],
)
def test_invalid_catalog_rejected(tmp_path, raw):
    path = tmp_path / "catalog.json"
    path.write_text(raw)
    with pytest.raises(ValueError):
        load_snapshot(path)
