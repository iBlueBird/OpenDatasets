"""SDK contract and security regression tests using deterministic mocked HTTP."""
from __future__ import annotations

import csv
import gzip
import hashlib
import io
import json
from copy import deepcopy
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.error import HTTPError, URLError

import pytest

from bluebird_opendatasets import (
    CacheError,
    CitationUnavailableError,
    Client,
    DatasetNotFoundError,
    IntegrityError,
    NetworkError,
    OfflineError,
    export_citations,
    export_csv,
    export_json,
)
from bluebird_opendatasets._http import normalize_base_url

BASE = "https://example.org/OpenDatasets/"
VERSION = "c" * 64


def _encode(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True).encode("utf-8")


def _descriptor(path, raw):
    return {"path": path, "sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw)}


def _record(identifier, name, *, verified=True):
    return {
        "schema_version": "1.0.0", "id": identifier, "slug": identifier, "name": name,
        "description": "Research dataset for visual classification",
        "homepage_url": "https://publisher.example/", "publisher": {"name": "Test Lab", "type": "academic"},
        "modalities": ["vision"], "tasks": ["image-classification"], "tags": ["medical"],
        "license": {"status": "verified_open", "name": "CC BY 4.0", "spdx_id": "CC-BY-4.0"},
        "source_references": [{"title": "Source", "url": "https://publisher.example/", "type": "official_website"}],
        "verification": {"status": "verified" if verified else "provisional"},
        "dates": {"published": "2025-01-01"},
        "languages": ["bn"], "size": {"file_formats": ["png"]}, "geographic_coverage": ["Bangladesh"],
        "breakdown": [{"label": "images", "value": 10, "unit": "images"}],
        "citation": {"paper_title": "Example paper", "bibtex": "@article{test,title={Example}}"},
    }


@pytest.fixture
def artifacts():
    rows = [_record("sample-one", "Medical Images"), _record("sample-two", "Other Images", verified=False)]
    paths = {}
    entries = []
    for row in rows:
        path = f"data/datasets/{row['slug']}.json"
        paths[path] = _encode({"version": VERSION, "dataset": row, "related": []})
        entries.append({**_descriptor(path, paths[path]), "id": row["id"], "slug": row["slug"], "categories": ["computer-vision"]})
    paths["data/catalog.json"] = _encode(rows)
    paths["api/v1/datasets.json"] = _encode(entries)
    paths["api/v1/categories.json"] = _encode([
        {"id": "computer-vision", "name": "Computer Vision", "description": "Visual data", "dataset_count": 2},
    ])
    release = {"api_version": "1.0", "schema_version": "1.0.0", "catalog_version": VERSION, "dataset_count": 2}
    paths["api/v1/release.json"] = _encode({**release, "catalog_sha256": hashlib.sha256(paths["data/catalog.json"]).hexdigest()})
    manifest = {
        **release,
        **{key: _descriptor(path, paths[path]) for key, path in {
            "catalog": "data/catalog.json", "datasets": "api/v1/datasets.json",
            "categories": "api/v1/categories.json", "release": "api/v1/release.json",
        }.items()},
    }
    paths["api/v1/manifest.json"] = _encode(manifest)
    return rows, paths


def _replace_artifact(paths, key, value):
    manifest = json.loads(paths["api/v1/manifest.json"])
    path = manifest[key]["path"]
    paths[path] = _encode(value)
    manifest[key] = _descriptor(path, paths[path])
    paths["api/v1/manifest.json"] = _encode(manifest)


class _Response(io.BytesIO):
    status = 200

    def __init__(self, raw, headers=None):
        super().__init__(raw)
        self.headers = headers or {"Content-Length": str(len(raw))}


def _mock(client, paths, monkeypatch):
    requests = []

    def request(req, timeout):
        assert req.full_url.startswith(client.base_url)
        path = req.full_url.removeprefix(client.base_url)
        requests.append(path)
        assert timeout == client._transport.timeout
        return _Response(paths[path])

    monkeypatch.setattr(client._transport._opener, "open", request)
    return requests


def test_manifest_listing_single_record_and_offline_get(artifacts, tmp_path, monkeypatch):
    rows, paths = artifacts
    client = Client(BASE, tmp_path)
    requests = _mock(client, paths, monkeypatch)
    assert client.manifest()["dataset_count"] == 2
    assert client.get("sample-one") == rows[0]
    assert requests == ["api/v1/manifest.json", "api/v1/datasets.json", "data/datasets/sample-one.json"]
    assert client.get("sample-one") == rows[0]
    assert len(requests) == 3
    cached = Client(BASE, tmp_path, offline=True)
    monkeypatch.setattr(cached._transport, "get", lambda *args: pytest.fail("Offline network access"))
    assert cached.get("sample-one") == rows[0]
    assert cached.cache_info()["files"] == 3
    with pytest.raises(OfflineError, match="Not cached"):
        cached.get("sample-two")
    with pytest.raises(DatasetNotFoundError):
        cached.get("unavailable-id")


def test_catalog_search_filters_stats_release_offline(artifacts, tmp_path, monkeypatch):
    rows, paths = artifacts
    client = Client(BASE, tmp_path)
    requests = _mock(client, paths, monkeypatch)
    assert client.catalog() == rows
    assert client.get("sample-one") == rows[0]
    # Once loaded, full canonical records avoid additional requests.
    assert requests == ["api/v1/manifest.json", "data/catalog.json"]
    assert client.search(
        "medical images", modality="VISION", task="image-classification",
        license="CC-by-4.0", language="BN", year=2025, format="png",
        geography="bangladesh", category="computer-vision", verified_only=True,
    ) == rows[:1]
    assert client.search("images", limit=1) == rows[:1]
    assert client.search("images", limit=0) == []
    assert client.search("unmatched") == []
    assert client.stats()["licenses"] == {"verified_open": 2}
    assert client.stats()["verification"] == {"provisional": 1, "verified": 1}
    assert client.stats()["categories"] == {"computer-vision": 2}
    assert client.release()["catalog_version"] == VERSION
    offline = Client(BASE, tmp_path, offline=True)
    monkeypatch.setattr(offline._transport, "get", lambda *args: pytest.fail("Offline network access"))
    assert offline.catalog() == rows
    assert offline.stats() == client.stats()
    assert offline.search("medical images", category="computer-vision", verified_only=True) == rows[:1]
    assert offline.release() == client.release()


def test_offline_get_falls_back_to_cached_catalog(artifacts, tmp_path, monkeypatch):
    rows, paths = artifacts
    client = Client(BASE, tmp_path)
    _mock(client, paths, monkeypatch)
    client.catalog()
    offline = Client(BASE, tmp_path, offline=True)
    assert offline.get("sample-one") == rows[0]


def test_returned_metadata_mutation_does_not_poison_client(artifacts, tmp_path, monkeypatch):
    rows, paths = artifacts
    client = Client(BASE, tmp_path)
    _mock(client, paths, monkeypatch)
    manifest = client.manifest()
    manifest["catalog"]["path"] = "evil.json"
    catalog = client.catalog()
    catalog[0]["name"] = "Changed"
    assert client.catalog() == rows
    listing = client.listing()
    listing[0]["path"] = "evil.json"
    assert client.listing()[0]["path"] == "data/datasets/sample-one.json"


@pytest.mark.parametrize("path", ["https://evil.example/catalog.json", "//evil.example/data.json", "../data.json", "data/catalog.json?x=1"])
def test_manifest_path_exact_allowlist(artifacts, tmp_path, monkeypatch, path):
    _, paths = artifacts
    manifest = json.loads(paths["api/v1/manifest.json"])
    manifest["catalog"]["path"] = path
    paths["api/v1/manifest.json"] = _encode(manifest)
    client = Client(BASE, tmp_path)
    requests = _mock(client, paths, monkeypatch)
    with pytest.raises(IntegrityError, match="descriptor"):
        client.catalog()
    assert requests == ["api/v1/manifest.json"]
    assert client.cache_info()["files"] == 0


@pytest.mark.parametrize("mutation", ["version", "schema", "bool", "size", "sha"])
def test_bad_manifest_contract(artifacts, tmp_path, monkeypatch, mutation):
    _, paths = artifacts
    manifest = json.loads(paths["api/v1/manifest.json"])
    if mutation == "version":
        manifest["api_version"] = "2.0"
    elif mutation == "schema":
        manifest["schema_version"] = "1.0.1"
    elif mutation == "bool":
        manifest["dataset_count"] = True
    elif mutation == "size":
        manifest["catalog"]["bytes"] = 2**31
    else:
        manifest["catalog"]["sha256"] = "not-a-digest"
    paths["api/v1/manifest.json"] = _encode(manifest)
    client = Client(BASE, tmp_path)
    _mock(client, paths, monkeypatch)
    with pytest.raises(IntegrityError):
        client.manifest()


@pytest.mark.parametrize("bad", [b'{"a":1,"a":2}', b'{"x":NaN}', b'{"x":1e999}', b'<html>404</html>', b'\xff'])
def test_invalid_json_failed_closed(bad, tmp_path, monkeypatch):
    client = Client(BASE, tmp_path)
    _mock(client, {"api/v1/manifest.json": bad}, monkeypatch)
    with pytest.raises(IntegrityError, match="JSON"):
        client.manifest()


def test_wrong_snapshot_path_blocked(artifacts, tmp_path, monkeypatch):
    _, paths = artifacts
    listing = json.loads(paths["api/v1/datasets.json"])
    listing[0]["path"] = "data/datasets/sample-two.json"
    _replace_artifact(paths, "datasets", listing)
    client = Client(BASE, tmp_path)
    requests = _mock(client, paths, monkeypatch)
    with pytest.raises(IntegrityError):
        client.get("sample-one")
    assert requests == ["api/v1/manifest.json", "api/v1/datasets.json"]


@pytest.mark.parametrize("mutation", ["version", "identity", "related", "byte", "checksum"])
def test_snapshot_integrity_checks(artifacts, tmp_path, monkeypatch, mutation):
    _, paths = artifacts
    listing = json.loads(paths["api/v1/datasets.json"])
    path = listing[0]["path"]
    snapshot = json.loads(paths[path])
    if mutation == "version":
        snapshot["version"] = "d" * 64
    if mutation == "identity":
        snapshot["dataset"]["id"] = "different-id"
    if mutation == "related":
        snapshot["related"] = [snapshot["dataset"]]
    raw = _encode(snapshot)
    if mutation == "byte":
        raw += b" "
    if mutation == "checksum":
        raw = raw.replace(b"Medical", b"Unclear")
    paths[path] = raw
    if mutation not in {"byte", "checksum"}:
        listing[0].update(_descriptor(path, raw))
    _replace_artifact(paths, "datasets", listing)
    client = Client(BASE, tmp_path)
    _mock(client, paths, monkeypatch)
    with pytest.raises(IntegrityError):
        client.get("sample-one")


def test_duplicate_canonical_catalog_record_rejected(artifacts, tmp_path, monkeypatch):
    rows, paths = artifacts
    _replace_artifact(paths, "catalog", [rows[0], rows[0]])
    client = Client(BASE, tmp_path)
    _mock(client, paths, monkeypatch)
    with pytest.raises(IntegrityError, match="Duplicate"):
        client.catalog()


def test_release_mismatch_rejected(artifacts, tmp_path, monkeypatch):
    _, paths = artifacts
    release = json.loads(paths["api/v1/release.json"])
    release["catalog_sha256"] = "a" * 64
    _replace_artifact(paths, "release", release)
    client = Client(BASE, tmp_path)
    _mock(client, paths, monkeypatch)
    with pytest.raises(IntegrityError, match="Release"):
        client.release()


@pytest.mark.parametrize("identifier", ["../dataset", "https://example.org/x", "foo/bar", "%2e%2e", "a\nb"])
def test_invalid_get_does_not_network(tmp_path, monkeypatch, identifier):
    client = Client(BASE, tmp_path)
    monkeypatch.setattr(client._transport, "get", lambda *args: pytest.fail("Unexpected network access"))
    with pytest.raises(DatasetNotFoundError):
        client.get(identifier)


def test_cache_corruption_and_clear_does_not_touch_unrelated(artifacts, tmp_path, monkeypatch):
    _, paths = artifacts
    client = Client(BASE, tmp_path)
    _mock(client, paths, monkeypatch)
    client.catalog()
    cache_path = client._cache.path
    manifest = json.loads(paths["api/v1/manifest.json"])
    (cache_path / (manifest["catalog"]["sha256"] + ".json")).write_bytes(b"bad")
    (cache_path / "unrelated.txt").write_text("keep")
    offline = Client(BASE, tmp_path, offline=True)
    with pytest.raises(IntegrityError, match="Cached artifact"):
        offline.catalog()
    assert offline.clear_cache() == 2
    assert (cache_path / "unrelated.txt").read_text() == "keep"
    with pytest.raises(OfflineError, match="manifest"):
        offline.catalog()


def test_cache_is_namespaced_and_symlinks_not_followed(artifacts, tmp_path, monkeypatch):
    _, paths = artifacts
    client = Client(BASE, tmp_path)
    _mock(client, paths, monkeypatch)
    client.manifest()
    independent = Client("https://other.example.org/OpenDatasets/", tmp_path, offline=True)
    assert independent.cache_info()["files"] == 0
    with pytest.raises(OfflineError):
        independent.manifest()
    outside = tmp_path / "outside.txt"
    outside.write_text("unchanged")
    manifest_path = client._cache.path / "manifest.json"
    manifest_path.unlink()
    try:
        manifest_path.symlink_to(outside)
    except (OSError, NotImplementedError):
        pytest.skip("Symlinks unavailable")
    offline = Client(BASE, tmp_path, offline=True)
    with pytest.raises(CacheError):
        offline.manifest()
    assert offline.clear_cache() == 1
    assert outside.read_text() == "unchanged"


def test_retry_transient_errors_bounded(artifacts, tmp_path, monkeypatch):
    _, paths = artifacts
    client = Client(BASE, tmp_path, retries=2, timeout=0.5)
    attempts = []

    def fail_then_succeed(req, timeout):
        attempts.append(timeout)
        if len(attempts) == 1:
            raise HTTPError(req.full_url, 503, "Unavailable", {}, None)
        if len(attempts) == 2:
            raise URLError(TimeoutError())
        return _Response(paths["api/v1/manifest.json"])

    monkeypatch.setattr(client._transport._opener, "open", fail_then_succeed)
    monkeypatch.setattr("bluebird_opendatasets._http.time.sleep", lambda _: None)
    assert client.manifest()["dataset_count"] == 2
    assert attempts == [0.5, 0.5, 0.5]


@pytest.mark.parametrize("status,expected_attempts", [(404, 1), (403, 1), (429, 3), (502, 3)])
def test_retry_exhaustion_no_second_request_on_permanent_errors(tmp_path, monkeypatch, status, expected_attempts):
    client = Client(BASE, tmp_path, retries=2)
    attempts = []

    def fail(req, timeout):
        attempts.append(req.full_url)
        raise HTTPError(req.full_url, status, "error", {}, None)

    monkeypatch.setattr(client._transport._opener, "open", fail)
    monkeypatch.setattr("bluebird_opendatasets._http.time.sleep", lambda _: None)
    with pytest.raises(NetworkError, match=f"HTTP {status}"):
        client.manifest()
    assert len(attempts) == expected_attempts


@pytest.mark.parametrize("length,encoding,body", [
    ("999999999", "identity", b"{}"), ("-1", "identity", b"{}"),
    ("not-a-number", "identity", b"{}"), ("2", "gzip", b"{}"),
])
def test_bounded_response_header(length, encoding, body, tmp_path, monkeypatch):
    client = Client(BASE, tmp_path)
    monkeypatch.setattr(client._transport._opener, "open", lambda *args, **kwargs: _Response(
        body, {"Content-Length": length, "Content-Encoding": encoding},
    ))
    with pytest.raises(IntegrityError):
        client.manifest()


def test_response_without_length_still_bounded(tmp_path, monkeypatch):
    client = Client(BASE, tmp_path)
    monkeypatch.setattr(client._transport._opener, "open", lambda *args, **kwargs: _Response(
        b"x" * (1024 * 1024 + 1), {"Content-Type": "application/json"},
    ))
    with pytest.raises(IntegrityError, match="size limit"):
        client.manifest()


def test_real_http_redirect_is_not_followed(tmp_path):
    requests = []

    class Redirect(BaseHTTPRequestHandler):
        def do_GET(self):
            requests.append(self.path)
            self.send_response(302)
            self.send_header("Location", "/outside.json")
            self.end_headers()

        def log_message(self, *_):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Redirect)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        client = Client(f"http://127.0.0.1:{server.server_port}/", tmp_path)
        with pytest.raises(NetworkError, match="HTTP 302"):
            client.manifest()
        assert requests == ["/api/v1/manifest.json"]
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


