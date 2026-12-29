# Phase 7: recommendation evidence and generation cost

## Approach

Preserve Phase 6 ranking rather than silently change the production top four.
The existing score uses normalized identifier stems/prefixes, DOI, paper URL,
specific shared references, task, modality, category, publisher (conditionally),
and non-generic tags. Its research relevance is heuristic, not a data-quality,
license, scientific-family, or sample-independence certification. Raw data is
not inspected.

The Phase 6 resolver prepared candidate profiles, then visited every profile for
every target (1,960,000 target/candidate visits at 1,400 records, including identity
checks). This change builds inverse postings for each existing scoring feature
and accumulates exact scores only on matching postings. It preserves family
stem precedence over prefix; the one-time reference bonus; candidate label
multiplicity; exact generic root exclusions; publisher gating before tag
scores; identity/slug exclusion; and deterministic score/name/slug order.
An original-index tie-break preserves the former stable scan order if collators
compare two strings equal. The detail API v1 file shape remains unchanged.
The page computes score reasons for the existing recommendations and displays
curated, cited relationships separately from heuristic recommendations.
Curated relationships do not influence ranking.

For N records with total F indexed metadata feature occurrences (including
identifier prefixes), build storage and work are O(F + N), aside from metadata
normalization. Per target, ranking costs O(P + C*K + N scratch allocation), where
P is the number of feature-posting visits, C is the number of touched candidates
and K is the requested result count. Broad features may make P and C proportional
to N; the all-target generation **remains worst-case quadratic**. This change
removes per-pair metadata scans and substantially lowers observed cost; it is
not a proof of subquadratic scalability. The posting index has additional memory
cost; isolated peak memory has not been measured.

## Reproduction

From `frontend/` with Node 24 and the generated catalog:

```sh
node benchmarks/phase7-related-benchmark.mjs
```

Optional positional catalog path accepts the same canonical JSON array.
The benchmark loads Phase 6 merged commit `a698168` directly using Git as its
independent comparison. Current branch must retain that commit in its history.
It checks exact ordered top-four slug parity, using all 1,400 real records as
targets and 28 deterministic real target records (every 50th record) against
each synthetic scale. The synthetic catalog consists of repeated real feature
distributions with distinct names/IDs/slugs, truncated to the exact size; it
does not represent new independent research datasets or prove full-scale
all-target performance.

### Observed local run

Node v24.24.0, shared cloud CPU, one run, concurrently loaded components;
times wall-clock milliseconds. Measure resolver construction separately from
ranking; no I/O or JSON generation is included. These are not production SLOs
or controlled statistical measurements.

| Catalog size | Target count | Baseline index | New index | Baseline ranking | New ranking | Rank mismatches |
|---:|---:|---:|---:|---:|---:|---:|
| 1,400 actual | 1,400 | 151 | 180 | 9,939 | 863 | 0 |
| 7,000 synthetic | 28 | 487 | 512 | 686 | 74 | 0 |
| 10,000 synthetic | 28 | 1,036 | 569 | 957 | 112 | 0 |
| 25,000 synthetic | 28 | 1,569 | 2,428 | 3,006 | 59 | 0 |

At 1,400 records, total index + ranking was approximately 10.09 s → 1.04 s
(9.7× faster in this run). At larger scales, initial index overhead can
increase, especially if only a few queries are requested; therefore this
optimization is primarily aimed at build-time all-target recommendation
generation. Runtime detail pages normally use the pre-generated related
records, rather than constructing the entire inverse index.
Synthetic per-target timings fluctuate with runtime/JIT/GC/shared CPU load;
do not extrapolate them as full 25,000-target build times.

## Relevance evaluation

`frontend/benchmarks/phase7-related-judgments.json` contains 14 deliberately
chosen representative target records and explicit relevant references with
rationales across computer vision, clinical data, audio and Bangla/multilingual
NLP. Based on canonical catalogue descriptions and cited metadata, grade 3
denotes a documented close family/extension or strong source relation, grade 2
denotes another useful benchmark for the same specific research task, and
grade 1 denotes a broader relevant comparison. The set is hand-curated
and incomplete, not an independently annotated test set; unjudged results
are treated as grade 0 by the metrics, even if genuinely relevant. Therefore
Precision@4 and MRR are lower-bound indicators relative to this judgment list,
not estimates of absolute relevance. Graded nDCG@4 is relative to the listed
judgments. No new scientific relationship claims are made from the numeric
scores, and relationships are not used to alter the heuristic.

| Metric | Phase 6 | Phase 7 |
|---|---:|---:|
| Precision@4 | 0.1964 | 0.1964 |
| MRR | 0.4643 | 0.4643 |
| nDCG@4 | 0.3968 | 0.3968 |

Judged relevance is unchanged (as required by exact parity), rather than
artificially claiming improved ranking. The measured gains are generation cost,
transparent actual matching evidence, and discovery of separately curated
documented relationships. The low partial-label metrics indicate worthwhile
future relevance work: gather broader independent judgments including
hard negatives, evaluate new feature weighting on held-out judgments, check
sample-overlap and verified relationship evidence, then make any intentional
ranking change explicit.

## Validation

- Full 1,400-target top-four equality to merged Phase 6; 84 additional sampled
  synthetic-scale comparisons, zero differences.
- Targeted frontend tests: 33 passed across the related-dataset utility
  and dataset detail page (new adversarial scorer parity and explanation /
  curated relationship assertions).
- Targeted ESLint passed for the main utility and detail component/test.
- No runtime dependency added; no raw data redistributed or canonical dataset
  records modified by this feature.

### Evidence-panel coverage (separate from ranked relevance)

`node frontend/benchmarks/phase7-curated-coverage.mjs` measures the separate
curated relationship panel plus the unchanged heuristic top four. On the same
14 partial judgment queries, there were 33 graded relevant target/candidate
pairs. The heuristic top four surfaced 11; the **union of top four and curated
evidence links** surfaced 21. Across all 22 curated pairs, the two-endpoint
detail panels expose 44 directional links, of which 24 were absent from that
endpoint's heuristic top four. This measures additional evidence discovery,
not a change in ranked precision: the union can contain more than four items,
and both curated links and judgments use overlapping source evidence. It is not
an independent held-out relevance study or a general claim of recommendation
accuracy.
