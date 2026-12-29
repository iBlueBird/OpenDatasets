# Phase 5 actual browser benchmark results

See [methodology and reproduction](phase5-baseline-method.md), [Phase 4 raw samples](phase5-baseline-browser.json), [Phase 5 raw samples](phase5-baseline-candidate-browser.json).

Chromium 158.0.8127.0, Python 3.12.16, 9 visible CPUs on the shared Linux benchmark host.
All 15 Phase 4 and 12 Phase 5 cold/warm navigation pairs passed readiness and no page errors; 54 real navigations total. Baseline desktop is the median of two samples; all other baseline and candidate observations are single samples. The raw JSON contains each sample, FCP, observed LCP, resource transfers, JS heap, long tasks and input-to-painted search result.

Catalog SHA-256 remains `3d6c3fa237b3036a47223da09a9ec2f9611913f34f47378e79a2bbfa68021162`. Benchmarked production candidate entry asset `index-DKLHI2UZ.js` (SHA-256 `f7d6f06807103e5735310fe765ed2b1a2c8c3af53a001a2bfaa13a22d5b215b7`); trailing blank-line cleanup in two extracted utility modules after this build did not change logic, although deterministic build version/hash names may change. Remote CI verifies the final source.

## Payload and request tradeoffs

| Cold direct route | Transfer bytes before → after | Requested JS raw bytes before → after | Metadata raw bytes before → after | Requests before → after |
| --- | ---: | ---: | ---: | ---: |
| home | 152,572 → 117,442 | 515,132 → 328,740 | 28 → 28 | 4 → 4 |
| detail | 1,076,395 → 141,179 | 515,132 → 388,321 | 4,574,024 → 14,741 | 4 → 16 |
| search | 1,114,994 → 1,099,313 | 515,132 → 382,933 | 4,574,024 → 4,574,024 | 4 → 12 |

Home cold bytes drop **23.0%**; CIFAR-10 detail drops **86.9%** (one 14,741-byte raw/4,408-byte gzip snapshot including related records; no full catalog). Search drops only **1.4%** because it still uses the full 4,574,024-byte raw/923,537-byte gzip catalog, deliberately unchanged. Home initial JavaScript falls **36.2%** raw (515,132 → 328,740 bytes) or **25.8%** gzip6 (136,308 → 101,167 bytes).

The entire emitted JS sum is 515,132 → 527,353 raw bytes (+2.4%), or 136,308 → 153,194 gzip6 bytes (+12.4%) if every independent chunk is downloaded. Splitting limits per-route cost, not total shipped source; more individual requests are a tradeoff. The largest JS asset drops from 515,132 to 328,740 bytes, removing the Vite >500 kB advisory without changing the limit. Home CSS stays almost unchanged (~88.5 KB raw).

## Browser app-ready, memory, and long tasks

Seconds (app-ready after actual interactive marker and two animation frames), MB (decimal unforced CDP heap), ms (long task totals before interaction).

| Profile / route | Cold ready (s) | Warm ready (s) | Cold JS heap (MB) | Cold long tasks (ms) |
| --- | ---: | ---: | ---: | ---: |
| desktop/home | 2.33 → 1.39 | 1.59 → 1.07 | 4.90 → 4.74 | 441 → 789 |
| desktop/detail | 6.30 → 2.56 | 3.12 → 0.64 | 9.36 → 4.81 | 5316 → 1878 |
| desktop/search | 9.59 → 1.34 | 4.93 → 2.60 | 21.82 → 25.98 | 8243 → 999 |
| tablet/home | 0.39 → 3.75 | 0.34 → 0.30 | 4.90 → 4.42 | 75 → 2492 |
| tablet/detail | 6.25 → 8.19 | 3.55 → 0.97 | 9.92 → 4.74 | 5542 → 4835 |
| tablet/search | 18.61 → 5.02 | 9.40 → 3.92 | 21.12 → 18.64 | 15005 → 4365 |
| mobile/home | 2.18 → 3.38 | 2.09 → 1.57 | 4.87 → 4.39 | 1401 → 806 |
| mobile/detail | 6.73 → 3.23 | 1.41 → 2.08 | 9.35 → 4.81 | 5009 → 2426 |
| mobile/search | 8.27 → 9.60 | 3.29 → 5.69 | 21.05 → 18.82 | 4999 → 7330 |
| mobile-throttled/home | 8.55 → 5.97 | 10.11 → 2.67 | 4.52 → 4.42 | 6293 → 2786 |
| mobile-throttled/detail | 14.76 → 14.02 | 9.01 → 3.47 | 9.42 → 4.40 | 8433 → 6840 |
| mobile-throttled/search | 19.59 → 17.87 | 6.83 → 12.82 | 21.10 → 24.88 | 12617 → 11706 |

Warm interaction below is a typo search *on the already-loaded app* (input to CIFAR-10 card and two animation frames), not full browser reload.

| Profile | In-session warm search paint ms, after cold search navigation | In-session warm search paint ms, after warm search navigation |
| --- | ---: | ---: |
| desktop | 1070 → 262 | 523 → 965 |
| tablet | 1391 → 720 | 198 → 589 |
| mobile | 708 → 432 | 120 → 478 |
| mobile-throttled | 1012 → 1458 | 354 → 1296 |

## Interpretation / limits

These actual timings are mixed, not uniformly faster. Tablet home/detail and unthrottled mobile home/search cold observations regressed; throttled warm search reload also regressed. Runtime heap snapshots fluctuate and can include GC remnants; search does not uniformly reduce unforced browser heap. Concurrency on this shared host meant widely variable CPU scheduling even for local cached small resources. No statistical or real-user Core Web Vitals claim follows. Deterministic payload reductions and the engine's separately measured retained-index memory/exact relevance are stronger evidence than single browser wall-time samples.

At larger synthetic scales, use the separate reproducible [engine benchmark](phase5-index.md). The optional browser fixture for 7k/10k/25k is implemented; a 7k attempt was voluntarily stopped before collecting a result to prioritize the complete before/after real browser profiles amid concurrent load. No synthetic browser timings are asserted. No synthetic datasets were persisted or published.
