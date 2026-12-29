"""CLI dispatch and user-facing error handling without external network calls."""

import json
from pathlib import Path
from unittest.mock import Mock

import pytest

from bluebird_opendatasets import CitationUnavailableError, OfflineError
from bluebird_opendatasets import cli


@pytest.fixture
def record():
    return {
        "schema_version": "1.0.0",
        "id": "fixture-vision",
        "slug": "fixture-vision",
        "name": "Fixture Vision",
        "description": "Synthetic metadata fixture for CLI tests only.",
        "homepage_url": "https://example.org/dataset",
        "publisher": {"name": "Fixture Publisher", "type": "academic"},
        "modalities": ["vision"],
        "tasks": ["classification"],
        "tags": ["fixture"],
        "license": {"status": "verified_open", "name": "MIT", "spdx_id": "MIT"},
        "source_references": [],
        "verification": {"status": "verified"},
        "citation": {
            "paper_title": "Fixture Paper",
            "paper_url": "https://example.org/paper",
            "bibtex": "@article{fixture, title={Fixture Paper}, year={2026}}",
        },
    }


@pytest.fixture
def client(monkeypatch, record):
    instance = Mock()
    instance.search.return_value = [record]
    instance.get.return_value = record
    instance.stats.return_value = {"dataset_count": 1, "modalities": {"vision": 1}}
    instance.cache_info.return_value = {"path": "/tmp/example-cache", "files": 2, "bytes": 50, "has_manifest": True}
    instance.clear_cache.return_value = 2
    constructor = Mock(return_value=instance)
    monkeypatch.setattr(cli, "Client", constructor)
    return instance, constructor


def test_search_forwards_client_and_filters(client, record, capsys, tmp_path):
    instance, constructor = client
    args = [
        "--offline", "--base-url", "http://127.0.0.1:8000/", "--cache-dir", str(tmp_path),
        "--timeout", "1.5", "--retries", "0", "search", "fixture dataset", "--modality", "vision",
        "--task", "classification", "--license", "verified_open", "--language", "en", "--year", "2026",
        "--category", "computer-vision", "--file-format", "png", "--geography", "Bangladesh",
        "--verified-only", "--limit", "4",
    ]
    assert cli.main(args) == 0
    constructor.assert_called_once_with(
        offline=True, base_url="http://127.0.0.1:8000/", cache_dir=tmp_path, timeout=1.5, retries=0,
    )
    instance.search.assert_called_once_with(
        "fixture dataset", modality="vision", task="classification", license="verified_open",
        language="en", year=2026, category="computer-vision", format="png", geography="Bangladesh",
        verified_only=True, limit=4,
    )
    captured = capsys.readouterr()
    assert json.loads(captured.out) == [record]
    assert not captured.err


@pytest.mark.parametrize(("args", "method"), [(["stats"], "stats"), (["cache", "info"], "cache_info")])
def test_json_views(client, args, method, capsys):
    instance, _ = client
    assert cli.main(args) == 0
    getattr(instance, method).assert_called_once_with()
    assert json.loads(capsys.readouterr().out) == getattr(instance, method).return_value


def test_info_returns_exact_record(client, record, capsys):
    instance, _ = client
    assert cli.main(["info", record["id"]]) == 0
    instance.get.assert_called_once_with(record["id"])
    assert json.loads(capsys.readouterr().out) == record


def test_json_export_file_and_existing_file_safety(client, record, tmp_path, capsys):
    output = tmp_path / "results.json"
    args = ["export", "--query", "vision", "--format", "json", "-o", str(output)]
    assert cli.main(args) == 0
    assert json.loads(output.read_text(encoding="utf-8")) == [record]
    assert not capsys.readouterr().out
    original = output.read_bytes()
    assert cli.main(args) == 1
    captured = capsys.readouterr()
    assert not captured.out
    assert "exists" in captured.err.lower()
    assert output.read_bytes() == original


def test_csv_export_and_citation(client, record, capsys):
    assert cli.main(["export", "--format", "csv", "--query", "fixture"]) == 0
    captured = capsys.readouterr()
    assert record["id"] in captured.out
    assert not captured.err
    assert cli.main(["cite", record["id"]]) == 0
    assert record["citation"]["bibtex"] in capsys.readouterr().out


def test_cache_clear_requires_confirmation(client, capsys):
    instance, _ = client
    with pytest.raises(SystemExit) as error:
        cli.main(["cache", "clear"])
    assert error.value.code == 2
    assert "--yes" in capsys.readouterr().err
    instance.clear_cache.assert_not_called()
    assert cli.main(["cache", "clear", "--yes"]) == 0
    instance.clear_cache.assert_called_once_with()
    assert json.loads(capsys.readouterr().out) == {"removed": 2}


