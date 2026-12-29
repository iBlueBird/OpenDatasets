# Phase 10 adoption preparation: validation

Base: Phase 9 merged OpenDatasets revision `f7687c445b5287248d0b8456709ba6826b7535b4`.
No canonical dataset records, generated API source, website code, styles,
search/recommendation code, CI workflow or SDK implementation is modified by
this PR. It adds contributor onboarding, governance, security reporting,
citation, a public-metadata example, an adoption plan and a release candidate
review. CODEOWNERS uses the current maintainer handle (`by-naim`); the GitHub
connector confirmed repository admin permission for that account.

## Local evidence

- Citation File Format 1.2.0 official JSON schema: valid.
- Four existing YAML issue forms parsed; IDs unique.
- Relative links from changed/new project documentation: 53 checked and found.
- Example Ruff check: passed.
- Actual installed SDK v0.1.0 against Phase 9 static API loopback: selected
  `adni`, `afhq`, `agrifieldnet` for the example query; manifest reported
  1,400 records and catalog version
  `9d549f0cc9d5db168265b4360874b667af67c21a27ee7f8152306e36d8efcd30`.
  Four local export SHA-256 digests and selected IDs verified; overwrite
  rejected and original hashes still matched. No raw data fetched. The
  selection is an example of recorded matches, not a scientific recommendation.
- SDK [release candidate verification](../sdk-release-candidate.md) records
  reproducible independent package builds, 90 installed-wheel tests,
  clean wheel/sdist installs and live API statistics. No publication.

PR CI is the source of truth for final remote validation; this file does not
claim results before checks finish. Outreach drafts are delivered privately
for owner review, not posted to external sites. No traffic values were
available from authorized connector endpoints. No external accounts,
credentials, listing, archival DOI, package or public release was created.
