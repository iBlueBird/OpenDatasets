# GitHub Pages demo

The demo uses the repository's GitHub Pages environment. In repository Settings →
Pages, set **Source: GitHub Actions**. The `CI` workflow publishes on pushes to `main` and can also be run manually from `main`. Pull requests build and verify without deploying.

## Build locally

Use Node 24, Python 3.11, and the locked frontend dependencies:

```bash
python3 -m pip install -r requirements-lock.txt
npm --prefix frontend ci
```

From the repository root, on Linux/macOS:

```bash
DEPLOY_BASE=/OpenDatasets/ npm run build
python3 scripts/prepare_pages.py
python3 scripts/verify_production_catalog.py
python3 scripts/generate_metadata_api.py
python3 scripts/generate_metadata_api.py --verify-only
```

On PowerShell, set `$env:DEPLOY_BASE = '/OpenDatasets/'` before `npm run build`.
Run the Python verification/generation commands with the Python interpreter you installed.

The output is `frontend/dist`. Asset and catalog URLs use Vite's base URL, and
React Router uses the matching basename. Do not hard-code root `/data/` paths.
The metadata-only static API is generated under `frontend/dist/api/v1/`, with
checksummed references to existing catalog and detail files. See [API reference](api.md).
CI generates and independently verifies it after strict production catalog checks,
before uploading Pages artifacts.

## Direct links and refresh

GitHub Pages does not provide a general SPA rewrite. `prepare_pages.py` emits
`index.html` entry points for explorer, About, listing, all seven categories, every
catalog slug, legacy `/datasets/:slug` paths, and known historical dataset aliases. The legacy view canonicalizes
to `/dataset/:slug` while preserving query parameters. Add new records and rebuild
to emit their entry points automatically.

Unknown routes use `404.html` with an initial noindex directive and no canonical URL to render the app's not-found/redirect behavior.
Unknown dataset slugs display “Dataset Not Found” while preserving the HTTP 404
status on direct entry. This is intentional, not an assertion of HTTP 200 for an
unknown resource. There are no redirects through an external service.

## Discoverability and metadata

The build now generates meaningful HTML from the validated production catalog,
including dataset headings, unmodified descriptions, documented publisher,
license and review status, source links, and links to the catalog. These are
available without JavaScript. The existing React application mounts over the
prebuilt content and retains interactive filtering, comparison, citations,
related records and theme handling.

Each canonical detail page has a unique title and description, an absolute
canonical URL, Open Graph text metadata, and Schema.org `Dataset` JSON-LD.
Legacy and historical alias pages use the current record's canonical URL.
The homepage uses `DataCatalog`; the structured data does not claim that
OpenDatasets is the author, DOI authority, or raw-data host. Dataset licenses
are emitted only when the recorded metadata-review status is verified, the
license status has known terms, and a safe license URL is present. Paper
references are citations, not dataset identifiers. The model does not invent
`distribution`, `contentUrl`, or dataset-level `creator`. Client navigation
updates the same head metadata while sharing the app's catalog cache.

The generated sitemap is available at
https://ibluebird.github.io/OpenDatasets/sitemap.xml. It contains only
canonical, indexable routes, including dataset details and all seven
categories. Comparison utility pages, legacy paths, historical aliases and
the 404 page are excluded. If the research collection manifest exists,
its index and detail pages are included automatically.

The generated `robots.txt` is accessible at the project path for transparency.
**For GitHub Pages project sites, crawler rules must be at the host root:**
https://ibluebird.github.io/robots.txt. This repository cannot publish that
root file without a separate organization Pages site. The project-level
file is not an authoritative robots policy. Submit the project-path sitemap
directly through a verified search-engine webmaster property (for Google,
Search Console URL-prefix property for
`https://ibluebird.github.io/OpenDatasets/`). Do not assume immediate
indexing or placement in search results. If an authorized owner manages the
host root, they may include a sitemap declaration there without blocking
this project's assets.

Reference guidance:
- [Google Dataset structured data](https://developers.google.com/search/docs/appearance/structured-data/dataset)
- [JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
- [Build and submit a sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [Create robots.txt](https://developers.google.com/search/docs/crawling-indexing/robots/create-robots-txt)
- [Schema.org Dataset](https://schema.org/Dataset)
- [Schema.org DataCatalog](https://schema.org/DataCatalog)

The route definitions and canonical host live in `frontend/src/seo/routes.json`.
Static generation uses HTML escaping, script-safe JSON serialization, validated
slugs and safe URL schemes. Keep its category and alias definitions aligned
with the frontend. The generated pages are release artifacts; do not commit
`frontend/dist` or generated catalog files.

## Release verification

After deployment, verify home, a category, search, a canonical detail link,
legacy detail links (with a query), reloads, unknown slugs, catalog loading,
keyboard navigation, and a 360px layout. Verify source HTML (without JavaScript)
for representative detail pages, canonical URLs, JSON-LD, sitemap contents,
legacy alias routing, and the 404 noindex directive. See the linked GitHub issue and Actions
run for the actual deployed result; build success alone is insufficient.

## Verified deployment

Canonical Pages URL: https://ibluebird.github.io/OpenDatasets/

Historical first successful run: https://github.com/iBlueBird/OpenDatasets/actions/runs/40918880920

Verified home, category, MNIST search (two results), keyboard detail activation,
canonical direct entry and reload, legacy entry with query preservation, and the
unknown-slug “Dataset Not Found” view on the public deployment.
