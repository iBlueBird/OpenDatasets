#!/usr/bin/env python3
"""Exercise the installed SDK and CLI against actual generated API bytes over loopback."""
from __future__ import annotations

import argparse
import csv
import io
import json
import subprocess
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from bluebird_opendatasets import Client, DatasetNotFoundError, OfflineError, export_citations, export_csv, export_json


def run(dist: Path) -> None:
    canonical = json.loads((dist / "data/catalog.json").read_text(encoding="utf-8"))
    manifest = json.loads((dist / "api/v1/manifest.json").read_text(encoding="utf-8"))
    expected = next(record for record in canonical if record["slug"] == "cifar-10")
    # Serve a closed set of files (not arbitrary translated request paths).
    files = {
        "/OpenDatasets/" + path: (dist / path).read_bytes()
        for path in (
            "api/v1/manifest.json", "api/v1/datasets.json",
            "api/v1/categories.json", "api/v1/release.json",
            "data/catalog.json", "data/datasets/cifar-10.json",
        )
    }
    requests: list[str] = []

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            requests.append(self.path)
            data = files.get(self.path)
            if data is None:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *_args: object) -> None:
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    worker = threading.Thread(target=server.serve_forever, daemon=True)
    worker.start()
    base = f"http://127.0.0.1:{server.server_port}/OpenDatasets/"
    with tempfile.TemporaryDirectory(prefix="od-sdk-smoke-") as directory:
        cache_dir = Path(directory) / "cache"

        def cli(*args: str, offline: bool = False, expect_success: bool = True) -> subprocess.CompletedProcess:
            command = [
                sys.executable, "-m", "bluebird_opendatasets",
                "--base-url", base, "--cache-dir", str(cache_dir), "--timeout", "5", "--retries", "0",
            ]
            if offline:
                command.append("--offline")
            result = subprocess.run(
                command + list(args), capture_output=True, text=True, encoding="utf-8", timeout=30, check=False,
            )
            if expect_success:
                assert result.returncode == 0, (args, result.stderr)
            return result

        try:
            client = Client(base_url=base, cache_dir=cache_dir, retries=0)
            assert client.manifest() == manifest
            assert client.get("cifar-10") == expected
            assert "/OpenDatasets/data/catalog.json" not in requests
            assert "/OpenDatasets/data/datasets/cifar-10.json" in requests
            assert client.catalog() == canonical
            assert client.catalog() == canonical and len(client.listing()) == len(canonical)
            assert len({row["id"] for row in canonical}) == len(canonical)
            selected = client.search("cifar-10", modality="vision", category="computer-vision")
            assert any(row["id"] == expected["id"] for row in selected)
            assert client.stats()["dataset_count"] == len(canonical)
            assert client.release()["catalog_sha256"] == manifest["catalog"]["sha256"]
            assert len(client.categories()) == 7
            assert json.loads(export_json([expected])) == [expected]
            assert list(csv.DictReader(io.StringIO(export_csv([expected]))))[0]["slug"] == "cifar-10"
            assert json.loads(export_citations([expected], format="json"))[0]["citation"] == expected["citation"]
            assert json.loads(cli("info", "cifar-10").stdout) == expected
            assert json.loads(cli("stats").stdout)["dataset_count"] == len(canonical)
            assert json.loads(cli("search", "cifar-10", "--modality", "vision").stdout)
            assert json.loads(cli("export", "--query", "cifar-10", "--format", "json").stdout)
            assert "cifar-10" in cli("export", "--query", "cifar-10", "--format", "csv").stdout
            assert json.loads(cli("cite", "cifar-10", "--format", "json").stdout)
            assert json.loads(cli("cache", "info").stdout)["has_manifest"]
            try:
                client.get("not-a-real-dataset-123")
            except DatasetNotFoundError:
                pass
            else:
                raise AssertionError("Unknown ID was accepted")
        finally:
            server.shutdown()
            server.server_close()
            worker.join(timeout=5)

        # The server is stopped: these must be served by validated cache only.
        offline = Client(base_url=base, cache_dir=cache_dir, offline=True, retries=0)
        assert offline.catalog() == canonical
        assert offline.get("cifar-10") == expected
        assert offline.stats()["dataset_count"] == len(canonical)
        assert json.loads(cli("info", "cifar-10", offline=True).stdout) == expected
        assert json.loads(cli("cache", "clear", "--yes", offline=True).stdout)["removed"] > 0
        try:
            Client(base_url=base, cache_dir=cache_dir, offline=True).manifest()
        except OfflineError:
            pass
        else:
            raise AssertionError("Cleared cache was unexpectedly available")
        failure = cli("info", "cifar-10", offline=True, expect_success=False)
        assert failure.returncode == 1 and failure.stderr
    print(f"[OK] Installed metadata SDK + CLI: {len(canonical)} canonical records, all six CLI command families, offline round trip")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", type=Path, default=Path("frontend/dist"))
    run(parser.parse_args().dist)
