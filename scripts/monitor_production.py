#!/usr/bin/env python3
"""Read-only bounded production monitor for the static OpenDatasets site and API."""

from __future__ import annotations

import argparse
import hashlib
import json
import random
import re
import sys
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from threading import Lock
from datetime import UTC, datetime
from html.parser import HTMLParser
from http.client import HTTPException
from pathlib import Path
from typing import Any, Callable
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from jsonschema import Draft7Validator
from defusedxml.ElementTree import fromstring as safe_xml_fromstring
from defusedxml.common import DefusedXmlException

from scripts.discovery_categories import derive_dataset_categories
from scripts.verify_production_catalog import equal_json_values

BASE = "https://ibluebird.github.io/OpenDatasets/"
MANIFEST = "api/v1/manifest.json"
PATHS = {
    "catalog": "data/catalog.json",
    "datasets": "api/v1/datasets.json",
    "categories": "api/v1/categories.json",
    "release": "api/v1/release.json",
}
MAX_BYTES = 32 * 1024 * 1024
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
STATUS = {"pass", "fail", "inconclusive"}
SCHEMA = json.loads((REPO_ROOT / "schemas/metadata-api.v1.schema.json").read_text(encoding="utf-8"))


class ProbeError(Exception):
    """A failure with explicit evidence status rather than a guessed outage."""

    def __init__(self, status: str, message: str):
        self.status = status
        super().__init__(message)


