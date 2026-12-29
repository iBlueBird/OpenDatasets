# OpenDatasets static metadata API — v1

OpenDatasets publishes research dataset **metadata** on GitHub Pages. The API
uses deterministic JSON files generated from the same validated canonical
records and detail snapshots used by the website. It does not host, proxy, or
redistribute raw datasets.

The API will be available after Phase 6 is approved and deployed. The production
base URL is https://ibluebird.github.io/OpenDatasets/ (include the trailing
slash). For a local prepared build, use the equivalent base URL of its static
server.

## Endpoint reference

| GET path (relative to base) | Format | Purpose |
| --- | --- | --- |
| `api/v1/manifest.json` | object | Start here: API/schema versions, catalog fingerprint, record count, checksums and resource paths. |
| `api/v1/datasets.json` | array | Lightweight canonical dataset identity/category listing and link to each existing detail snapshot. |
| `api/v1/categories.json` | array | Category registry, descriptions and overlapping counts derived using the website's category rules. |
| `api/v1/release.json` | object | Deterministic current-release information. |
| `data/catalog.json` | array | Complete canonical dataset metadata (reused, not copied); path and checksum in the manifest. |
| `data/datasets/<slug>.json` | object | Existing detail snapshot, with version, full canonical dataset metadata, and related records; use the listing's path and checksum. |

All paths are relative to the **site base**, not to the manifest directory.
For example, resolve `data/catalog.json` against
`https://ibluebird.github.io/OpenDatasets/`, not against
`https://ibluebird.github.io/OpenDatasets/api/v1/`. API v1 deliberately points
to these already-existing stable metadata files instead of duplicating the
entire catalog or every dataset at new paths. A category or slug in an HTML
route is not an API endpoint.

Only static HTTP GET is required. GitHub Pages may also support HEAD. There are
no API keys, write methods, server-side search, server-side filters,
pagination, sort parameters, dynamic query responses, or dataset downloads
through the API. Query strings do not filter JSON. Implement discovery,
metadata filtering and exports in the client (e.g. the Python SDK). The
lightweight listing is sufficient for identity lookup; text search over
descriptions/tasks usually requires loading the full catalog.

## Manifest

The JSON [manifest schema and listing/category/release definitions](../schemas/metadata-api.v1.schema.json)
specify the required v1 response fields. Field definitions:

| Field | Type / meaning |
| --- | --- |
| `api_version` | String, currently `"1.0"` (API contract). |
| `schema_version` | String, currently `"1.0.0"` (canonical dataset metadata schema). |
| `catalog_version` | 64-character lowercase SHA-256 content/build fingerprint, equal to the existing detail snapshot version. |
| `dataset_count` | Integer, count of distinct canonical records. |
| `catalog`, `datasets`, `categories`, `release` | Descriptor objects with exact relative `path`, lowercase SHA-256 `sha256`, and raw UTF-8 file length `bytes`. |

Checksums cover the exact bytes of the published JSON files including their
final newline. Compare after HTTP transport decompression and **before**
parsing, not after pretty-printing or re-encoding JSON. The release version is
content-derived from the existing snapshot generator, catalog and ranking
sources; it is not a calendar date or a monotonically increasing release
counter. The manifest/descriptor digests aid integrity and cache consistency,
not detached cryptographic provenance: rely on HTTPS to the trusted site.

These fields describe the current deployed snapshot, not an archive of every
past catalog. URLs are stable and may serve a new catalog after the next
deployment. Independently fetch/validate the manifest, then use the descriptors.
Reject incorrect checksums, sizes, version mismatches, unexpected paths or
duplicate identities; on an inconsistent Pages/CDN response, refresh the
manifest and retry in a **bounded** manner, or report an integrity error.
Cache content under the manifest's version/digests; never mix records from
different releases. Do not follow arbitrary absolute URLs or traversal paths
from a descriptor.

## Listing, individual dataset and categories

The listing is sorted by dataset `id`. Each entry contains:

- `id` — canonical machine identifier.
- `slug` — canonical kebab-case detail slug.
- `categories` — zero or more overlapping category IDs.
- `path`, `sha256`, `bytes` — descriptor of the existing detail snapshot.

An entry's path has exactly the form `data/datasets/<slug>.json`. Match exact
IDs or slugs. Historical **website** aliases are not API listing entries;
resolve the canonical identity rather than guessing a historical filename.
Fetch just the matched snapshot for a single dataset. The snapshot is an object
`{"version": "...", "dataset": {...}, "related": [...]}`: the `dataset` and
up-to-four `related` values are complete records conforming to the
[dataset metadata schema](../schemas/dataset.v1.schema.json). Check that
`version` equals `manifest.catalog_version` and the returned identity matches
the requested listing entry. The full catalog is an array of those canonical
records and is not wrapped in an API envelope.

Category entries contain `id`, `name`, `description` and `dataset_count`.
The counts describe the current catalog rather than subsets of a search
result. A dataset may match several categories or none; do not sum the counts
to obtain a total. Metadata descriptions and category assignments are not
claims that the project owns a dataset or has independently validated its
scientific contents.

