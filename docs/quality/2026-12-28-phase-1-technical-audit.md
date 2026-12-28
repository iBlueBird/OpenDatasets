# Phase 1 — Technical Audit & Stability (28 December 2026)

## Scope and methodology

This Phase 1 audit starts from `main` at `5b80c29377ab6fd463d5aa147d8b1c7b23e5b865` (PR #128, 1,400 records). It continues the existing quality PR #123 rather than creating a competing implementation. PRs #124 (SEO) and #125 (research collections) are not included; #106 is an obsolete earlier rebrand proposal, not part of this change. No merge or deployment is authorized. The platform is a **metadata discovery catalog**; no raw dataset acquisition, redistribution, label-quality assessment, scientific reproducibility experiments or third-party submission occurred.

### Architecture reviewed

- `data/datasets/*.json`: canonical source metadata; `schemas/dataset.v1.schema.json` and Python validator enforce structure and legacy quality ratchet.
- `scripts/generate_catalog.py`: schema-validated deterministic catalog plus lightweight count summary; `verify_production_catalog.py` checks production artifact against the canonical source records.
- `frontend/`: React 19, TypeScript, Vite, Tailwind CSS and React Router; browser-side search, comparison, filters, bookmarks, citation formatting and GitHub issue submission handoff.
- GitHub Pages has static route entry points and an intentional 404 shell; there is no backend dataset API or storage. Catalog files are generated, not tracked as raw source.
- Eight GitHub Actions workflows cover CI, CodeQL, repository health, scientific premerge review, source-link monitoring, metadata drift, and issue suggestions. Existing testing and scheduling are retained.

## Prioritized findings

| Severity | Confirmed finding | Resolution / evidence |
| --- | --- | --- |
| High | Manual live and pilot URL audit used a default opener without existing restricted-network protection. | Use the SSRF-safe opener by default; simulated DNS regression cases ensure non-public destinations are rejected without opening sockets. The scheduled monitor previously supplied its safe opener. |
| Medium | CGNAT/shared space, IPv4-mapped addresses, malformed ports, credentials and control-character URLs were incompletely guarded; wrapped security errors could be reported as transient. | Require globally routable unicast and reject malformed/credential-bearing inputs; retain security-specific failure classification. No live exploitation attempted. |
| Medium | Browser catalog and submission validation accepted unsafe external URL fields. | Shared credential-free HTTP(S) validation, including optional publisher/license/paper URLs, source references and DOI URL inputs. Initial 8,391 present fields were valid; defense against future malformed input. |
| Medium | Graph category and two existing legacy alias entry paths returned HTTP 404; unknown routes silently went Home. | Generate static entries only for existing canonical records and graph, preserve recognized alias behavior and render an explicit unknown-page view. SEO-specific prerendering remains out of scope. |
| Medium | Production integrity check accepted stale or changed metadata if IDs matched. | Compare every JSON field by ID with canonical source, including nested types and array ordering; reject non-object input safely. |
| Medium | Submission handoff could falsely claim clipboard success, open popups after user activation ended, or generate an overlong fallback URL. | Truthful clipboard state, manual fallback, synchronous handoff, safe URL length and cleanup regression tests. Nothing is submitted automatically. |
| Medium | Scientific PR review reported zero legacy warnings even when the validator reported grandfathered findings. | Populate the existing report field from the actual `grandfathered_violations` metric; add regression test. |
| Medium | Earlier report classifications did not match the app's seven categories; graph/acoustic records could be labeled uncategorized and broad tags overcounted benchmarks. | Share Python matching rules and verify parity against frontend TypeScript on all 1,400 records. |
| Medium | Historical migration manifest automatically assumed arithmetic discrepancies were partial subsets, while its test froze the outdated 29-item census. | Report the current 20-item exact arithmetic census after nine source-backed corrections, preserve the archived manifest, and require evidence before suggesting a completeness classification. Regression test checks exact remaining membership and no unsupported recommendation. |
| Medium | Legacy migration simulation picked an invalid `/tmp/.git` marker as Git root and read validation statistics from the wrong JSON object. Two real local tests failed. | Honor explicit Git context, accept only valid inferred repositories, parse nested validator metrics and fail if metrics are absent. Both previously failing tests then passed with original assertions. |
| Medium | Misleading source links, wrong citations, license scope assumptions and inconsistent split counts in existing records. | Correct only cases supported by publisher/registry/primary-paper evidence; preserve every record ID and slug. See the metadata evidence and review queue below. |
| Low | Homepage downloaded the whole catalog simply to show count; previous report overstated link coverage; keyboard/contrast issues in detail/compare/submission. | Carry forward #123's summary-only homepage, accurate terminal-result/coverage reporting and accessibility fixes. |
| Low | Developer docs disagreed with package engines and said to commit ignored generated catalog; root dev bypassed catalog generation. | Correct README, contributor/deployment docs and root npm command. The previous root command demonstrated the missing predev hook; corrected command ran the hook. |

## Data integrity: initial baseline

- 1,400 distinct record IDs, slugs and normalized names, 11 represented modalities (catalog inventory). 1,400/1,400 pass quality ratchet; 113 grandfathered warnings, 0 new violations, 0 fatal errors and 152 manual-review findings before correction. A ratchet pass is not scientific validation.
- Semantic audit considered 979,300 possible pairs and surfaced 158 heuristic candidates (0 high-confidence, 103 medium, 55 low; 138 potential related subsets, 8 versions, 12 independent). No confirmed duplicate was established; this is not proof of semantic disjointness or a raw-data duplicate audit.
- Initial citation DOI inventory: 1,169 records with DOI, 1,152 unique identifiers. Shared identifiers may legitimately denote a benchmark family or common paper; do not automatically merge such records.
- Initial external URL inventory: 8,391 references, 3,811 unique extracted URLs. Monitoring-state branch snapshot (27 December 09:39 UTC), intersected after the first 11 corrected records: 354 current URLs from 355 tracked: 219 reachable, 100 redirected, 18 suspected 404, 6 forbidden, 6 SSL errors, 3 inconclusive, 2 timeouts. No confirmed-broken multi-run alert. This is historical coverage, not a fresh exhaustive live check.
- Publisher source corrections preserve record/version identity. Source URL status alone cannot establish raw-data license or suitability; restricted or unavailable endpoints are not automatically removed.

### Confirmed primary-source record fixes (first pass)

| Record | Corrected claim | Primary evidence |
| --- | --- | --- |
| CheXpert | Image-level split counts 223,414 / 234 / 668; distinguish studies from radiographs. | [Coauthor thesis §2.9.1](https://cs.stanford.edu/~pranavsr/files/thesis.pdf) |
| DocLayNet | 69,375/6,489/4,999, first author Pfitzmann. | Publisher repository linked in record. |
| FGVC-Aircraft | 10,200 images, 102 variants, 3 × 3,400; research-only photo terms. | Original publisher dataset page linked in record. |
| iNaturalist 2021 | 2,686,843 train, 100,000 val, 500,000 test; mini is not additive. | Official split table and competition terms in record. |
| HotpotQA | Original paper table: 90,564 training, three 7,405 splits. | Original paper Table 1. |
| MURA | Hidden test 556 images, distinguish images/studies. | Original paper §2.1. |
| MedMCQA | 182,822 train / 4,183 dev / 6,150 test, English verified; prune one resolved legacy language warning. | Original PMLR paper Table 2 and official README. |
| Pascal VOC 2012 | Use detailed official 11,540 train/val image count; disclose conflicting overview. | Publisher detailed statistics. |
| QuAC | Correct test count 7,353; remaining paper-total disagreement explicitly disclosed. | Original paper. |
| SROIE | Original 600 train/validation and 400 test, not other derivative totals. | Original paper §II. |
| CSE-CIC-IDS2018 | Official deployment count 420 victim machines + 30 servers; clarify related 2017 DOI and terms. | UNB publisher page. |
| QASPER | Official baseline repository singular `qasper-led-baseline`; old DOI matched mT5, corrected to NAACL 365. | [AI2 dataset card](https://huggingface.co/datasets/allenai/qasper), [ACL Anthology](https://aclanthology.org/2021.naacl-main.365/) |
| Samanantar | Correct IndicTrans repository, complete author list, CC0 packaging only; underlying source rights separate and commercial use unknown. | [AI4Bharat release/license](https://github.com/AI4Bharat/indicnlp.ai4bharat.org/blob/master/content/pages/samanantar.md), [ACL paper](https://aclanthology.org/2022.tacl-1.9/) |
| NewsQA | Correct LICENSE.txt; MIT covers software, not automatically annotation or CNN article rights. Dataset commercial permissions unverified. | [Official repository](https://github.com/Maluuba/newsqa), [code license](https://github.com/Maluuba/newsqa/blob/master/LICENSE.txt) |
| ISIC 2020 | Use official 2020 section in challenge datasets archive. | [ISIC archive](https://challenge.isic-archive.com/data/) |
| V2X-Seq | Link original CVF paper PDF instead of missing HTML endpoint. | [CVF paper](https://openaccess.thecvf.com/content/CVPR2023/papers/Yu_V2X-Seq_A_Large-Scale_Sequential_Dataset_for_Vehicle-Infrastructure_Cooperative_Perception_and_CVPR_2023_paper.pdf) |
| Plant Pathology 2021 | Organizers' official FGVC8 competition page. | [FGVC8 organizer page](https://sites.google.com/view/fgvc8/competitions/plantpathologychallenge2021) |
| SuperGLUE | Original task licenses, no blanket commercial grant. Replace `/terms` with FAQ question 6. | [Official FAQ](https://super.gluebenchmark.com/faq/) |
| ManiSkill 3 demos | Verified lab organization profile replaces unavailable publisher URL. | [Hao Su Lab](https://github.com/haosulab) |

The exact remaining partition discrepancy census retains QuAC and WHU Building as unresolved. The other six split-class candidates (benchmark subsets, overlapping tasks, unit/hierarchy distinctions) remain visibly classified. No forced arithmetic balancing or fabricated counts.

### DOI registry cross-check and corrections

All 1,152 distinct initial citation DOI identifiers were submitted for registry metadata lookup: **1,082 returned metadata** (527 Crossref, 555 DataCite), **70 did not** (40 rate-limited and absent in the alternate registry response, 30 neither registry returned metadata). Registry existence is not a claim that the DOI identifies the correct paper. Title screening surfaced 88 mismatches: 41 had a verified correction including QASPER, 47 remain for manual review. Three further publisher-confirmed citation fixes are included, for **44 citation records** in this DOI-focused pass. Some corrections intentionally distinguish a dataset's deposit from its associated paper instead of substituting another version. No arbitrary DOI was guessed. See the [machine-readable DOI evidence and unresolved queue](2026-12-28-doi-audit-summary.json).

A fresh final all-record semantic audit reproduced the initial 158 candidate relationships (979,300 possible pairs; no confirmed duplicate). The metadata-quality run assessed all 1,400 records and found 87 records with scientific consistency flags, including 2 unresolved partition mismatches and 66 heterogeneous splits. Documentation completeness was 71.4%, not a scientific quality score.

The integrated changes modify **61 existing dataset records** (some overlap the first pass), with all 1,400 IDs and slugs unchanged. A separate live source sample across 11 corrected records checked 39 distinct endpoints: 33 timed out, 4 redirected and 2 reachable; no new conclusive dead URL from that sample. Publisher sources independently supported the actual replacements. The monitoring-state evidence includes an earlier rotation, not all catalog endpoints. Unresolved cases, e.g. access-restricted Kaggle endpoints and Argo/CommonsenseQA legacy issues, remain unchanged rather than replacing undocumented rights or breaking the ratchet.

## Security evidence and limitations

- `npm audit --json`: 249 dependencies, zero reported advisories in all severities. `pip-audit -r requirements-lock.txt --format=json`: 11 pinned packages, zero findings. Separate installed environment audit including tooling: 37 packages, zero reported findings. `pip check`: no broken requirements. No dependency changes were needed.
- Initial eight workflow files: all 36 action references SHA-pinned. No direct `pull_request_target` workflow; privileged comment publishing uses trusted main checkout and artifact checks. Targeted artifact tests passed (the intentional duplicate ZIP-entry fixture emits one warning).
- No current malformed HTTP(S) metadata URL was found in the initial 8,391 extracted references. URL/destination regressions use controlled mocked DNS rather than attacking live services. No penetration test, full-history secret scan, remote branch protection audit or assurance of absence of future vulnerabilities.

## Application evidence

On the live deployment: HTTP 200 for home, explore, dataset listing, Computer Vision, canonical/legacy MNIST, compare and submit. HTTP 404 for Graph category and known `weatherbench2` alias under both dataset route prefixes. The catalog endpoint returned 1,400 unique IDs and slugs. Live Chromium observed search, filtered results, sorting URL persistence and refresh, direct MNIST detail and citation tabs. Local production browser testing covers all requested interaction families, including failure/retry, mobile navigation and static-host direct paths. External issue creation was mocked and not submitted.

## Validation report

Final integrated command results are recorded below after all corrections. Historical PR #123 passed its own checks; they do not substitute for the final current-base validation.

### Integrated local results (code and all 61 corrected records)

Environment: Python 3.12.16, Node 24.24.0, npm 11.21.3. Fresh pinned Python and npm installation succeeded; package integrity checks passed. An initial npm cache write error was resolved with a separate writable cache, no lockfile changes. The root dev command invoked `predev` successfully; wildcard Vite URL display hit a cloud-sandbox networking restriction, while local production serving and Chromium tests succeeded.

| Verification | Observed status |
| --- | --- |
| Enforced schema / ratchet | 1,400/1,400 passing, 112 existing grandfathered warnings, 0 fatal/new |
| Ruff | PASS |
| Frontend Vitest | 276 passed across 17 test files |
| ESLint | PASS |
| TypeScript and Vite production build | PASS, 1,965 modules |
| Static Pages generation | 2,816 entry points plus intentional 404.html |
| Production JSON metadata equality | 1,400/1,400 records exact; no duplicate ID |
| Compact count summary | 1,400 |
| Deterministic generation | byte-identical outputs, SHA-256 `3d6c3fa237b3036a47223da09a9ec2f9611913f34f47378e79a2bbfa68021162` |
| Real Chromium production browser | 21/21 scenarios passed |
| Local scientific premerge (network skipped, separate source checks above) | 0 blocking; 3 nonblocking review findings; 5,614 incremental candidate comparisons |

The remaining scientific review advisories are NewsQA's deliberately uncertain dataset license, CIC-IDS2017 vs CSE-CIC-IDS2018 (distinct collection years and deployments despite a related paper), and Waymo E2E vs Perception (distinct task datasets in the same family). These are not grounds to remove existing records. The first integrated Python run found one stale historical arithmetic-count assertion (488 passed, 1 failed, 3 heavy deselected); the corrected evidence-gated manifest and exact remaining-membership regression passed on targeted rerun. Complete Python and remote CI statuses are reported in the [focused PR #123](https://github.com/iBlueBird/OpenDatasets/pull/123) after those checks finish; an older commit's CI is not a substitute for the final head.

### Reproduce

```bash
python -m pip install -r requirements-lock.txt -r requirements-ci.txt
python scripts/validate_datasets.py --ratchet --trusted-base origin/main --summary
ruff check scripts/ tests/
pytest
pytest -m heavy
python scripts/generate_catalog.py --output /tmp/catalog.1.json --quiet
python scripts/generate_catalog.py --output /tmp/catalog.2.json --quiet
cmp /tmp/catalog.1.json /tmp/catalog.2.json
npm --prefix frontend ci
npm --prefix frontend audit
npm --prefix frontend test
npm --prefix frontend run lint
DEPLOY_BASE=/OpenDatasets/ npm run build
python scripts/prepare_pages.py
python scripts/verify_production_catalog.py
python scripts/pr_scientific_review.py --base-sha $(git rev-parse origin/main) --head-sha $(git rev-parse HEAD) --merge-sha $(git rev-parse HEAD) --skip-network --output-dir /tmp/scientific-review
```

### Remaining limitations and next review priority

1. Revisit 70 unresolved registry identifiers and 47 unadjudicated title mismatch candidates with rate-limited retries and original-paper evidence; the queue is not a list of proven invalid DOIs.
2. Continue source-link monitor rotation and review remaining suspect, restricted and transient URLs. No claim of exhaustive live testing of 3,811 endpoints or unconditional dataset reuse rights.
3. Continue evidence-backed review of 112 legacy warnings, other manual-review candidates and the two unresolved partition totals. Keep original source and version identity intact.
4. The local static-host test cannot certify remote deployment until an approved merge and subsequent Pages run. No production deployment, redesign, SEO or research collections changes are included here.