class NoRedirect(HTTPRedirectHandler):
    """Never follow redirects to arbitrary hosts or paths."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def check_path(path: str) -> None:
    if path and any(not re.fullmatch(r"[A-Za-z0-9_.-]+", part) or part in {".", ".."}
                    for part in path.removesuffix("/").split("/")):
        raise ProbeError("fail", "Unsafe relative production path rejected")


class HttpFetcher:
    def __init__(self, timeout: float = 12, attempts: int = 2, budget: float = 300):
        self.timeout = timeout
        self.attempts = attempts
        self.deadline = time.monotonic() + budget
        self.opener = build_opener(NoRedirect())
        self.lock = Lock()
        self.requests = 0
        self.bytes = 0

    def __call__(self, path: str, expected_status: int = 200) -> bytes:
        check_path(path)
        # Use a fixed trusted origin and generated relative paths; never fetch
        # arbitrary metadata source URLs or URLs obtained from a remote manifest.
        request = Request(BASE + path, headers={
            "User-Agent": "OpenDatasetsProductionMonitor/1.0",
            "Cache-Control": "no-cache", "Accept-Encoding": "identity",
        })
        errors: list[tuple[str, str]] = []
        for attempt in range(self.attempts):
            remaining = self.deadline - time.monotonic()
            if remaining <= 0:
                raise ProbeError("inconclusive", "Production monitor runtime budget exhausted")
            try:
                with self.lock:
                    self.requests += 1
                try:
                    response = self.opener.open(request, timeout=min(self.timeout, remaining))
                except HTTPError as exc:
                    response = exc
                with response:
                    status = response.code
                    if status != expected_status:
                        unstable = status in {401, 403, 408, 425, 429} or status >= 500
                        raise ProbeError("inconclusive" if unstable else "fail", f"HTTP {status}; expected {expected_status}")
                    chunks = bytearray()
                    while len(chunks) <= MAX_BYTES:
                        if time.monotonic() >= self.deadline:
                            raise ProbeError("inconclusive", "Production monitor runtime budget exhausted")
                        chunk = response.read(min(65536, MAX_BYTES + 1 - len(chunks)))
                        if not chunk:
                            break
                        chunks.extend(chunk)
                    body = bytes(chunks)
                    if len(body) > MAX_BYTES:
                        raise ProbeError("inconclusive", "Response exceeds bounded download size")
                    with self.lock:
                        self.bytes += len(body)
                    length = getattr(response, "headers", {}).get("Content-Length")
                    if length and length.isdecimal() and int(length) != len(body):
                        raise ProbeError("inconclusive", "Incomplete HTTP response body")
                    return body
            except ProbeError as exc:
                errors.append((exc.status, str(exc)))
            except (OSError, URLError, TimeoutError, HTTPException) as exc:
                errors.append(("inconclusive", f"Transport error ({type(exc).__name__})"))
            if attempt + 1 < self.attempts and self.deadline - time.monotonic() > 1:
                time.sleep(1)
        # Do not call mixed transport/status errors a confirmed regression.
        status = "fail" if len(errors) == self.attempts and len(set(errors)) == 1 and errors[0][0] == "fail" else "inconclusive"
        raise ProbeError(status, "; ".join(message for _, message in errors))


class PageHead(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals: list[str | None] = []
        self.robots: list[str | None] = []
        self.has_title = False
        self.has_module = False
        self.has_h1 = False

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        if tag == "link" and attr.get("rel") == "canonical":
            self.canonicals.append(attr.get("href"))
        if tag == "meta" and attr.get("name") == "robots":
            self.robots.append(attr.get("content"))
        self.has_title |= tag == "title"
        self.has_module |= tag == "script" and attr.get("type") == "module" and bool(attr.get("src"))
        self.has_h1 |= tag == "h1"


def verify_page(raw: bytes, canonical: str | None, indexable: bool) -> None:
    parser = PageHead()
    parser.feed(raw.decode("utf-8"))
    if parser.canonicals != ([canonical] if canonical else []):
        raise ValueError("Unexpected canonical link")
    expected = "index,follow" if indexable else "noindex,follow"
    if parser.robots != [expected]:
        raise ValueError("Unexpected robots meta directive")
    if not parser.has_title or not parser.has_h1 or not parser.has_module:
        raise ValueError("Missing title, crawlable heading, or application module")


def read_sources(root: Path) -> list[dict[str, Any]]:
    records = [json.loads(path.read_text(encoding="utf-8")) for path in sorted((root / "data/datasets").glob("*.json"))]
    if not records:
        raise ValueError("No local canonical dataset records")
    return records


def require(condition: Any, message: str) -> None:
    if not condition:
        raise ValueError(message)


def validate_payload(name: str, value: Any) -> None:
    schema = SCHEMA if name == "manifest" else {
        "$schema": SCHEMA["$schema"], "definitions": SCHEMA["definitions"], "$ref": f"#/definitions/{name}"
    }
    if not Draft7Validator(schema).is_valid(value):
        raise ValueError(f"{name} payload violates API v1 schema")


def checked_artifact(fetch: Callable, descriptor: dict, path: str) -> Any:
    require(descriptor["path"] == path, "Manifest descriptor path differs from expected static path")
    raw = fetch(path)
    require(len(raw) == descriptor["bytes"], f"{path}: byte count mismatch")
    require(hashlib.sha256(raw).hexdigest() == descriptor["sha256"], f"{path}: SHA-256 mismatch")
    return json.loads(raw)


def catalog_index(records: list[dict]) -> dict[str, dict]:
    require(isinstance(records, list) and records, "Catalog is not a nonempty array")
    by_slug = {record["slug"]: record for record in records}
    require(len(by_slug) == len(records) and all(isinstance(s, str) and SLUG.fullmatch(s) for s in by_slug),
            "Duplicate or invalid catalog slug")
    ids = [record["id"] for record in records]
    require(all(isinstance(i, str) and i for i in ids) and len(set(ids)) == len(ids), "Duplicate or invalid catalog ID")
    return by_slug


def monitor(fetch: Callable, root: Path, *, detail_sample: int = 8, expect_current: bool = False,
            seed: str = "", expected_version: str | None = None) -> dict:
    started = time.monotonic()
    checks: list[dict] = []

    def run(name: str, action: Callable) -> Any:
        content_errors = (ValueError, KeyError, TypeError, IndexError, OSError, ET.ParseError, DefusedXmlException)
        try:
            value = action()
            checks.append({"check": name, "status": "pass", "detail": "Verified"})
            return value
        except ProbeError as exc:
            checks.append({"check": name, "status": exc.status, "detail": str(exc)[:300]})
        except content_errors as first:
            # A 200 response can still contain a transient CDN error page or
            # stale bytes. Recheck remote content once before declaring a
            # persistent integrity/format regression. Local checks are exact
            # in-memory/file evidence and don't need repeated network traffic.
            remote = name.startswith(("artifact:", "detail:", "route:")) or name in {
                "api_manifest", "manifest_stability", "detail_manifest", "sitemap", "robots",
                "legacy_alias", "unknown_route_404",
            }
            if remote:
                try:
                    value = action()
                    checks.append({"check": name, "status": "pass", "detail": "Verified on content recheck"})
                    return value
                except ProbeError as exc:
                    checks.append({"check": name, "status": "inconclusive",
                                   "detail": f"Content recheck unavailable: {str(exc)[:220]}"})
                except content_errors as second:
                    same = type(first) is type(second) and str(first) == str(second)
                    checks.append({"check": name, "status": "fail" if same else "inconclusive",
                                   "detail": f"{str(second)[:220]}; content rechecked"})
            else:
                checks.append({"check": name, "status": "fail", "detail": str(first)[:300]})
        return None

    def run_batch(jobs: list[tuple[str, Callable]]) -> list[Any]:
        # Four bounded read-only requests at most; preserve input order in the
        # returned results while keeping wall-clock runtime practical on slow networks.
        with ThreadPoolExecutor(max_workers=4) as pool:
            return list(pool.map(lambda job: run(*job), jobs))

    def manifest_read() -> dict:
        manifest = json.loads(fetch(MANIFEST))
        validate_payload("manifest", manifest)
        return manifest

    manifest = run("api_manifest", manifest_read)
    if expected_version is not None:
        def version_check():
            if manifest is None or manifest["catalog_version"] != expected_version:
                raise ProbeError("inconclusive", "Live catalog version differs from expected build; confirm deployment and retry")
        run("expected_catalog_version", version_check)
    local = run("local_canonical", lambda: catalog_index(read_sources(root)))
    seo = json.loads((root / "frontend/src/seo/routes.json").read_text(encoding="utf-8"))
    collections = json.loads((root / "frontend/src/data/researchCollections.json").read_text(encoding="utf-8"))
    by_slug = None
    listing = None
    sample: list[str] = []
    if manifest is not None:
        payloads = dict(zip(PATHS, run_batch([
            (f"artifact:{name}", lambda n=name, p=path: checked_artifact(fetch, manifest[n], p))
            for name, path in PATHS.items()
        ])))
        if payloads["catalog"] is not None:
            def verify_catalog():
                index = catalog_index(payloads["catalog"])
                require(len(index) == manifest["dataset_count"], "Catalog count does not match manifest")
                return index
            by_slug = run("catalog_identity", verify_catalog)
        if by_slug is not None and local is not None:
            def canonical():
                if set(local) != set(by_slug) or not all(equal_json_values(local[key], by_slug[key]) for key in local):
                    raise ProbeError("fail" if expect_current and (expected_version is None or manifest["catalog_version"] == expected_version) else "inconclusive",
                                     "Live catalog differs from checkout; verify Pages deployment revision before diagnosing drift")
                return True
            run("canonical_metadata", canonical)
        if payloads["release"] is not None:
            def release():
                data = payloads["release"]
                validate_payload("release", data)
                for key in ("api_version", "schema_version", "catalog_version", "dataset_count"):
                    require(data[key] == manifest[key], f"Release {key} differs from manifest")
                require(data["catalog_sha256"] == manifest["catalog"]["sha256"], "Release catalog SHA-256 mismatch")
            run("release_consistency", release)
        if by_slug is not None and payloads["datasets"] is not None:
            def listing_check():
                entries = payloads["datasets"]
                validate_payload("listing", entries)
                mapped = {entry["slug"]: entry for entry in entries}
                require(len(mapped) == len(entries) and set(mapped) == set(by_slug), "Listing slug inventory differs from catalog")
                for slug, entry in mapped.items():
                    require(entry["id"] == by_slug[slug]["id"] and entry["path"] == f"data/datasets/{slug}.json",
                            f"Listing identity/path mismatch: {slug}")
                    require(entry["categories"] == derive_dataset_categories(by_slug[slug]), f"Listing categories differ: {slug}")
                return mapped
            listing = run("listing_identity", listing_check)
        if by_slug is not None and payloads["categories"] is not None:
            def category_check():
                data = payloads["categories"]
                validate_payload("categories", data)
                entries = {entry["id"]: entry for entry in data}
                require(len(entries) == len(data) and set(entries) == set(seo["categories"]), "Category inventory differs")
                for category, entry in entries.items():
                    count = sum(category in derive_dataset_categories(record) for record in by_slug.values())
                    require(entry["dataset_count"] == count, f"Category count differs: {category}")
            run("category_counts", category_check)
        if by_slug is not None:
            def detail_manifest_check():
                detail_manifest = json.loads(fetch("data/datasets/_manifest.json"))
                require(detail_manifest["version"] == manifest["catalog_version"] and
                        detail_manifest["dataset_count"] == manifest["dataset_count"] and
                        detail_manifest["catalog_sha256"] == manifest["catalog"]["sha256"],
                        "Detail manifest differs from API manifest")
            run("detail_manifest", detail_manifest_check)
        if listing is not None:
            sample = sorted(random.Random(seed or datetime.now(UTC).date().isoformat()).sample(
                sorted(listing), min(detail_sample, len(listing))))
            detail_jobs = []
            for slug in sample:
                def verify_detail(s=slug):
                    snapshot = checked_artifact(fetch, listing[s], f"data/datasets/{s}.json")
                    require(snapshot["version"] == manifest["catalog_version"] and
                            equal_json_values(snapshot["dataset"], by_slug[s]), f"Detail metadata/version differs: {s}")
                    related = snapshot["related"]
                    require(isinstance(related, list) and len(related) <= 4, "Invalid detail recommendations")
                    seen = {s}
                    for record in related:
                        related_slug = record["slug"]
                        require(related_slug not in seen and related_slug in by_slug and
                                equal_json_values(record, by_slug[related_slug]), "Invalid/stale related record")
                        seen.add(related_slug)
                detail_jobs.append((f"detail:{slug}", verify_detail))
            run_batch(detail_jobs)

    def sitemap_check():
        raw = fetch("sitemap.xml")
        require(b"<!DOCTYPE" not in raw.upper() and b"<!ENTITY" not in raw.upper(), "Unsafe sitemap XML declaration")
        tree = safe_xml_fromstring(raw, forbid_dtd=True, forbid_entities=True, forbid_external=True)
        ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
        require(tree.tag == ns + "urlset", "Unexpected sitemap root")
        urls = [tag.text for tag in tree.iter(ns + "loc")]
        require(len(set(urls)) == len(urls) and all(isinstance(url, str) and url.startswith(BASE) for url in urls),
                "Duplicate or foreign sitemap URL")
        require(all(url.endswith("/") and "?" not in url and "#" not in url for url in urls), "Noncanonical sitemap URL")
        if by_slug is not None:
            expected = {BASE + f"dataset/{slug}/" for slug in by_slug}
            require({url for url in urls if url.startswith(BASE + "dataset/")} == expected, "Dataset sitemap inventory differs from catalog")
        if expect_current and local is not None and (expected_version is None or (manifest and manifest["catalog_version"] == expected_version)):
            expected = {BASE + (route + "/" if route else "") for route, meta in seo["routes"].items() if meta["indexable"]}
            expected |= {BASE + f"datasets/{category}/" for category in seo["categories"]}
            expected |= {BASE + f"dataset/{slug}/" for slug in local}
            if collections:
                expected |= {BASE + "collections/"} | {BASE + f"collections/{item['slug']}/" for item in collections}
            require(set(urls) == expected, "Full canonical sitemap differs from checkout")
        return len(urls)

    route_jobs = [
        ("sitemap", sitemap_check),
        ("robots", lambda: require(f"Sitemap: {BASE}sitemap.xml" in fetch("robots.txt").decode("utf-8"),
                                   "Project robots file omits sitemap")),
    ]
    for route, meta in seo["routes"].items():
        path = route + "/" if route else ""
        route_jobs.append((f"route:{path or '/'}", lambda p=path, m=meta: verify_page(fetch(p), BASE + p, m["indexable"])))
    for category in seo["categories"]:
        path = f"datasets/{category}/"
        route_jobs.append((f"route:{path}", lambda p=path: verify_page(fetch(p), BASE + p, True)))
    if collections:
        route_jobs.append(("route:collections/", lambda: verify_page(fetch("collections/"), BASE + "collections/", True)))
        for item in collections:
            path = f"collections/{item['slug']}/"
            route_jobs.append((f"route:{path}", lambda p=path: verify_page(fetch(p), BASE + p, True)))
    for slug in sample:
        path = f"dataset/{slug}/"
        route_jobs.append((f"route:{path}", lambda p=path: verify_page(fetch(p), BASE + p, True)))
    if by_slug is not None:
        alias = next(((old, current) for old, current in seo["aliases"].items() if current in by_slug and old not in by_slug), None)
        if alias:
            old, current = alias
            route_jobs.append(("legacy_alias", lambda: verify_page(fetch(f"dataset/{old}/"), BASE + f"dataset/{current}/", True)))
    route_jobs.append(("unknown_route_404", lambda: verify_page(fetch("monitor-nonexistent-route-8a63f12/", 404), None, False)))
    sitemap_count = run_batch(route_jobs)[0]

    # A moving deployment can produce internally inconsistent CDN responses.
    # Re-read the manifest; downgrade any potential regressions to inconclusive
    # if the version changed or its final state cannot be verified.
    end_manifest = run("manifest_stability", manifest_read) if manifest is not None else None
    if manifest is not None and (end_manifest is None or end_manifest != manifest):
        for check in checks:
            if check["status"] == "fail" and check["check"] != "local_canonical":
                check["status"] = "inconclusive"
                check["detail"] += "; deployment may have changed during probe"
        checks.append({"check": "deployment_stability", "status": "inconclusive", "detail": "Manifest changed or unavailable at scan end"})
    counts = {status: sum(check["status"] == status for check in checks) for status in sorted(STATUS)}
    overall = "fail" if counts["fail"] else "inconclusive" if counts["inconclusive"] else "pass"
    return {
        "report_version": "1.0", "site": BASE, "checked_at": datetime.now(UTC).isoformat(),
        "overall": overall, "counts": counts, "expect_current": expect_current, "expected_version": expected_version,
        "catalog_version": manifest["catalog_version"] if manifest else None,
        "catalog_count": len(by_slug) if by_slug is not None else None,
        "source_count": len(local) if local is not None else None,
        "sitemap_count": sitemap_count, "sampled_detail_slugs": sample,
        "elapsed_seconds": round(time.monotonic() - started, 3),
        "checks": sorted(checks, key=lambda check: check["check"]),
    }


def render_report(report: dict) -> str:
    counts = report["counts"]
    lines = ["# OpenDatasets production monitor", "",
             f"Status: **{report['overall']}** · {counts['pass']} passed, {counts['fail']} failed, {counts['inconclusive']} inconclusive.",
             f"Catalog: {report['catalog_count']} deployed / {report['source_count']} canonical records; sitemap: {report['sitemap_count']} URLs.",
             f"Checked {len(report['sampled_detail_slugs'])} sampled dataset detail artifacts and direct routes.",
             "", "Static HTTP checks only; not JavaScript interaction tests or a full external-source audit.", "",
             "## Actionable findings"]
    findings = [check for check in report["checks"] if check["status"] != "pass"]
    if not findings:
        lines.append("No regression observed within sampled coverage.")
    for check in findings:
        # Markdown summaries are fixed-scope; do not interpolate remote error
        # bodies or potentially active Markdown/HTML into GitHub summaries.
        name = re.sub(r"[^a-zA-Z0-9_:/.-]", "", check["check"])
        lines.append(f"- **{check['status']}**: `{name}` — see JSON report for evidence.")
    lines.append("")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--summary-file", type=Path)
    parser.add_argument("--expect-current", action="store_true", help="Require exact main metadata/sitemap after confirmed deployment")
    parser.add_argument("--detail-sample", type=int, choices=range(1, 21), default=8)
    parser.add_argument("--timeout", type=float, default=12)
    parser.add_argument("--max-runtime", type=float, default=300)
    parser.add_argument("--seed", default="")
    parser.add_argument("--expected-version", help="Catalog version from the built deployment manifest (64 lowercase hex characters)")
    args = parser.parse_args()
    if args.expected_version is not None and not re.fullmatch(r"[a-f0-9]{64}", args.expected_version):
        parser.error("--expected-version must be 64 lowercase hexadecimal characters")
    fetch = HttpFetcher(timeout=max(1, min(30, args.timeout)), budget=max(30, min(600, args.max_runtime)))
    report = monitor(fetch, REPO_ROOT, detail_sample=args.detail_sample, expect_current=args.expect_current, seed=args.seed, expected_version=args.expected_version)
    report["http_requests"] = fetch.requests
    report["download_bytes"] = fetch.bytes
    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "production-monitor.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    summary = render_report(report)
    (args.output_dir / "production-monitor.md").write_text(summary, encoding="utf-8")
    if args.summary_file:
        with args.summary_file.open("a", encoding="utf-8") as handle:
            handle.write(summary)
    print(summary)
    return int(report["overall"] == "fail")


if __name__ == "__main__":
    sys.exit(main())