@pytest.mark.parametrize("url", [
    "http://example.org/", "file:///tmp/catalog", "https://example.org/a/../b/", "https://user:pw@example.org/",
    "https://example.org/?x=1", "https://example.org/#x", "https://example.org/evil\\path",
    "https://example.org/%2e%2e/", "http://127.0.0.1.example.org/", "https://example.org:bad/",
])
def test_invalid_base_url(url):
    with pytest.raises(ValueError):
        normalize_base_url(url)


@pytest.mark.parametrize("timeout,retries", [(0, 0), (-1, 0), (float("inf"), 0), (True, 0), (10, -1), (10, 6), (10, True)])
def test_invalid_transport_configuration(timeout, retries):
    with pytest.raises(ValueError):
        Client(BASE, timeout=timeout, retries=retries)


def test_exports_preserve_and_protect_formula_cells(artifacts):
    rows, _ = artifacts
    row = deepcopy(rows[0])
    row["name"] = " =HYPERLINK(\"https://evil.example/\",\"click\")"
    row["description"] = "\t@danger"
    assert json.loads(export_json([row])) == [row]
    parsed = next(csv.DictReader(io.StringIO(export_csv([row]))))
    assert parsed["name"] == "'" + row["name"]
    assert parsed["description"] == "'" + row["description"]
    assert json.loads(parsed["publisher"]) == row["publisher"]
    assert json.loads(parsed["breakdown"]) == row["breakdown"]
    assert export_citations([row]) == row["citation"]["bibtex"] + "\n"
    assert json.loads(export_citations([row], "json")) == [{"id": row["id"], "citation": row["citation"]}]
    del row["citation"]
    with pytest.raises(CitationUnavailableError):
        export_citations([row])


