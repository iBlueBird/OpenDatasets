# Phase 9 integration audit and validation

## Existing contracts reviewed

- OpenDatasets main `7fa173d93d07b2139190c0382c8bd895390eb4e7`: static Vite/React
  detail route and version-checked detail snapshots (`catalogService.ts`), canonical
  record schema (`schemas/dataset.v1.schema.json`), API v1 generated manifest/list/detail
  descriptors, independent lightweight SDK and CLI, static SEO/deep-link preparation.
  Metadata-only source records contain no actual audit evidence. 549 of 1,400 records
  list vision among modalities; this includes video, documents, medical containers,
  archives, multimodal and other formats. Modality alone is not proof of scan support.
- VisionAudit main `12b9b58cc36ef4313fd1c7214123db90132365da`: local Python CLI
  `scan`, opt-in quality/duplicates/leakage/bounding-box annotation/statistics, full
  versioned `audit.json` via `--report-dir ... --report-format json`, legacy raw JSON via
  `--json`, CSV/HTML output, local authenticated dashboard/API. Scans inspect stable
  ordinary image directories; the full JSON retains configuration, descriptive evidence,
  coverage and tool version. No raw data needs to enter the website.

## Decision / integration boundary

Use a five-field public descriptor as the only contract (separate schema, version 1.0).
Validated canonical identity, slug, exact canonical URL and catalog/detail-generation
version are exported by explicit user action. No metadata mutation, server, network
request on export, dataset download code, dependency or upload input is introduced.
A conditional collapsed detail section uses existing design tokens; About and repository
documentation link the two products. Dataset-specific examples are never generated from
untrusted metadata or assumed to be valid layouts. The companion VisionAudit change
associates a bounded full JSON report and descriptor **offline**; it does not alter
the report format or require OpenDatasets at scan time.

The descriptor's catalog version is not a dataset release checksum. The sidecar's
report digest is byte-integrity, not a signature or proof the audit was performed on
those data. The report retains the actual configuration; only its canonical digest,
coverage and version are carried in the association. Raw audit outputs may contain
sensitive local filenames and labels. Treat the original report as private.

## Local validation observed

- All 1,400 source records preserved byte-for-byte; all 1,400 detail snapshots,
  generated API v1 artifacts and sitemap identical to the Phase 8 production build.
  Catalog SHA-256 `78f49c23a66dc99e20ec219c3cd1d443e8a2d2511801043173e6b23e30a2e7de`;
  catalog version `9d549f0cc9d5db168265b4360874b667af67c21a27ee7f8152306e36d8efcd30`.
  7 categories, 8 collections, 1,421 sitemap URLs retained. Search/recommendation
  algorithms and SDK source unchanged.
- New descriptor schema tests validate every vision record, disallow additional
  local-path fields and reject malformed/foreign-origin values. Frontend regression
  tests verify identity and version, unsafe slugs/IDs, display eligibility and export.
- Actual end-to-end cross-project smoke: browser download from static build with
  external network blocked, matching installed SDK descriptor through the local API v1,
  synthetic YOLO and COCO scans (2 readable images, 1 exact duplicate group and 1
  cross-split finding, 2 valid boxes, all six modules complete), associated report SHA-256,
  configuration digest, private sidecar, verification and tamper rejection. Four interop
  scenarios passed. These are synthetic fixtures, not an audit of the referenced public
  dataset.
- Phase 8 eager guard baseline: 336,002 raw / 103,254 gzip JS and 88,695 raw / 13,562
  gzip CSS. Phase 9 initial build: 336,010 / 103,258 and 88,811 / 13,582; lazy detail
  chunk 60,660 / 13,728 to 66,097 / 15,338 bytes. Small additional transfer is isolated
  on the detail route; no full catalog download or search-index change. Recheck final
  production build against the existing explicit payload budgets.

## Limitations

The new UI is tested on a locally served production build and PR CI, not deployed
to GitHub Pages before merge approval. No actual raw catalog dataset was downloaded
or audited. Only actual supported standalone images and YOLO/COCO bounding-box
structures are covered; semantic/clinical/label correctness, licensing and provenance
of obtained files remain the researcher's responsibility. Report verification requires
the independently retained descriptor and full audit JSON. The scalability/DOI backlogs
remain unchanged. Neither project publishes any package or public release as part of
this phase.
