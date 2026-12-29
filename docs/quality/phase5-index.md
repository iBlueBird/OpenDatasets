# Phase 5 search-index architecture evaluation

Baseline: merged Phase 4 (`c692782753d772d367fbc1e2dbeded5ce63a7755`). The original
Phase 4 search relevance qrels are deliberately unchanged. The application
continues to use the canonical metadata, its verified-only facets, weighted
AND/synonym ranking, prefix/one-edit typo behavior, and deterministic tie breaks.

## Changes selected

- Cache compact immutable normalized fields within each index construction,
  sharing repeated task/tag, publisher, identity, and other values. Keep the
  auxiliary cache bounded and discard it when the index is complete.
- Retain the compact/literal substring fallback, but only materialize the
  heavier per-record weighted word/typo maps for candidate or literal matches.
  The inverted postings are collected without duplicate same-record entries.
- Sort the vocabulary lazily and locate prefixes via binary search; partition
  eligible typo words by length and mixed identifiers by exact numeric suffix.
  The original one-edit predicate, word weights, and score ordering remain the
  same. Printable ASCII and other ASCII inputs use an equivalent fast tokenizer;
  Unicode still takes the NFKC path (Bengali marks, non-ASCII digits, C++/C#).
- Warm the index in idle slices of at most 48 records and an approximately 8 ms
  budget (at least one record, so not a hard real-time cap). Do not construct an
  index for punctuation-only input. A direct query still completes the remaining
  index synchronously; no asynchronous or partial results can alter relevance.
- No extra dependency, worker, or network-fetched search-index artifact is
  required. The immutable catalog identity remains the cache key.

## Reproduce the experiments

From the repository root with Node 24 and the existing frontend dev dependencies:

```bash
npm --prefix frontend run prebuild
PHASE5_SIZES=1400,7000,10000 PHASE5_MODES=phase4,compact,generate,serialized,worker \
  node --expose-gc frontend/benchmarks/phase5-index-benchmark.mjs
PHASE5_SIZES=25000 PHASE5_MODES=phase4,compact \
  node --expose-gc frontend/benchmarks/phase5-index-benchmark.mjs
PHASE5_SIZES=1400 PHASE5_MODES=phase4,compact,generate,serialized,postings-only \
  node --expose-gc frontend/benchmarks/phase5-index-benchmark.mjs
node --expose-gc frontend/benchmarks/phase5-index-benchmark.mjs cold-ab
```

The harness loads the Phase 4 algorithm from the pinned Git commit. Each
variant and scale runs in a fresh subprocess and receives matching records;
the real catalog has 1,400 entries. Synthetic 7,000/10,000/25,000 datasets
repeat real metadata with unique `id` and `slug` suffixes. These measure
throughput, not novel vocabulary growth or scientific quality. The 24 original
graded queries are used for real relevance and exact ranked-result/score
comparisons; every third query (eight) is used for synthetic scale timing
and exact parity. Synthetic qrels are not meaningful. Timing includes ranking
with a pre-created locale collator equivalent to the Phase 4 name tie-break.
There are 48 warm samples at real scale and 16 at each synthetic scale.
The first query is cold (except serialized variants, where hydration time is
included); retained heap deltas are after explicit GC, not peak process memory.
CPU milliseconds are process CPU time, not browser main-thread blocking.
The alternating cold A/B uses fresh catalog arrays in one process to reduce
host-load drift, excluding engine module startup but not cold index work.

The build-time experiment serializes normalized field references and integer
postings with deterministic record order; the narrower postings-only variant
still needs to normalize records for literal/compact fallback. Both are
temporary local artifacts, not deployed files. Gzip measurements approximate
transfer cost, not observed GitHub Pages compression. The worker experiment
uses Node worker_threads to model structured-clone and request/reply overhead.
It is not a browser Web Worker implementation: startup includes TypeScript
transpilation in Node and process CPU counters include that process’s threads
(including the worker), but exclude other processes;
there is no claim of browser worker latency or UI responsiveness.

The shared development machine concurrently performed browser/build validation;
absolute wall-clock measurements are noisy, not production SLAs. See
`phase5-index-results.json` for exact observations, comparisons and digests.

## Measured results

### Real records (1,400)

The 24 graded queries reproduce Phase 4 P@5 **0.491667**, MRR **0.972222** and
nDCG@5 **0.902553**, identically for the compact engine and both hydrated
experiments. Every ranked record and score (including ties), and all 24
suggestion lists, have identical SHA-256 digests. This is exact parity on
the tested qrels, not a new relevance claim.

| Comparison (fresh index) | Phase 4 | Compact Phase 5 |
| --- | ---: | ---: |
| Alternating five-trial median wall (ms) | 2,940.45 | 1,458.55 |
| Alternating five-trial median CPU (ms) | 1,699.07 | 1,125.85 |
| Fresh-process first query wall (ms, repeat with suggestion parity) | 7,485.97 | 3,474.67 |
| Fresh-process first query CPU (ms, repeat) | 2,973.42 | 3,092.21 |
| Warm median/P95 (ms, repeat) | 17.95 / 71.60 | 3.26 / 11.24 |
| Cold retained index heap (MiB, repeat) | 19.68 | 16.18 |

The alternating A/B suggests ~50% wall and ~34% CPU cold-index improvement
with module startup excluded. Fresh-process first-query timings vary markedly
with contention: the initial scale sweep first query also measured 3,199.97
to 3,167.93 ms wall, 3,535.92 to 3,442.39 ms CPU. Thus no universal first-load
speedup is claimed; the warm and larger-scale retained-heap gains are clearer.

### Alternatives (real-record repeat)

| Representation | Additional bytes / gzip bytes | First local query incl. hydration (ms) | Cold retained heap (MiB) |
| --- | ---: | ---: | ---: |
| Runtime compact | 0 / 0 | 3,474.67 | 16.18 |
| Full generated compact fields + serialized postings | 1,744,668 / 530,729 | 1,070.75 | 14.04 |
| Generated postings only | 683,726 / 225,135 | 1,409.69 | 16.06 |

The compact canonical catalog measured 3,723,233 bytes / 865,548 gzip bytes
(transport encoding of JSON; actual deployed catalog formatting is separately
measured). The full index adds ~61% of catalog gzip; postings-only adds ~26%.
At an illustrative 1.5 Mbps network, transferring these add-ons takes
approximately 2.8s and 1.2s respectively before request latency or parsing.
Although local hydration can be faster than cold construction, the alternating
runtime median is comparable to postings-only hydration before its network
penalty. Delivering a second versioned asset would also introduce an extra
fetch, stale-index failure cases and duplicated metadata. The runtime
optimization has no such transfer cost; a pre-generated index is **not**
shipped, and remains a candidate if a larger catalog and measured user-device
performance justify its total cost. Repeated broad queries can materialize
more weighted maps over time; these are weakly keyed by immutable records and
reclaimed when records become unreachable, not an explicit LRU. The retained
heap measurements reflect the fixed query workload, not a strict memory cap.

### Synthetic-scale sweep

| Records | Cold first query wall ms (P4 → P5) | Cold CPU ms (P4 → P5) | Warm median / P95 ms (P4 → P5) | Cold retained heap MiB (P4 → P5) |
| ---: | ---: | ---: | ---: | ---: |
| 1,400 | 3,199.97 → 3,167.93 | 3,535.92 → 3,442.39 | 23.22/209.18 → 6.98/35.83 | 18.47 → 14.51 |
| 7,000 | 9,662.19 → 5,510.24 | 10,554.75 → 6,271.48 | 83.29/647.49 → 39.05/136.76 | 89.99 → 32.32 |
| 10,000 | 11,805.26 → 7,080.60 | 12,506.36 → 7,186.56 | 148.02/631.25 → 141.37/360.58 | 128.69 → 38.98 |
| 25,000 | 19,397.55 → 51,021.47 | 25,579.81 → 49,505.14 | 165.65/562.37 → 96.64/229.56 | 321.38 → 83.65 |

All exact ranked-result and score digests agreed at each scale among Phase 4,
compact runtime; serialized fields/postings (hydrated) and the worker proxy also
agreed at 1,400/7,000/10,000. The expensive alternatives at 25,000 were stopped
after the baseline/compact pair to avoid delaying shared integrated validation.
The real repeat also confirms postings-only and suggestions parity. The synthetic
records intentionally have unique aliases and are not graded scientific datasets.

| Records | Catalog gzip bytes | Full index gzip bytes | Postings-only gzip bytes | Full serialized first query ms | Worker first round trip ms | Compact / worker final RSS MiB |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1,400 | 865,548 | 530,729 | 225,135 | 626.47 | 12,062.65 | 187.83 / 283.23 |
| 7,000 | 4,330,635 | 1,467,348 | 946,253 | 895.52 | 12,792.42 | 265.36 / 353.93 |
| 10,000 | 6,200,767 | 2,035,084 | 1,401,487 | 1,469.39 | 11,304.08 | 321.84 / 423.72 |
| 25,000 | 15,486,596 | Not measured | Not measured | Not measured | Not measured | 489.71 / Not measured |

The worker proxy retained a second structured-cloned catalog and introduced
request/reply overhead. Moving index work off the main thread could still improve
interaction during cold construction, but these Node results do not establish
a browser benefit sufficient to justify async synchronization, cancellation and
duplicate memory right now. No worker is shipped. The raw report also includes
worker warm round-trip P95 and parent timer delays.

The 25,000-record direct cold query regressed in this fresh-process trial:
19.40s to 51.02s wall, 25.58s to 49.51s CPU. In contrast warm P95 and
retained heap improved substantially. Shared load was severe, but CPU counters
also rose; this trial does not establish why and cannot justify a universal
cold speedup. At 25,000 records
the full catalog transfer itself is substantial. True large-catalog deployment
would warrant a separately evaluated browse payload, versioned pre-computed
index or worker strategy with real network/device constraints.

## Tests

Five focused regression cases cover repeated weighted fields, global typo
fallback changing with catalog identity, incremental warming plus Unicode and
numeric suffixes, punctuation-only cold bypass, and verified-only fields.
The final five tests passed; the earlier targeted search/facet run passed 77 tests
(before the fifth case), and targeted ESLint passed.