@pytest.mark.parametrize("args", [
    [], ["--timeout", "NaN", "stats"], ["--timeout", "0", "stats"], ["--timeout", "121", "stats"],
    ["--retries", "-1", "stats"], ["--retries", "6", "stats"], ["search", "--limit", "-1"],
    ["search", "--year", "26"], ["export", "--format", "xml"],
    ["info"], ["cite", "fixture-vision", "--format", "unsupported"],
])
def test_bad_args_never_construct_client(client, args, capsys):
    _, constructor = client
    with pytest.raises(SystemExit) as error:
        cli.main(args)
    assert error.value.code == 2
    constructor.assert_not_called()
    captured = capsys.readouterr()
    assert "error:" in captured.err.lower()
    assert not captured.out


@pytest.mark.parametrize("error", [OfflineError("No cached manifest"), CitationUnavailableError("No supplied citation")])
def test_operational_errors_report_without_traceback(client, error, capsys):
    instance, _ = client
    instance.get.side_effect = error
    assert cli.main(["--offline", "info", "fixture-vision"]) == 1
    captured = capsys.readouterr()
    assert not captured.out
    assert str(error) in captured.err
    assert "Traceback" not in captured.err


def test_output_refuses_existing_symlink(client, tmp_path, capsys):
    target = tmp_path / "original.txt"
    target.write_text("unchanged", encoding="utf-8")
    link = tmp_path / "alias.json"
    try:
        link.symlink_to(target)
    except (OSError, NotImplementedError):
        pytest.skip("symlink creation unavailable on this filesystem")
    assert cli.main(["export", "-o", str(link)]) == 1
    assert target.read_text(encoding="utf-8") == "unchanged"
    assert not capsys.readouterr().out


def test_cache_backed_cli_offline_roundtrip(monkeypatch, record, tmp_path, capsys):
    """Exercise real client + cache + exports, with only transport mocked."""
    import hashlib

    from bluebird_opendatasets._http import Transport

    version = "a" * 64
    responses: dict[str, bytes] = {}
    def add(path, value):
        raw = json.dumps(value, ensure_ascii=False).encode("utf-8")
        responses[path] = raw
        return {"path": path, "sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw)}

    catalog = add("data/catalog.json", [record])
    detail = add("data/datasets/fixture-vision.json", {"version": version, "dataset": record, "related": []})
    listing = add("api/v1/datasets.json", [{
        "id": record["id"], "slug": record["slug"], "categories": ["computer-vision"], **detail,
    }])
    categories = add("api/v1/categories.json", [{
        "id": "computer-vision", "name": "Computer Vision", "description": "Fixture.", "dataset_count": 1,
    }])
    release = add("api/v1/release.json", {
        "api_version": "1.0", "schema_version": "1.0.0", "catalog_version": version,
        "catalog_sha256": catalog["sha256"], "dataset_count": 1,
    })
    add("api/v1/manifest.json", {
        "api_version": "1.0", "schema_version": "1.0.0", "catalog_version": version,
        "dataset_count": 1, "catalog": catalog, "datasets": listing, "categories": categories, "release": release,
    })
    requests = []

    def transport_get(self, path, maximum):
        requests.append(path)
        assert len(responses[path]) <= maximum
        return responses[path]

    monkeypatch.setattr(Transport, "get", transport_get)
    global_args = ["--cache-dir", str(tmp_path)]
    assert cli.main([*global_args, "search", "--category", "computer-vision"]) == 0
    assert json.loads(capsys.readouterr().out) == [record]
    assert "api/v1/manifest.json" in requests
    assert "data/catalog.json" in requests
    assert "api/v1/datasets.json" in requests
    assert cli.main([*global_args, "stats"]) == 0
    assert json.loads(capsys.readouterr().out)["dataset_count"] == 1
    assert cli.main([*global_args, "info", record["slug"]]) == 0
    assert json.loads(capsys.readouterr().out) == record
    assert detail["path"] in requests

    def unexpected_network(*args, **kwargs):
        pytest.fail("offline CLI attempted a request")

    monkeypatch.setattr(Transport, "get", unexpected_network)
    offline_args = [*global_args, "--offline"]
    assert cli.main([*offline_args, "info", record["slug"]]) == 0
    assert json.loads(capsys.readouterr().out) == record
    assert cli.main([*offline_args, "export", "--format", "json"]) == 0
    assert json.loads(capsys.readouterr().out) == [record]
    assert cli.main([*offline_args, "cache", "clear", "--yes"]) == 0
    assert json.loads(capsys.readouterr().out)["removed"] >= 1
    assert cli.main([*offline_args, "info", record["slug"]]) == 1
    assert "cached" in capsys.readouterr().err.lower()


def test_version_is_available_without_network(client, capsys):
    from bluebird_opendatasets import __version__

    _, constructor = client
    with pytest.raises(SystemExit) as error:
        cli.main(["--version"])
    assert error.value.code == 0
    assert capsys.readouterr().out.strip() == "bluebird-opendatasets " + __version__
    constructor.assert_not_called()
