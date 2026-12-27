# OpenDatasets platform quality audit — 27 December 2026

Scope: current `main` (`d0751eeb8cad52e8467536fbfb209340999b745c`),
the public GitHub Pages site, metadata and source-link tooling. This is a
metadata catalog, not a download mirror or an independent scientific validation
of the underlying datasets.

## Findings and changes

| Finding | Evidence and action |
| --- | --- |
| Homepage unnecessarily downloads the entire catalog | Live catalog HTTP 200: 4,437,760 decoded bytes, 932,248 compressed bytes (one measured request, not a performance benchmark). Home only needs the record count. Generate a 28-byte summary from the same schema-validated catalog; use it on Home, keep the full catalog for search/details. Remove stale date on the count and announce updates politely. |
| Audit reports contain historical assumptions | Small or updated scans repeated fixed November counts and dataset examples; a report inferred schema compliance and zero critical findings without running schema validation. Current report derives counts from scan results, separates documentation heuristics from evidence, includes Graph and acoustic-feature category matching, and counts license conflicts separately. |
| Source-link pilot overstates verified results | Redirect to 403/503 could be counted as successful (especially DOI redirects); historical URLs outside the current catalog incorrectly reduced unchecked URL counts. Report the terminal result, unknown reasons for 403, and actual covered catalog URLs. Do not claim browser access or replacement URLs without independent verification. |
| Accessibility in detail, compare and submission | Automated WCAG A/AA checks found low-contrast secondary text (2.51–2.63:1), a citation-copy accessible-name mismatch, and a non-focusable scrollable code block. Improve foreground contrast, match accessible names to visible labels, and provide keyboard focus for citation and comparison scroll regions. |
| Old maintainer URL | Footer links directly to the current `by-naim` profile. |
| Crawlability gaps | Live home/detail HTML identical application shells, graph category returns HTTP 404 although browser fallback renders the category, sitemap and robots files 404. Addressed in the separate SEO phase, not this change. |

### Metadata and duplicates

- 1,350 metadata JSON records, 1,350 distinct IDs and 1,350 distinct slugs.
- Schema and ratchet validation: 0 fatal errors, 113 pre-existing grandfathered
  warnings, 0 new violations, 152 manual review candidates. Passing ratchet
  does not certify record correctness.
- Semantic duplicate screening: 910,575 possible pairs; 155 candidates
  (0 high-confidence, 103 medium and 52 low). The engine classified 135 as
  potential subsets, 8 as versions, and 12 as related; no pair classified as
  a confirmed duplicate. These automated labels require independent review
  before removing or combining any records.
- Mean documentation completeness 72.1% (not a scientific quality score);
  1,307 structured citations, 95 unknown and 42 unspecified license statuses.
  45 custom-permissive records explicitly disallow commercial use; this is
  not by itself contradictory. No direct contradiction detected by the
  current licensing heuristics. Eleven split arithmetic review candidates
  are **unverified** until publisher evidence establishes the correct
  partition and unit. The Anuran Calls MFCCs entry correctly documents a
  tabular acoustic-feature representation; audio-task alignment flags
  should be interpreted as heuristics, not automatic errors.
- No dataset record removed, rewritten or marked newly verified.

### External-link sample

The catalog contains 8,091 link references and 3,711 unique URLs. The
50-URL historical pilot included 46 URLs still present in the catalog;
four were historical controls absent from current records. Among the 46
current endpoints, final HTTP responses were 35 × 200, 1 × 202, 6 × 403,
3 × 503, and 1 × 404 (Kaggle competition data, access not established).
The three other 404s belonged to historical control URLs, not current
catalog records. Do not mark access-restricted or transient errors dead.

A second sample checked 35 current URLs across 14 selected records:
26 reachable, 6 initial redirects, 2 forbidden and 1 server error.
The samples cover 79 distinct current URLs combined, not all 3,711.
No new conclusive broken current link has been established; the sample's
403/503/404 candidates should be revisited through authoritative publisher
pages. Do not automatically alter licensing, remove datasets or download
raw data based on link status. Existing monitoring remains enabled.

## Reproducibility

```bash
python scripts/validate_datasets.py --ratchet --trusted-base HEAD --summary
python scripts/audit_metadata_quality.py --audit-task "Platform audit" --audit-date 2026-12-27 --output-json /tmp/od-metadata.json --output-md /tmp/od-metadata.md
python scripts/audit_semantic_duplicates.py --audit-date 2026-12-27 --output-json /tmp/od-duplicates.json --output-md /tmp/od-duplicates.md
python scripts/audit_source_links.py --pilot --pilot-csv /tmp/od-links.csv --pilot-json /tmp/od-links.json
```

Actual Chromium tested the live home, explore, CV and graph categories, MNIST
canonical and legacy routes, compare, about, submit and unknown slug at
1440px and 360px. Twenty route visits had no horizontal overflow or page
exceptions; graph direct entry returned HTTP 404 and unknown slug correctly
returned HTTP 404. The local build verified home summary-only fetching,
keyboard skip link, search, detail navigation and compare at 360px.
Lint, test and production-build results are reported in the pull request. Search-engine indexing, all source-term
interpretations, and all external link availability are not asserted by a
passing local build.
