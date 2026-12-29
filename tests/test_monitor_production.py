"""Offline release-fixture regression tests for bounded production monitoring."""

from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

import pytest

from scripts import generate_metadata_api as api
from scripts import monitor_production as production
from scripts.prepare_pages import prepare_pages


@pytest.fixture
def release(tmp_path):
    root = tmp_path / "root"
    source = root / "data/datasets"
    source.mkdir(parents=True)
    seo = root / "frontend/src/seo"
    seo.mkdir(parents=True)
    data = root / "frontend/src/data"
    data.mkdir(parents=True)
    shutil.copy(production.REPO_ROOT / "frontend/src/seo/routes.json", seo / "routes.json")
    (data / "researchCollections.json").write_text("[]")
    output = tmp_path / "dist"
    output.mkdir()
    records = [json.loads((api.DEFAULT_DATASETS_DIR / f"{slug}.json").read_text()) for slug in ("cifar-10", "wikihop")]

    def write(path, value):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(api.json_bytes(value))

    for record in records:
        write(source / f"{record['slug']}.json", record)
    write(output / api.CATALOG_PATH, records)
    version = hashlib.sha256(b"test-version").hexdigest()
    write(output / api.DETAIL_MANIFEST_PATH, {
        "version": version, "catalog_sha256": hashlib.sha256((output / api.CATALOG_PATH).read_bytes()).hexdigest(),
        "dataset_count": len(records),
    })
    for record in records:
        write(output / f"data/datasets/{record['slug']}.json", {
            "version": version, "dataset": record, "related": [r for r in records if r != record],
        })
    api.generate(output, source)
    (output / "index.html").write_text(
        '<html><head><!-- seo-head --><!-- seo-head-end --><script type="module" src="/asset.js"></script>'
        '</head><body><!-- seo-body --><!-- seo-body-end --></body></html>'
    )
    prepare_pages(output, records, [])

    def fetch(path, expected_status=200):
        production.check_path(path)
        if expected_status == 404:
            return (output / "404.html").read_bytes()
        file = output / path
        if not path or path.endswith("/"):
            file /= "index.html"
        if not file.is_file():
            raise production.ProbeError("fail", "HTTP 404; expected 200")
        return file.read_bytes()
    return root, output, fetch


def status(report, name):
    return next(check["status"] for check in report["checks"] if check["check"] == name)


def test_complete_monitor_passes_fixture(release):
    root, _, fetch = release
    report = production.monitor(fetch, root, detail_sample=2, expect_current=True, seed="unit")
    assert report["overall"] == "pass", report["checks"]
    assert report["catalog_count"] == report["source_count"] == 2
    assert report["sampled_detail_slugs"] == ["cifar-10", "wikihop"]
    assert report["sitemap_count"] == 14
    assert status(report, "route:compare/") == "pass"


@pytest.mark.parametrize("path,check", [
    ("data/catalog.json", "artifact:catalog"),
    ("api/v1/datasets.json", "artifact:datasets"),
    ("api/v1/categories.json", "artifact:categories"),
    ("api/v1/release.json", "artifact:release"),
    ("data/datasets/cifar-10.json", "detail:cifar-10"),
])
def test_detects_checksum_mismatch(release, path, check):
    root, output, fetch = release
    target = output / path
    target.write_bytes(target.read_bytes() + b" ")
    report = production.monitor(fetch, root, detail_sample=2, expect_current=True)
    assert status(report, check) == "fail"
    assert report["overall"] == "fail"


def test_transport_error_is_inconclusive_not_confirmed_failure(release):
    root, _, base_fetch = release
    def fetch(path, expected_status=200):
        if path == "api/v1/categories.json":
            raise production.ProbeError("inconclusive", "HTTP 503")
        return base_fetch(path, expected_status)
    report = production.monitor(fetch, root, detail_sample=2, expect_current=True)
    assert status(report, "artifact:categories") == "inconclusive"
    assert report["overall"] == "inconclusive"


def test_transient_content_mismatch_recovers_on_recheck(release):
    root, _, base_fetch = release
    count = 0
    def fetch(path, expected_status=200):
        nonlocal count
        raw = base_fetch(path, expected_status)
        if path == "data/catalog.json":
            count += 1
            if count == 1:
                return raw + b" "
        return raw
    report = production.monitor(fetch, root, detail_sample=2, expect_current=True)
    assert status(report, "artifact:catalog") == "pass"
    assert report["overall"] == "pass"


