"""Protect crawlable canonical catalog pages and legacy static hosting links."""

import importlib.util
import json
from copy import deepcopy
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree as ET

import pytest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("prepare_pages", ROOT / "scripts" / "prepare_pages.py")
pages = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pages)

SHELL = """
<html><head><!-- seo-head --><title>Build</title><!-- seo-head-end -->
<script src="/OpenDatasets/assets/app.js"></script></head>
<body><div id="root"><!-- seo-body --><!-- seo-body-end --></div></body></html>
"""
SITE = "https://ibluebird.github.io/OpenDatasets/"


def dataset(slug="mnist"):
    return {
        "slug": slug,
        "id": slug,
        "name": "Dataset " + slug,
        "description": "Research metadata for test dataset " + slug,
        "publisher": {"name": "University Example", "type": "academic"},
        "homepage_url": "https://example.org/dataset/" + slug,
        "license": {"name": "CC BY 4.0", "status": "verified_open", "commercial_use": "allowed",
                    "url": "https://creativecommons.org/licenses/by/4.0/"},
        "verification": {"status": "verified"},
        "modalities": ["vision"],
        "tasks": ["image-classification"],
        "tags": ["benchmark"],
        "source_references": [{"title": "Official paper", "url": "https://example.org/paper"}],
        "citation": {"paper_url": "https://example.org/paper", "doi": "10.1234/paper"},
    }


