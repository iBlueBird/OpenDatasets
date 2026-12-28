# SEO and static discoverability audit

Baseline: `d0751eeb8cad52e8467536fbfb209340999b745c` (1,350 metadata records).
Audit on December 27, 2026, for
[OpenDatasets on GitHub Pages](https://ibluebird.github.io/OpenDatasets/).

## Verified baseline

Direct GET requests to the deployed home page, `/dataset/mnist/`, and
`/datasets/mnist/` returned HTTP 200 and identical 707-byte HTML shells,
a shared title, a shared description, and an empty React root. None had
a canonical URL or dataset structured data. The graph category,
`/OpenDatasets/sitemap.xml`, and `/OpenDatasets/robots.txt` returned
HTTP 404. The host-root `/robots.txt` also returned HTTP 404. JavaScript
could still render catalog pages, but source HTML did not describe datasets.

## Implemented approach

- Keep Vite/React and the existing static deep-link deployment. Populate
  initial HTML with accessible, visible catalog metadata, links and titles.
- Canonicalize all dataset detail URLs to `/dataset/{slug}/`, including
  legacy `/datasets/{slug}/` and two supported historical aliases.
- Generate an XML sitemap containing canonical and indexable routes only.
  Comparison utility routes and the 404 page use noindex. The graph category
  is generated as a direct-entry route.
- Add Schema.org Dataset on metadata detail pages and DataCatalog on the
  homepage. Mark the official source as sameAs where its URL is usable.
  Cite documented paper links without treating paper DOI/authors as dataset
  identifiers or creators. Omit distribution claims and uncertain licenses.
- Keep page metadata in sync during client-side navigation and use the
  existing in-memory dataset cache. No network request is added for a static
  navigation route.
- Make research collection generation conditional on the existing collection
  manifest so the phase can ship before or after collections are introduced.

## Verification

The validated production catalog contains 1,350 unique dataset records.
The standalone SEO static build produced 2,716 deep-link entry points
(excluding the home page); all 1,350 canonical details contain unique titles,
unique descriptions, and parseable Dataset JSON-LD. The sitemap contains
1,362 distinct canonical URLs. All generated HTML totaled about 15.3 MB
uncompressed using the source template; the MNIST detail was about 4.7 KB.
The full listing includes all dataset links for discovery without JavaScript.

Tested representative generated detail, graph category, historical alias
and unknown-slug HTTP 404 in real headless Chromium with JavaScript disabled.
Focused Python tests cover path safety, unique route generation, canonical
alias handling, JSON-LD safety, uncertain licenses, sitemap and 404 behavior,
optional collections, and deterministic repeat preparation.

## Remaining limits

- This does not certify the quality or legal status of any underlying
  dataset. Metadata and source links are unchanged from the input catalog.
- The project-level robots.txt is not an authoritative directive for crawlers.
  See [deployment instructions](../deployment.md#discoverability-and-metadata)
  for the organization Pages root and sitemap submission requirements.
- Search Console / crawler indexing and rich result appearance are not
  verified or guaranteed. Only an authorized site owner can verify the
  webmaster property and submit the sitemap.
- The production catalog remains dynamically fetched for interactive search
  and details; the static HTML is a minimal metadata fallback. It is not a
  replacement for the SPA or a new raw dataset hosting service.
