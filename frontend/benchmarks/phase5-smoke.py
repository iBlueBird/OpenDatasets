"""Functional browser regression checks for a prepared Pages build.

Use: python frontend/benchmarks/phase5-smoke.py frontend/dist --chromium /path/to/chromium
Requires Python Playwright + Chromium, not a runtime dependency.
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import tempfile
import threading
from urllib.parse import parse_qs, urlencode, urlparse

from playwright.sync_api import expect, sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dist", type=Path)
    parser.add_argument("--chromium")
    parser.add_argument("--production", action="store_true", help="Test the deployed BlueBird site against the supplied build")
    args = parser.parse_args()
    dist = args.dist.resolve()
    catalog = json.loads((dist / "data/catalog.json").read_text())
    assert len(catalog) == len({d["id"] for d in catalog}) == len({d["slug"] for d in catalog}) > 0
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
            for width, height in ((1366, 900), (768, 1024), (390, 844), (360, 800)):
                browser = playwright.chromium.launch(**launch)
                page = browser.new_page(viewport={"width": width, "height": height}, color_scheme="dark" if width == 360 else "light")
                requests, errors = [], []
                feedback_requests = []
                page.on("request", lambda request: requests.append(urlparse(request.url).path))
                page.on("request", lambda request: feedback_requests.append(request.url)
                        if urlparse(request.url).hostname == "docs.google.com" else None)
                page.on("pageerror", lambda error: errors.append(str(error)))

                def go(path):
                    requests.clear()
                    response = page.goto(base + path, wait_until="domcontentloaded", timeout=60000)
                    assert response and response.status == 200, path

                def overflow():
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), page.url

                def card(slug):
                    expect(page.get_by_test_id("dataset-card-" + slug)).to_be_visible(timeout=60000)
                    overflow()

                go("")
                expect(page.get_by_text(f"{len(catalog):,} research dataset records in the catalog")).to_be_visible(timeout=60000)
                assert not any("/data/catalog.json" in path for path in requests)
                assert not any("DatasetsPage-" in path for path in requests)
                passed(f"{width}: home uses summary and no search-route chunk")
                page.keyboard.press("Tab")
                skip = page.get_by_role("link", name="Skip to main content")
                expect(skip).to_be_focused()
                skip.press("Enter")
                expect(page.get_by_role("main")).to_be_focused()
                if width < 1024:
                    toggle = page.get_by_role("button", name="Toggle navigation menu")
                    toggle.focus()
                    toggle.press("Enter")
                    expect(toggle).to_have_attribute("aria-expanded", "true")
                    expect(page.get_by_role("navigation", name="Mobile navigation")).to_be_visible()
                    page.keyboard.press("Escape")
                    expect(toggle).to_be_focused()
                    expect(toggle).to_have_attribute("aria-expanded", "false")
                passed(f"{width}: keyboard skip navigation and responsive navigation focus")
                page.get_by_label("Find a dataset").fill("imagnet")
                page.get_by_role("button", name="Search datasets", exact=True).click()
                card("imagenet-1k")
                expect(page.get_by_role("main")).to_be_focused()
                expect(page.locator('[role="status"][aria-live="polite"][aria-atomic="true"]')).to_be_visible()
                passed(f"{width}: route focus and accessible search status")
                assert parse_qs(urlparse(page.url).query)["q"] == ["imagnet"]
                suggestion = page.get_by_role("group", name="Search suggestions").get_by_role("button", name=re.compile("ImageNet", re.I)).first
                suggestion.focus()
                suggestion.press("Enter")
                card("imagenet-1k")
                passed(f"{width}: lazy search route, typo and keyboard completion")
                query = urlencode(dict(q="Bengali NER", language="ben", format="CSV", geo="Bangladesh",
                                       task="named-entity-recognition", modality="nlp", license="verified_open", year="2024", ref="qa"))
                go("datasets/?" + query)
                card("bengali-ner")
                if width < 768:
                    page.get_by_role("button", name="Refine results").click()
                for label, value in (("Filter by language", "bn"), ("Filter by file format", "csv"), ("Filter by geographic coverage", "bangladesh")):
                    expect(page.get_by_label(label)).to_have_value(value)
                page.reload(wait_until="domcontentloaded", timeout=60000)
                card("bengali-ner")
                page.get_by_role("button", name="Remove geographic coverage filter").click()
                assert "geo" not in parse_qs(urlparse(page.url).query)
                assert parse_qs(urlparse(page.url).query)["ref"] == ["qa"]
                page.get_by_role("button", name="Reset filters").click()
                expect(page.get_by_role("button", name="Load More Datasets")).to_be_visible(timeout=60000)
                passed(f"{width}: combined facets, refresh, remove/reset, pagination")

                go("dataset/cifar-10/")
                expect(page.get_by_role("heading", name="CIFAR-10", exact=True)).to_be_visible(timeout=60000)
                expect(page.get_by_role("heading", name="Related Datasets", exact=False)).to_be_visible(timeout=60000)
                assert not any("/data/catalog.json" in path for path in requests), requests
                assert any("/data/datasets/cifar-10.json" in path for path in requests), requests
                overflow()
                passed(f"{width}: canonical detail and related datasets without full catalog")
                feedback = page.get_by_role("region", name="Was this dataset helpful?")
                expect(feedback).to_be_visible()
                for choice in ("Yes", "Partially", "No"):
                    link = feedback.get_by_role("link", name=f"{choice} — open feedback form (new tab)", exact=True)
                    expect(link).to_be_visible()
                    href = urlparse(link.get_attribute("href"))
                    assert href.scheme == "https" and href.hostname == "docs.google.com"
                    assert href.path.endswith("/viewform") and parse_qs(href.query) == {
                        "usp": ["pp_url"], "entry.1514874241": ["cifar-10"],
                        "entry.1989408177": [choice],
                    }
                    expect(link).to_have_attribute("target", "_blank")
                    expect(link).to_have_attribute("rel", "noopener noreferrer")
                    assert link.bounding_box()["height"] >= 44
                feedback.get_by_role("link", name="Yes — open feedback form (new tab)").focus()
                expect(feedback.get_by_role("link", name="Yes — open feedback form (new tab)")).to_be_focused()
                assert not feedback_requests, feedback_requests
                overflow()
                passed(f"{width}: feedback links, touch targets, keyboard focus, canonical ID and no automatic external request")

                go("datasets/weatherbench2/")
                expect(page.get_by_role("heading", name=re.compile("WeatherBench", re.I)).first).to_be_visible(timeout=60000)
                expect(page.locator("link[rel=canonical]")).to_have_attribute("href", re.compile("/dataset/weatherbench-2/"))
                alias_feedback = page.get_by_role("region", name="Was this dataset helpful?")
                expect(alias_feedback).to_be_visible(timeout=60000)
                alias_href = urlparse(alias_feedback.get_by_role("link", name="No — open feedback form (new tab)").get_attribute("href"))
                canonical_id = next(record["id"] for record in catalog if record["slug"] == "weatherbench-2")
                assert parse_qs(alias_href.query)["entry.1514874241"] == [canonical_id]
                assert not feedback_requests
                passed(f"{width}: historical alias and SEO")
                go("compare/?datasets=cifar-10,mnist")
                expect(page.get_by_role("region", name="Dataset comparison table")).to_be_visible(timeout=60000)
                overflow()
                passed(f"{width}: comparison")
                go("collections/")
                expect(page.get_by_role("heading", name="Research Collections", exact=True)).to_be_visible(timeout=60000)
                overflow()
                passed(f"{width}: collections")
                assert not errors, errors
                browser.close()

            browser = playwright.chromium.launch(**launch)
            page = browser.new_page()
            # Reject a dynamically imported page (e.g. a stale hashed chunk after deployment).
            page.route("**/AboutPage-*.js", lambda route: route.abort())
            page.goto(base, wait_until="domcontentloaded")
            page.get_by_role("navigation").get_by_role("link", name="About", exact=True).click()
            expect(page.get_by_role("alert")).to_contain_text("Unable to load this page", timeout=60000)
            expect(page.get_by_role("button", name="Reload page")).to_be_visible()
            page.unroute("**/AboutPage-*.js")
            page.get_by_role("button", name="Reload page").click()
            expect(page.get_by_role("heading", name=re.compile("About", re.I)).first).to_be_visible(timeout=60000)
            passed("failed route chunk shows accessible recovery and reload works")
            browser.close()

            browser = playwright.chromium.launch(**launch)
            page = browser.new_page(java_script_enabled=False)
            page.goto(base + "dataset/cifar-10/", wait_until="domcontentloaded")
            expect(page.get_by_role("heading", name="CIFAR-10", exact=True)).to_be_visible()
            assert page.locator("link[rel=canonical]").get_attribute("href").endswith("/dataset/cifar-10/")
            passed("JS-disabled detail SEO")
            browser.close()
        server.shutdown()
    print(f"{len(checks)} browser scenarios PASS", flush=True)


if __name__ == "__main__":
    main()
