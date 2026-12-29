"""Verify the dataset detail polish with optional viewport screenshots.

Run against a prepared Pages build:
python frontend/benchmarks/detail-summary-smoke.py frontend/dist --chromium /path/to/chromium
"""
import argparse
import json
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dist", type=Path)
    parser.add_argument("--chromium")
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    dist = args.dist.resolve()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    catalog = {i["slug"]: i for i in json.loads((dist / "data/catalog.json").read_text())}

    class Handler(SimpleHTTPRequestHandler):
        def log_message(self, *_args):
            pass

    count = 0
    with tempfile.TemporaryDirectory() as directory:
        (Path(directory) / "OpenDatasets").symlink_to(dist, target_is_directory=True)
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=directory))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/OpenDatasets/"
        with sync_playwright() as pw:
            launch = dict(headless=True, args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--single-process"])
            if args.chromium:
                launch["executable_path"] = args.chromium
            for w, h, theme, slug in (
                (1366, 900, "light", "cifar-10"),
                (768, 1024, "light", "imagenet-1k"),
                (390, 844, "light", "cifar-10"),
                (390, 844, "dark", "adni"),
                (390, 844, "light", "bengali-ner"),
                (320, 800, "dark", "continuous-measurement-rare-earth-ion-concent"),
            ):
                rec = catalog[slug]
                browser = pw.chromium.launch(**launch)
                page = browser.new_page(viewport={"width": w, "height": h}, color_scheme=theme, accept_downloads=True)
                errors, requests = [], []
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.on("request", lambda req: requests.append(req.url))
                page.goto(base + "dataset/" + slug + "/", wait_until="domcontentloaded")
                expect(page.get_by_role("heading", name=rec["name"], exact=True)).to_be_visible(timeout=60000)
                facts = page.get_by_role("region", name="Dataset at a glance")
                expect(facts).to_be_visible()
                expect(facts).to_contain_text(rec["license"]["name"])
                commercial = rec["license"].get("commercial_use")
                expect(facts).to_contain_text({"allowed": "Allowed", "forbidden": "Not permitted"}.get(commercial, "Unknown"))
                samples = rec.get("sample_count") or {}
                if isinstance(samples.get("total"), (int, float)):
                    expected = f'{samples["total"]:,}' + (" " + samples["unit"] if samples.get("unit") else "")
                    expect(facts).to_contain_text(expected)
                    if samples.get("status") == "estimated":
                        expect(facts).to_contain_text("(estimated)")
                else:
                    expect(facts).to_contain_text("Unspecified")
                size = rec.get("size") or {}
                if isinstance(size.get("amount"), (int, float)):
                    expect(facts).to_contain_text(f'{size["amount"]} {size.get("unit", "unit unspecified")}')
                else:
                    expect(facts).to_contain_text("Unspecified")
                expect(page.get_by_text("Metadata is not a quality audit.", exact=False)).to_be_visible()
                expect(page.get_by_role("heading", name="Licensing & Permissions")).to_be_visible()
                expect(page.get_by_role("heading", name="Dataset Specifications")).to_be_visible()
                expect(page.get_by_role("heading", name="Source References")).to_be_visible()
                expect(page.get_by_role("heading", name="Related Datasets")).to_be_visible()
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), page.url
                assert not any("/data/catalog.json" in url for url in requests)
                for link in page.get_by_role("link", name="Cite dataset").all():
                    box = link.bounding_box()
                    assert box and box["height"] >= 44 and box["width"] >= 44
                if args.screenshots and (slug in {"cifar-10", "imagenet-1k", "adni"}):
                    page.screenshot(path=str(args.screenshots / f"{slug}-{w}-{theme}.png"), animations="disabled")
                count += 1
                print(f"PASS {count}: {slug} {w}/{theme}: exact decision facts and fallbacks, source and related panels, no overflow/full catalog", flush=True)

                cite = page.get_by_role("link", name="Cite dataset")
                cite.focus()
                expect(cite).to_be_focused()
                cite.press("Enter")
                assert urlparse(page.url).fragment == "dataset-citation"
                section = page.locator("#dataset-citation")
                expect(section.get_by_role("heading", name="Academic Citation")).to_be_visible()
                rect = section.get_by_role("heading", name="Academic Citation").bounding_box()
                assert rect and 0 <= rect["y"] < h
                expect(section.get_by_role("button", name="BibTeX", exact=True)).to_have_attribute("aria-pressed", "true")
                if w == 1366:
                    if args.screenshots:
                        section.screenshot(path=str(args.screenshots / "citation-1366-light.png"), animations="disabled")
                    bib = section.get_by_label("BibTeX citation", exact=True).inner_text()
                    with page.expect_download() as dl:
                        section.get_by_role("button", name="Download (.bib) BIBTEX citation file").click()
                    download = dl.value
                    assert download.suggested_filename == f"{slug}.bib"
                    assert Path(download.path()).read_text() == bib
                    page.context.grant_permissions(["clipboard-read", "clipboard-write"])
                    section.get_by_role("button", name="Copy Citation (BIBTEX)").click()
                    expect(section.get_by_role("status")).to_have_text("Citation copied")
                    assert page.evaluate("navigator.clipboard.readText()") == bib
                section.get_by_role("button", name="APA 7th", exact=True).click()
                expect(section.get_by_role("button", name="APA 7th", exact=True)).to_have_attribute("aria-pressed", "true")
                section.get_by_role("button", name="IEEE", exact=True).click()
                expect(section.get_by_role("button", name="IEEE", exact=True)).to_have_attribute("aria-pressed", "true")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), page.url
                assert not errors, errors
                count += 1
                print(f"PASS {count}: {slug} {w}/{theme}: keyboard citation jump, formats and export controls", flush=True)
                browser.close()
        server.shutdown()
    print(f"{count} detail-page browser scenarios PASS")


if __name__ == "__main__":
    main()
