#!/usr/bin/env python3
"""Offline, local Chrome production-build comparison (Python Playwright only).

Serve the same /OpenDatasets/ static artifact path with modeled HTTP gzip/cache
headers; no request to the real internet required. A fresh browser context is used for
each cold cache measurement; same-context navigation through about:blank gives a warm
HTTP cache with a new document (renderer may retain heap until GC). Search interaction uses the
same running React page. CDP throttling is applied before navigation.
"""

import argparse
import gzip
import hashlib
import json
import mimetypes
import os
import platform
import statistics
import threading
from functools import lru_cache
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright


PREFIX = "/OpenDatasets/"
PROFILES = {
    "desktop": (1366, 900, False),
    "tablet": (768, 1024, False),
    "mobile": (390, 844, False),
    "mobile-throttled": (390, 844, True),
}
ROUTES = {
    "home": "",
    "detail": "dataset/cifar-10/",
    "search": "datasets/?q=imagnet",
}
OBSERVER = """(() => {
    window.__perfBench = {lcp: null, longTasks: [], appReadyPaintMs: null, warmSearchPaintMs: null};
    const root = '/OpenDatasets/';
    const route = location.pathname;
    const ready = () => {
        if (route === root) return document.querySelector('#home-search')
            && Array.from(document.querySelectorAll('[role=status]'))
                .some(el => el.textContent.includes('1,400 research dataset records'));
        if (route.includes('/dataset/')) return document.querySelector('[aria-label="Citation format"]')
            && document.querySelector('#related-datasets-heading');
        if (route === root + 'datasets/') return document.querySelector('[data-testid="dataset-card-imagenet-1k"]');
        return false;
    };
    const watch = new MutationObserver(() => {
        if (!ready()) return;
        watch.disconnect();
        requestAnimationFrame(() => requestAnimationFrame(() => {
            window.__perfBench.appReadyPaintMs = performance.now();
        }));
    });
    watch.observe(document, {subtree:true, childList:true, characterData:true});
    document.addEventListener('input', ev => {
        const input = ev.target;
        if (!(input instanceof HTMLInputElement) || input.value !== 'cifaar10') return;
        const started = performance.now();
        const queryWatch = new MutationObserver(() => {
            if (!document.querySelector('[data-testid="dataset-card-cifar-10"]')) return;
            queryWatch.disconnect();
            requestAnimationFrame(() => requestAnimationFrame(() => {
                window.__perfBench.warmSearchPaintMs = performance.now() - started;
            }));
        });
        queryWatch.observe(document, {subtree:true, childList:true});
    }, true);
    try {new PerformanceObserver(list => {for (const e of list.getEntries())
        window.__perfBench.lcp = e.startTime;}).observe({type:'largest-contentful-paint',buffered:true});} catch {}
    try {new PerformanceObserver(list => {for (const e of list.getEntries())
        window.__perfBench.longTasks.push(e.duration);}).observe({type:'longtask',buffered:true});} catch {}
})()"""
METRICS = """() => {
    const navigation = performance.getEntriesByType('navigation')[0];
    const entries = [navigation, ...performance.getEntriesByType('resource')];
    const totals = {requests:0, transferBytes:0, encodedBodyBytes:0, decodedBodyBytes:0};
    const buckets = {};
    for (const e of entries) {
        const path = new URL(e.name).pathname;
        if (!path.startsWith('/OpenDatasets/')) continue;
        const label = path.endsWith('.js') ? 'js' : path.endsWith('.css') ? 'css'
            : path.endsWith('.json') ? 'data' : e.entryType === 'navigation' ? 'document' : 'other';
        const b = buckets[label] ??= {requests:0, transferBytes:0, encodedBodyBytes:0, decodedBodyBytes:0};
        for (const out of [b,totals]) {
            out.requests++;
            out.transferBytes += e.transferSize;
            out.encodedBodyBytes += e.encodedBodySize;
            out.decodedBodyBytes += e.decodedBodySize;
        }
    }
    const obs = window.__perfBench;
    return {
        domContentLoadedMs:navigation.domContentLoadedEventEnd,
        loadEventMs:navigation.loadEventEnd,
        fcpMs:performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
        lcpObservedMs:obs.lcp,
        longTasks:obs.longTasks.length,
        longTaskTotalMs:obs.longTasks.reduce((a,b)=>a+b,0),
        longestTaskMs:Math.max(0,...obs.longTasks),
        totals, buckets,
        resources:entries.map(e=>({path:new URL(e.name).pathname,
            transferBytes:e.transferSize, encodedBodyBytes:e.encodedBodySize,
            decodedBodyBytes:e.decodedBodySize, durationMs:e.duration})),
    };
}"""


