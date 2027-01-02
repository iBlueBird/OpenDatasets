# Real 5,000-record search and CI scalability review (2027-01-01)

## Scope and reproducibility

Baseline: `19ef62186a7550cf6cdc5e799508d3ec05baf36e`, the deployed 5,000-record
main snapshot immediately after #165. The canonical 5,000 metadata files are
unchanged; no synthetic dataset is included. This patch changes only autocomplete
selection, not the search index, ranking scores, synonyms, typo matching,
filters, presentation, URL contracts, metadata or API semantics.

The existing search benchmark has 24 graded research queries. The new
`frontend/benchmarks/real-catalog-search.mjs` repeats them alongside six broad
queries. It hashes the ordered slug/score ranking and suggestion output for
every query (and repeated broad suggestions). Unlike graded ranking metrics,
this stricter comparison requires the entire result order and score to match.
Each of five pairs starts a fresh Node process for baseline and candidate,
alternating execution order. After cold indexing, it measures combined warm
ranking and autocomplete for remaining queries, and repeats autocomplete on
already-materialized scores 12 times per broad query. This last measurement
isolates the selection stage used by the Datasets page, not end-to-end input
latency. Median-of-run medians and median-of-run P95s are reported, not pooled
percentiles. Heap is retained heap after explicit GC, not peak process RSS.

```sh
# From the repository root, with baseline commit available locally, Node 24+.
python scripts/generate_catalog.py --quiet --output /tmp/od-real-5000-catalog.json
node frontend/benchmarks/real-catalog-search.mjs /tmp/od-real-5000-catalog.json > /tmp/results.json
# Optional CPU affinity on Linux; use IDs allowed by your environment.
taskset -c 6-8 node frontend/benchmarks/real-catalog-search.mjs /tmp/od-real-5000-catalog.json > /tmp/results.json
```

This command expects exactly 5,000 records with unique slugs/IDs. If main grows,
generate the input using a separate checkout of the pinned baseline. Input
SHA-256: `cff7f3d1ee93990e50d4bfb9064bc960de699142bc4452481489de75a0f0a8ae`.
Raw 15,166,143 bytes; gzip 1,800,902 bytes.

## Real-catalog measurements

Node 24.24.0, Linux, AMD EPYC 7763, shared host, affinity cores 6–8. This is not
a controlled benchmark machine; CPU and wall times vary with concurrent work.
The primary run's raw results are [here](real-5000-search-results.json).

| Metric | Baseline | Bounded autocomplete |
|---|---:|---:|
| Cold index + rank (wall) | 843.21 ms | 686.69 ms |
| Cold autocomplete selection | 6.08 ms | 4.61 ms |
| Cold combined wall | 848.96 ms | 689.81 ms |
| Cold combined process CPU | 1110.89 ms | 872.59 ms |
| Cold retained heap | 42.20 MiB | 42.21 MiB |
| Warm combined median | 15.32 ms | 16.82 ms |
| Warm combined P95 | 198.91 ms | 107.12 ms |
| Broad cached-score suggestions median | 18.36 ms | **1.75 ms** |
| Broad cached-score suggestions P95 | 51.45 ms | **14.96 ms** |

Two additional exploratory five-pair runs (raw combined cold, not separately
instrumented) had broad selection median 23.95→1.39 ms / 20.46→1.91 ms and
P95 44.59→10.18 ms / 46.76→15.31 ms. However, combined cold wall median
regressed from 838.80→1124.73 ms / 613.88→841.84 ms, and warm median
15.93→15.90 ms / 14.49→18.77 ms. The later split-stage run identifies the
unchanged cold-index/rank stage as dominant; neither earlier regressions nor
later observed improvements establish reliable cold-index effects. Do not
interpret the timings as a cold-search or universal end-to-end speedup.

A final one-pair check after expressing the positive-score guard exactly as the
reference implementation confirmed the digest and broad cached-score median
24.41→2.03 ms, P95 54.83→12.29 ms. Across all three five-pair sets and this
last guard check the complete rank/score/suggestion parity digest was
identical: `d26e855f9a6e5cfbe22f8e319059c1860d7a98cb20fd5edc4ec77f21bda2c5dc`.
The broad query match counts were 4,133 (dataset), 4,341 (data), 3,767
(research), 976 (machine learning), 1,362 (image), 1,790 (classification).
The former implementation creates and sorts all positive matches then
deduplicates names, whereas the new bounded selection keeps only the highest
ranked distinct names (at most ten retained, with the same comparator).
For a fixed limit k <= 10, this removes the full candidate array and
O(m log m) sort in favor of bounded O(m k) selection with O(k) candidate storage.
The scoring/index cost remains, and no estimate of overall memory reduction is
claimed.

## Build and browser validation

- Targeted frontend tests: `advancedSearch.test.ts` and `searchIndex.test.ts`,
  24/24 passed. Reference full-sort parity includes duplicate names, score
  ties, input ordering, leading-token typo, exact name exclusion, Bengali
  text and limits (zero/fractional/NaN/above ten).
- Targeted ESLint and TypeScript build passed, production Vite build succeeded.
- Existing detail generator produced all 5,000 snapshots: baseline 5.52 s,
  candidate 6.70 s (one uncontrolled sample per build; not recommendation
  optimization evidence). Static pages script generated 10,026 entrypoints
  in each build, with sitemap and 404.
- Existing offline `phase5-browser.py` benchmark attempted desktop and
  mobile-throttled direct search using production artifacts. Local Chromium
  launcher failed before navigation: `/usr/lib/chromium/chromium: not found`.
  No browser timings or browser pass are claimed. Required GitHub CI browser
  regression checks remain necessary; a controlled browser benchmark with
  usable Chromium is required to establish end-to-end cold/warm latency.

## CI cost and next scope

Actual [Python job of the #165 merge workflow](https://github.com/iBlueBird/OpenDatasets/actions/runs/53078165597/job/164361330363)
reported 670 tests passed, three deselected, one warning in 3900.64 seconds
(65.0 minutes). Its timestamped pytest progress line for
`test_audit_semantic_duplicates.py` was followed by the next test module about
16 minutes later; the following phase5_workflows-to-phase6_baseline progress
interval was about 48 minutes. These are module-progress intervals, not
individual-test durations or a definitive profile. The subsequent scientific
review and duplicate audit steps occupied about 11 and 16 minutes,
respectively, from logged step boundaries. The suite still includes real-catalog
semantic audit work (`test_cli_main_generates_reports`) beyond the three
existing heavy-marker tests. Before any CI optimization, obtain per-test
durations and identify duplicated real-catalog work, then compare reports and
retain the same fail-closed gate coverage. This patch does not alter timeouts,
test selection, workflow gates, review thresholds or metadata quality checks.

SCAL-01 remains open: actual browser cold search and 25k scale are not solved
by more efficient autocomplete. SCAL-02 remains open: one real-5k build per
variant is not a controlled recommendation scalability study; no ranking
changes or speculative optimization here. Further experiments should evaluate
cold query indexing off the main thread or a versioned build-time projection,
with full-ranking parity and throttled browser evidence.
