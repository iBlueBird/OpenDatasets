#!/usr/bin/env python3
"""Build crawlable metadata pages while retaining the GitHub Pages React app."""

from __future__ import annotations

import argparse
import html
import json
import re
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlsplit

REPO_ROOT = Path(__file__).resolve().parent.parent
SEO = json.loads((REPO_ROOT / "frontend/src/seo/routes.json").read_text(encoding="utf-8"))
SITE_URL = SEO["siteUrl"]
SITE_PATH = urlsplit(SITE_URL).path
CATALOG_ID = SITE_URL + "#catalog"
CATEGORIES = SEO["categories"]
ALIASES = SEO["aliases"]
COLLECTIONS_PATH = REPO_ROOT / "frontend/src/data/researchCollections.json"
LICENSE_STATUSES = {"verified_open", "verified_non_commercial", "public_domain"}


def escape(value: object) -> str:
    return html.escape(str(value), quote=True)


def safe_url(value: object) -> bool:
    """Only link absolute HTTP(S) URLs; never render executable URL schemes."""
    if not isinstance(value, str):
        return False
    try:
        url = urlsplit(value)
    except ValueError:
        return False
    return url.scheme in {"http", "https"} and bool(url.hostname) and not url.username and not url.password


def valid_slug(slug: object) -> bool:
    return isinstance(slug, str) and bool(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug))


def path_for(route: str = "") -> str:
    return SITE_PATH + (route + "/" if route else "")


def canonical_url(route: str = "") -> str:
    return SITE_URL + (route + "/" if route else "")


def link(route: str, title: str) -> str:
    return f'<a href="{escape(path_for(route))}">{escape(title)}</a>'


def external_link(url: object, title: str) -> str:
    if not safe_url(url):
        return escape(title)
    return f'<a href="{escape(url)}">{escape(title)}</a>'


def catalog_ld() -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "DataCatalog",
        "@id": CATALOG_ID,
        "name": SEO["name"],
        "description": SEO["routes"][""]["description"],
        "url": SITE_URL,
        "publisher": {"@type": "Organization", "name": "BlueBird"},
    }


def dataset_ld(record: dict) -> dict:
    url = canonical_url("dataset/" + record["slug"])
    data = {
        "@context": "https://schema.org",
        "@type": "Dataset",
        "@id": url + "#dataset",
        "name": record["name"],
        "description": record["description"],
        "url": url,
        "includedInDataCatalog": {"@type": "DataCatalog", "@id": CATALOG_ID, "name": SEO["name"], "url": SITE_URL},
    }
    if safe_url(record.get("homepage_url")):
        data["sameAs"] = record["homepage_url"]
    # Do not infer dataset creator/identifier from the authors or DOI of a paper.
    publisher = record.get("publisher", {})
    if publisher.get("name") and publisher.get("type") not in {None, "unknown"}:
        data["publisher"] = {
            "@type": "Person" if publisher["type"] == "individual" else "Organization",
            "name": publisher["name"],
        }
    license_data = record.get("license", {})
    if (
        record.get("verification", {}).get("status") == "verified"
        and license_data.get("status") in LICENSE_STATUSES
        and safe_url(license_data.get("url"))
    ):
        data["license"] = license_data["url"]
    keywords = list(dict.fromkeys(record.get("tasks", []) + record.get("tags", [])))
    if keywords:
        data["keywords"] = keywords
    paper = record.get("citation", {}).get("paper_url")
    if safe_url(paper):
        data["citation"] = paper
    # OpenDatasets indexes metadata only; never claim to offer a distribution/contentUrl.
    return data


def json_ld_html(value: dict) -> str:
    # JSON is script raw-text: HTML entity escaping would invalidate it. Escape
    # literal angle brackets so user-supplied metadata cannot close the script.
    encoded = json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace(
        ">", "\\u003e"
    ).replace("&", "\\u0026")
    return f'<script type="application/ld+json" id="page-structured-data">{encoded}</script>'


def dataset_description(record: dict) -> str:
    return " ".join(record["description"].split())


