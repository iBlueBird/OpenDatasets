# Python SDK and command-line client

The **BlueBird OpenDatasets** SDK is a lightweight, read-only metadata client.
It uses the [versioned static API](api.md), performs discovery and filtering
locally, and never downloads the underlying datasets. It has no third-party
runtime dependencies. Python 3.11 and newer are required; the Phase 6 test
matrix targets Python 3.11–3.14.

## Installation (release candidate)

The initial distribution is named `bluebird-opendatasets` and the Python import
is `bluebird_opendatasets`. It is distinct from the unrelated
`opendatasets` package on PyPI. **This project has not been published to PyPI.**
Install from an approved source checkout or a locally built wheel:

```bash
git clone https://github.com/iBlueBird/OpenDatasets.git
cd OpenDatasets
python -m venv .venv
source .venv/bin/activate             # Linux/macOS
# Windows PowerShell: .venv\Scripts\Activate.ps1
python -m pip install ./sdk
```

Or build locally (the `build` package is a development tool, not an SDK
runtime dependency):

```bash
python -m pip install build
python -m build ./sdk
python -m pip install sdk/dist/bluebird_opendatasets-0.1.0-py3-none-any.whl
```

These instructions assume the source checkout contains Phase 6. The default
live API URL will work only once the corresponding static Pages deployment
has completed. Before deployment, use a local build and a loopback HTTP server
as shown below.

## Quick start

```python
from bluebird_opendatasets import Client

client = Client(timeout=10, retries=2)
manifest = client.manifest()
print(manifest["catalog_version"], manifest["dataset_count"])

record = client.get("cifar-10")
print(record["name"])
print(record["homepage_url"])  # Publisher's page; not a BlueBird download URL
print(record["license"])
print(record["verification"])

for item in client.search("image classification", modality="vision", limit=5):
    print(item["id"], item["name"])
```

`Client.search()` supports an optional text query and keyword filters:
`modality`, `task`, `license`, `language`, `year`, `format`,
`geography`, `category`, `verified_only` and `limit`.
Multiple filters are combined. Values refer to recorded metadata: for example
`modality="vision"`, `language="bn"`, `category="computer-vision"`.
Use `client.stats()` to explore available counts and `client.categories()`
for category definitions. Missing metadata is not a positive match. SDK search
is a local metadata search, not a remote search endpoint and not a promise
of identical ranking to the website's optimized search engine.

Other methods:

| Method | Purpose |
| --- | --- |
| `manifest()` | Pinned compatible API manifest, artifact hashes, catalog version |
| `refresh()` | Reset in-memory metadata and read the manifest again |
| `listing()` | Lightweight dataset IDs, slugs, categories and artifact descriptors |
| `catalog()` | Complete authoritative metadata records for discovery or offline work |
| `get(identifier)` | Complete dataset metadata for an exact ID or canonical slug |
| `categories()` | Research category descriptions and counts |
| `release()` | Current static catalog version, API/schema version and catalog checksum |
| `stats()` | Local catalog totals and counts by recorded attributes |
| `cache_info()` | Cached files, bytes, manifest availability and cache path |
| `clear_cache()` | Clear client-managed cached metadata for this site |

## Research workflow: document dataset selection

Record the catalog version alongside the selected metadata. Catalog versions
are snapshots identified by a content hash, not guaranteed historical
endpoints. Store the actual metadata you used alongside experiment notes so
a future rebuild cannot silently change your selection.

```python
import json
from pathlib import Path

from bluebird_opendatasets import Client, export_json, export_csv

client = Client()
records = client.search(
    "image classification",
    modality="vision",
    license="verified_open",
    verified_only=True,
    limit=20,
)
release = client.release()
Path("metadata-selection.json").write_text(export_json(records), encoding="utf-8")
Path("metadata-selection.csv").write_text(export_csv(records), encoding="utf-8")
Path("metadata-release.json").write_text(
    json.dumps(release, indent=2), encoding="utf-8"
)
for record in records:
    print(record["name"], record["homepage_url"], record["license"]["status"])
```

The CSV export is for catalog inspection and analysis; nested metadata is
represented in textual form. Spreadsheet formula-like values are escaped
for safety. JSON preserves the complete metadata objects, making it better
for archival/reproducibility use.

Citation export uses the available supplied metadata. BibTeX export does not
invent references when an entry lacks supplied BibTeX; missing citations
raise a clear error. JSON citation export provides recorded citation metadata
rather than pretending to furnish a complete formatted bibliography.

```python
from bluebird_opendatasets import CitationUnavailableError, export_citations

record = client.get("cifar-10")
try:
    bib = export_citations([record], format="bibtex")
    print(bib)
except CitationUnavailableError:
    print("Review the original publisher/paper references before citing.")
```

## Network, integrity and offline use

An online client fetches and pins a small manifest, then loads the required static artifacts. Call `refresh()` or construct a new online client to check for a new version.
It uses bounded timeouts/retries, checks each referenced artifact's byte count
and SHA-256 hash, and rejects incompatible/malformed API metadata.
HTTP gzip compression is requested when available to reduce download time on slower links.
Both the compressed transfer and the decoded artifact are size-bounded, and byte counts
and checksums are verified against the decoded metadata. The per-attempt timeout and
retry limits are unchanged. An identity-only server or an especially slow link may
still require an explicitly longer `--timeout` (up to 120 seconds).
The checks detect inconsistent responses and cache corruption; a checksum
is **not** proof that a publisher's claims are correct or that a dataset is
safe or permitted for a particular use.

