# Phase 5: Architecture and Performance Optimization

## Scope and reference

Baseline: merged Phase 4 commit `c692782753d772d367fbc1e2dbeded5ce63a7755` (PR #132). The catalog has 1,400 records; all canonical source JSON, schema, classification rules, research collection definitions, URLs, color/gradient tokens, SEO templates and sitemap/robots generation are preserved. This is a metadata-only project and remains a static GitHub Pages site. No runtime backend, model, third-party service, or new application dependency is introduced.

The Phase 4 post-merge CI including Pages deployment and CodeQL passed ([CI](https://github.com/iBlueBird/OpenDatasets/actions/runs/52517801041), [CodeQL](https://github.com/iBlueBird/OpenDatasets/actions/runs/52517801035)). HTTPS requests to the homepage, graph category, CIFAR-10 detail, collections, sitemap, catalog and summary returned 200 with files byte-identical to the tested Phase 4 build. The deployed catalog SHA-256 is `3d6c3fa237b3036a47223da09a9ec2f9611913f34f47378e79a2bbfa68021162`, with 1,400 unique IDs and 1,400 unique slugs. A live Chromium session using the configured environment CA verified homepage count, search and details.

## Design decisions

- **Route loading:** keep the homepage and application shell ready in the initial module, with separate asynchronously loaded routes for exploration, search results, dataset detail, compare, submission, collections and about. Shared taxonomy and query-parameter helpers are separate from the ranking implementation, so home and route dispatch do not pull in the search engine. Existing exports and URL parameters are preserved. The layout remains visible during route loading; an accessible recovery screen handles failed chunks and supports manual reload after deployment. No forced reload loop, no warning threshold change.
- **Search:** compare the existing index, compact normalization/lazy candidate weighting, serialization and worker transport. See [index evaluation](phase5-index.md). Search is still local to the browser; existing ranking, filters, exact/typo and abbreviation behavior are preserved.
- **Catalog:** the homepage retains the small count file. Detail pages and metadata consumers use one versioned per-record snapshot containing the record and its top related metadata; no full catalog transfer on direct detail pages. Discovery, comparison and collection views still use the full catalog. A generated manifest verifies exact data and version; URL-safe slugs and canonical aliases are validated; detail caches are bounded. See [catalog evaluation](phase5-catalog.md).

## Reproduction

From a checkout with the existing Python locked requirements, Node 24 and npm dependencies installed:

```sh
cd frontend
npm test
npm run lint
DEPLOY_BASE=/OpenDatasets/ npm run build
cd ..
python scripts/prepare_pages.py
python scripts/verify_production_catalog.py
pytest
ruff check scripts tests
```

The performance harnesses are development-only, not runtime dependencies. See the index and browser reports for commands, environment, raw output, and caveats. Browser tests use the exact production dist with local HTTP caching/compression and explicitly listed throttles; actual GitHub Pages network speed varies. Synthetic replicated metadata measures scaling, not real-world corpus diversity or new records.

## Measurements and limitations

See the complete [browser results](phase5-baseline-results.md) and [methodology](phase5-baseline-method.md), including the raw 54 navigations across desktop, tablet, mobile, and 150 ms / 1.6 Mbps / 4x CPU mobile throttling. Do not interpret these shared-cloud samples as field Core Web Vitals or a uniform latency improvement.

| Observed metric | Phase 4 | Phase 5 |
| --- | ---: | ---: |
| Largest/initial JS raw | 515,132 B | 328,740 B |
| Home cold transfer | 152,572 B | 117,442 B |
| CIFAR-10 detail cold transfer | 1,076,395 B | 141,179 B |
| CIFAR-10 metadata raw | 4,574,024 B | 14,741 B |
| Search cold transfer | 1,114,994 B | 1,099,313 B |
| 24-query P@5 / MRR / nDCG@5 | .492 / .972 / .903 | .492 / .972 / .903 |

The 1,400-record alternating cold engine median was 2,940 → 1,459 ms wall and 1,699 → 1,126 ms CPU under concurrent cloud workload. Warm P95 and retained index heap improved at 1,400, 7,000, 10,000 and 25,000 synthetic repeated-metadata workloads. Real relevance, complete rank/score digests and suggestions match. The single 25,000-record direct cold trial worsened (19.40 → 51.02 s wall; 25.58 → 49.51 s CPU); this is **not** evidence that synchronous cold search is production-ready at that scale. Serialized indexes increased transport cost; Node worker-thread feasibility experiments showed extra memory and round-trip overhead and are not a browser-worker benchmark. Neither is shipped. No synthetic browser timing is claimed, as that attempt was interrupted due to contention. The separate browser harness supports reproducing synthetic runs.

Additional tradeoffs: total emitted JS increases modestly across all chunks; detail/search issue more requests, and browser render timing/memory varied across profiles. The full catalog remains required for discovery. Snapshot generation adds ~19 MB of static artifacts and remains quadratic in catalog size. Future large-catalog adoption should benchmark candidate blocking and/or a lightweight search projection under realistic device/network conditions. Actual deployment payload grew from ~21.6 MB to ~40.7 MB (uncompressed); it is not downloaded as a whole.

## Validation and draft review corrections

- 30 functional Chromium scenarios passed across 1366/768/390/360 px, including lazy-route load and failure recovery, combined URL filters, typo/autocomplete, pagination, canonical detail without full catalog, aliases, comparison, collections, JS-disabled SEO. The additional 54 measured navigations passed readiness. Browser timing benchmarks used the pre-final-whitespace cleanup build, with the same runtime logic and catalog; the security correction below preserves normalized source-reference matching for the real catalog.
- Production verifier checks exact 1,400 canonical records and all 1,400 detail snapshots and related records. Phase 4 and Phase 5 related rank order matched for all 1,400. Two builds of the generated snapshot files after whitespace cleanup produced identical per-file SHA-256 manifests.
- Vite's >500 kB advisory was removed by splitting route chunks, without increasing the threshold. ESLint, TypeScript, production build and exact catalog/sitemap/robots/favicon comparison passed; no dependency/lockfile change.
- Initial draft CI found the existing category/alias registry regression test still inspected the old source locations. The test now checks the extracted taxonomy and the catalog's use of the shared SEO alias source, maintaining category and alias consistency assertions. Targeted Python pages and snapshot tests: 50 passed.
- Initial draft CodeQL security gate reported a high-severity incomplete URL substring sanitization in related dataset source matching. The scorer now excludes exact normalized provider-root identifiers rather than using ambiguous suffix matching. Regression coverage distinguishes exact provider roots, other hosts, paths containing provider names and actual repositories. No alert suppression or dismissal.

See PR #133 for final head CI / CodeQL security status and validation details. The PR is not merged.
