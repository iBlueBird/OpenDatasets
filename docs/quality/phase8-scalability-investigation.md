# Phase 8 scalability investigation (SCAL-01/SCAL-02)

## Decision

Keep both production engines unchanged. This investigation reproduced cold
search and sampled recommendation cost, explored exact-behavior alternatives,
and rejected optimization candidates where observed improvement was not reliable.
Do not claim the large-catalog issues are resolved. No canonical records,
runtime dependencies, transfer formats, search results or recommendation
rankings are changed.

## Reproduce

Use the generated 1,400-record Phase 7 catalog at commit `41cfccf` (or supply
its JSON path), Node 24+ and a checkout with that commit in Git history.
Every timing sample runs in a fresh child process without retained index caches.
GC before measurement estimates retained JS heap, **not** peak memory, array
buffer/external memory, browser memory or process RSS.

```sh
cd frontend
PHASE8_REPEATS=1 PHASE8_MODES=baseline node --expose-gc benchmarks/phase8-search-scalability.mjs
PHASE8_REPEATS=1 PHASE8_MODES=baseline node --expose-gc benchmarks/phase8-related-scalability.mjs
# For an actual candidate comparison on an otherwise idle host, omit
# PHASE8_MODES and set PHASE8_REPEATS=3 or more (up to 10).
```

The default comparison alternates Phase 7 versus working source and checks
exact output digests. Search digests cover scores, sorted ranks and suggestions
for 24 repository benchmark queries at 1,400 and every third query (8) at
each synthetic size. Recommendation digests cover all 1,400 real targets,
and 280 target queries sampled from the real catalog (every fifth record)
at each synthetic size. Synthetic records repeat metadata with distinct
identifiers, not independent scientific datasets. Rankings include stable
name/slug ties; digests do not substitute for independent relevance judgment.

## Measured baseline

Node v24.24.0, shared cloud host under concurrent load. Single trial per size
in these final baseline-only JSON files: [search](phase8-search-baseline.json),
[recommendations](phase8-related-baseline.json). Not a paired optimization
experiment and not a statistically controlled latency claim. Cold search
includes first full query, sorting and suggestions; warm P95 is across the
remaining queries (small sample). Catalog payload below is local compact
JSON serialization; gzip is an estimated transfer size, not a network
measurement.

| Records | Cold wall (ms) | Cold CPU (ms) | Retained heap delta (MiB) | Warm P95 (ms) | Raw catalog bytes | Gzip bytes |
|---:|---:|---:|---:|---:|---:|---:|
| 1,400 | 2,549 | 3,312 | 16.25 | 62.82 | 3,723,233 | 865,548 |
| 7,000 | 6,684 | 6,702 | 32.37 | 92.89 | 18,784,161 | 4,330,635 |
| 10,000 | 2,046 | 1,909 | 40.44 | 154.79 | 26,866,967 | 6,200,767 |
| 25,000 | 6,812 | 7,571 | 83.80 | 260.47 | 67,156,741 | 15,486,596 |

The nonmonotonic cold times illustrate host variance. These absolute times
do not directly compare with Phase 5's different cold benchmark, and do not
disprove its 25k regression. Memory and payload remain material before
catalog expansion. No browser worker, throttled network or 25k browser run
was completed here.

| Records | Targets | Index wall ms | Index CPU ms | Retained heap delta MiB | Ranking wall ms | Ranking CPU ms |
|---:|---:|---:|---:|---:|---:|---:|
| 1,400 | 1,400 | 308 | 609 | 5.96 | 1,769 | 2,219 |
| 7,000 | 280 | 1,605 | 2,544 | 25.92 | 439 | 769 |
| 10,000 | 280 | 1,448 | 2,177 | 35.19 | 1,003 | 2,336 |
| 25,000 | 280 | 6,968 | 8,928 | 79.48 | 12,426 | 12,719 |

The enlarged recommendation sample (280 vs Phase 7's 28) is still not all
targets. A separate in-process 25k baseline run took 574 ms ranking for the
same 280 targets, showing the severe measurement variability on this host.
Do not extrapolate full 25k snapshot build time or infer an asymptotic change.
Broad postings retain quadratic worst-case all-target processing, while the
inverted-postings optimization from Phase 7 remains in production.

## Rejected experiments

- Search trial A deduplicated tokens inside each normalized field and changed
  the posting last-element lookup from `.at(-1)` to direct indexing. The
  1,400-record score/rank/suggestion digests matched for three paired samples.
  At 7,000, two paired cold CPU samples were baseline 2,086/2,401 ms vs
  candidate 3,196/2,651 ms. The trial stopped before larger scales. No
  performance gain sufficient to adopt.
- Search trial B retained original tokens, but cached direct posting-array
  references for repeated nonidentity fields (bounded to 16,384 construction
  entries and cleared on the completed index). Score/rank/suggestion digests
  matched the completed 1,400 and 7,000 samples. A 7,000 baseline sample used
  1,960 ms process CPU; two candidate samples used 5,844/9,257 ms. Since the
  host was concurrently busy and the comparison was incomplete, we cannot
  attribute all difference to the code. A conservative release gate still
  rejects the change; it was reverted before benchmarking final production.
- Recommendation trial C reused per-query typed scratch arrays and reset
  touched positions; precomputed the existing collator ordering into numeric
  tie ranks. Ordered top-four digests matched completed trials through
  10,000 records, but no reliable ordinary-size/scaling improvement was
  demonstrated. For example, at 7,000 records and 280 targets, baseline
  ranking CPU medians were approximately 1,456 ms (three paired samples)
  versus candidate ~1,687 ms; at 10,000 the initial paired ranking CPU was
  1,604 vs 2,582 ms. The candidate was reverted rather than risk a regression.
  These exploratory in-process timings are not equivalent to the fresh-child
  benchmark above; the experiments were stopped early rather than claim
  statistically significant failure or improvement.

## Next evidence threshold

Before expanding the catalog, repeat fresh-process pairing on a reserved
host, measure main-thread long tasks and realistic network conditions on
throttled Chromium, and compare candidate rank/score/suggestions and metadata
integrity against this pinned snapshot. For recommendations, evaluate full
all-target generation and peak memory on a dedicated host, including artifact
size; retain Phase 7's parity guarantee. For search, evaluate bounded
incremental/worker indexing and compact metadata projections without changing
ranking or introducing unsafe payload compatibility changes. Keep SCAL-01
and SCAL-02 open. A new regression test checks exact direct-score parity on
the same reusable recommendation resolver across alternating targets and K.
