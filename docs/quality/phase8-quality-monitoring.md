# Phase 8 — Incremental dataset quality monitoring

Date: 2026-12-29. Baseline: `41cfccf`, 1,400 canonical records. No canonical records, dataset licenses, citation values, schema or public URLs were changed by this implementation.

## Existing systems and scope

- The Source Link Monitor rotates external source URLs with bounded requests and repeated-failure alerts.
- Metadata Drift Monitor handles Hugging Face and Zenodo revision/provider observations.
- PR scientific review checks changed DOI/source references and duplicate candidates.
- Repository health and CI already run full schema and quality ratchet validation.

The new monitor complements those systems with a persistent **read-only** catalog-quality and citation inventory. It runs the existing full local completeness, access, license, and scientific-consistency inventory on current records, validates schema and identities, fingerprints records, and updates only duplicate pairs affected by new/modified/deleted records. Unaffected duplicate outcomes remain in the state. Candidate generation for affected records now filters unaffected pairs before fuzzy similarity evaluation (not after generating the full candidate set). Full-catalog audit callers retain existing behavior by default.

Citation rotation fingerprints the DOI plus recorded title and authors, so identical citation evidence is grouped, but inconsistent bibliographies sharing a DOI are independently reviewed. Newly observed or changed citations are prioritized, then oldest observations; previous outcomes persist across offline runs and retired citation keys are pruned. The monitor reuses existing SSRF-safe DOI registry verification and request budgeting. An explicit `--live` enables network probes; all other invocations are offline. A rate limit ends that batch rather than hammering the registry. Requests use existing bounded body reads, timeouts and safe redirects; the elapsed budget is checked between network requests and may be exceeded by the final in-flight timeout or DNS/OS delays. Budget-skipped citations remain unobserved, not classified as missing or invalid.

The DOI report retains registry source, normalized-title equality, authors, year, outcome, bounded notes, timestamp, and explicit review flag. A registry hit without a title is inconclusive; even exact normalized-title equality does not independently establish author identity, version, provenance, scientific validity, rights or data quality. Timeouts, rate limits and ambiguous/missing DOI responses require manual follow-up. The monitor never edits metadata or dismisses scientific issues automatically.

## Commands and outputs

From repository root, using the existing Python requirements:

```sh
# Safe local/CI offline run; no network verification.
python scripts/monitor_dataset_quality.py \
  --state-file .monitoring_state/quality-state.json \
  --output monitoring_output/dataset-quality-report.json

# Scheduled/manual bounded DOI rotation.
python scripts/monitor_dataset_quality.py \
  --state-file .monitoring_state/quality-state.json \
  --output monitoring_output/dataset-quality-report.json \
  --live --max-dois 25 --max-requests 75 --max-runtime 45 --timeout 8
```

State is versioned, bounded to 8 MiB, atomically replaced, validated on load, and separate from existing source-link/drift states. Corrupt or unsupported state fails safely; retain the file for investigation rather than silently assuming observations are complete. Reports and state cannot overwrite the canonical data directory or schema; separate named paths are required. Keep and restore the state in a trusted scheduled CI job or invoke manually. Never trust an unreviewed PR's state as evidence: use fresh offline state for PR validation. JSON report includes the catalog fingerprint, affected/removed IDs, full local quality metrics, duplicate classifications and DOI observation coverage. JSON findings are intended for maintainers, not automatic metadata publication.

## Actual validation and performance

Measured locally on the 1,400-record catalog, one cold/warm run with shared cloud executor contention (single timing sample, not a performance SLA):

| Measure | Initial (fresh state) | Repeated, unchanged |
|---|---:|---:|
| Records validated/audited | 1,400 | 1,400 |
| Changed records | 1,400 | 0 |
| Duplicate candidate pairs evaluated | 90,567 | 0 |
| Retained duplicate review candidates | 158 | 158 |
| Network requests (offline) | 0 | 0 |
| Wall time | 149.852 s | 6.578 s |
| JSON report | 1,043,205 B | 1,008,024 B |

158 candidates are classified heuristically: 138 legitimate subsets, 8 legitimate versions, 12 related independent datasets; none is a confirmed duplicate. The state was 488,130 bytes. The inventory counted 1,148 distinct DOI targets (all unobserved during offline tests); documentation completeness remained 71.5%, not a quality score. No source payloads were inspected. The fresh run took over two minutes and is unsuitable for every minor update; preserving the state is important.

Separate comparison on the first 180 real catalog records (one affected record, single local sample): full candidate generation 2,272 candidates, 0.306 s; scoped 2 candidates, 0.068 s (exact equality to filtered full candidate set). Regression tests cover threshold boundaries and candidate equivalence, first/repeated/changed/deleted records, state pruning, shared DOI conflict, rate-limit stop/rotation, budget exhaustion, inconclusive registry response, corrupt state, and canonical-path protection.

Targeted existing + new tests: **15 passed**, Ruff passed for changed Python files. The warm report was generated with 0 requests and the full existing quality audit succeeded. Full CI, CodeQL and deployment-side scheduling must be verified after integration; this patch does not introduce new dependencies or alter source metadata.

One bounded live smoke run from warm state: three DOI targets selected, nine registry requests issued, 1,145 not yet observed. All three attempts returned `crossref_unavailable` in this execution environment and were explicitly flagged for manual review; no identifiers were labeled invalid and nothing was changed in the catalog. Successful registry interpretation and transient conditions are covered by mocked existing DOI and new monitor tests.

Integration: the existing repository-health schedule runs the monitor on the
default branch only, with an isolated cache prefix and 14-day structured
report artifacts. No canonical metadata is modified. A missing cache causes
a fresh scan; a malformed cache fails safely (review/clear or version the
cache prefix before retrying). The independent production check is not a
DOI-validity signal. See [production monitoring](../production-monitoring.md)
for automation boundaries.
