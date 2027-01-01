# Metadata verification backlog — Phase 7

Updated 2026-12-29 after metadata correction [PR #135](https://github.com/iBlueBird/OpenDatasets/pull/135).
The catalog retains all 1,400 identities. This is a follow-up queue, not a claim
that any unresolved identifier is invalid or that underlying raw data was inspected.

## META-01 — Unresolved citation DOI retrieval (open)

- The exact **40** remaining identifiers and the **30** previously unresolved
  identifiers that returned registry metadata are listed in the
  [Phase 7 audit](phase7-metadata.md#doi-retry-and-outstanding-limitations).
- Retry Crossref/DataCite with bounded requests and use publisher or original
  repository evidence to verify paper title, authors and edition. A registry
  response alone is not enough to confirm a citation. Record the evidence and
  reason for each correction; retain unknowns where evidence is unavailable.
- Acceptance: resolve or explicitly document each identifier, distinguish
  paper and dataset DOIs, and retain exact dataset identities.

## META-02 — Source reachability and scientific advisory follow-up (open)

- The scientific review of #135 reported 0 blocking, 5 review and 6
  inconclusive findings. All 22 replacement paper DOIs matched registry
  titles (18 Crossref and four DataCite-only); fMoW retains both distinct
  storage paths and size notes. The four DataCite-only entries are not invalid
  DOIs.
- Six source URLs were retried but remained inconclusive: original MIT
  publications for MIT-BIH Atrial Fibrillation and Noise Stress Test timed
  out; Springer redirects for A-OKVQA, AI2D, ContactPose and Penn-Fudan
  returned HTTP 503. Preserve trusted links and retry later; do not infer
  permanent breakage solely from these responses.
- Source-specific citation/title mismatches, license/access conditions,
  annotation coverage, and published vs summed partition-count discrepancies
  remain in the [audit queue](phase7-metadata.md).


## 2027-01-01 follow-up — 5,000-record baseline

The [new quality baseline](2027-01-01-5000-quality-baseline.md) supersedes the
historical record count for catalog-wide measurements. The Phase 7 DOI queue
above remains open; no missing or inconclusive source is treated as invalid.
The [rolling drift report #91](https://github.com/iBlueBird/OpenDatasets/issues/91)
requires source-specific triage, and [research metadata #146](https://github.com/iBlueBird/OpenDatasets/issues/146)
is the existing discussion for evidence-backed bias and generalization fields.
