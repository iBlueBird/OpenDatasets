# Browser performance comparison methodology (Phase 4 → Phase 5)

The browser benchmark is an offline measurement of the actual production app, not
a web-traffic simulation of the live GitHub Pages CDN. The baseline is merged
Phase 4 commit `c692782753d772d367fbc1e2dbeded5ce63a7755`; its tested dist was
retained in a separate checkout and source tree equality was confirmed. The
candidate must be built with the same production base, and measured using the
same harness.

## Reproduce

In a clean checkout of each revision, install the regular repository build
dependencies and run the standard strict production build, including canonical and
legacy static route preparation:

```sh
(cd frontend && DEPLOY_BASE=/OpenDatasets/ npm run build)
python scripts/prepare_pages.py
python scripts/verify_production_catalog.py
```

Use Python Playwright (already available in the benchmark environment, **not**
a project runtime dependency) and an installed Chromium browser. The harness is
read-only with respect to both dist trees, serving only the specified directory:

```sh
python frontend/benchmarks/phase5-browser.py \
  --dist /path/to/phase4/frontend/dist --chromium /path/to/chromium \
  --output /tmp/phase4-browser.json --profiles desktop --repetitions 2
python frontend/benchmarks/phase5-browser.py \
  --dist /path/to/phase4/frontend/dist --chromium /path/to/chromium \
  --output /tmp/phase4-browser.json --repetitions 1 --resume

# Repeat the same commands against Phase 5's production dist and a new output.
```

Profile viewport widths/heights: desktop 1366×900, tablet 768×1024, mobile
390×844, and mobile with 150 ms network latency, 200,000 B/s down
(1.6 Mbit/s), 93,750 B/s up, and 4× CPU slowdown via Chrome DevTools Protocol.
Two desktop baseline samples and one sample per other baseline profile; one
per candidate profile were obtained in this diagnostic run owing to shared-host
contention and runtime. The commands above support repeating more samples. A fresh browser
context (cold HTTP cache) per route/sample is followed by a same-context
navigation via about:blank to the same URL (warm HTTP cache). It is not a claim
that the whole Chromium process is cold or that warm navigation preserves a
React heap. The app's in-session search interaction is measured separately.

The loopback server models gzip level 6 for HTML/JS/CSS/JSON/SVG/XML and
10-minute cache lifetimes for non-HTML files; HTML is always re-requested.
These are fixed benchmark conditions over local HTTP/1.1, not measured GitHub Pages
cache, CDN latency, HTTP/2/3 multiplexing or encoding headers. A response cached by Chromium may show encoded/decoded bytes but zero
transferred bytes. Resource Timing transfer sizes include modeled HTTP response
headers and omit unrelated/non-same-origin entries. This is why transfer totals
can differ slightly from the standalone gzip asset sizes. A fresh browser context
avoids cached vendor chunks influencing another cold route. Candidate route-based
chunks are included only when actually requested.

App-ready latency uses a browser-side MutationObserver to detect **the actual
interactive app's** visible count + search box on home, citation controls +
related datasets on CIFAR-10, and ImageNet result for the typo query `imagnet`.
It records after two animation frame callbacks and checks that the marker is
visible. Search input-to-painted-result starts from the browser input event for
`cifaar10`, stops after the CIFAR-10 card appears + two animation frames. FCP
and observed LCP come from browser PerformanceObserver/Performance Timing APIs;
because static crawlable HTML is initially present, early FCP or LCP does not by
itself prove React data readiness. Long tasks are recorded from the browser
observer up to the app-ready checkpoint plus a short settle window; they
exclude the subsequent warm interaction. CDP heap is unforced JS heap size,
not RSS or total GPU/process memory, and can vary by garbage collection and
navigation history. CDP cumulative task duration is raw diagnostic evidence,
not a per-navigation latency metric.

Browser metrics are observational on a shared cloud computer with concurrent
development/build/benchmark activity; no stable device, CDN, or field Core Web
Vitals comparison is claimed. Transfer byte counts and functional checks are
much more stable than wall-time values here. Single samples characterize the
test run, not a statistical performance guarantee.

## Synthetic scalability simulation

The same harness optionally supports `--synthetic-count 7000|10000|25000`
with `--routes search`. It creates the specified number of records in memory,
preserving the originals first and repeating metadata with unique id/slug
suffixes for additional records; it overrides only the HTTP response for
`data/catalog.json`. It never modifies canonical source metadata or publishes
synthetic records. Search result readiness and warm typo interaction are the
same as in the real-catalog benchmark. A 7,000-record browser attempt was voluntarily
stopped before obtaining a sample because concurrent build/index jobs saturated the
shared host. No synthetic browser timing is claimed for this run. The static SEO page is unchanged, so
this option measures client-catalog scaling, not build time or SEO scaling.
Repeated metadata does not model natural vocabulary growth of independent
datasets. See the separate four-scale engine benchmark for cold/warm index,
memory and payload comparisons, as well as fixed judged relevance regression.
