# Community and adoption plan

OpenDatasets is a source-linked metadata catalog; VisionAudit is an independent
local computer vision audit tool. The aim is real research workflows, not
inflating stars, commits, dataset counts, or downloads. This is a plan, not a
claim of completed outreach, certification, or institutional endorsement.

## Baseline (2026-12-29)

Public GitHub repository HTML sampled with cache-busting requests; authenticated
repository metadata via the GitHub connector confirmed both counts and visibility. Counts are point observations, not
longitudinal usage. GitHub API unauthenticated calls returned HTTP 403, and the
connector traffic endpoints were not available.

| Metric | OpenDatasets | VisionAudit |
|---|---:|---:|
| Stars | 0 | 0 |
| Forks | 0 | 0 |
| Watchers | 1 | 0 |
| Identifiable merged external PR authors | 0 returned by filtered search | 0 returned by filtered search |
| 14-day unique views / clones | unavailable | unavailable |
| Public package usage | N/A (SDK not published) | not measured |
| Independent research pilots | not measured | not measured |

The filtered GitHub issue search excluded by-naim, the prior naimNB handle,
and Dependabot; no results were returned. This is not proof of zero use or of
the absence of private contributions; manually reconcile aliases, bots and
team relationships for future counts. Do not use commit author names as
independent contributor identities. Search Console and traffic require
authorized access; record unavailable instead of treating missing as zero.
Sources: [OpenDatasets](https://github.com/iBlueBird/OpenDatasets),
[VisionAudit](https://github.com/iBlueBird/VisionAudit),
[GitHub traffic guidance](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/viewing-traffic-to-a-repository),
[PyPI downloads data caveats](https://docs.pypi.org/api/bigquery/).

## 30/60/90-day plan

Targets are provisional cumulative counts, not achievements or quotas. Revisit
them after a month based on actual responses and maintainer capacity.

| Period | Outcome target | Actions |
|---|---|---|
| 30 days | 2 opt-in researcher trials and 3 actionable findings | Inspect 10 representative canonical detail URLs and sitemap, review Search Console if authorized, invite at most 3 individually reviewed research groups after approval |
| 60 days | 4 independent workflow completions, 2 accepted externally authored corrections | Address feedback, review unresolved DOI and source issues; explore OpenML identifiers and RDA/OKFN communities only after approval |
| 90 days | 8 independent trials, 4 legitimate contributions, 2 voluntarily offered public reproducibility references/citations | Review adoption and maintenance cost; decide whether an SDK or archived metadata release is appropriate |

For each pilot, ask participants to shortlist three datasets, verify source
terms, record catalog version and export metadata; optionally inspect a
synthetic or authorized local image collection with VisionAudit. Request
voluntary feedback on time, one confusing step and one correction. No raw
data, identifiable reports, contact harvesting, tracking scripts,
fingerprinting or unsolicited bulk messages. Obtain consent before public
attribution. One polite follow-up after 10–14 days at most. Track aggregate
invitations, opt-ins, completed tasks, accepted corrections and voluntary
citations; report denominators, distinguish repeat users, and mark unknowns.
Stars and forks are context, never success requirements. Download counts
include CI/reinstalls and are not unique users.

## Official ecosystem opportunities (reviewed 2026-12-29)

| Opportunity | Entry requirement and benefit | Responsible next action |
|---|---|---|
| [Google Dataset Search](https://developers.google.com/search/docs/appearance/structured-data/dataset) | Dataset pages describing data, valid name/description, recommended source identity/provenance/license; indexability and correct schema do not guarantee inclusion | Validate representative already-generated JSON-LD, canonicals, sitemap; URL Inspection requires authorized property account. No separate listing promise. |
| [OpenML](https://docs.openml.org/concepts/data/) / [community](https://docs.openml.org/help/) | Public inspection without account; [uploads require account/API key](https://docs.openml.org/concepts/authentication/). Real datasets, not mass metadata stubs | Explore a small read-only verified cross-reference of existing OpenML IDs. Ask community whether useful; ecosystem PR only for actual integration. |
| [Hugging Face Hub](https://huggingface.co/docs/hub/datasets-adding) | Account and owned namespace for upload; [dataset card](https://huggingface.co/docs/hub/en/datasets-cards) with provenance, rights, limitations | Ask in [dataset forum](https://discuss.huggingface.co/c/datasets/10) after approval whether a separately rights-cleared metadata snapshot is appropriate. Do not duplicate originals or claim ownership. |
| [Research Data Alliance](https://www.rd-alliance.org/membership/individual-membership/) | Free individual membership; registration and principles apply to students and all disciplines | Explore FAIR4ML, Metadata, Reproducibility groups; participation is not endorsement or funding. |
| [Open Knowledge Network](https://www.okfn.org/en/network/network-guidelines/) | Community forum is an entry point; formal membership requires expertise/referral and ongoing time commitment | Seek guidance about appropriate community participation, without claiming eligibility. |
| [The Turing Way](https://book.the-turing-way.org/reproducible-research/case-studies/) | Reproducibility case studies via contributor process | After independent pilot evidence, propose a non-promotional example with limitations and open reproducible commands. |

No outreach, listings, external accounts or archive deposit are authorized by
this document. Review any action separately; check previously sent correspondence
before any new individual outreach.

## Sustainable maintenance

- Weekly: allocate about an hour to issue and security triage and an hour to
  evidence-based source/DOI fixes. Aim for first substantive response within
  seven days, not a service-level guarantee. Maintain a small queue.
- Monthly: inspect existing scheduled monitoring reports (do not duplicate
  workflows), check drift, curate a review batch of unresolved evidence, take
  a versioned aggregate metrics snapshot. Transient network failure is not
  brokenness; keep unknowns explicit. Update changelogs and archive candidates.
- Quarterly: review outcomes, adjust targets, close duplicates with links
  and archive inactive proposals. Keep capabilities independently usable.
- Before release: review existing [release engineering safeguards](../release-engineering.md),
  exact commit, checksums, full CI/CodeQL/SDK and API/browser validation,
  metadata rights and citation files. Keep unresolved
  [DOI](../quality/metadata-backlog.md) and
  [scalability](../quality/scalability-backlog.md) backlogs visible.

## Launch checklist (approval required)

- [ ] Phase 10 PRs reviewed, checks green, merged and production verified.
- [ ] Check 1,400 record integrity against baseline; verify current manifest,
  sitemap, research examples, local-only audit and public citation files.
- [ ] Review release candidate hashes, exact source commit, clean install and
  package name; ensure separate approval before trusted publisher setup.
- [ ] Review metadata rights before any archival deposit.
- [ ] Review each outreach draft and destination; no mass invitations.
- [ ] Publish only explicitly approved items, verify actual publication and
  record links/dates. Measure adoption without claiming users not observed.
