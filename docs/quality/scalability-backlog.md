# Scalability backlog — open items from Phases 5–7

Recorded after approval and merge of [Phase 5 PR #133](https://github.com/iBlueBird/OpenDatasets/pull/133).
The stable production catalog contains 1,400 canonical metadata records. Synthetic stress tests
repeat real metadata with unique IDs and are not additional datasets. Phase 6 deliberately does
not redesign or replace production search or the recommendation algorithm.

## SCAL-01 — Cold direct search at 25,000 records (open, high priority before expansion)

- Evidence: [Phase 5 index report](phase5-index.md) and [raw results](phase5-index-results.json).
  At 25,000 synthetic records, one fresh-process trial regressed from 19.40 s to 51.02 s wall
  and 25.58 s to 49.51 s process CPU. Warm P95 improved from 562 to 230 ms, and cold
  retained heap improved from 321.38 to 83.65 MiB. The alternating 1,400-record cold
  median improved, but the large-scale trial was noisy under concurrent work; the
  regression must not be dismissed or misrepresented as a universal improvement.
- Risks: synchronous cold query still blocks the UI; the full metadata payload
  becomes large (about 15.5 MB gzip at 25,000 in the index experiment).
- Next investigation: replicate paired cold/warm experiments on a controlled host and
  actual throttled browsers. Evaluate lightweight list projections, postings-only
  build artifacts, and Web Worker indexing with cancellation/version parity. Node
  worker feasibility and 1,400/7k/10k results are not browser-worker performance.
- Acceptance: reproducible comparisons at 1,400/7k/10k/25k, realistic network/CPU
  measurements including p95 and main-thread long tasks, no regression on ordinary
  discovery, identical graded ranking, suggestions, filter semantics and URLs;
  report payload, heap, cold-start and remaining tradeoffs before rollout.

## SCAL-02 — Quadratic related-recommendation build (open, high priority before expansion)

- Evidence: [catalog architecture report](phase5-catalog.md). Phase 5 normalizes
  records once and retains bounded top-four candidates, but exact scoring still
  examines O(N²) candidate pairs: 1.96 million at 1,400 and 625 million at 25,000.
  Additional detail snapshots increase static deployment bytes by about 19 MB at 1,400.
  Generation succeeded for 1,400; a 25,000-record production deployment was not tested.
- Risks: slower CI/release generation and GitHub Pages artifact growth. Direct detail
  views currently gain fast metadata-only access; keep that property.
- Next investigation: use conservative candidate postings/blocking or a different
  precomputed recommendation strategy. Benchmark generated artifact size and wall/CPU
  time at multiple sizes. Measure exact top-four parity against existing scorer,
  including normalized source roots, category overlap, missing fields, and tie order.
- Acceptance: demonstrate comparable or better build cost at scale, no changed canonical
  metadata, deterministic outputs with correct related rankings, and verified artifact
  integrity and direct-link performance. Do not change scoring silently.

### Phase 7 update (2026-12-29)

The inverted-postings implementation in [PR #136](https://github.com/iBlueBird/OpenDatasets/pull/136)
preserves exact ordered top-four rankings for all 1,400 records and 84 sampled
synthetic targets (7k/10k/25k). A single real-catalog benchmark reduced index plus
ranking time from 10.09 s to 1.04 s. See [recommendation evaluation](phase7-recommendations.md).
Broad postings still permit worst-case quadratic work across all targets; the
synthetic tests sample targets rather than generate every large catalog. Peak memory,
controlled large-catalog wall/CPU timings, and full 25k snapshot generation remain
unverified. A separate preflight run showed 25k index construction could be slower
under shared-host contention. Do not claim subquadratic behavior or close SCAL-02.
SCAL-01 is unchanged; Phase 7 did not modify the lexical search engine.

## Status

Both issues remain unresolved (SCAL-02 partially mitigated by PR #136). They are independent of the Phase 6 metadata API/SDK
and must be reviewed before materially growing the production catalog or claiming
large-catalog cold-start scalability.

### Phase 8 investigation (2026-12-29)

[Phase 8 reproducible benchmark and investigation](phase8-scalability-investigation.md)
measures pinned Phase 7 engines at 1,400/7,000/10,000/25,000 records. The
25,000 synthetic cold search trial observed 6.81 s wall, 7.57 s CPU,
83.80 MiB retained JS heap delta and 15.49 MB estimated gzip payload.
Recommendation generation was tested for all 1,400 real targets and 280
targets at each synthetic scale. Shared-host timings varied widely; narrow
search posting/cache and recommendation scratch/tie-order alternatives
preserved observed output digests but failed the conservative performance
adoption gate and were reverted. Neither production algorithm changed.
Both issues remain open; controlled browser measurements, isolated
repeated paired runs and full 25k snapshot generation are outstanding.

### Real 5,000-record update (2027-01-01)

The [real-catalog search evaluation](real-5000-search-performance.md) measures
5,000 canonical records rather than synthetic repeats. Bounded top-k unique-name
autocomplete preserves complete rank/score/suggestion parity across 30 queries
and reduces broad cached-score selection latency; cold index/rank remains dominant
and timings varied under shared-host contention. Both SCAL-01 and SCAL-02 remain
open. The report also records actual CI timestamps and flags real-catalog audit
work for profiling without reducing test or quality gates. Controlled browser
latency measurements remain outstanding because local Chromium was unavailable.