def dataset_body(record: dict) -> str:
    metadata = [
        ("Publisher", record["publisher"]["name"]),
        ("Modalities", ", ".join(record["modalities"])),
        ("Tasks", ", ".join(record["tasks"])),
        ("License", record["license"]["name"]),
        ("Commercial use", record["license"].get("commercial_use", "unknown")),
        ("Metadata review status", record["verification"]["status"]),
    ]
    fields = "".join(f"<dt>{escape(key)}</dt><dd>{escape(value)}</dd>" for key, value in metadata if value)
    official = external_link(record["homepage_url"], record["homepage_url"]) if safe_url(record.get("homepage_url")) else "Source URL unavailable"
    sources = "".join(
        f'<li>{external_link(ref["url"], ref["title"])}</li>'
        for ref in record.get("source_references", [])
    )
    return (
        f'<h1>{escape(record["name"])}</h1><p>{escape(record["description"])}</p>'
        f"<p>Official source: {official}</p>"
        f"<h2>Dataset metadata</h2><dl>{fields}</dl>"
        f"<h2>Source references</h2><ul>{sources}</ul>"
        "<p>OpenDatasets catalogs metadata and external references. It does not host the underlying data. "
        "Metadata review does not establish data quality, access, or suitability. Consult the publisher’s terms.</p>"
    )


def dataset_links(records: list[dict]) -> str:
    return "<ul>" + "".join(
        f'<li>{link("dataset/" + record["slug"], record["name"])}</li>'
        for record in sorted(records, key=lambda item: (item["name"].casefold(), item["slug"]))
    ) + "</ul>"


def category_links() -> str:
    return "<ul>" + "".join(
        f'<li>{link("datasets/" + category, meta["name"])}</li>' for category, meta in CATEGORIES.items()
    ) + "</ul>"


def category_matches(record: dict, category: str) -> bool:
    """Mirror the existing frontend category semantics without changing taxonomy."""
    mods = set(record.get("modalities", []))
    if category == "computer-vision":
        return bool(mods & {"vision", "3d"})
    if category == "natural-language-processing":
        return "nlp" in mods
    if category == "audio-speech":
        return ("audio" in mods
                or any(any(term in task for term in ("music", "audio", "midi")) for task in record.get("tasks", []))
                or any(tag in {"music", "midi", "symbolic-music"} for tag in record.get("tags", [])))
    if category == "tabular-time-series":
        return bool(mods & {"tabular", "time-series"})
    if category == "multimodal-generative":
        return "multimodal" in mods
    if category == "graph":
        return ("graph" in mods
                or any("graph" in task or task in {"node-classification", "link-prediction"}
                       for task in record.get("tasks", []))
                or any(tag in {"graph", "knowledge-graph", "gnn", "network"} for tag in record.get("tags", [])))
    if category == "evaluation-benchmarks":
        tags = [tag.lower() for tag in record.get("tags", [])]
        tasks = [task.lower() for task in record.get("tasks", [])]
        return any(
            tag in {"benchmark", "evaluation", "eval", "benchmark-dataset", "gold-standard", "leaderboard",
                    "ogb", "ogb-benchmark", "ogb-lsc"}
            or tag.endswith(("-benchmark", "-challenge")) or tag.startswith("benchmark-")
            for tag in tags
        ) or any(task in {"benchmark", "evaluation"} or task.endswith(("-benchmark", "-evaluation")) for task in tasks)
    return False


def static_content(body: str) -> str:
    return (
        '<main class="static-catalog"><nav aria-label="Catalog">'
        f'{link("", "OpenDatasets")} · {link("datasets", "All datasets")} · {link("explore", "Explore")} · '
        f'{link("about", "About")}</nav>{body}</main>'
    )


STATIC_STYLE = """<style id="static-catalog-style">
.static-catalog{max-width:74rem;margin:2rem auto;padding:0 1rem;line-height:1.6;overflow-wrap:anywhere;color:#334155;background:#fff}
.static-catalog nav{margin-bottom:1.5rem}.static-catalog h1{font-size:2rem;font-weight:700;margin-bottom:1rem}
.static-catalog h2{font-size:1.3rem;font-weight:600;margin-top:1.5rem}.static-catalog ul{list-style:disc;padding-left:1.5rem}
.static-catalog a{color:#1d4ed8;text-decoration:underline}.static-catalog dt{font-weight:600}.static-catalog dd{margin-bottom:.5rem}
.dark .static-catalog{background:#0f172a;color:#f1f5f9}.dark .static-catalog a{color:#93c5fd}
</style>"""


