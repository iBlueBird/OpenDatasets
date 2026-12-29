"""Optional cross-repository local test; no CI dependency on VisionAudit.

Run against a prepared static build with reviewed VisionAudit CLI and installed SDK.
A public catalog identity is a test selector only. Synthetic pixels are NOT CIFAR-10.
No raw dataset is acquired, no report is published, and temporary artifacts are removed.
"""
import argparse
import hashlib
import json
import struct
import subprocess
import threading
import zlib
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright


def png():
    """Generate a simple 80×80 checkerboard locally without dataset/library dependencies."""
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    pixels = b"".join(b"\0" + bytes([(x // 10 + y // 10) % 2 * 255 for x in range(80)]) for y in range(80))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 80, 80, 8, 0, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(pixels)) + chunk(b"IEND", b""))


def run(command, *, success=True):
    result = subprocess.run(command, capture_output=True, text=True, timeout=120)
    assert (result.returncode == 0) == success, (command[0], result.returncode, result.stderr)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dist", type=Path)
    parser.add_argument("--visionaudit", required=True)
    parser.add_argument("--sdk-python", required=True, help="Python with local installed bluebird-opendatasets")
    parser.add_argument("--chromium")
    args = parser.parse_args()
    dist = args.dist.resolve()
    manifest = json.loads((dist / "api/v1/manifest.json").read_text())
    catalog = json.loads((dist / "data/catalog.json").read_text())
    record = next(item for item in catalog if item["slug"] == "cifar-10")
    with TemporaryDirectory(prefix="od-integration-synthetic-") as directory:
        root = Path(directory)
        (root / "OpenDatasets").symlink_to(dist, target_is_directory=True)
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=directory))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/OpenDatasets/"
        try:
            with sync_playwright() as playwright:
                options = dict(headless=True, args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--single-process"])
                if args.chromium:
                    options["executable_path"] = args.chromium
                browser = playwright.chromium.launch(**options)
                page = browser.new_page(accept_downloads=True)
                page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
                page.goto(base + "dataset/cifar-10/", wait_until="domcontentloaded")
                expect(page.get_by_role("heading", name="CIFAR-10", exact=True)).to_be_visible(timeout=60_000)
                page.get_by_text("Local dataset audit with VisionAudit (optional)", exact=True).click()
                with page.expect_download(timeout=30_000) as download:
                    page.get_by_role("button", name="Download audit descriptor (JSON)").click()
                descriptor = root / "opendatasets-audit.json"
                download.value.save_as(str(descriptor))
                browser.close()
            public = json.loads(descriptor.read_text())
            expected = {"schema_version": "1.0", "dataset_id": record["id"], "dataset_slug": record["slug"],
                        "catalog_version": manifest["catalog_version"], "catalog_url": "https://ibluebird.github.io/OpenDatasets/dataset/cifar-10/"}
            assert public == expected
            print("PASS browser export matches canonical public identity and version (external requests blocked)")

            sdk_check = """import json, sys
from bluebird_opendatasets import Client
client = Client(base_url=sys.argv[1], cache_dir=sys.argv[2], timeout=10, retries=0)
record = client.get('cifar-10')
manifest = client.manifest()
descriptor = {'schema_version':'1.0','dataset_id':record['id'],'dataset_slug':record['slug'],'catalog_version':manifest['catalog_version'],'catalog_url':'https://ibluebird.github.io/OpenDatasets/dataset/'+record['slug']+'/'}
assert len(client.listing()) == 1400
assert 'vision' in record['modalities']
print(json.dumps(descriptor))
"""
            actual = run([args.sdk_python, "-c", sdk_check, base, str(root / "sdk-cache")])
            assert json.loads(actual.stdout) == expected
            print("PASS SDK using served API v1 yields identical descriptor and 1,400 entries")
        finally:
            server.shutdown()
            server.server_close()

        # This fixture tests the protocol only. It is intentionally NOT a CIFAR-10 sample.
        dataset = root / "SYNTHETIC-NOT-CIFAR10"
        for split in ("train", "test"):
            path = dataset / "images" / split
            path.mkdir(parents=True)
            (path / "synthetic.png").write_bytes(png())
            labels = dataset / "labels" / split
            labels.mkdir(parents=True)
            (labels / "synthetic.txt").write_text("0 0.5 0.5 0.5 0.5\n")
        (dataset / "classes.txt").write_text("synthetic\n")
        (dataset / "annotations.json").write_text(json.dumps({
            "images": [{"id": 1, "file_name": "train/synthetic.png", "width": 80, "height": 80},
                       {"id": 2, "file_name": "test/synthetic.png", "width": 80, "height": 80}],
            "categories": [{"id": 1, "name": "synthetic"}],
            "annotations": [{"id": i, "image_id": i, "category_id": 1, "bbox": [20, 20, 40, 40], "area": 1600, "iscrowd": 0} for i in (1, 2)],
        }))
        for mode, options in (
            ("yolo", ["--annotations", "yolo", "--image-dir", "images", "--label-dir", "labels", "--class-file", "classes.txt"]),
            ("coco", ["--annotations", "coco", "--image-dir", "images", "--annotation-file", "annotations.json"]),
        ):
            output = root / f"{mode}-output"
            run([args.visionaudit, "scan", str(dataset), "--quality", "--duplicates", "--leakage", "--statistics",
                 "--no-auto-splits", "--train-prefix", "images/train", "--test-prefix", "images/test",
                 *options, "--report-dir", str(output), "--report-format", "json"])
            report = output / "audit.json"
            payload = json.loads(report.read_text())
            association = output / "association.json"
            run([args.visionaudit, "associate", "--descriptor", str(descriptor), "--report", str(report), "--output", str(association)])
            command = [args.visionaudit, "verify-association", "--descriptor", str(descriptor), "--report", str(report), "--association", str(association)]
            run(command)
            sidecar = json.loads(association.read_text())
            assert sidecar["catalog"] == public
            assert sidecar["report"]["sha256"] == hashlib.sha256(report.read_bytes()).hexdigest()
            assert sidecar["report"]["coverage"] == payload["coverage"]
            assert sidecar["report"]["configuration_sha256"]
            assert "synthetic.png" not in association.read_text() and str(dataset) not in association.read_text()
            # Inspect enabled evidence and fail if modules were merely disabled.
            assert all(status == "complete" for status in payload["coverage"].values()), payload["coverage"]
            result = payload["result"]
            # Inspect report-field names based on the versioned result contract.
            assert result["summary"]["readable"] == 2, result["summary"]
            assert result["quality_summary"]["analyzed"] == 2
            assert result["duplicates"]["summary"]["exact_groups"] == 1
            assert result["duplicates"]["summary"]["leakage_findings"] == 1
            assert result["annotations"]["summary"]["valid_records"] == 2
            assert result["statistics"]["annotations"]["valid_objects"] == 2
            report.write_bytes(report.read_bytes() + b"\n")
            run(command, success=False)
            print(f"PASS synthetic {mode}: actual six-module scan, private association, exact report hash and tamper rejection")
    print("4 interoperation scenarios PASS; synthetic fixture only, not a real catalog dataset audit")


if __name__ == "__main__":
    main()