def start_server(dist, synthetic_catalog=None):
    override = (
        None
        if synthetic_catalog is None
        else (synthetic_catalog, gzip.compress(synthetic_catalog, compresslevel=6, mtime=0))
    )

    @lru_cache(maxsize=2048)
    def read_payload(path):
        data = path.read_bytes()
        return data, gzip.compress(data, compresslevel=6, mtime=0)

    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, *_):
            pass

        def do_GET(self):
            url = unquote(urlsplit(self.path).path)
            if not url.startswith(PREFIX):
                self.send_error(404)
                return
            path = (dist / url[len(PREFIX) :]).resolve()
            if not path.is_relative_to(dist):
                self.send_error(404)
                return
            if path.is_dir():
                path /= "index.html"
            if not path.is_file():
                self.send_error(404)
                return
            data, compressed = override if override and path == dist / "data/catalog.json" else read_payload(path)
            use_gzip = "gzip" in self.headers.get("Accept-Encoding", "") and path.suffix in {
                ".html",
                ".js",
                ".css",
                ".json",
                ".svg",
                ".xml",
            }
            body = compressed if use_gzip else data
            self.send_response(200)
            self.send_header("Content-Type", mimetypes.guess_type(path)[0] or "application/octet-stream")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Vary", "Accept-Encoding")
            self.send_header("Cache-Control", "no-cache" if path.suffix == ".html" else "public, max-age=600")
            if use_gzip:
                self.send_header("Content-Encoding", "gzip")
            self.end_headers()
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

    # Precompress shared benchmark inputs to avoid including server compression in client timings.
    for path in [
        *dist.glob("assets/*"),
        *dist.glob("data/*.json"),
        dist / "index.html",
        dist / "datasets/index.html",
        dist / "dataset/cifar-10/index.html",
    ]:
        if path.is_file():
            read_payload(path.resolve())
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def size_report(dist):
    def sizes(path):
        data = path.read_bytes()
        return {"raw": len(data), "gzip": len(gzip.compress(data, compresslevel=6, mtime=0))}

    return {
        "catalogSha256": hashlib.sha256((dist / "data/catalog.json").read_bytes()).hexdigest(),
        "data": {str(f.relative_to(dist)): sizes(f) for f in sorted(dist.glob("data/*.json")) if f.is_file()},
        "assets": {str(f.relative_to(dist)): sizes(f) for f in sorted(dist.glob("assets/*")) if f.is_file()},
        "documents": {
            key: sizes(dist / path)
            for key, path in [
                ("home", "index.html"),
                ("detail", "dataset/cifar-10/index.html"),
                ("search", "datasets/index.html"),
            ]
        },
    }


