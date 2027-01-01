# 5,000-record metadata quality baseline and first evidence review

Date: 2027-01-01. Baseline: main commit
[`19ef621`](https://github.com/iBlueBird/OpenDatasets/commit/19ef62186a7550cf6cdc5e799508d3ec05baf36e).
The **offline** audit covers every canonical record. This is not an inspection
of raw datasets, scientific quality, consent, labels, or access permissions.

## Reproduce the baseline

Check out the baseline commit above in a clean checkout, then run:

```bash
python -m pip install -r requirements-lock.txt -r requirements-ci.txt
python scripts/validate_datasets.py --ratchet --trusted-base HEAD --summary
python scripts/audit_metadata_quality.py --audit-task "5000-record metadata baseline" \
  --audit-date 2027-01-01 --output-json /tmp/opendatasets-baseline.json \
  --output-md /tmp/opendatasets-baseline.md
python scripts/validate_dataset_relationships.py
```

Run the same commands on a correction branch with the baseline commit as
`--trusted-base` to check the ratchet. Reports are generated locally rather
than committing bulky per-record audit artifacts.

| Metric | Baseline | Proposed pilot |
|---|---:|---:|
| Canonical records | 5,000 | 5,000 |
| Unique IDs / slugs | 5,000 / 5,000 | 5,000 / 5,000 |
| Schema + ratchet pass | 5,000 | 5,000 |
| Fatal / new quality violations | 0 / 0 | 0 / 0 |
| Grandfathered warnings | 104 | 104 |
| Manual review candidates (validator) | 169 | 168 |
| Documentation completeness (heuristic) | 63.5% | 63.5% |
| Records with structured citations | 4,607 | 4,607 |
| Unspecified or unknown licenses | 153 | 153 |
| Recorded verified-open / non-commercial statuses | 4,337 / 303 | 4,335 / 305 |
| Split arithmetic mismatch candidates (audit) | 2 | 2 |
| Duplicate source-reference URL candidates (audit) | 0 | 0 |
| Records with geographic coverage field | 152 | 152 |
| Curated relationship validation | 22 | 22 |

Coverage counts describe fields present, not correctness or universal
applicability. The documentation heuristic credits explicitly documented
unknowns. Never use it as a scientific dataset quality score. Candidate counts
from different scripts overlap and use different rules. A provider DOI's
availability and the license of underlying files are separate questions.

## First source-backed corrections

| Record | Evidence reviewed | Disposition |
|---|---|---|
| DAPS | [Exact Zenodo API record](https://zenodo.org/api/records/4660670) and [DataCite record](https://api.datacite.org/dois/10.5281/zenodo.4660670) both declare CC BY-NC 4.0. | Change the erroneous permissive license to non-commercial; retain paper DOI separately. No raw recording downloaded. |
| Clotho v2.1 | [Publisher release](https://zenodo.org/records/4783391) documents per-file Freesound licenses and mainly non-commercial caption terms; [DCASE 2025](https://dcase.community/challenge2025/task-language-based-audio-retrieval) gives the three public partition counts. | Remove uniform CC BY 4.0/commercial-allowed claim; document license scope and partial split counts. Exact full-corpus total differs across source descriptions; retain reported total with caveat rather than guessing. |
| DEMAND | [Zenodo v1.0](https://zenodo.org/records/1227121) names 15 recordings and 7.4 GB; the author description and [DEMAND PDF](https://zenodo.org/records/1227121/files/DEMAND.pdf?download=1) state CC BY-SA 3.0, whereas repository Rights states CC BY 4.0. [Author announcement](https://services.isca-speech.org/iscapad/iscapad.php?back=p%2C191&id=6094&module=article) describes the full 18 environments. | Preserve the explicit share-alike restriction and document conflict, separate linked-archive size and scope from full reported dataset count. |

## Findings that remain open

- [Rolling metadata drift issue #91](https://github.com/iBlueBird/OpenDatasets/issues/91)
  (1 January scan) tracks 77 of 499 provider targets, five new and nine prior
  discrepancies; two checks were inconclusive. The five new flags compare
  `ODC-By-1.0` with Hub family label `odc-by`. The
  [Hub license documentation](https://github.com/huggingface/hub-docs/blob/main/docs/hub/repositories-licenses.md)
  supports treating these as potential label-equivalence review, not automatic
  license changes. Do not replace paper DOIs with dataset archive DOIs.
  The drift issue remains open; its full candidate set was not independently
  rechecked by this pilot.
- The two split-arithmetic candidates are QuAC and WHU Building. QuAC's
  [publisher card](https://huggingface.co/datasets/allenai/quac/blob/b30a6682c68663b20b9c2250963b4eb08af38c47/README.md)
  gives split counts that do not reconcile with the reported overall total.
  [WHU's official description](https://gpcv.whu.edu.cn/data/building_dataset.html)
  reports 8,189 tiles but named splits sum to 8,188; retain both values pending
  authoritative clarification. Do not force arithmetic to match.
- Prioritize the 153 missing/ambiguous license candidates, 393 missing citation
  blocks, 19 uncategorized IDs, and the existing Phase 7 DOI queue. A missing
  optional field is not automatically an error. Source availability failures
  can be temporary. Refer to [metadata backlog](metadata-backlog.md).
- FSDD's current repository license and older pinned archive scope need a
  version-specific review; do not assume current counts apply to old releases.
- [Research metadata #146](https://github.com/iBlueBird/OpenDatasets/issues/146)
  is the existing community discussion for documented bias and external
  validation evidence. Unknown remains unknown.

## Regional curation opportunities

The baseline JSON catalog contains **207 titles mentioning Bangladesh**, **29
records explicitly listing Bangladesh in geographic coverage**, and **203
records with a Bangla language identifier** (bn/ben/bangla/bengali,
case-insensitive). These sets may overlap; none is a verified count of
Bangladesh-origin datasets. A title or uploader country is not sufficient
proof of collection geography, and Bengali language coverage does not imply
location. Prioritize validating existing candidates for geography, language,
access conditions and collection scope before a regional collection or more
bulk additions.

## Next steps

Use the [community starter tasks](../community/starter-tasks.md) for bounded
contributions, and the existing [scalability backlog](scalability-backlog.md)
for controlled real-catalog performance work. Preserve all IDs, routes, API
compatibility and existing UI. No raw dataset hosting, publication, or paid
service is introduced by this pilot.


### Local validation limits

The targeted Python suite (schema/quality, sample counts, relationships, catalog
generation and metadata API) passed 150 tests. Relative documentation links
and `git diff --check` passed. The three edited record IDs, slugs and citations
are unchanged.

A separate direct run of `tests/test_plan_legacy_metadata_migration.py` found
three failures in legacy hard-coded baseline expectations (104 vs 164, 16 vs
18, 30 vs 51) and seven passes. The same three failures reproduced on an
unmodified checkout of the baseline commit. They are recorded as pre-existing
local failures, not as failures introduced or resolved by the pilot. Do not
skip, suppress, or change these historical assertions solely to make this
metadata PR pass. Complete required GitHub CI before merge; investigate
legacy planner verification separately if needed.
