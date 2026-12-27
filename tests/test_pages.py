"""Protect direct-entry and legacy dataset links on static hosting."""

import importlib.util
import json
from pathlib import Path

import pytest

spec = importlib.util.spec_from_file_location(
    "prepare_pages", Path(__file__).resolve().parents[1] / "scripts" / "prepare_pages.py"
)
pages = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pages)


def test_static_host_gets_canonical_legacy_and_category_entries(tmp_path):
    shell = b'<html><script src="/OpenDatasets/assets/app.js"></script></html>'
    (tmp_path / "index.html").write_bytes(shell)
    pages.prepare_pages(tmp_path, ["mnist", "cifar-10"])
    for route in ("explore", "about", "datasets", "submit", "compare", "dataset/mnist", "datasets/mnist",
                  "dataset/cifar-10", "datasets/computer-vision"):
        assert (tmp_path / route / "index.html").read_bytes() == shell
    assert (tmp_path / "404.html").read_bytes() == shell
    assert (tmp_path / ".nojekyll").exists()


def test_missing_build_is_not_silently_published(tmp_path):
    with pytest.raises(ValueError, match="missing"):
        pages.prepare_pages(tmp_path, ["mnist"])


@pytest.mark.parametrize("slug", ["../outside", "nested/path", "", "a?b"])
def test_output_cannot_escape_static_directory(tmp_path, slug):
    (tmp_path / "index.html").write_text("app shell")
    with pytest.raises(ValueError, match="Unsafe"):
        pages.prepare_pages(tmp_path, [slug])


def test_collection_routes_match_manifest(tmp_path):
    shell = "<html>collection shell</html>"
    (tmp_path / "index.html").write_text(shell)
    pages.prepare_pages(tmp_path, ["mnist"])
    assert (tmp_path / "collections/index.html").read_text() == shell
    for collection in pages.load_collections():
        assert (tmp_path / "collections" / collection["slug"] / "index.html").read_text() == shell


def test_collection_membership_reports_absent_record():
    collections = [{"slug": "test", "entries": [{"datasetSlug": "unavailable"}]}]
    with pytest.raises(ValueError, match="absent datasets"):
        pages.validate_collection_membership(collections, {"mnist"})


def test_collection_membership_rejects_duplicate_entries():
    collections = [{"slug": "test", "entries": [{"datasetSlug": "mnist"}] * 2}]
    with pytest.raises(ValueError, match="duplicate entries"):
        pages.validate_collection_membership(collections, {"mnist"})


def test_collection_membership_rejects_duplicate_slugs():
    collections = [{"slug": "test", "entries": [{"datasetSlug": "mnist"}]}] * 2
    with pytest.raises(ValueError, match="Duplicate collection slug"):
        pages.validate_collection_membership(collections, {"mnist"})


def test_research_collection_records_exist_in_source_catalog():
    records = {}
    for path in (pages.REPO_ROOT / "data" / "datasets").glob("*.json"):
        record = json.loads(path.read_text(encoding="utf-8"))
        records[record["slug"]] = record
    collections = pages.load_collections()
    pages.validate_collection_membership(collections, set(records))
    for collection in collections:
        assert collection["title"] and collection["description"] and collection["researchNotes"]
        for entry in collection["entries"]:
            record = records[entry["datasetSlug"]]
            assert entry["rationale"]
            assert record["verification"]["status"] == "verified"
            assert record["source_references"]
            if collection["slug"] == "bangla-nlp":
                assert "nlp" in record["modalities"] and "bn" in record["languages"]