def render_page(shell: str, *, title: str, description: str, route: str | None, body: str,
                structured_data: dict | None = None, indexable: bool = True) -> str:
    # The Vite index is a fixed trusted template. Fail on changes instead of
    # publishing empty or duplicated SEO tags after a template refactor.
    for marker in ("<!-- seo-head -->", "<!-- seo-head-end -->", "<!-- seo-body -->", "<!-- seo-body-end -->"):
        if shell.count(marker) != 1:
            raise ValueError(f"Missing or duplicate SEO template marker: {marker}")
    tags = [
        f"<title>{escape(title)}</title>",
        f'<meta name="description" content="{escape(description)}">',
        '<meta name="robots" content="' + ("index,follow" if indexable else "noindex,follow") + '">',
        f'<meta property="og:title" content="{escape(title)}">',
        f'<meta property="og:description" content="{escape(description)}">',
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="OpenDatasets">',
    ]
    if route is not None:
        canonical = canonical_url(route)
        tags.extend((
            f'<link rel="canonical" href="{escape(canonical)}">',
            f'<meta property="og:url" content="{escape(canonical)}">',
        ))
    if structured_data:
        tags.append(json_ld_html(structured_data))
    tags.append(STATIC_STYLE)
    result = re.sub(
        r"<!-- seo-head -->.*?<!-- seo-head-end -->",
        lambda _: "<!-- seo-head -->\n" + "\n".join(tags) + "\n<!-- seo-head-end -->",
        shell, flags=re.DOTALL,
    )
    return re.sub(
        r"<!-- seo-body -->.*?<!-- seo-body-end -->",
        lambda _: "<!-- seo-body -->" + static_content(body) + "<!-- seo-body-end -->",
        result, flags=re.DOTALL,
    )


def write_sitemap(output: Path, routes: set[str]) -> None:
    root = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for route in sorted(routes):
        ET.SubElement(ET.SubElement(root, "url"), "loc").text = canonical_url(route)
    ET.indent(root)
    ET.ElementTree(root).write(output / "sitemap.xml", encoding="utf-8", xml_declaration=True)