def test_expected_version_distinguishes_stale_coherent_deployment(release):
    root, _, fetch = release
    report = production.monitor(fetch, root, detail_sample=2, expect_current=True, expected_version="f" * 64)
    assert report["expected_version"] == "f" * 64
    assert status(report, "expected_catalog_version") == "inconclusive"
    assert report["overall"] == "inconclusive"


def test_source_drift_is_inconclusive_without_confirmed_deploy(release):
    root, _, fetch = release
    path = root / "data/datasets/cifar-10.json"
    record = json.loads(path.read_bytes())
    record["description"] += " changed"
    path.write_bytes(api.json_bytes(record))
    report = production.monitor(fetch, root, detail_sample=2)
    assert status(report, "canonical_metadata") == "inconclusive"
    strict = production.monitor(fetch, root, detail_sample=2, expect_current=True)
    assert status(strict, "canonical_metadata") == "fail"


def test_manifest_change_downgrades_possible_deployment_race(release):
    root, _, base_fetch = release
    calls = 0
    def fetch(path, expected_status=200):
        nonlocal calls
        raw = base_fetch(path, expected_status)
        if path == production.MANIFEST:
            calls += 1
            if calls == 2:
                changed = json.loads(raw)
                changed["catalog_version"] = "b" * 64
                return api.json_bytes(changed)
        if path == "data/catalog.json":
            return raw + b" "
        return raw
    report = production.monitor(fetch, root, detail_sample=2, expect_current=True)
    assert status(report, "artifact:catalog") == "inconclusive"
    assert status(report, "deployment_stability") == "inconclusive"
    assert report["overall"] == "inconclusive"


@pytest.mark.parametrize("path", ["../bad", "/absolute", "https://evil.org/x", "data/%2f", "//evil.org", "data/../x", "x?y"])
def test_unsafe_paths_never_fetched(path):
    with pytest.raises(production.ProbeError, match="Unsafe"):
        production.check_path(path)


def test_sitemap_rejects_duplicate_and_wrong_inventory(release):
    root, output, fetch = release
    path = output / "sitemap.xml"
    path.write_bytes(path.read_bytes().replace(b"</urlset>", b"<url><loc>" + production.BASE.encode() + b"</loc></url></urlset>"))
    report = production.monitor(fetch, root, detail_sample=2, expect_current=True)
    assert status(report, "sitemap") == "fail"


def test_broken_canonical_route_detected(release):
    root, output, fetch = release
    path = output / "dataset/cifar-10/index.html"
    path.write_text(path.read_text().replace('rel="canonical"', 'rel="bogus"'))
    report = production.monitor(fetch, root, detail_sample=2)
    assert status(report, "route:dataset/cifar-10/") == "fail"


class Response:
    def __init__(self, status):
        self.code = status
    def read(self, amount):
        return b""
    def __enter__(self):
        return self
    def __exit__(self, *args):
        return None


@pytest.mark.parametrize("codes,expected", [([404, 404], "fail"), ([404, 503], "inconclusive"), ([429, 429], "inconclusive"), ([503, 503], "inconclusive")])
def test_fetcher_retries_and_categorizes_http_status(monkeypatch, codes, expected):
    fetch = production.HttpFetcher()
    responses = iter(codes)
    monkeypatch.setattr(fetch.opener, "open", lambda *args, **kwargs: Response(next(responses)))
    monkeypatch.setattr(production.time, "sleep", lambda _: None)
    with pytest.raises(production.ProbeError) as error:
        fetch("api/v1/manifest.json")
    assert error.value.status == expected
    assert fetch.requests == 2


def test_truncated_content_length_is_transport_inconclusive(monkeypatch):
    fetch = production.HttpFetcher()
    response = Response(200)
    response.headers = {"Content-Length": "100"}
    monkeypatch.setattr(fetch.opener, "open", lambda *args, **kwargs: response)
    monkeypatch.setattr(production.time, "sleep", lambda _: None)
    with pytest.raises(production.ProbeError, match="Incomplete HTTP response body") as error:
        fetch("data/catalog.json")
    assert error.value.status == "inconclusive"


def test_sitemap_rejects_utf16_hidden_dtd(release):
    root, output, fetch = release
    payload = '<?xml version="1.0" encoding="UTF-16"?><!DOCTYPE urlset [<!ENTITY x "unexpected">]><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>&x;</loc></url></urlset>'
    (output / "sitemap.xml").write_bytes(payload.encode("utf-16"))
    report = production.monitor(fetch, root, detail_sample=2, expect_current=True)
    assert status(report, "sitemap") == "fail"
