# Phase 7 — Research intelligence

## Phase 6 merge and private release readiness

Merged [PR #134](https://github.com/iBlueBird/OpenDatasets/pull/134) at
`a698168f0e74c249cf4cac62598d50a483cd0d22`. Actual post-merge
[CI & Pages deployment](https://github.com/iBlueBird/OpenDatasets/actions/runs/52526637428),
[Python SDK matrix](https://github.com/iBlueBird/OpenDatasets/actions/runs/52526637432)
and [CodeQL](https://github.com/iBlueBird/OpenDatasets/actions/runs/52526637423) passed.

Live v1 manifest and each of its four descriptors (catalog, listing, categories,
release) returned HTTP 200, matched exact SHA-256/byte length and local build
bytes. All 1,400 mutually unique IDs and slugs and all live listing detail
checksums matched the locally verified 1,400 strict-built snapshots. Eleven
representative live individual snapshot responses, covering all seven categories,
matched descriptor and local bytes; a nonexistent individual path returned 404.
This does not assert that all 1,400 individual URLs were separately fetched.
The live SDK installed from a clean, locally built v0.1.0 wheel successfully
retrieved manifest, catalog, listing, exact dataset, categories, release, stats,
local filtered search, exports, and production CLI commands including offline
cache round-trip. Catalog SHA-256 unchanged:
`3d6c3fa237b3036a47223da09a9ec2f9611913f34f47378e79a2bbfa68021162`.

The private SDK wheel and sdist were built from the exact merged SDK source
using pinned tools, passed Twine metadata checks and clean installation, and
were delivered with SHA-256 sums and a release checklist. Wheel digest
`e9f25086f903d84863c5ae05dc47a77382517f1b64a6923ef6c1d246a40533ec`
matches Phase 6's reproducible wheel. Source distribution payload matches the
merged source; archive timestamps may differ. PyPI project JSON returned HTTP
404 for `bluebird-opendatasets` on December 29 (not a name reservation).
No publication, public release, tag or credentials configured.

## Separate review scopes

- Metadata corrections are reviewed in a separate PR, based on the same Phase 6
  merge. Authoritative DOI and provenance corrections are not applied to this
  feature branch. This branch leaves canonical record files, schema and API v1
  response shape unchanged. Once either branch is merged, update and revalidate
  the other against new main before merging it.
- Research features preserve existing routes, gradients, discovery, SEO and SDK.
  No dataset downloads, paid services, backend or dependencies.

## Research features

- [Versioning and documented relationships](../dataset-versioning.md): 22 curated,
  cited relationships among 31 canonical IDs (10 extension, 9 family, 2 subset,
  1 version), with explicit direction/meaning and no inferred independence.
  Supplemental manifest, validator and deterministic catalog changelog tool.
  Historical comparison 1,350→1,400: +50, −0, 61 changed metadata records and
  1,289 unchanged. Separate canonical byte digest, upstream versions and build
  fingerprint; no published historical archive.
- [Recommendations](phase7-recommendations.md): exact prior top-four order for
  all 1,400 real records and 84 deterministic sampled targets across 7k/10k/25k
  synthetic catalogs. Index + rank on 1,400 records ~10.09→1.04 seconds
  (9.7× in one shared-host measurement; not a production SLO). Explain actual
  matching features; curated relationships shown separately. Partial qrels:
  P@4 .1964, MRR .4643, nDCG@4 .3968, unchanged. Across 14 partial judgments,
  11/33 graded relevant pairs surfaced by top four vs 21/33 via its union with
  curated evidence links (not comparable ranked precision and not independently
  held-out); 24 of 44 directional curated links were not in the heuristic top
  four. Worst-case build-time complexity remains quadratic; memory peak and
  exhaustive 25k-target generation not measured. Cold-search backlog remains open.
- [Research workspace](../research-workspace.md): named shortlists in local
  browser storage, existing bookmarks and saved filter preserved, JSON/CSV/BibTeX
  metadata exports with build version and source references, missing IDs and
  missing supplied citation warnings. CSV formula protection. No backend/sync,
  storage quota limits, not raw data; use API SDK checksums when required.
- [Research collections](../research-collections.md): preserved all five existing
  URLs and 37 memberships, +9 entries in existing collections, new Speech &
  Audio, Graph Learning, Wearable & Activity Recognition. Eight collections,
  67 unique existing verified metadata records, documented limitations;
  no claims of raw data validation or unrestricted access.

## Validation approach

Run relationship validator, relevant Python regressions, existing CI and all
SDK version matrix checks; frontend tests, lint, TypeScript, production build,
Pages preparation, strict source/snapshot and API integrity verification.
All 24 Phase 4 judged search queries produced the identical ordered top 5 on
1400 unchanged canonical records. Run the existing 30 functional Chromium
scenarios and the dedicated research-workspace/relationships/collection smoke
across desktop/mobile and JavaScript-disabled routes. See PR body for actual
final head validation and any limitations.

No subsequent PR merged, no PyPI package uploaded, no public release or tag.

### Integrated local evidence

- 97 targeted Python tests, 361 frontend tests, Ruff/ESLint/TypeScript and
  production build passed. SDK/CLI loopback using the installed 0.1.0 wheel
  passed against feature build, all 1,400 exact canonical metadata records.
- 13 dedicated research browser scenarios passed at desktop/light and
  mobile/dark, including create/rename/import/remove/confirmed delete and
  reload persistence, legacy bookmark preservation, downloaded JSON/CSV
  exact record and source attribution checks, supplied BibTeX, curated links
  and recommendation explanations, all eight collections and JS-disabled
  new collection canonical route. One initial test selector matched two
  case-insensitive labels; narrowed the selector to exact name and reran.
- Canonical catalog and summary bytes unchanged, API 1.0 and metadata schema
  1.0.0 unchanged, all 1,400 generated related rankings identical. Sitemap
  1,418→1,421 routes (only the three new collections); 2,825 deep-link entries.
  Main JS 336.00 kB minified / 104.60 kB gzip (below existing Vite warning
  threshold). No new runtime dependencies.
- Cross-PR compatibility check using corrected metadata from the separate
  metadata branch: all 22 curated relationships still match exact identities,
  and all 67 collection members retain verified catalog status and source
  references. It is not a substitute for rerunning complete CI after branch
  reconciliation if either PR is merged first.