def prepare_pages(output: Path, records: list[dict], collections: list[dict] | None = None) -> int:
    index = output / "index.html"
    if not index.is_file():
        raise ValueError(f"Build output is missing: {index}")
    shell = index.read_text(encoding="utf-8")
    by_slug: dict[str, dict] = {}
    for record in records:
        slug = record.get("slug")
        if not valid_slug(slug):
            raise ValueError(f"Unsafe dataset slug: {slug!r}")
        if slug in by_slug:
            raise ValueError(f"Duplicate dataset slug: {slug}")
        by_slug[slug] = record
    collections = collections or []
    collection_by_slug = {}
    for collection in collections:
        slug = collection.get("slug")
        if not valid_slug(slug) or slug in collection_by_slug:
            raise ValueError(f"Unsafe or duplicate collection slug: {slug!r}")
        collection_by_slug[slug] = collection

    sitemap_routes: set[str] = set()
    written: set[str] = set()

    def emit(route: str, title: str, description: str, body: str, *, canonical: str | None = None,
             indexable: bool = True, structured_data: dict | None = None) -> None:
        if route in written:
            raise ValueError(f"Duplicate route: {route}")
        target = output / route / "index.html"
        target.parent.mkdir(parents=True, exist_ok=True)
        canonical_route = route if canonical is None else canonical
        target.write_text(render_page(
            shell, title=title, description=description, body=body,
            route=canonical_route, indexable=indexable, structured_data=structured_data,
        ), encoding="utf-8")
        written.add(route)
        # Aliases advertise the same canonical page; never list aliases in sitemap.
        if indexable and canonical_route == route:
            sitemap_routes.add(route)

    for route, metadata in SEO["routes"].items():
        title, description = metadata["title"], metadata["description"]
        body = f"<h1>{escape(title.split(' | ')[0])}</h1><p>{escape(description)}</p>"
        if route in {"", "explore"}:
            body += category_links()
            body += f'<p>{link("datasets", "Browse all " + str(len(records)) + " dataset records")}</p>'
            if collections:
                body += f'<p>{link("collections", "Research collections")}</p>'
        if route == "datasets":
            body += dataset_links(records)
        emit(route, title, description, body, indexable=metadata["indexable"],
             structured_data=catalog_ld() if route == "" else None)

    for category, metadata in CATEGORIES.items():
        category_records = [record for record in records if category_matches(record, category)]
        title = metadata["name"] + " Datasets | OpenDatasets"
        emit("datasets/" + category, title, metadata["description"],
             f'<h1>{escape(metadata["name"])} datasets</h1><p>{escape(metadata["description"])}</p>'
             + dataset_links(category_records))

    for slug, record in sorted(by_slug.items()):
        canonical = "dataset/" + slug
        title, description = record["name"] + " | OpenDatasets", dataset_description(record)
        body = dataset_body(record)
        structured_data = dataset_ld(record)
        emit(canonical, title, description, body, structured_data=structured_data)
        # A category takes precedence over an identically named legacy slug.
        if slug not in CATEGORIES:
            emit("datasets/" + slug, title, description, body, canonical=canonical,
                 structured_data=structured_data)
    for alias, slug in ALIASES.items():
        if slug not in by_slug or alias in by_slug:
            continue
        record = by_slug[slug]
        for prefix in ("dataset/", "datasets/"):
            if prefix == "datasets/" and alias in CATEGORIES:
                continue
            emit(prefix + alias, record["name"] + " | OpenDatasets", dataset_description(record),
                 dataset_body(record), canonical="dataset/" + slug, structured_data=dataset_ld(record))

    if collections:
        description = "Explore curated collections of datasets for focused machine learning research."
        emit("collections", "Research Collections | OpenDatasets", description,
             f"<h1>Research collections</h1><p>{escape(description)}</p><ul>"
             + "".join(f'<li>{link("collections/" + item["slug"], item["title"])}</li>' for item in collections)
             + "</ul>")
        for slug, collection in sorted(collection_by_slug.items()):
            body = f'<h1>{escape(collection["title"])}</h1><p>{escape(collection["description"])}</p>'
            notes = collection.get("researchNotes", [])
            if isinstance(notes, str) and notes:
                body += f"<h2>Research notes</h2><p>{escape(notes)}</p>"
            elif notes:
                body += "<h2>Research notes</h2><ul>" + "".join(f"<li>{escape(note)}</li>" for note in notes) + "</ul>"
            body += "<h2>Datasets</h2><ul>"
            for entry in collection.get("entries", []):
                member = by_slug.get(entry["datasetSlug"])
                if member is None:
                    raise ValueError(f"Unknown dataset in collection {slug}: {entry['datasetSlug']}")
                body += f'<li>{link("dataset/" + member["slug"], member["name"])} — {escape(entry["rationale"])}</li>'
            emit("collections/" + slug, collection["title"] + " | OpenDatasets", collection["description"],
                 body + "</ul>")

    # Unknown routes still load the app, but HTTP 404 and noindex are retained
    # in the initial response; never canonicalize unknown pages to the home page.
    (output / "404.html").write_text(render_page(
        shell, title="Page Not Found | OpenDatasets", description="The requested catalog page could not be found.",
        route=None, body='<h1>Page not found</h1><p>' + link("datasets", "Browse the dataset catalog") + '</p>',
        indexable=False,
    ), encoding="utf-8")
    write_sitemap(output, sitemap_routes)
    # On a project Pages site, only origin-root /robots.txt is authoritative.
    (output / "robots.txt").write_text(f"User-agent: *\nAllow: {SITE_PATH}\nSitemap: {SITE_URL}sitemap.xml\n",
                                      encoding="utf-8")
    (output / ".nojekyll").touch()
    return len(written) - 1  # historical count excludes home


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=REPO_ROOT / "frontend" / "dist")
    parser.add_argument("--catalog", type=Path, default=REPO_ROOT / "frontend" / "dist" / "data" / "catalog.json")
    parser.add_argument("--collections", type=Path, default=COLLECTIONS_PATH)
    args = parser.parse_args()
    output_dir = args.output if args.output.is_absolute() else (REPO_ROOT / args.output)
    catalog_path = args.catalog if args.catalog.is_absolute() else (REPO_ROOT / args.catalog)
    collections_path = args.collections if args.collections.is_absolute() else (REPO_ROOT / args.collections)
    if not catalog_path.is_file():
        raise FileNotFoundError(f"Production catalog not found at {catalog_path}")
    records = json.loads(catalog_path.read_text(encoding="utf-8"))
    collections = json.loads(collections_path.read_text(encoding="utf-8")) if collections_path.is_file() else []
    count = prepare_pages(output_dir, records, collections)
    print(f"Prepared {count} deep-link entry points, sitemap, robots.txt and 404.html in {output_dir}")