def test_malformed_geography_fails_closed(artifacts, tmp_path, monkeypatch):
    rows, paths = artifacts
    rows[0]["geographic_coverage"] = {"region": "Bangladesh"}
    _replace_artifact(paths, "catalog", rows)
    client = Client(BASE, tmp_path)
    _mock(client, paths, monkeypatch)
    with pytest.raises(IntegrityError, match="geographic_coverage"):
        client.search(geography="Bangladesh")


def test_truncated_http_is_wrapped(tmp_path, monkeypatch):
    from http.client import IncompleteRead

    client = Client(BASE, tmp_path, retries=0)

    def broken(req, timeout):
        raise IncompleteRead(b"partial", 20)

    monkeypatch.setattr(client._transport._opener, "open", broken)
    with pytest.raises(NetworkError, match="Network error"):
        client.manifest()


def test_new_client_pins_manifest_refreshes_only_explicitly(artifacts, tmp_path, monkeypatch):
    _, paths = artifacts
    client = Client(BASE, tmp_path)
    requests = _mock(client, paths, monkeypatch)
    assert client.manifest()["catalog_version"] == VERSION
    metadata = json.loads(paths["api/v1/manifest.json"])
    metadata["catalog_version"] = "a" * 64
    paths["api/v1/manifest.json"] = _encode(metadata)
    assert client.manifest()["catalog_version"] == VERSION
    assert len(requests) == 1
    assert client.refresh()["catalog_version"] == "a" * 64
    assert len(requests) == 2


