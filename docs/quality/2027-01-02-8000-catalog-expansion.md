# 8,000-record research catalog expansion — source review

Exactly 1,000 new metadata records extend the proposed 7,000-record catalog at commit `fa39d31b05f6cb3e5497c46470652a04a5768d46`. All 7,000 previous canonical JSON files remain byte-identical. This is a stacked data-only contribution: the earlier 7,000-record PR must merge first, followed by fresh validation against main. No raw files are downloaded, hosted, or redistributed.

| Source | Added | Evidence |
|---|---:|---|
| OpenNeuro | 463 | Public BIDS snapshot, exact versioned dataset DOI/title/landing identity, CC0 and modality metadata; DataCite corroboration. |
| Zenodo | 267 | Official published dataset record and explicit open license, matching registered dataset DOI/title and source landing; concept/version ambiguity deferred. |
| Mendeley Data | 115 | Exact versioned primary dataset deposit identity, publisher-stated license and registered DOI. |
| GBIF | 58 | Distinct publisher-level sampling-event datasets, source methodology, positive indexed counts and declared open rights; matching DataCite identity. |
| Dryad | 36 | Public published research data deposit, exact dataset DOI/title and CC0 evidence. |
| PhysioNet | 33 | Verified public source landing and explicit open access/license, exact version-specific DataCite DOI/title. |
| PANGAEA | 14 | Registered research data DOI and original source identity, declared open rights; imaging, sensor and time series observations. |
| UCI Machine Learning Repository | 12 | Official dataset metadata and explicit source open license, registered DOI/title/landing match. |
| Hugging Face | 2 | Public original dataset repository with revision-pinned card and matching explicit license; no DOI claimed. |

The source declarations include 472 CC BY 4.0, 510 CC0 1.0, and 18 ODC-By 1.0. Open licenses are source-level declarations, not legal guarantees of underlying content rights or clinical suitability. 998 registered dataset DOIs and 2 revision-pinned non-DOI source identities are represented. The research discovery groups (one per record, not the overlapping UI categories) are 462 vision, 231 tabular, 210 sensor, 52 time-series, 24 audio, 20 NLP and 1 three-dimensional. Neuroscience is substantially represented; other domains include imaging, language, biomedical signals, biodiversity, environmental observations and established ML benchmarks. Missing sample counts, coverage, format, splits or citation fields are not guessed. Source records may change after verification.

## Candidate review

- Round 1: 1,090 candidate records; 8,223,505 affected pairs; 144 similarity advisories (0 high), with 160 new candidates deferred for review.
- Round 2: 1,095 candidates passed the schema and quality probe (0 fatal errors and 0 new violations); 8,263,965 affected pairs; 29 similarity advisories (22 low, 7 medium, 0 high), all 23 touched new candidates deferred. Additional scope and variant ambiguity exclusions were made; some other valid candidates remain unselected.
- Final 1,000 selected records were screened across all 7,499,500 affected pairs using the repository semantic evaluator with necessary-condition filtering (4,000 deterministic sampled parity checks per screening). Zero similarity flags/confirmed duplicate metadata identities in the final selection; all 8,000 IDs/slugs unique. This is a metadata-level screen and does not establish absence of raw-file or participant overlap.
- Prior 7,000 canonical files were SHA-256-compared byte for byte. No previous records or relationships were edited; no changed API, SDK, search algorithm, UI or workflow source files.

## Local validation

- Full 8,000-record trusted-base schema/quality ratchet: 8,000/8,000 accepted, 0 fatal errors, 0 new violations, 104 unchanged grandfathered baseline violations; 2,285 non-blocking manual-review advisories (514 involving new additions, primarily source-declared open/public-domain licensing review). All 22 existing curated relationships pass.
- Two independent generated catalog files were byte-identical; SHA-256 `5d7c5439297147af948a95bc91a1435b8fac7c3c7206b4c34896a09916d886ce`.
- 100 targeted Python regression tests passed; 137 SDK tests passed; all 420 frontend tests across 30 files, ESLint, TypeScript/Vite production build and eager-asset budgets passed.
- Prepared 16,027 deep-link entry points and 8,023 sitemap URLs; strict production verification matched all 8,000 catalog entries and detail snapshots to canonical records. Static API v1.0 manifest and all references verified (7 overlapping categories); installed SDK/CLI validated all six command families and offline round trip against the local production build. Local Chromium executable was unavailable, so hosted browser validation remains required.
- Full hosted CI, CodeQL, scientific pre-merge review, and browser validation remain required on the exact latest main-targeted PR state. A stacked-branch workflow dispatch is not an equivalent substitute for required main-target checks. Live deployment is not asserted.

## Limitations

OpenDatasets indexes metadata, not inspected or certified training data. This review did not download raw files, validate underlying sample identity, assess human-subject consent, check annotation accuracy, evaluate scientific validity, class distribution, model performance, split leakage, or certify safety/privacy/legal rights. GBIF sampling events may include overlapping specimens or observation data; OpenNeuro contains research snapshots, not clinical-use endorsements. The source declaration must be checked by researchers before reuse. Temporary network failures are not proof of invalidity; missing, conflicting or ambiguous source evidence was deferred. Existing metadata and scalability backlogs remain separate.
