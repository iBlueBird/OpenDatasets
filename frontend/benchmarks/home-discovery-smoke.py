"""Homepage-only cards smoke and optional before/after screenshots.

Run after preparing the same Pages build as CI:
python frontend/benchmarks/home-discovery-smoke.py frontend/dist --chromium /path/to/chromium
Add --before /path/to/baseline/dist --screenshots /path/to/output for captures.
"""
import argparse
import json
import tempfile
import threading
from urllib.parse import urljoin
from urllib.request import urlopen
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dist", type=Path)
    parser.add_argument("--chromium")
    parser.add_argument("--before", type=Path)
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    dist = args.dist.resolve()
    categories = json.loads((dist / "api/v1/categories.json").read_text())
    collections = json.loads((Path(__file__).resolve().parents[1] / "src/data/researchCollections.json").read_text())
    assert len(categories) == 7 and len(collections) == 9
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)

    class Handler(SimpleHTTPRequestHandler):
        def log_message(self, *_args):
            pass

    scenarios = 0
    with tempfile.TemporaryDirectory() as directory:
        (Path(directory) / "OpenDatasets").symlink_to(dist, target_is_directory=True)
        if args.before:
            # The old bundle's base is /OpenDatasets, so serve baseline from
            # a second port at that same path instead of rewriting its assets.
            baseline_dir = tempfile.TemporaryDirectory()
            (Path(baseline_dir.name) / "OpenDatasets").symlink_to(args.before.resolve(), target_is_directory=True)
            before_server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=baseline_dir.name))
            threading.Thread(target=before_server.serve_forever, daemon=True).start()
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=directory))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/OpenDatasets/"
        with sync_playwright() as playwright:
            launch = dict(headless=True, args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--single-process"])
            if args.chromium:
                launch["executable_path"] = args.chromium
            for width, theme in ((width, theme) for width in (320, 375, 390, 768, 1024, 1280, 1440, 1920)
                                 for theme in ("light", "dark")):
                height = 900 if width >= 1024 else 1024 if width >= 768 else 844
                browser = playwright.chromium.launch(**launch)
                page = browser.new_page(viewport={"width": width, "height": height}, color_scheme=theme)
                errors, requests = [], []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("request", lambda request: requests.append(request.url))
                page.goto(base, wait_until="domcontentloaded")
                group = page.get_by_role("list", name="Dataset categories")
                curated = page.get_by_role("list", name="Research collections")
                expect(group.get_by_role("link")).to_have_count(7)
                expect(curated.get_by_role("link")).to_have_count(len(collections))
                for category in categories:
                    link = group.locator(f'a[href="/OpenDatasets/datasets/{category["id"]}"]')
                    expect(link).to_contain_text(category["name"])
                    n = category["dataset_count"]
                    expect(link).to_contain_text(f'{n:,} {"dataset" if n == 1 else "datasets"}')
                for collection in collections:
                    link = curated.locator(f'a[href="/OpenDatasets/collections/{collection["slug"]}"]')
                    expect(link).to_contain_text(collection["title"])
                    expect(link).to_contain_text(f'{len(collection["entries"])} datasets')
                assert not any("/data/catalog.json" in url for url in requests), requests
                assert sum("/api/v1/categories.json" in url for url in requests) in (1, 2), requests
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
                # Check actual computed grid columns, not utility class names.
                category_columns = 4 if width >= 1024 else 2 if width >= 360 else 1
                collection_columns = 3 if width >= 1024 else 2 if width >= 768 else 1
                for grid, columns in ((group, category_columns), (curated, collection_columns)):
                    assert grid.evaluate("(el) => getComputedStyle(el).gridTemplateColumns.split(' ').length") == columns
                    assert grid.locator("svg.lucide-arrow-right").count() == 0
                    rows = grid.evaluate("""el => Array.from(el.children, item => {
                      const r = item.firstElementChild.getBoundingClientRect();
                      return [r.y, r.height];
                    })""")
                    for top, row_height in rows:
                        assert all(abs(h - row_height) < 1 for y, h in rows if abs(y - top) < 1)
                    assert grid.evaluate("""el => Array.from(el.querySelectorAll('a, a span')).every(
                        item => item.scrollWidth <= item.clientWidth + 1
                    )"""), "Clipped card text"
                assert group.get_by_role("link").first.evaluate(
                    "(el) => !getComputedStyle(el).boxShadow.includes('inset')"
                )
                assert curated.get_by_role("link").first.evaluate(
                    "(el) => getComputedStyle(el).boxShadow.includes('inset')"
                )
                # Convert CSS color values, including OKLCH, to rendered sRGB;
                # check both text spans against the surface.
                contrasts = page.evaluate("""() => {
                  const ctx = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
                  const lum = color => {
                    ctx.clearRect(0,0,1,1); ctx.fillStyle=color; ctx.fillRect(0,0,1,1);
                    const rgb = [...ctx.getImageData(0,0,1,1).data].slice(0,3).map(x => {
                      x /= 255; return x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4;
                    });
                    return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
                  };
                  const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
                  return Array.from(document.querySelectorAll('.home-discovery-card'), card => {
                    const bg=getComputedStyle(card).backgroundColor;
                    return Array.from(card.querySelectorAll('span.home-discovery-name, span.tabular-nums'),
                      span=>contrast(getComputedStyle(span).color,bg));
                  }).flat();
                }""")
                assert min(contrasts) >= 4.5, contrasts
                for link in group.get_by_role("link").all() + curated.get_by_role("link").all():
                    box = link.bounding_box()
                    assert box and box["width"] > 44 and box["height"] >= 44
                    assert box["x"] >= 0 and box["x"] + box["width"] <= width + 1, box
                cbox = group.bounding_box()
                rbox = curated.bounding_box()
                assert cbox and rbox and rbox["y"] > cbox["y"] + cbox["height"], "Sections should stack, not share equal-height panels."
                first = group.get_by_role("link").first
                first.focus()
                expect(first).to_be_focused()
                assert first.evaluate("(el) => el.matches(':focus-visible') && getComputedStyle(el).outlineWidth === '2px'")
                # The existing native link order must remain keyboard navigable.
                page.keyboard.press("Tab")
                expect(group.get_by_role("link").nth(1)).to_be_focused()
                page.emulate_media(reduced_motion="reduce")
                first.hover()
                assert first.evaluate("(el) => getComputedStyle(el).transform === 'none'")
                assert first.evaluate("(el) => parseFloat(getComputedStyle(el).transitionDuration) <= 0.01")
                page.emulate_media(reduced_motion="no-preference")
                first.hover()
                expect(first).to_have_css("transform", "matrix(1, 0, 0, 1, 0, -3)")
                page.mouse.move(0, 0)
                page.locator("body").click(position={"x": 0, "y": 0}, force=True)
                if args.screenshots and width in (390, 768, 1440):
                    page.locator("section[aria-labelledby='home-discovery-heading']").locator("..").screenshot(
                        path=str(args.screenshots / f"after-{width}-{theme}.png"), animations="disabled",
                    )
                assert not errors, errors
                scenarios += 1
                print(f"PASS {scenarios}: {width}/{theme}: exact 7+9 cards, counts, routes, keyboard focus, touch sizes, no overflow/full catalog, contrast ≥ {min(contrasts):.2f}:1, grids, motion", flush=True)

                # Optional count failure must not remove navigation or invent zero.
                page.route("**/api/v1/categories.json?*", lambda route: route.fulfill(status=503, body="unavailable"))
                page.reload(wait_until="domcontentloaded")
                expect(page.get_by_role("list", name="Dataset categories").get_by_role("link")).to_have_count(7)
                expect(page.get_by_role("list", name="Dataset categories").get_by_text("Browse datasets", exact=True)).to_have_count(7)
                scenarios += 1
                print(f"PASS {scenarios}: {width}/{theme}: counts unavailable, all routes retained", flush=True)
                page.unroute("**/api/v1/categories.json?*")

                if args.before and args.screenshots and width in (390, 768, 1440):
                    page.goto(f"http://127.0.0.1:{before_server.server_port}/OpenDatasets/", wait_until="domcontentloaded")
                    old = page.locator("section[aria-labelledby='home-discovery-heading']").locator("..")
                    expect(page.get_by_role("list", name="Dataset categories").get_by_role("link")).to_have_count(len(categories))
                    expect(page.get_by_role("list", name="Research collections").get_by_role("link")).to_have_count(len(collections))
                    old.screenshot(path=str(args.screenshots / f"before-{width}-{theme}.png"), animations="disabled")
                browser.close()
        # Validate actual prepared static routes for every link (not network fixtures).
        for suffix in ([f'datasets/{c["id"]}/' for c in categories]
                       + [f'collections/{c["slug"]}/' for c in collections]):
            with urlopen(urljoin(base, suffix), timeout=10) as result:
                assert result.status == 200 and result.read(), suffix
        print(f"PASS: {len(categories)+len(collections)} direct category / collection routes", flush=True)
        server.shutdown()
        if args.before:
            before_server.shutdown()
            baseline_dir.cleanup()
    print(f"{scenarios} homepage browser scenarios PASS")


if __name__ == "__main__":
    main()
