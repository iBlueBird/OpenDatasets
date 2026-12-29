# Read-only production monitor

The monitor checks the deployed static GitHub Pages website and metadata API, independently of build-time validation. It performs only GET requests to the fixed OpenDatasets HTTPS origin; no credentials, external dataset URLs, raw data or provider access are required. No redirect is followed.

```bash
python scripts/monitor_production.py \
  --output-dir /tmp/opendatasets-health \
  --detail-sample 8 --max-runtime 300 \
  --summary-file /tmp/opendatasets-health-summary.md
```

Add `--expect-current` only after the deployment corresponding to the checked-out repository revision has succeeded. This requires an exact canonical metadata and sitemap match. Supply `--expected-version HASH` from the generated deployment manifest as well, when available. A stable but older manifest is explicitly inconclusive; rerun after a deployment grace period, then gate on a complete pass. On scheduled runs without that option, canonical-source drift is inconclusive, not evidence that a dataset has been altered or lost: the deployment may lag behind the checkout.

## Scope

- API manifest v1 schema and all four primary artifact byte counts and SHA-256 checksums.
- Full live catalog ID/slug uniqueness and count, all listing identities and paths, category counts and release consistency.
- Exact canonical source metadata comparison (including types and array order).
- Detail manifest consistency, and a reproducible rotating sample (default 8, maximum 20) of detail snapshot checksums, metadata, version and related records. Set `--seed` for a repeatable sample; by default the UTC date is the seed.
- Sitemap dataset URL inventory, duplicate/foreign URLs, and with `--expect-current` the complete generated indexable URL inventory. Canonical tag and robots meta checks for all static top-level/category/collection routes, sampled detail pages and a historical alias. A known nonexistent route must return HTTP 404 with the site's noindex page.
- Project-path robots.txt advertises the sitemap. This check does not imply that a project-level robots file controls origin-root robots policies.

The script verifies static route reachability and crawlable HTML; it does **not** execute JavaScript or validate search/filter/shortlist interactions, browser accessibility/performance, every detail endpoint, every dataset source or search-engine indexing. Those belong to separate browser/build and provider monitoring. Static API hashes establish internal consistency, not cryptographic publisher authentication; independent comparison to canonical source is the additional integrity evidence.

## Interpreting reports

Outputs: compact Markdown summary and `production-monitor.json` with per-check evidence, counts, catalog version, source/live dataset counts, sampled detail slugs, elapsed time, HTTP request count and downloaded bytes. A manifest reread detects a changing deployment and classifies possible CDN/deployment-race failures as inconclusive. Transport timeouts, rate limits, ambiguous network responses, mixed response statuses and runtime/size limits are not confirmed regressions. HTTP status mismatches are tried twice total; repeated deterministic mismatches are failures. Remote integrity/format failures also receive one content recheck before classification. At most four requests are active concurrently. HTTPS redirects are not followed, including redirects to external targets. Each request has a bounded timeout and response-size budget; the overall monitor has a time budget and finite request count. Failed steps can prevent downstream checks from running; neither a skipped dependent check nor a partial scan is interpreted as a pass.

Exit 0 means all checks passed **or** only inconclusive checks occurred; inspect the report's explicit overall status to distinguish them. Exit 1 means at least one confirmed regression. This avoids treating intermittent provider/network errors as alerts. No issues are created, modified or posted by the script itself. For persistent failures, investigate the affected endpoint and compare the deployed revision, manifest and canonical source, then rerun the monitor after the deployment is stable. No dataset metadata is modified by this monitor.

## CI and scheduling integration

The existing Repository Health workflow runs a bounded default-branch-only
monitoring job on its existing daily schedule or manual dispatch. It restores
a dedicated versioned quality-state cache (no write access to Git branches,
no PR cache reuse), rotates up to 25 DOI targets, inspects production, and
retains JSON/Markdown reports and state for 14 days (10 MiB combined budget).
Cache eviction triggers a fresh read-only scan rather than marking missing
observations as invalid. No new issue or email is generated for transient or
inconclusive probes; scheduled confirmed production failures fail the job.

After publishing Pages, a separate read-only CI job receives the catalog
version from the **validated build**, checks the deployed version, primary
API descriptors and canonical inventory, routes and a rotating eight-record
sample, and retries once after 30 seconds if the first result is not a
confirmed pass. Both reports remain available as 7-day artifacts. An
inconclusive second attempt fails confirmation, but does not claim a broken
source. This checks deployed metadata and route consistency, not a cryptographic
identity of frontend HTML or every individual live dataset detail; the Pages
deployment job supplies the separate build/deployment association.

Before Pages upload, CI runs the existing functional and research Playwright
suites against the exact local build, augmented with eight checks of keyboard
skip navigation, responsive menu focus, route focus and polite search status.
No browser runtime dependency is added to the site or SDK. Browser testing
does not certify all accessibility requirements or every user agent.

`scripts/check_frontend_budget.py` guards eagerly loaded JS and CSS from the
generated home page (deduplicating preload references, excluding lazy chunks).
Phase 7 baseline: 336,002 raw / 103,254 gzip JS bytes, 88,695 raw / 13,562 gzip
CSS bytes. Guardrails: JS 420 KiB raw / 130 KiB gzip, CSS 120 KiB raw / 24 KiB
gzip. These are deterministic transfer-size regression guards, not latency
SLAs. Existing browser checks separately enforce no full-catalog fetch on
home/detail. Larger-catalog timing/heap studies belong to the separate
scalability PR.

### Phase 8 live confirmation (2026-12-29)

On deployed Phase 7 commit `41cfccf`, the final production monitor reported
56 PASS, zero FAIL or inconclusive in 52.047 seconds, 49 HTTP requests and
5,701,571 received bytes. It checked 1,400 exact canonical records, 1,421
sitemap URLs, and eight sampled dataset detail artifacts/routes. An
earlier run encountered a truncated catalog response; bounded transport
classification/retry was added and the final monitor succeeded. Independent
production SDK and six CLI families passed; all 1,400 listing descriptors
matched the exact built snapshots plus nine individual live detail samples.
Browser verification on the deployed site confirmed search, local shortlist
create/add/delete, and eight research collections. Live download completion
was not confirmed after a browser input timeout; local production browser
suites verified exact JSON/CSV/BibTeX exports at desktop and mobile.

Local Chromium suite: 38 functional/accessibility + 13 research scenarios
passed, including responsive layout, keyboard focus and export checks.
The scheduled jobs and post-deploy job cannot execute from an unmerged PR;
their CLI entrypoints, runner-shell behavior and tests are exercised before
approval. Recheck default-branch schedule result and post-deploy reports
after a future approved merge.

Remote XML is parsed using the explicitly pinned `defusedxml` security
dependency, with DTDs, entities, and external references forbidden regardless
of document encoding. A UTF-16 DTD regression test covers bypasses of a
byte-string-only declaration check. This dependency is used by tooling, not
by the public SDK or frontend.