def measure_route(page, cdp, base, route):
    response = page.goto(base + ROUTES[route], wait_until="domcontentloaded")
    assert response and response.status == 200, (route, response)
    if route == "home":
        page.get_by_label("Find a dataset").wait_for(state="visible")
        page.get_by_text("1,400 research dataset records in the catalog").wait_for(state="visible")
    elif route == "detail":
        page.get_by_label("Citation format").wait_for(state="visible")
        page.locator("#related-datasets-heading").wait_for(state="visible")
    else:
        page.get_by_test_id("dataset-card-imagenet-1k").wait_for(state="visible")
    # Browser observation captures the marker and two RAFs independently of Playwright polling.
    page.wait_for_function("window.__perfBench.appReadyPaintMs !== null")
    ready = page.evaluate("window.__perfBench.appReadyPaintMs")
    page.wait_for_load_state("load")
    page.wait_for_timeout(300)
    measured = page.evaluate(METRICS)
    measured["appReadyPaintMs"] = ready
    perf = {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
    measured["jsHeapUsedBytes"] = perf.get("JSHeapUsedSize")
    measured["jsHeapTotalBytes"] = perf.get("JSHeapTotalSize")
    measured["cdpTaskDurationMs"] = perf.get("TaskDuration", 0) * 1000
    measured["domNodes"] = perf.get("Nodes")
    if route == "search":
        page.get_by_label("Search all datasets").fill("cifaar10")
        page.get_by_test_id("dataset-card-cifar-10").wait_for(state="visible")
        page.wait_for_function("window.__perfBench.warmSearchPaintMs !== null")
        measured["warmSearchPaintMs"] = page.evaluate("window.__perfBench.warmSearchPaintMs")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "horizontal overflow"
    return measured


def run(args):
    dist = Path(args.dist).resolve()
    synthetic = None
    if args.synthetic_count:
        if args.routes != ["search"]:
            raise ValueError("Synthetic client-catalog simulation supports --routes search only.")
        real = json.loads((dist / "data/catalog.json").read_bytes())
        if args.synthetic_count < len(real):
            raise ValueError("Synthetic count must include all canonical records.")
        # Keep originals first, then repeat metadata with unique slug/id suffixes.
        # Only the server response is overridden, never canonical files or artifacts.
        expanded = list(real)
        for i in range(len(real), args.synthetic_count):
            original = real[i % len(real)]
            suffix = f"-synthetic-{i // len(real)}"
            expanded.append({**original, "id": original["id"] + suffix, "slug": original["slug"] + suffix})
        assert len({x["id"] for x in expanded}) == len({x["slug"] for x in expanded}) == args.synthetic_count
        synthetic = (json.dumps(expanded, ensure_ascii=False, indent=2) + "\n").encode()
    server = start_server(dist, synthetic)
    base = f"http://127.0.0.1:{server.server_port}{PREFIX}"
    result = {
        "protocol": "phase5-browser-v2",
        "python": platform.python_version(),
        "platform": platform.platform(),
        "cpuCount": os.cpu_count(),
        "compression": "gzip level 6, static non-HTML max-age=600, HTML no-cache",
        "throttle": {
            "latencyMs": 150,
            "downloadBytesPerSecond": 200000,
            "uploadBytesPerSecond": 93750,
            "cpuSlowdown": 4,
        },
        "sizes": size_report(dist),
        "measurements": [],
    }
    if synthetic is not None:
        result["synthetic"] = {
            "recordCount": args.synthetic_count,
            "rawBytes": len(synthetic),
            "gzipBytes": len(gzip.compress(synthetic, compresslevel=6, mtime=0)),
            "note": "Repeated metadata, unique IDs/slugs; canonical deployed HTML and other artifacts unchanged. Not a synthetic SEO/crawl benchmark.",
        }
    out = Path(args.output)
    if args.resume and out.exists():
        previous = json.loads(out.read_text())
        if (
            previous["protocol"] != result["protocol"]
            or previous["sizes"] != result["sizes"]
            or previous.get("synthetic") != result.get("synthetic")
        ):
            raise ValueError("Cannot resume measurements from a different build, protocol or fixture.")
        result["measurements"] = previous["measurements"]

    def save():
        out.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n")

    with sync_playwright() as p:
        launch = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"]}
        if args.chromium:
            launch["executable_path"] = args.chromium
        browser = p.chromium.launch(**launch)
        result["chromiumVersion"] = browser.version
        for name in args.profiles:
            width, height, throttle = PROFILES[name]
            for route in args.routes:
                for rep in range(args.repetitions):
                    if any(
                        row["profile"] == name and row["route"] == route and row["repetition"] == rep + 1
                        for row in result["measurements"]
                    ):
                        continue
                    context = browser.new_context(viewport={"width": width, "height": height})
                    try:
                        context.add_init_script(OBSERVER)
                        page = context.new_page()
                        page.set_default_timeout(120000)
                        errors = []
                        page.on("pageerror", lambda e: errors.append(str(e)))
                        cdp = context.new_cdp_session(page)
                        cdp.send("Performance.enable")
                        cdp.send("Network.enable")
                        if throttle:
                            cdp.send(
                                "Network.emulateNetworkConditions",
                                {
                                    "offline": False,
                                    "latency": 150,
                                    "downloadThroughput": 200000,
                                    "uploadThroughput": 93750,
                                    "connectionType": "cellular3g",
                                },
                            )
                            cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
                        cold = measure_route(page, cdp, base, route)
                        page.goto("about:blank")
                        warm = measure_route(page, cdp, base, route)
                        assert not errors, errors
                        row = {
                            "profile": name,
                            "viewport": [width, height],
                            "route": route,
                            "repetition": rep + 1,
                            "cold": cold,
                            "warm": warm,
                        }
                        result["measurements"].append(row)
                        save()
                        print(
                            f"{name:16} {route:8} #{rep + 1}: app-ready cold={cold['appReadyPaintMs']:.1f} ms warm={warm['appReadyPaintMs']:.1f} ms, cold transfer={cold['totals']['transferBytes']} bytes",
                            flush=True,
                        )
                    except Exception as e:
                        result["failure"] = {
                            "profile": name,
                            "route": route,
                            "repetition": rep + 1,
                            "type": type(e).__name__,
                            "message": str(e),
                        }
                        save()
                        raise
                    finally:
                        context.close()
        browser.close()
    result["summary"] = {}
    measured_pairs = sorted({(x["profile"], x["route"]) for x in result["measurements"]})
    for profile, route in measured_pairs:
        rows = [x for x in result["measurements"] if x["profile"] == profile and x["route"] == route]
        result["summary"][profile + "/" + route] = {
            temp: {
                field: round(statistics.median([x[temp][field] for x in rows if x[temp][field] is not None]), 2)
                for field in (
                    "appReadyPaintMs",
                    "fcpMs",
                    "lcpObservedMs",
                    "jsHeapUsedBytes",
                    "longTaskTotalMs",
                    "warmSearchPaintMs",
                )
                if any(x[temp].get(field) is not None for x in rows)
            }
            for temp in ("cold", "warm")
        }
        for temp in ("cold", "warm"):
            result["summary"][profile + "/" + route][temp]["transferBytes"] = statistics.median(
                x[temp]["totals"]["transferBytes"] for x in rows
            )
    save()
    server.shutdown()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--chromium", default=os.getenv("CHROMIUM_EXECUTABLE"))
    parser.add_argument("--repetitions", type=int, default=2)
    parser.add_argument("--resume", action="store_true", help="Keep completed samples for this exact build/protocol.")
    parser.add_argument(
        "--synthetic-count",
        type=int,
        choices=[7000, 10000, 25000],
        help="Override only client catalog response for scaling; use with --routes search.",
    )
    parser.add_argument("--profiles", nargs="+", choices=list(PROFILES), default=list(PROFILES))
    parser.add_argument("--routes", nargs="+", choices=list(ROUTES), default=list(ROUTES))
    run(parser.parse_args())