def test_no_api_base_redirects_or_query_params():
    assert normalize_base_url("HTTPS://Example.ORG:443/OpenDatasets") == BASE
    assert normalize_base_url("http://127.0.0.1:1234/root") == "http://127.0.0.1:1234/root/"


def test_csv_header_and_leading_control_formula_protection(artifacts):
    rows, _ = artifacts
    row = deepcopy(rows[0])
    row["=EVIL()"] = "\ufeff@danger"
    parsed = next(csv.DictReader(io.StringIO(export_csv([row]))))
    assert parsed["'=EVIL()"] == "'\ufeff@danger"


@pytest.mark.parametrize("wrong", [False, True])
def test_gzip_catalog_keeps_manifest_checksum_and_offline_cache(artifacts, tmp_path, monkeypatch, wrong):
    rows, paths = artifacts
    client = Client(BASE, tmp_path)
    raw = paths["data/catalog.json"]
    if wrong:
        # Same byte count and valid JSON, but not the manifest's SHA-256.
        raw = raw.replace(b"Medical Images", b"Another Images")
    wire = gzip.compress(raw, mtime=0)

    def request(req, timeout):
        path = req.full_url.removeprefix(BASE)
        if path == "data/catalog.json":
            assert "gzip" in req.get_header("Accept-encoding")
            return _Response(wire, {"Content-Length": str(len(wire)), "Content-Encoding": "gzip"})
        return _Response(paths[path])

    monkeypatch.setattr(client._transport._opener, "open", request)
    if wrong:
        with pytest.raises(IntegrityError, match="Checksum or byte length mismatch"):
            client.catalog()
        assert client.cache_info()["files"] == 1
    else:
        assert client.catalog() == rows
        offline = Client(BASE, tmp_path, offline=True)
        monkeypatch.setattr(offline._transport, "get", lambda *args: pytest.fail("Offline network access"))
        assert offline.catalog() == rows
