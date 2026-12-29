# From dataset discovery to a local VisionAudit report

OpenDatasets and [VisionAudit](https://github.com/iBlueBird/VisionAudit) are independent
BlueBird projects. OpenDatasets indexes **metadata** and publisher links; a metadata
review is neither an audit of raw data nor a certification of fitness for research.
VisionAudit inspects a stable, local directory. Neither integration uploads files,
downloads datasets automatically, calls a remote audit service, nor requires VisionAudit
to browse the catalog or use API v1.

## 1. Discover and obtain an authorized local copy

1. Search the catalog's Computer Vision category or research collections. Read the
   dataset's official sources, license, version, access and privacy restrictions before
   acquiring it yourself. Record exactly which release/subset and extraction steps you use.
2. On a record with the vision modality, expand **Local dataset audit with VisionAudit
   (optional)**. It provides conditional format and task guidance and a local
   **Download audit descriptor (JSON)** button. Save `opendatasets-audit.json`.
3. VisionAudit needs ordinary files in a stable directory, not the catalog entry.
   Even datasets with vision modality may be video, containers, archives, point clouds,
   DICOM/NIfTI, specialized TIFF, or other unsupported files. Never infer that a listed
   file format or task guarantees compatibility. Only audit an appropriately authorized,
   locally prepared copy; document any conversion and avoid overwriting the originals.

VisionAudit 1.0.0's inspected scanner supports JPEG, PNG, BMP, TIFF, WebP and GIF
(case-insensitive) and verifies and decodes the first frame/page. It does not decode
video, archives or arbitrary formats. High-bit-depth, scientific and medical imaging
require domain-specific review. The default 64 MiB encoded file and 25 MP resource
limits are not strict memory ceilings; an inaccessible, unsupported, changed or
resource-limited file is not necessarily corrupt.

## 2. Install and audit

Use Python 3.11+ in a separate environment. Use the [VisionAudit repository](https://github.com/iBlueBird/VisionAudit)
and record the exact reviewed commit (no package publication is assumed). From an authorized
local checkout of VisionAudit:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
visionaudit --version
visionaudit scan --help
```

These are POSIX shell examples. Substitute quoted local directories; ensure the output
directory is **outside** the dataset tree and use a fresh report destination.

```bash
# Basic image integrity, then optional modules
visionaudit scan "./dataset" --report-dir "./integrity-output" --report-format json
visionaudit scan "./dataset" --quality --duplicates --leakage --statistics --report-dir "./audit-output" --report-format json
```

- Integrity: readable/unreadable/unsupported/skipped candidates and discovery issues.
- Quality: heuristic blur, grayscale brightness, contrast, resolution and optional aspect
  ratio. Warnings are not recommendations to remove files. Examine actual coverage.
- Duplicates: exact SHA-256 groups and heuristic perceptual matches, not semantic equivalence.
  Verify potential duplicates manually. Leakage requires duplicates enabled and known splits.
  Review the default split inference; use explicit `--train-prefix`, `--validation-prefix`,
  `--test-prefix` with `--no-auto-splits` only after confirming relative directory layout.
- Statistics: descriptive observed file and image properties; class/object statistics
  require compatible inspected annotations. Unknown/disabled/incomplete results remain unknown.

For local **object-detection bounding boxes only**, choose the actual format and confirm
paths relative to the dataset root. Examples for the layouts shown, not catalog-derived
assumptions:

```bash
# YOLO normalized bounding boxes: images/, labels/, optionally classes.txt
visionaudit scan "./dataset" --quality --duplicates --leakage --annotations yolo --image-dir images --label-dir labels --statistics --report-dir "./yolo-output" --report-format json
# COCO bounding boxes: images/, annotations.json
visionaudit scan "./dataset" --quality --duplicates --leakage --annotations coco --image-dir images --annotation-file annotations.json --statistics --report-dir "./coco-output" --report-format json
```

Do not treat segmentation masks, keypoints, classification folder labels, clinical
ground truth or semantic label accuracy as validated by the bounding-box checker.
For classification datasets with packaged/binary images (e.g., CIFAR-10's batch files),
a documented authorized image export is required first; the raw archive is not supported.
For object detection, a known YOLO/COCO local export can enable annotation validation;
do not automatically map a catalog task name to an annotation format.

See the project's [README](https://github.com/iBlueBird/VisionAudit) and
[report format documentation](https://github.com/iBlueBird/VisionAudit/blob/main/docs/reports-api.md)
for threshold options and limitations. A zero exit code means inspection ran, not
that a dataset passed quality checks. Evidence may be incomplete.

## 3. Associate report identity (optional; proposed reciprocal integration)

The descriptor uses [its own schema version 1.0](../schemas/visionaudit-descriptor.v1.schema.json),
not the dataset or API schema version. It contains exactly `schema_version`, `dataset_id`,
`dataset_slug`, `catalog_version` (the 64-character catalog/detail-generation version digest (separate from the catalog byte checksum)),
and `catalog_url` (the canonical public detail URL). It contains no report, raw metadata
record, local path or source credentials. The catalog version identifies metadata, not
the bytes or release of the dataset that you obtained. Do not reuse a descriptor after
switching catalog records; retain the versioned snapshot/manifest with the study.

The following **association commands are part of the proposed VisionAudit integration**,
not the existing 1.0.0 CLI. Use them only when the reviewed compatible implementation
is available in your local checkout and `visionaudit associate --help` confirms support.
No upgrade or publication is performed by OpenDatasets.

```bash
visionaudit associate --descriptor "./opendatasets-audit.json" --report "./audit-output/audit.json" --output "./audit-output/association.json"
visionaudit verify-association --descriptor "./opendatasets-audit.json" --report "./audit-output/audit.json" --association "./audit-output/association.json"
```

Keep the original full `audit.json` unchanged (the legacy `scan --json` stdout is not
the versioned report). The local association records report byte-integrity and
configuration digest with the public identity and tool/report version, without copying
the private per-file results or paths. Verification establishes consistency of the
supplied artifacts, **not** authenticity, dataset ownership, an independently verified
dataset identity or a quality pass. It does not automatically check a remote catalog.
A report produced without authorization must not be uploaded or shared; filenames,
relative paths, hashes and labels in original reports can reveal sensitive information.
Even sharing the descriptor/association is voluntary. Keep audit configuration, actual
source release, license/permission evidence, extraction procedure, tool commit,
coverage, and report/checksum separately in private research records.

## 4. Headless discovery through existing SDK/API v1

The SDK is optional and remains metadata-only. If using a reviewed local SDK checkout
(`python -m pip install ./sdk` from the OpenDatasets root), the existing read-only client
can select a dataset and pin its metadata manifest. Example (manual output path; no raw
downloads, no new SDK API):

```python
import json
from pathlib import Path
from bluebird_opendatasets import Client

client = Client()
record = client.get("cifar-10")
manifest = client.manifest()
assert "vision" in record["modalities"]
descriptor = {
    "schema_version": "1.0",
    "dataset_id": record["id"],
    "dataset_slug": record["slug"],
    "catalog_version": manifest["catalog_version"],
    "catalog_url": "https://ibluebird.github.io/OpenDatasets/dataset/" + record["slug"] + "/",
}
# Exclusive local write, only public identifiers; no upload.
with Path("opendatasets-audit.json").open("x", encoding="utf-8") as stream:
    json.dump(descriptor, stream, indent=2)
    stream.write("\n")
```

The SDK verifies manifest and detail integrity; use `offline=True` for an already cached
metadata snapshot. API v1 consumers may use its verified manifest and matching detail
artifact directly. See [the API contract](api.md) and [SDK/CLI guide](sdk-cli.md).
No endpoint, catalog record, API schema, SDK method, or search ranking changes are
required. The descriptor schema enforces field shapes; both implementations also check
that the canonical URL exactly matches the exported slug.

## 5. Troubleshooting and scope

- **No descriptor**: use a valid vision record in a versioned catalog; refresh a stale
  page. A non-vision record has no image audit guidance. An image-containing but
  undocumented modality is not automatically enabled.
- **Unable to associate**: check the installed VisionAudit revision; inspect `--help`;
  use full `audit.json`, not a partial/legacy JSON, and a fresh output file.
  If report bytes change, verification must fail. Do not edit an old report to
  make its checksum match.
- **No leakage or class results**: verify split and annotation layout and inspect coverage.
  Disabled/incomplete analysis is not evidence of absence of leakage or annotation errors.
- **Privacy**: no automatic dataset or result transmission; the browser generates the
  descriptor locally. Install dependencies only through your chosen local environment;
  scanning and association do not require internet. Never publish private data.

The integration validation uses generated synthetic image files and public metadata
descriptors for interoperability; it makes **no** claims about the quality of any of
the 1,400 catalog datasets. No new dataset records or raw datasets are redistributed.

## Reproduce the optional cross-repository integration test

Prepare a production static build using the [deployment guide](deployment.md), install the
local SDK into a separate environment and install the reviewed companion VisionAudit
checkout into its own environment. With development-only Playwright and Chromium:

```bash
python frontend/benchmarks/phase9-integration-smoke.py frontend/dist \
  --visionaudit /path/to/visionaudit-env/bin/visionaudit \
  --sdk-python /path/to/sdk-env/bin/python
```

This test creates its own temporary synthetic image directory, exercises the actual
browser download and installed SDK against a loopback API v1 server, runs both YOLO
and COCO scans, checks association and rejects changed report bytes. The CIFAR-10
catalog ID is used **only as a protocol test selector**; fixture images are entirely
synthetic and do not originate from CIFAR-10. No report is retained or represented
as a real dataset audit. The regular OpenDatasets CI does not install VisionAudit.
