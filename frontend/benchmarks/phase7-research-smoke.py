"""Browser regression for Phase 7 research features using a prepared static build.

Run: python frontend/benchmarks/phase7-research-smoke.py frontend/dist --chromium /path/to/chromium
Requires development-only Python Playwright and Chromium.
"""
import argparse
import csv
import io
import json
import re
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dist", type=Path)
    parser.add_argument("--chromium")
    parser.add_argument("--production", action="store_true", help="Test the deployed BlueBird site against the supplied build")
    args = parser.parse_args()
    dist = args.dist.resolve()
    manifest = json.loads((dist / "api/v1/manifest.json").read_text())
    canonical = json.loads((dist / "data/catalog.json").read_text())
    cifar = next(item for item in canonical if item["slug"] == "cifar-10")
    checks = []

    def passed(label):
        checks.append(label)
        print(f"PASS {len(checks)}: {label}", flush=True)

    class Handler(SimpleHTTPRequestHandler):
        def log_message(self, *_args):
            pass

    with tempfile.TemporaryDirectory() as directory:
        (Path(directory) / "OpenDatasets").symlink_to(dist, target_is_directory=True)
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=directory))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = "https://ibluebird.github.io/OpenDatasets/" if args.production else f"http://127.0.0.1:{server.server_port}/OpenDatasets/"
        with sync_playwright() as playwright:
            launch = dict(headless=True, args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--single-process"])
            if args.chromium:
                launch["executable_path"] = args.chromium
            for width, height, scheme in ((1366, 900, "light"), (390, 844, "dark")):
                browser = playwright.chromium.launch(**launch)
                page = browser.new_page(viewport={"width": width, "height": height}, color_scheme=scheme, accept_downloads=True)
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))

                def go(path):
                    response = page.goto(base + path, wait_until="domcontentloaded", timeout=60000)
                    assert response and response.status == 200, path

                def overflow():
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), page.url

                def workspace():
                    page.get_by_role("button", name=re.compile("Research workspace")).click()
                    expect(page.get_by_label("New shortlist name")).to_be_visible()

                def get_export(label):
                    with page.expect_download(timeout=30000) as download:
                        page.get_by_role("button", name=label, exact=True).click()
                    return Path(download.value.path()).read_text(encoding="utf-8")

                go("datasets/?q=cifar-10")
                card = page.get_by_test_id("dataset-card-cifar-10")
                expect(card).to_be_visible(timeout=60000)
                card.get_by_role("button", name="Bookmark CIFAR-10").click()
                workspace()
                page.get_by_label("New shortlist name").fill("Research QA shortlist")
                page.get_by_role("button", name="Create shortlist").click()
                expect(page.get_by_label("Export or edit selection")).to_contain_text("Research QA shortlist")
                card.get_by_role("button", name="Add CIFAR-10 to shortlist").click()
                expect(card.get_by_role("button", name="Remove CIFAR-10 from shortlist")).to_have_attribute("aria-pressed", "true")
                overflow()
                passed(f"{width}/{scheme}: bookmark and named shortlist independently saved")
                exported = json.loads(get_export("Export JSON"))
                assert exported["catalog_version"] == manifest["catalog_version"]
                assert exported["selection_name"] == "Research QA shortlist"
                assert exported["records"] == [cifar]
                assert exported["selection"] == [{"id": cifar["id"], "slug": "cifar-10"}]
                passed(f"{width}/{scheme}: JSON exact source metadata, catalogue version and selection")
                parsed = list(csv.DictReader(io.StringIO(get_export("Export CSV"))))
                assert len(parsed) == 1 and parsed[0]["catalog_version"] == manifest["catalog_version"]
                assert json.loads(parsed[0]["record_json"]) == cifar
                assert json.loads(parsed[0]["source_references"]) == cifar["source_references"]
                bib = get_export("Export BibTeX")
                assert manifest["catalog_version"] in bib and cifar["citation"]["bibtex"].strip() in bib
                assert all(ref["url"] in bib for ref in cifar["source_references"])
                passed(f"{width}/{scheme}: CSV and supplied BibTeX preserve source attribution")
                page.reload(wait_until="domcontentloaded", timeout=60000)
                expect(card).to_be_visible(timeout=60000)
                workspace()
                picker = page.get_by_label("Export or edit selection")
                picker.select_option(label="Research QA shortlist (1)")
                expect(card.get_by_role("button", name="Remove CIFAR-10 from shortlist")).to_be_visible()
                page.get_by_label("Rename shortlist").fill("Renamed research")
                page.get_by_role("button", name="Rename", exact=True).click()
                expect(picker).to_contain_text("Renamed research")
                page.get_by_role("button", name="Manage shortlist items").click()
                page.get_by_role("button", name="Remove cifar-10 from shortlist", exact=True).click()
                expect(card.get_by_role("button", name="Add CIFAR-10 to shortlist")).to_be_visible()
                page.get_by_role("button", name="Add saved datasets").click()
                expect(card.get_by_role("button", name="Remove CIFAR-10 from shortlist")).to_be_visible()
                page.get_by_role("button", name="Delete shortlist", exact=True).click()
                page.get_by_role("button", name="Confirm delete shortlist").click()
                expect(picker).not_to_contain_text("Renamed research")
                expect(card.get_by_role("button", name="Remove CIFAR-10 from bookmarks")).to_be_visible()
                overflow()
                passed(f"{width}/{scheme}: reload, rename, manage, import saved, confirmed delete; bookmark retained")
                go("dataset/cifar-10/")
                expect(page.get_by_role("heading", name="CIFAR-10", exact=True)).to_be_visible(timeout=60000)
                audit = page.get_by_text("Local dataset audit with VisionAudit (optional)", exact=True)
                expect(audit).to_be_visible()
                audit.click()
                request_urls = []
                page.on("request", lambda request: request_urls.append(request.url))
                descriptor = json.loads(get_export("Download audit descriptor (JSON)"))
                assert descriptor == {
                    "schema_version": "1.0", "dataset_id": cifar["id"], "dataset_slug": cifar["slug"],
                    "catalog_version": manifest["catalog_version"],
                    "catalog_url": "https://ibluebird.github.io/OpenDatasets/dataset/cifar-10/",
                }, descriptor
                assert not any(url.startswith(("http://", "https://")) for url in request_urls), request_urls
                expect(page.get_by_text("No audit of the underlying dataset is asserted.", exact=False)).to_be_visible()
                overflow()
                passed(f"{width}/{scheme}: local audit descriptor matches API identity; no network on export")
                audit.click()
                relation = page.get_by_role("region", name="Documented Dataset Relationships")
                expect(relation.get_by_role("link", name="CIFAR-100", exact=True)).to_be_visible()
                expect(relation.get_by_role("link", name=re.compile("Source:")).first).to_be_visible()
                expect(page.get_by_text("Why recommended", exact=True).first).to_be_visible()
                overflow()
                relation.get_by_role("link", name="CIFAR-100", exact=True).click()
                expect(page.get_by_role("heading", name="CIFAR-100", exact=True)).to_be_visible(timeout=60000)
                passed(f"{width}/{scheme}: curated evidence links and scored recommendation explanations")
                go("dataset/ag-news/")
                expect(page.get_by_role("heading", name=re.compile("AG News", re.IGNORECASE))).to_be_visible(timeout=60000)
                expect(page.get_by_text("Local dataset audit with VisionAudit (optional)", exact=True)).to_have_count(0)
                passed(f"{width}/{scheme}: no image-audit guidance for NLP-only dataset")
                go("collections/")
                expect(page.get_by_role("heading", name="Research Collections", exact=True)).to_be_visible(timeout=60000)
                for title in ("Computer Vision", "Medical AI", "Bangla NLP", "Multimodal AI & Reasoning",
                              "Climate & Earth Observation", "Speech & Audio", "Graph Learning",
                              "Wearable & Activity Recognition", "English NLP", "Bangladesh & South Asia"):
                    expect(page.get_by_role("heading", name=title, exact=True)).to_be_visible()
                page.get_by_role("link", name="Explore Speech & Audio collection").click()
                expect(page.get_by_role("heading", name="Speech & Audio", exact=True)).to_be_visible(timeout=60000)
                expect(page.get_by_role("heading", name="Research & evaluation considerations")).to_be_visible()
                expect(page.locator('[data-testid^="dataset-card-"]')).to_have_count(7, timeout=60000)
                overflow()
                passed(f"{width}/{scheme}: all ten collections, speech collection link and seven entries")
                go("collections/")
                page.get_by_role("link", name="Explore English NLP collection").click()
                expect(page.get_by_role("heading", name="English NLP", exact=True)).to_be_visible(timeout=60000)
                expect(page.get_by_role("heading", name="Research & evaluation considerations")).to_be_visible()
                expect(page.locator('[data-testid^="dataset-card-"]')).to_have_count(12, timeout=60000)
                overflow()
                passed(f"{width}/{scheme}: English NLP link and twelve entries")
                go("collections/")
                page.get_by_role("link", name="Explore Bangladesh & South Asia collection").click()
                expect(page.get_by_role("heading", name="Bangladesh & South Asia", exact=True)).to_be_visible(timeout=60000)
                expect(page.get_by_role("heading", name="Research & evaluation considerations")).to_be_visible()
                expect(page.locator('[data-testid^="dataset-card-"]')).to_have_count(11, timeout=60000)
                expect(page.get_by_text("Consider orchard holdouts and the non-commercial license.", exact=False)).to_be_visible()
                overflow()
                passed(f"{width}/{scheme}: Bangladesh & South Asia route, eleven entries and non-commercial caveat")
                assert not errors, errors
                browser.close()
            browser = playwright.chromium.launch(**launch)
            page = browser.new_page(java_script_enabled=False)
            page.goto(base + "collections/graph-learning/", wait_until="domcontentloaded")
            expect(page.get_by_role("heading", name="Graph Learning", exact=True)).to_be_visible()
            assert page.locator("link[rel=canonical]").get_attribute("href").endswith("/collections/graph-learning/")
            passed("new static collection crawlable with JavaScript disabled")
            page.goto(base + "collections/english-nlp/", wait_until="domcontentloaded")
            expect(page.get_by_role("heading", name="English NLP", exact=True)).to_be_visible()
            assert page.locator("link[rel=canonical]").get_attribute("href").endswith("/collections/english-nlp/")
            assert page.locator('a[href="/OpenDatasets/dataset/squad-2/"]').count() == 1
            passed("English NLP collection crawlable with JavaScript disabled")
            page.goto(base + "collections/bangladesh-south-asia/", wait_until="domcontentloaded")
            expect(page.get_by_role("heading", name="Bangladesh & South Asia", exact=True)).to_be_visible()
            assert page.locator("link[rel=canonical]").get_attribute("href").endswith("/collections/bangladesh-south-asia/")
            assert page.locator('a[href="/OpenDatasets/dataset/mangoleafbd/"]').count() == 1
            passed("Bangladesh & South Asia collection crawlable with JavaScript disabled")
            browser.close()
        server.shutdown()
    print(f"{len(checks)} Phase 7 research browser scenarios PASS", flush=True)


if __name__ == "__main__":
    main()
