# Phase 5 — Catalog architecture and detail payloads

## Implemented

Phase 4 downloaded and runtime-validated the complete metadata catalog on a direct detail page, both to resolve the selected record and to score four related datasets. Phase 5 generates **one internal metadata-only snapshot** at `data/datasets/<canonical-slug>.json` for each validated record; the snapshot has `{version, dataset, related}`. The `dataset` field is the complete authoritative record, and `related` holds up to four complete canonical records in the existing ranked order. This is not a new hosted raw dataset, nor a versioned public API contract (the developer ecosystem is outside this phase).

- `npm run dev`, `npm test`, and `npm run build` regenerate snapshots after the existing validated catalog generator. Direct detail views and document metadata consumers share a deduplicated request and a bounded 24-entry detail cache; the full catalog is not needed for a direct detail page.
- The retired hardcoded partial slug list was removed. Canonical aliases are read from the existing SEO configuration used by static HTML generation; valid slugs are resolved using generated records rather than a hardcoded dataset inventory. Invalid path characters never reach the network.
- Static snapshots use the existing relatedness scorer with precomputed normalization and bounded top-four ranking; no separate Python ranking implementation, new libraries, or changed weights. Tie comparisons use an explicit en-US collation instead of relying on browser/host locale, so ties can differ from prior unusual user locales. The generated recommendations retain the same metadata and rendering components.
- A SHA-256 version based on the catalog bytes and generator/related utility code enters client request URLs. Each detail snapshot includes the version, which is verified before rendering. A stale/mismatched response asks for a page reload rather than mixing versions; network retries are supported. The original stable catalog and summary URL files remain available; their version query parameters bust ordinary caches but are **not** proof that a proxy/future concurrent deployment serves matching full-catalog bytes. GitHub Pages cache/CDN behavior is external.
- `verify_production_catalog.py` checks the exact complete source catalog, snapshot manifest catalog digest/count, expected filename set, and every detail/related metadata value. JSON numeric equivalence permits `5000.0` and `5000` (JavaScript serializes them identically), but booleans, strings, list order, object keys and distinct numeric values remain strict. A mismatched version, missing/extra snapshot, stale record, self/duplicate related record, or malformed artifact fails verification.

## Measured payloads

Node v24.24.0 local bytes, default Node gzip compression, not measured network transfer timing. The actual Phase 4 catalog remains byte-identical (4,574,024 bytes, 920,387 gzip bytes). The following alternative full compact and list-only projected payloads were measured in the same benchmark. Synthetic rows repeat the real metadata with unique IDs/slugs and are not independent datasets; projection retains current cards/lexical ranking/filter fields (including citation BibTeX year fallback), and is **not** a canonical dataset representation.

| Catalog size | Full JSON raw, gzip (MB) | Full minified raw, gzip (MB) | Candidate list projection raw, gzip (MB) |
|---:|---:|---:|---:|
| 1,400 real | 4.573, 0.920 | 3.723, 0.866 | 1.976, 0.519 |
| 7,000 synthetic | 23.075, 4.631 | 18.824, 4.354 | 10.089, 2.620 |
| 10,000 synthetic | 32.999, 6.630 | 26.925, 6.235 | 14.442, 3.754 |
| 25,000 synthetic | 82.503, 16.562 | 67.313, 15.572 | 36.097, 9.370 |

The generated snapshots incur 1,400 files plus one tiny manifest (~19.05 MB raw total; ~5.53 MB aggregate per-file gzip). A single CIFAR-10 snapshot is 14,741 raw / 4,392 gzip bytes, about **99.68% raw / 99.52% gzip less metadata** than a cold Phase 4 detail route. Median snapshot size is 13,959 raw / 4,209 gzip bytes; max 25,111 raw / 7,612 gzip bytes. This trades extra static deployment bytes for much smaller individual page requests. The complete local production directory (including HTML and JS/CSS chunks, after route preparation) grew from 2,834 files / 21,636,278 bytes to 4,256 files / 40,702,900 bytes; both had the same 2,823 index.html files. The build's existing 1,400 source JSON records, crawlable detail routes and canonical sitemap are not replaced.

The list-only projection could save 44% of compressed transfer on a 25,000-record synthetic catalog versus pretty full JSON, but does not satisfy full metadata consumers (comparison, submission similarity checks, citation/details). It would introduce another catalog contract, require list-specific validation and type/consumer reconciliation, and duplicate data in the deployment; leave this promising alternative for a subsequent catalog growth decision rather than ship a partial record as complete. Full compacting helps compressed bytes modestly (about 6%). The current 1,400-record discovery catalog is preserved exactly.

Local parse timings are in the [raw benchmark](phase5-catalog-benchmark.json). Five cold JSON.parse measurements per size, with GC between samples, showed substantial variance in the shared cloud environment; e.g. 25,000 full median ~1,117 ms and projected median ~323 ms, while 7,000 full was anomalously slower than 10,000. Do not claim universal latency from these measurements; the dedicated browser/index benchmarks report interaction timings.

## Build-time cost and scaling limits

The recommendation generation moves work from all cold detail visitors to the release build. It normalizes each record once and retains only the best four candidates instead of sorting the whole list per target. The actual root pretest generated all 1,400 snapshots in 20.6 seconds; the subsequent prebuild reported 29.5 seconds under simultaneous benchmark load. Despite these bounded top-four rankings, exact all-pairs recommendation scoring remains **O(N²)** build time (1.96 million candidate pairs at 1,400, 625 million at 25,000) and deployment bytes grow linearly. No full 25,000-record snapshot/HTML generation or GitHub Pages deployment was attempted. Before growing toward that scale, evaluate a candidate postings/blocking approach with exact rank parity or alternative on-demand recommendation index and measure Pages artifact limits; do not treat the search engine's synthetic benchmark as proof of release-build scalability. Build generation has no browser/main-thread cost on individual routes.

## Reproduction and validation

```sh
cd frontend
npm run prebuild
node --expose-gc benchmarks/phase5-catalog-benchmark.mjs
node benchmarks/phase5-related-parity.mjs
# quicker representative check
RELATED_PARITY_STEP=20 node benchmarks/phase5-related-parity.mjs
npm test
npm run lint
DEPLOY_BASE=/OpenDatasets/ npm run build
cd ..
python scripts/prepare_pages.py
python scripts/verify_production_catalog.py
pytest tests/test_verify_production_catalog.py
```

The relatedness parity harness extracts the **actual** old code at merged Phase 4 commit `c692782` into a temporary directory, compares rank order, and checks generated snapshot recommendations against the new shared resolver. This requires the baseline commit in local Git history; a shallow checkout must fetch it first. An independent all-record comparison of the actual old ranking code and the new shared resolver checked **1,400 of 1,400 real records with zero top-four rank-order mismatches**, in en-US locale (355.4 seconds in the concurrently loaded environment). An additional check compared the actual production snapshots against the new resolver for **all 1,400 records**, also with zero rank-order mismatches (28.9 seconds). Targeted Python verifier tests: 15 passed, including artifact completeness, exact metadata, stale version, duplicate/wrong related record and numeric-vs-boolean semantics. Exact source-catalog and 1,400 detail/related integrity checks passed independently. Root's integrated browser and full test evidence is in the main Phase 5 report.