class PageParser(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.title = ""
        self.meta = {}
        self.canonical = []
        self.links = []
        self.ld = []
        self.active = None
        self.feed(source)

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == "title":
            self.active = "title"
        elif tag == "link" and attrs.get("rel") == "canonical":
            self.canonical.append(attrs["href"])
        elif tag == "meta":
            name = attrs.get("name") or attrs.get("property")
            self.meta[name] = attrs.get("content")
        elif tag == "a":
            self.links.append(attrs["href"])
        elif tag == "script" and attrs.get("type") == "application/ld+json":
            self.active = "ld"

    def handle_data(self, data):
        if self.active == "title":
            self.title += data
        elif self.active == "ld":
            self.ld.append(json.loads(data))

    def handle_endtag(self, tag):
        if tag in {"title", "script"}:
            self.active = None


def read_page(output, route):
    return PageParser((output / route / "index.html").read_text())


def sitemap(output):
    return [node.text for node in ET.parse(output / "sitemap.xml").findall(".//{*}loc")]


@pytest.fixture
def build(tmp_path):
    (tmp_path / "index.html").write_text(SHELL)
    return tmp_path


def test_static_host_gets_canonical_legacy_and_category_entries(build):
    records = [dataset("mnist"), dataset("cifar-10"), dataset("weatherbench-2")]
    pages.prepare_pages(build, records)
    for route in ("explore", "about", "datasets", "submit", "compare", "dataset/mnist", "datasets/mnist",
                  "dataset/cifar-10", "datasets/computer-vision", "datasets/graph", "dataset/weatherbench2",
                  "datasets/weatherbench2"):
        source = (build / route / "index.html").read_text()
        assert '/OpenDatasets/assets/app.js' in source
        assert '<div id="root">' in source
        assert '<h1>' in source
    assert (build / ".nojekyll").exists()
    for alias in ("datasets/mnist", "dataset/weatherbench2", "datasets/weatherbench2"):
        canonical = "dataset/mnist/" if alias.endswith("mnist") else "dataset/weatherbench-2/"
        assert read_page(build, alias).canonical == [SITE + canonical]
    urls = sitemap(build)
    assert len(urls) == len(set(urls))
    assert SITE in urls
    assert SITE + "datasets/graph/" in urls
    assert SITE + "dataset/mnist/" in urls
    assert SITE + "compare/" not in urls
    assert all(not url.endswith(("datasets/mnist/", "weatherbench2/")) for url in urls)
    assert SITE + "sitemap.xml" in (build / "robots.txt").read_text()
    not_found = PageParser((build / "404.html").read_text())
    assert not_found.meta["robots"] == "noindex,follow"
    assert not not_found.canonical
    assert read_page(build, "compare").meta["robots"] == "noindex,follow"


def test_dataset_description_and_metadata_exist_without_javascript(build):
    record = dataset()
    pages.prepare_pages(build, [record])
    path = build / "dataset/mnist/index.html"
    raw = path.read_text()
    page = PageParser(raw)
    assert page.title == "Dataset mnist | OpenDatasets"
    assert page.meta["description"] == record["description"]
    assert page.canonical == [SITE + "dataset/mnist/"]
    assert page.meta["robots"] == "index,follow"
    assert page.meta["og:url"] == page.canonical[0]
    assert f'<h1>{record["name"]}</h1>' in raw
    assert record["description"] in raw
    assert "does not host the underlying data" in raw
    assert record["homepage_url"] in page.links
    assert record["citation"]["paper_url"] in page.links
    assert read_page(build, "dataset/mnist").ld == [pages.dataset_ld(record)]
    structured_data = page.ld[0]
    assert structured_data["@type"] == "Dataset"
    assert structured_data["sameAs"] == record["homepage_url"]
    assert structured_data["includedInDataCatalog"]["@id"] == SITE + "#catalog"
    assert structured_data["license"] == record["license"]["url"]
    assert "identifier" not in structured_data  # Paper DOI is not dataset DOI.
    assert "creator" not in structured_data
    assert "distribution" not in structured_data
    assert "contentUrl" not in structured_data
    assert read_page(build, "").ld[0]["@type"] == "DataCatalog"
    assert "/OpenDatasets/dataset/mnist/" in read_page(build, "datasets").links


@pytest.mark.parametrize("status,review", [
    ("unknown", "verified"), ("unspecified_by_source", "verified"),
    ("proprietary", "verified"), ("custom_permissive", "verified"),
    ("verified_open", "provisional"),
])
def test_unverified_or_ambiguous_license_not_claimed_in_json_ld(build, status, review):
    record = dataset()
    record["license"]["status"] = status
    record["verification"]["status"] = review
    pages.prepare_pages(build, [record])
    assert "license" not in read_page(build, "dataset/mnist").ld[0]


def test_html_and_jsonld_injection_are_escaped(build):
    record = dataset()
    record["name"] = 'A "quoted" & <name>'
    record["description"] = '</script><script>alert("x")</script> & description'
    record["homepage_url"] = "javascript:alert('x')"
    record["source_references"][0]["url"] = "javascript:alert('x')"
    record["license"]["url"] = "javascript:alert('x')"
    pages.prepare_pages(build, [record])
    path = build / "dataset/mnist/index.html"
    raw = path.read_text()
    assert '<script>alert("x")</script>' not in raw
    assert "javascript:" not in raw
    page = PageParser(raw)
    assert page.title == record["name"] + " | OpenDatasets"
    assert page.ld[0]["description"] == record["description"]
    assert "sameAs" not in page.ld[0]
    assert "license" not in page.ld[0]
    assert not any(url.startswith("javascript:") for url in page.links)


def test_optional_research_collection_gets_canonical_metadata_and_member_links(build):
    item = {
        "slug": "medical-ai", "title": "Medical AI", "description": "Curated medical AI datasets",
        "researchNotes": "Use official splits.", "entries": [{"datasetSlug": "mnist", "rationale": "Example only"}],
    }
    pages.prepare_pages(build, [dataset()], [item])
    assert read_page(build, "collections/medical-ai").canonical == [SITE + "collections/medical-ai/"]
    assert read_page(build, "collections/medical-ai").title == "Medical AI | OpenDatasets"
    assert "/OpenDatasets/dataset/mnist/" in read_page(build, "collections/medical-ai").links
    assert "<p>Use official splits.</p>" in (build / "collections/medical-ai/index.html").read_text()
    assert SITE + "collections/" in sitemap(build)
    assert SITE + "collections/medical-ai/" in sitemap(build)


def test_static_routes_are_deterministic_on_repeated_preparation(build):
    records = [dataset(), dataset("cifar-10")]
    pages.prepare_pages(build, records)
    first = {path.relative_to(build): path.read_bytes() for path in build.rglob("*") if path.is_file()}
    pages.prepare_pages(build, list(reversed(records)))
    second = {path.relative_to(build): path.read_bytes() for path in build.rglob("*") if path.is_file()}
    assert first == second


def test_missing_build_is_not_silently_published(tmp_path):
    with pytest.raises(ValueError, match="missing"):
        pages.prepare_pages(tmp_path, [dataset()])


@pytest.mark.parametrize("slug", ["../outside", "nested/path", "", "a?b", "foo--bar", "-a", "a-"])
def test_output_cannot_escape_static_directory(build, slug):
    with pytest.raises(ValueError, match="Unsafe"):
        pages.prepare_pages(build, [dataset(slug)])


def test_duplicated_dataset_slug_rejected(build):
    record = dataset()
    with pytest.raises(ValueError, match="Duplicate dataset"):
        pages.prepare_pages(build, [record, deepcopy(record)])


def test_invalid_collection_rejected(build):
    with pytest.raises(ValueError, match="Unsafe"):
        pages.prepare_pages(build, [dataset()], [{"slug": "../../outside"}])


def test_category_and_alias_registry_keep_frontend_in_sync():
    taxonomy = (ROOT / "frontend/src/utils/catalogTaxonomy.ts").read_text()
    service = (ROOT / "frontend/src/services/catalogService.ts").read_text()
    import re

    category_ids = set(re.findall(r"^    id: '([^']+)'", taxonomy, flags=re.MULTILINE))
    assert category_ids == set(pages.CATEGORIES)
    from scripts.discovery_categories import RESEARCH_CATEGORIES

    assert category_ids == set(RESEARCH_CATEGORIES)
    # Catalog lookup and static generation now consume the same alias registry.
    routes = json.loads((ROOT / "frontend/src/seo/routes.json").read_text())
    assert routes["aliases"] == pages.ALIASES
    assert "import routes from '../seo/routes.json'" in service
    assert "new Map(Object.entries(routes.aliases))" in service


def test_supported_aliases_get_entry_points_only_when_target_exists(build):
    records = [dataset("weatherbench-2"), dataset("online-shoppers-purchasing-intention")]
    pages.prepare_pages(build, records)
    for alias, target in pages.ALIASES.items():
        for prefix in ("dataset", "datasets"):
            assert read_page(build, prefix + "/" + alias).canonical == [SITE + "dataset/" + target + "/"]
            assert SITE + prefix + "/" + alias + "/" not in sitemap(build)


def test_missing_alias_target_is_not_published(build):
    pages.prepare_pages(build, [dataset()])
    for alias in pages.ALIASES:
        for prefix in ("dataset", "datasets"):
            assert not (build / prefix / alias / "index.html").exists()


@pytest.mark.parametrize("url", [
    "https://user:pass@example.org", "https://example.org:0",
    "https://example.org:99999", "https://example.org/a\\b",
    "https://example.org/a b", "https://example.org/a\x00b",
    "https:///example.org",
])
def test_invalid_source_urls_are_not_linked(build, url):
    record = dataset()
    record["homepage_url"] = url
    record["license"]["url"] = url
    record["citation"]["paper_url"] = url
    pages.prepare_pages(build, [record])
    page = read_page(build, "dataset/mnist")
    assert url not in page.links
    for key in ("sameAs", "license", "citation"):
        assert key not in page.ld[0]


@pytest.mark.parametrize("entries, message", [
    ([], "Empty or duplicate entries"),
    ([{"datasetSlug": "mnist"}] * 2, "Empty or duplicate entries"),
    ([{"datasetSlug": "unavailable"}], "absent datasets"),
])
def test_collection_membership_rejects_invalid_entries(build, entries, message):
    with pytest.raises(ValueError, match=message):
        pages.prepare_pages(build, [dataset()], [{"slug": "test", "entries": entries}])


def test_collection_membership_rejects_duplicate_slugs(build):
    collection = {"slug": "test", "entries": [{"datasetSlug": "mnist"}]}
    with pytest.raises(ValueError, match="duplicate collection slug"):
        pages.prepare_pages(build, [dataset()], [collection, deepcopy(collection)])


def test_research_collection_records_exist_in_source_catalog_and_routes(build):
    records = [json.loads(path.read_text(encoding="utf-8"))
               for path in (pages.REPO_ROOT / "data" / "datasets").glob("*.json")]
    indexed = {record["slug"]: record for record in records}
    collections = json.loads(pages.COLLECTIONS_PATH.read_text(encoding="utf-8"))
    assert len(collections) == 10
    assert sum(len(c["entries"]) for c in collections) == 90
    assert len({entry["datasetSlug"] for c in collections for entry in c["entries"]}) == 90
    pages.prepare_pages(build, records, collections)
    urls = sitemap(build)
    assert SITE + "collections/" in urls
    for collection in collections:
        assert collection["title"] and collection["description"] and collection["researchNotes"]
        route = "collections/" + collection["slug"]
        page = read_page(build, route)
        assert page.canonical == [SITE + route + "/"]
        assert SITE + route + "/" in urls
        assert "/OpenDatasets/" + route + "/" in read_page(build, "collections").links
        for entry in collection["entries"]:
            record = indexed[entry["datasetSlug"]]
            assert entry["rationale"]
            assert record["verification"]["status"] == "verified"
            assert record["source_references"]
            assert "/OpenDatasets/dataset/" + record["slug"] + "/" in page.links
            if collection["slug"] == "bangla-nlp":
                assert "nlp" in record["modalities"] and "bn" in record["languages"]
            if collection["slug"] == "english-nlp":
                assert "nlp" in record["modalities"] and "en" in record["languages"]