Release information contains `api_version`, `schema_version`,
`catalog_version`, `catalog_sha256`, and `dataset_count`. The catalog hash
and version/count must agree with the manifest.

## Examples

Once deployed, retrieve the current manifest and the CIFAR-10 detail snapshot:

```sh
BASE=https://ibluebird.github.io/OpenDatasets
curl --fail --show-error --silent "$BASE/api/v1/manifest.json"
curl --fail --show-error --silent "$BASE/api/v1/datasets.json"
curl --fail --show-error --silent "$BASE/data/datasets/cifar-10.json"
curl --fail --show-error --silent "$BASE/api/v1/categories.json"
curl --fail --show-error --silent "$BASE/api/v1/release.json"
```

For reproducible local processing, verify the catalog bytes before using the
JSON:

```python
import hashlib
import json
from urllib.request import urlopen

base = "https://ibluebird.github.io/OpenDatasets/"
with urlopen(base + "api/v1/manifest.json", timeout=20) as response:
    manifest = json.load(response)
descriptor = manifest["catalog"]
# v1 recognizes only this expected same-site path.
if descriptor["path"] != "data/catalog.json":
    raise ValueError("Unexpected catalog path")
with urlopen(base + descriptor["path"], timeout=20) as response:
    payload = response.read()
if len(payload) != descriptor["bytes"] or hashlib.sha256(payload).hexdigest() != descriptor["sha256"]:
    raise ValueError("Catalog integrity check failed; refresh the manifest")
catalog = json.loads(payload)
if len(catalog) != manifest["dataset_count"]:
    raise ValueError("Catalog count mismatch")
vision = [
    record for record in catalog
    if "vision" in record.get("modalities", [])
]
print(f"{len(vision)} vision records in this catalog snapshot")
```

This minimal example illustrates the contract, not a complete production
client. The SDK provides reusable validation, bounded retries, caching and
offline workflows.

## Compatibility and errors

API paths are major-versioned under `api/v1/`. Incompatible response contracts
require a new major-versioned namespace and corresponding SDK release. The
current contract specifies API 1.0 and metadata schema 1.0.0; additive future
fields must be documented, with existing fields retaining their meaning.
A client should reject an unsupported major/schema version rather than
interpret incompatible data. The manifest identifies the canonical data schema
by its version; the source schemas are part of this repository.

| Condition | Recommended handling |
| --- | --- |
| Success (HTTP 200) | Verify JSON, expected identity/types, checksum/length and version. |
| Missing file / unknown slug (HTTP 404) | Report metadata not found or mismatched release. GitHub Pages may return HTML, not a JSON error envelope. |
| Timeout, temporary network error, HTTP 429 or transient 5xx | Bounded retry with timeout/backoff; use a previously verified cache when offline access is explicitly requested. |
| Malformed JSON, wrong path, wrong version/count/hash | Integrity error; do not silently use or cache corrupted metadata. |
| Other HTTP 4xx | Report the error without treating it as a dataset or retrying indefinitely. |

GitHub Pages controls availability, rate limits, HTTP response headers and
cache behavior. No custom server, application-level SLA, authentication,
rate-limit policy, structured error envelope, or guarantee of archival
availability is provided. Use efficient local caching and avoid repeated
unnecessary HTTP requests.

## Metadata attribution, licensing and limitations

The repository's software is [MIT licensed](../LICENSE). This is not a license
grant for third-party datasets or raw data. Each dataset's metadata includes
publisher-provided source references, license/access documentation and a
verification status. Unknown, ambiguous or non-commercial terms must remain
unknown or restricted; do not interpret a metadata verification label as a
license decision. Consult, attribute and cite the original publisher and
their current license terms before retrieving or reusing any data. Use the
record's documented citation when available; otherwise cite the original
source carefully, and do not fabricate authors, DOI, publication year or
license.

The metadata catalog is independently maintained and may contain incomplete,
outdated or uncertain records. No guarantee of availability, accuracy,
reproducibility, suitability, rights clearance or raw data safety is implied.
For reproducible experiments, record the API/schema/catalog versions and
catalog SHA-256 along with the original dataset provenance and actual
download/version checks of any data you independently acquire.

## Build and verification

From the repository root, with existing locked Python and Node dependencies:

```sh
DEPLOY_BASE=/OpenDatasets/ npm run build
python3 scripts/prepare_pages.py
python3 scripts/verify_production_catalog.py
python3 scripts/generate_metadata_api.py
python3 scripts/generate_metadata_api.py --verify-only
```

The generator checks equality of the production catalog against canonical
source records, validates every existing detail snapshot/related record, and
derives the listing, category counts, release and manifest from those files.
The independent verification mode recomputes these expected artifacts and
compares exact bytes, without rewriting anything. The build publishes new
metadata-only JSON in `frontend/dist/api/v1/`; existing catalog and detail
files, SEO pages and website behavior are unchanged. CI runs generation and
verification before uploading any Pages artifact. Generated files are not
committed.

For a local preview, serve the prepared build at `/OpenDatasets/`, following
the project base URL in [deployment instructions](deployment.md).
