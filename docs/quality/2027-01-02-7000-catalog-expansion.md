# 7,000-record research catalog expansion — source review

This contribution adds exactly 1,000 research dataset metadata records to the 6,000-record catalog. All 6,000 prior canonical JSON files are byte-identical to the prepared main commit `24b886df94faecb5c0bc74d949f5c7497aac796e`. It does not host, download, or redistribute any raw dataset files.

| Source repository / registry | Added records | Verification evidence |
|---|---:|---|
| OpenNeuro | 548 | Explicitly public BIDS snapshot, exact version-specific title, identifier, DOI, CC0 and modality summary from official GraphQL metadata; matching DataCite DOI/title/versioned landing URL. The source's explicit CC0 declaration supplies rights evidence where the DOI registry omits rights. |
| GBIF | 410 | Official public dataset registry search result, exact distinct publisher dataset UUID, DOI, title, open license and positive indexed record count; independently matching DataCite DOI, title, landing identity and rights. |
| Dryad | 26 | Official published public deposit metadata, exact matching DataCite DOI/title and CC0 rights. |
| Mendeley Data | 16 | Exact versioned source landing identity/DOI and CC BY 4.0 declaration corroborated by DataCite registry metadata or retained version-specific verification evidence. |

The GBIF additions comprise 246 sampling-event datasets and 164 occurrence datasets from 230 publishing organizations in 64 publishing countries (not assertions about the geographic coverage of the observations). These are distinct publisher-level deposits indexed by GBIF, not independent copies of the global GBIF occurrence aggregate. Raw-record overlap among GBIF sources is not claimed to be absent. OpenNeuro adds neuroscience imaging and electrophysiology research snapshots, not clinical-use benchmark endorsements or participant-level data. Repository policy and API documentation: [OpenNeuro General Policies](https://docs.openneuro.org/policy/general.html), [OpenNeuro API](https://docs.openneuro.org/api.html), [GBIF API](https://techdocs.gbif.org/en/openapi/v1/registry).

Primary discovery groups (one group per record; not the overlapping UI counts): 429 tabular, 372 vision, 196 sensor, 2 NLP and 1 time-series. Source-declared licenses: 789 CC0 1.0 and 211 CC BY 4.0. Geographic coverage, annotation details, file formats, sample counts, benchmark splits and research suitability have not been inferred where absent. GBIF registry indexed record/event counts are evidence at review time, not independently counted, unique specimens, or static dataset sample totals.

## Candidate review and completeness

- The 1,332 source-backed candidate pool passed the repository schema/quality probe with 0 fatal errors or active ratchetable warnings.
- Candidate duplicate screening evaluated 8,878,446 affected pairs against the previous catalog and among the new candidates using the repository's exact semantic evaluator with necessary-condition filtering. The 362 similarity advisories (204 low, 158 medium, zero high) involved 267 candidate records, all of which were conservatively deferred rather than presumed duplicates. Legitimate related subsets may be reconsidered with further evidence. Eleven additional ambiguous-scope candidates were excluded.
- The final 1,000-record selection has 1,000 distinct registered dataset DOIs, IDs and slugs. A fresh final-only audit evaluated all 6,499,500 affected pairs; zero candidate flags, zero confirmed duplicates. For each audit, 4,000 sampled checks of the filtering condition against the original evaluator passed. No underlying raw files were compared.
- Unavailable, conflicting, ambiguous or missing source/registry evidence is not treated as positive verification. Temporary network errors do not imply invalidity. Only source-declared open licenses are included.

## Prepared-base validation

- Full 7,000-record trusted-base quality ratchet: 0 fatal errors, 0 new violations, 104 unchanged grandfathered legacy warnings and 1,771 non-blocking review advisories. All 22 existing curated dataset relationships pass.
- Two independent catalog generations were byte-identical; SHA-256 `78fea6af7eb4916f21481ff8db246e4509283e6b23752bdebb91bb2ca5df8e69`. All 7,000 IDs and slugs unique; all 6,000 prior metadata files unchanged.
- Targeted Python regression tests (validation rules, relationships, generation, metadata API, and production catalog checks): 100 passed.
- Hosted full CI, security checks, scientific pre-merge review, and frontend/browser validation must complete on the latest proposed merge state before merging. Live deployment is not asserted by this report.

## Limitations

OpenDatasets indexes research metadata, not inspected or certified ML training datasets. Source licensing is a declared rights statement, not a legal guarantee. Underlying sample identity, raw data or media rights, participant consent, annotation accuracy, scientific validity, class distribution, model performance, dataset split leakage, security or privacy of source files, and geographic representativeness remain outside this review. Consult each publisher's original source and conditions before reuse. Existing catalog issues and scalability work remain separate.
