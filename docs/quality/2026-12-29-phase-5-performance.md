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
