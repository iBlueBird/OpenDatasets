# 6,000-record catalog expansion — source review

This contribution adds 1,000 research dataset metadata records to the 5,000-record catalog. It does not redistribute dataset files or claim ownership of third-party datasets. The previous 5,000 records, including the three license corrections in PR #166, are unchanged byte-for-byte against the prepared base commit.

| Source repository | Added records | Evidence |
|---|---:|---|
| Dryad | 802 | Public published deposit metadata, exact DataCite DOI/title and matching CC0 1.0 rights |
| PANGAEA | 80 | Official DOI landing JSON-LD with positive public access, distribution metadata, exact title/DOI and matching CC BY 4.0 registry rights |
| Mendeley Data | 77 | Exact versioned deposit title/DOI and declared CC BY 4.0 checked against the registry |
| Zenodo | 37 | Published public deposit metadata and exact registered DOI/title/license |
| UCI ML Repository | 4 | Authoritative source license and dataset identity; registry rights unspecified for three; Bosch CNC dataset uses authoritative data license and separate matching publication DOI |

Primary discovery review groups (one group per record, not overlapping UI category counts): tabular 744, time-series 114, vision 94, sensor 37, audio 11. Select datasets include multispectral forest phenology, calibrated underground mapping sensors, annotated marine imagery, field observations and engineering measurements. The AWI-ICENet1 training waveforms are simulated; the record explicitly discloses this. Repository availability and copyright/license statements are metadata evidence, not a legal guarantee, content audit, or scientific endorsement.

## Candidate review

- Screened candidate titles, exact IDs/slugs/DOIs, repository identities and source-family relationships against existing records; excluded uncertain aliases, redundant series, inaccessible or unclear deposits and source/registry license mismatches.
- Strict schema validation of all 1,000 additions: 1,000 pass, zero fatal and active ratchetable warnings; 803 non-blocking review advisories (predominantly explicit CC0 public-domain declarations).
- Evaluated 5,499,500 affected pairs (new-versus-old and new-versus-new) using the existing semantic evaluator with a necessary-condition filter; 4,000 sampled checks of filter equivalence passed. One low-similarity advisory was manually reviewed: `Goat Image Dataset` and `DIGIMATRIA Image Dataset` concern different subject matter (goats versus building facade/roof imagery). No confirmed duplicate; underlying files were not compared.
- Positive source and registry evidence is required for inclusion. Temporary source failures, HTTP 403/429 and inconsistent metadata were not treated as positive verification. Missing counts, geographic fields and formats are not guessed. Six explicitly reported source totals were retained; files were not counted independently.

## Prepared-base validation

- Full 6,000-record ratchet: zero fatal errors and new violations; 104 unchanged grandfathered warnings, 971 review advisories. All 22 curated relationships validated. An additional 3,000 direct evaluator comparisons against the three corrected records on main yielded zero flags.
- Two deterministic catalog generations were byte-identical (SHA-256 `f2fcd7f84cd20471554e48ae75557fd01990f9ac136e3e7e8d4e8571e5114407`). Production TypeScript/Vite build, eager asset budget and strict 6,000 catalog/detail snapshot validation passed; API v1 generation and verification returned 6,000 records and seven categories. Sitemap contained 6,022 URLs.
- These are local prepared-base checks; full GitHub Actions validation and fresh reconciliation with any intervening main changes are still required.

## Limitations

The catalog describes source deposits, not a validated ML benchmark suite. Original experimental protocols, annotation quality, consent, scientific validity, dataset split leakage, bias, and raw-file duplication have not been independently audited. Consult the original source, license conditions and documentation before use. Existing catalog warnings remain separately documented. The hosted CI, security scanning, full scientific pre-merge review and deployment gates remain required before merging.