The local cache stores metadata only. Use an explicit cache directory to
keep an experiment separate; the CLI's `cache info` command shows its
resolved path. In offline mode no network requests are performed. Prime the
metadata you need while online, and then reuse the same cache directory and
base URL:

```python
from pathlib import Path
from bluebird_opendatasets import Client, OfflineError, IntegrityError

cache = Path(".metadata-cache")
online = Client(cache_dir=cache)
online.catalog()          # Prime complete metadata for local discovery
online.listing()          # Prime the lightweight listing for category filtering
online.get("cifar-10")     # Resolve from the cached catalog
online.categories()       # Prime this endpoint if needed
online.release()

offline = Client(cache_dir=cache, offline=True)
try:
    print(offline.get("cifar-10")["name"])
    print(len(offline.search("image", modality="vision")))
except (OfflineError, IntegrityError) as exc:
    print(f"Cache cannot satisfy the request: {exc}")
```

For a detail-only cache, call `get()` on a fresh online client to load the listing and individual snapshot. Dataset-category filters need a cached listing; statistics need cached catalog and categories.

If a necessary artifact is unavailable or invalid offline, the request fails
rather than silently using unverified metadata. Reconnect and repopulate the
cache; inspect `cache_info()` and clear it when appropriate. The API is
read-only: the client does not send dataset submissions or credentials.

## Command-line examples

After installation the entry point is `bluebird-opendatasets`; alternatively
run `python -m bluebird_opendatasets`. Global connection/cache options
(`--base-url`, `--cache-dir`, `--offline`, `--timeout` and `--retries`)
go **before** the subcommand. Timeout is bounded to (0, 120] seconds; retries count additional attempts (0–5).

```bash
bluebird-opendatasets --help
bluebird-opendatasets --version
bluebird-opendatasets search "medical imaging" --modality vision --limit 10
bluebird-opendatasets search --category computer-vision --verified-only
bluebird-opendatasets search --language bn --limit 5
bluebird-opendatasets info cifar-10
bluebird-opendatasets stats
bluebird-opendatasets export --query "image classification" --format json -o results.json
bluebird-opendatasets export --modality vision --limit 50 --format csv -o results.csv
bluebird-opendatasets cite cifar-10 --format bibtex
bluebird-opendatasets cite cifar-10 --format json -o citation.json

# Read cached records without internet access
bluebird-opendatasets --cache-dir .metadata-cache --offline search "image"
bluebird-opendatasets --cache-dir .metadata-cache cache info
bluebird-opendatasets --cache-dir .metadata-cache cache clear --yes
```

- `search`, `info`, `stats`, and `cache` emit JSON to stdout.
- `export` and `cite` emit the selected format to stdout by default.
  Use `-o/--output` to create a **new file**; existing files and symlinks
  are refused. For shell redirection, normal shell overwrite rules still apply.
- Search/export options: `--modality`, `--task`, `--license`,
  `--language`, `--year`, `--category`, `--file-format`,
  `--geography`, `--verified-only`, `--limit`. Run
  `bluebird-opendatasets search --help` or `export --help` for exact syntax.
- Operational errors are written to stderr; exit status is 0 on success,
  1 for network/integrity/cache/not-found/export errors, and 2 for invalid
  arguments. `cache clear` requires explicit `--yes`.
- When no matches are found, search and JSON export return an empty list
  successfully. A missing exact dataset identifier is an error. An absent
  supplied citation may result in an error; review source references.

### Local development endpoint

From the repository root, first run the existing frontend generation/build
and static API generation steps documented in [deployment.md](deployment.md).
Serve the resulting `frontend/dist` directory on loopback:

```bash
python -m http.server 8765 --bind 127.0.0.1 --directory frontend/dist
```

In another terminal:

```bash
bluebird-opendatasets --base-url http://127.0.0.1:8765/ stats
bluebird-opendatasets --base-url http://127.0.0.1:8765/ info cifar-10
```

This is for local API development and tests, not a dynamic production service.
GitHub Pages hosts static JSON artifacts; remote search, filtering, paging,
and server-side data downloads are not API features.

## Licensing, attribution and limitations

BlueBird OpenDatasets provides metadata, references and links to original
publishers. The SDK's code license does not grant rights to use underlying
datasets. Review each publisher's terms, citation instructions, access
conditions and applicable privacy/ethics requirements before downloading or
using raw data. In particular, public accessibility is not evidence of
commercial permission. Verification labels describe the metadata review
scope, not independent validation of samples, annotations, medical/clinical
claims, or fairness. URLs can change; refer to the original sources.

For academic work, cite the original dataset creators and paper or repository
as requested by the publisher. Attribute OpenDatasets when relying on its
catalog; record the catalog's content version, retrieval date (your actual
date), metadata selection and filters. Do not treat the catalog's reported
sample counts as a substitute for validating the acquired data.

For candidate build validation and the separately approved PyPI Trusted Publishing procedure, see [Release engineering](release-engineering.md).
