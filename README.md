# OpenDatasets

[![CI](https://github.com/iBlueBird/OpenDatasets/actions/workflows/ci.yml/badge.svg)](https://github.com/iBlueBird/OpenDatasets/actions/workflows/ci.yml)

Find, compare, and cite research datasets using source-linked metadata. OpenDatasets helps researchers, ML engineers, and students choose datasets before obtaining them from their original publishers.

## Project Overview

OpenDatasets is an academic, open-source initiative by [BlueBird](https://github.com/iBlueBird) built for researchers, machine learning engineers, data scientists, and students. The platform provides clean, standardized dataset metadata across multiple modalities with documented access terms and authoritative citations.

**Founder and lead maintainer:** [Md Naim Babu](https://github.com/by-naim), working with the BlueBird community and open-source contributors. See [maintainer contact and governance](GOVERNANCE.md), [citation guidance](CITATION.cff), and [project attribution and branding](BRANDING.md).

The catalog contains **7,000 curated research dataset metadata records** across seven overlapping research categories. See the [live API manifest](https://ibluebird.github.io/OpenDatasets/api/v1/manifest.json) for the current catalog version and count. Users can explore records, search and filter facets, compare datasets side-by-side within categories, save datasets locally, and export academic citations.

> **Note on Data Hosting**: OpenDatasets catalogs structured metadata and links to original publishers and papers. It does not host or redistribute the underlying binary data files.

**Quick Links:** [Explore Datasets](https://ibluebird.github.io/OpenDatasets/explore) · [Contribute](CONTRIBUTING.md) · [Suggest a Dataset](https://github.com/iBlueBird/OpenDatasets/issues/new?template=dataset_suggestion.yml) · [Report an Issue](https://github.com/iBlueBird/OpenDatasets/issues/new/choose) · [Roadmap](ROADMAP.md)

**[Open the Live Application](https://ibluebird.github.io/OpenDatasets/)**

### Start here

1. Search the [catalog](https://ibluebird.github.io/OpenDatasets/datasets/) or browse [research collections](docs/research-collections.md).
2. Compare candidate datasets; open each publisher's source and check its access terms, documented limitations, and citation.
3. Save a research shortlist locally and export metadata with its catalog version. See [research workflows](docs/research-adoption.md) for reproducible examples.
4. For authorized local image collections, optionally use [VisionAudit](https://github.com/iBlueBird/VisionAudit). It is a separate tool, not a requirement or a quality certification.
5. Found an incorrect claim or missing dataset? [Contribute evidence](CONTRIBUTING.md), even without writing code.

New contributors: [good first contributions](docs/community/starter-tasks.md) · [contributor quick-start](docs/community/contributing-quickstart.md) · [open issues](https://github.com/iBlueBird/OpenDatasets/issues). You can help without downloading datasets or writing code.

For developers: [static API v1](docs/api.md) · [Python SDK and CLI](docs/sdk-cli.md) (source installation; publication pending).
For researchers: [citation and archival guidance](docs/research-adoption.md#citing-the-catalog-and-source-datasets).
For maintainers: [community and governance](GOVERNANCE.md) · [security](SECURITY.md).

---

## Key Features

### 1. Seven Curated Research Categories
OpenDatasets supports seven overlapping research categories based on metadata:
- **Computer Vision (`computer-vision`)**: Object detection, segmentation, image classification, facial recognition, and medical imaging.
- **Natural Language Processing (`natural-language-processing`)**: Question answering, summarization, machine translation, sentiment analysis, and reasoning benchmarks.
- **Audio & Speech (`audio-speech`)**: Speech recognition (ASR), speaker verification, audio classification, and speech translation.
- **Tabular & Time-Series (`tabular-time-series`)**: Tabular classification, regression, weather forecasting, financial time-series, and sensor benchmarks.
- **Multimodal & Generative (`multimodal-generative`)**: Vision-language models, image captioning, text-to-image/video, and generative audio.
- **Evaluation & Benchmarks (`evaluation-benchmarks`)**: Holistic model evaluation suites, safety benchmarks, reasoning diagnostics, and code generation testbeds.
- **Graph Learning (`graph`)**: Graph neural networks, citation networks, knowledge graphs, and molecular topologies.

### 2. Dataset Discovery, Search & Filtering
- **Weighted lexical search**: Rank exact and partial dataset identifiers, match combined research terms across fields, recover bounded typos, expand common acronyms/synonyms, and get local autocomplete suggestions.
- **Faceted Filters**: Combine category, modality, task, license status, publication year, and explicit reviewed language, file format and geographic coverage. Facet counts describe the catalog; missing metadata is not inferred.
- **Lightweight Sorting**: Order datasets by relevance when searching, default order when browsing, Name (A–Z / Z–A), Publication Year (Newest / Oldest), or Sample Count (Largest / Smallest) with deterministic tie-breaking and URL persistence.
- **URL Synchronization**: All search queries, filter facets, and sort preferences are mirrored in URL search parameters for seamless sharing. [Search behavior and reproducible benchmarks](docs/quality/2026-12-29-phase-4-search.md).

### 3. Category-Specific Dataset Comparison
- **Side-by-Side Comparison**: Compare 2 to 3 datasets from the same category at `/compare?datasets=slug1,slug2,slug3`.
- **In-Context Activation**: Click the minimal "Compare" action in the footer of any dataset card within a category page to add it to the comparison selection.
- **Comparison Selection Bar**: A compact, accessible floating toolbar indicates selection progress (`X of 3 selected`), allows clearing selections, and navigates directly to the comparison matrix.
- **Detailed Attribute Matrix**: Evaluates modalities, primary tasks, license status, sample counts, split breakdowns, download sizes, publication dates, and citation metadata side-by-side. Handles missing, unverified, or non-comparable fields explicitly without fabricating information.

### 4. Bookmark & Saved Datasets
- **Minimal Card Action**: A subtle, borderless bookmark icon anchored at the top-right of every dataset card allows quick saving and removal.
- **Client-Side Persistence**: Saved dataset slugs are stored in browser `localStorage` (`opendatasets_saved_bookmarks`), ensuring zero tracking, zero accounts, and zero database requirements.
- **Catalog Integration**: Access your saved collection via the "Saved (X)" toggle button in the catalog filter bar or directly via `/datasets?saved=true`.

### 5. Academic Citation Export
- **Multi-Format Support**: Generate standard academic citations in **BibTeX**, **APA 7th edition**, and **IEEE** formats directly on dataset detail pages.
- **Authoritative Provenance**: Formatted from the catalog’s recorded author lists, publication venues, years, and DOI fields; completeness and verification vary by record.
- **One-Click Actions**: Copy formatted citation text to the clipboard or download citation files (`.bib` / `.txt`).
- **Transparent Limitations**: If citation metadata is incomplete, clear limitation notices are displayed rather than inventing missing authors or dates.

---

## Metadata Verification & Audit Scope

Metadata is curated using official publications, institutional repositories, and original documentation where available. Verification coverage and source evidence vary by record; unknown values remain unknown.

Automated offline checks enforce:
- JSON Schema Draft-7 conformance (`schemas/dataset.v1.schema.json`).
- Valid HTTP/HTTPS URL syntax without whitespace.
- Unique dataset IDs and URL slugs.
- Arithmetic consistency of sample splits where exhaustive.
- Deterministic synchronization between `data/datasets/*.json` and `frontend/public/data/catalog.json`.

> **Verification Limitations**: Automated offline checks validate schema syntax and cited metadata. They do **not** inspect raw binary data files, measure labeling bias or accuracy, confirm live external mirror availability, or guarantee fitness for a particular application. Dataset licenses and access conditions remain strictly under each publisher's original terms; users must review them prior to downloading or using underlying data.

### Current quality baseline

The [5,000-record quality baseline](docs/quality/2027-01-01-5000-quality-baseline.md) records documentation coverage, open evidence gaps and a bounded source review. Help resolve an individual issue with verifiable evidence rather than optimizing for catalog size.

### Historical Audit Documentation
Earlier audits and verification manifests are preserved in `docs/`:
- [`docs/metadata-audit.md`](docs/metadata-audit.md): Historical audit of initial 27 baseline dataset records.
- [`docs/research-verification-manifest.md`](docs/research-verification-manifest.md): Research manifest for initial expansion batches.
- [`docs/medical-dataset-metadata-audit.md`](docs/medical-dataset-metadata-audit.md): Specialized audit of biomedical and clinical dataset records.
- [`docs/task20-nlp-weather-dataset-audit.md`](docs/task20-nlp-weather-dataset-audit.md): Split verification and license audit for NLP and environmental datasets.

---

## Architecture & Technology Stack

- **Frontend Application**:
  - React 19 with TypeScript
  - Vite build toolchain
  - Tailwind CSS (responsive layout, dark mode support)
  - React Router (client-side routing with deep linking and lazy route chunks)
  - Lucide React (minimal, accessible icons)
  - Vitest (unit and integration tests)
- **Data Engineering & Automation**:
  - Python 3.11/3.12 (locked environment; CI uses 3.11)
  - JSON Schema Draft-7 (`jsonschema`)
  - Pytest (validation and automation test suite)
- **Deployment**:
  - Static GitHub Pages hosting
  - GitHub Actions CI/CD (`.github/workflows/ci.yml`)
  - `scripts/prepare_pages.py` deep-link generator for direct route navigation and page reloads
  - Catalog summary for the homepage, versioned per-record metadata snapshots for detail pages, and the canonical full catalog for discovery. No raw data is served.
  - [Architecture and performance validation](docs/quality/2026-12-29-phase-5-performance.md).

---

## Project Structure

| Path | Purpose |
| :--- | :--- |
| `data/datasets/` | Individual dataset metadata records (`<slug>.json`) |
| `frontend/src/` | React application source code, components, and pages |
| `frontend/public/data/catalog.json` | Deterministic, unified dataset catalog consumed by discovery pages |
| `frontend/public/data/datasets/<slug>.json` | Generated versioned detail snapshot (canonical record and related metadata; not raw data) |
| `frontend/scripts/generate-details.mjs` | Build-time deterministic detail snapshot generation using the shared relatedness scorer |
| `schemas/` | Versioned JSON Schemas (`dataset.v1.schema.json`) |
| `scripts/validate_datasets.py` | Offline dataset validator ensuring schema compliance |
| `scripts/generate_catalog.py` | Atomic, deterministic catalog generator |
| `scripts/prepare_pages.py` | GitHub Pages static entry points and routing preparation |
| `tests/` | Python test suite (`test_metadata_validation.py`, `test_pages.py`, etc.) |
| `docs/` | Deployment guides, accessibility audits, and historical review manifests |
| `CONTRIBUTING.md` | Guidelines for proposing and adding datasets |
| `ROADMAP.md` | Development roadmap of implemented features and planned research |

---

## Local Development & Testing

### Prerequisites
- **Python**: 3.11 or 3.12 (locked environment; CI uses 3.11)
- **Node.js**: v24 or later (CI uses 24)
- **npm**: v10.0.0 or later

### 1. Python Setup & Metadata Validation
```bash
# Install development dependencies
python -m pip install -r requirements-lock.txt

# Run dataset schema validation
python3 scripts/validate_datasets.py --ratchet --trusted-base origin/main --summary

# Run Python automated test suite
pytest
```

### 2. Frontend Setup & Development
```bash
# Navigate to the frontend directory
cd frontend

# Install dependencies
npm ci

# Start local development server (predev generates catalog and detail snapshots)
npm run dev
```
The application will be accessible at `http://localhost:5173/` (or your assigned Vite port).

### 3. Frontend Quality Checks & Production Build
```bash
# Run Vitest test suite
npm test

# Run ESLint quality checks
npm run lint

# Run TypeScript typechecks and production build
npm run build
```

### 4. GitHub Pages Static Route Preparation
```bash
# Prepare static HTML deep-link entry points for GitHub Pages
python3 scripts/prepare_pages.py
python3 scripts/verify_production_catalog.py
python3 scripts/generate_metadata_api.py
python3 scripts/generate_metadata_api.py --verify-only
```

---

## Developer Ecosystem (Phase 6)

OpenDatasets exposes a versioned, read-only **static metadata API** on GitHub Pages.
The v1 manifest describes the catalog, listing, dataset snapshots, categories and
release information, with SHA-256 checksums. Clients search and filter locally;
there is no dynamic server-side search, raw-data download or write API.

- [API reference](docs/api.md) · [SDK and CLI guide](docs/sdk-cli.md)
- Distribution: `bluebird-opendatasets` (planned initial publication; not the unrelated
  `opendatasets` downloader). Import: `bluebird_opendatasets`.
- [Scalability backlog](docs/quality/scalability-backlog.md) records unresolved Phase 5 limits.

From a local repository checkout, install and inspect the client:

```bash
python -m pip install ./sdk
bluebird-opendatasets --help
```

The package is not published to PyPI by this work. The API requires the matching
Pages deployment; local production-build usage is documented in the API guide.

---

## Research Intelligence (Phase 7)

- [Curated dataset relationships and versioning](docs/dataset-versioning.md): documented
  versions, subsets, extensions and benchmark families, with primary-source links
  and deterministic metadata snapshot comparisons.
- [Research workspace](docs/research-workspace.md): named local shortlists, existing
  bookmarks, and version-aware JSON/CSV/BibTeX metadata exports.
- [Recommendation evaluation](docs/quality/phase7-recommendations.md): evidence-based
  explanations and exact ranking parity with more efficient build-time generation.
- [Research collections](docs/research-collections.md): nine curated topics
  from existing verified metadata records, with methodological caveats.

These features do not assert scientific validity, sample independence, or unrestricted
dataset access. Check the source documentation and publisher terms before using a dataset.

---

## Optional local VisionAudit integration (Phase 9)

Use [VisionAudit](https://github.com/iBlueBird/VisionAudit) to audit an authorized local
image dataset independently of OpenDatasets. Vision records expose conditional guidance
and a versioned public metadata descriptor, not an audit result.
See the [discovery-to-audit guide](docs/visionaudit-integration.md) for CLI examples,
optional report association, privacy, and limitations. No raw data or automatic downloads.

---

## Contributing & Adding Datasets

We welcome contributions of high-quality research datasets. To add a dataset:

1. **Verify Uniqueness**: Check that the dataset `id`, `slug`, `name`, or `homepage_url` does not already exist in `data/datasets/`.
2. **Create Metadata Record**: Create `data/datasets/<slug>.json` conforming to `schemas/dataset.v1.schema.json`.
3. **Reference Authoritative Sources**: Populate metadata using official documentation, publications, and repository pages.
4. **Mark Uncertainties Explicitly**: If license terms, split numbers, or sizes are not documented by original authors, mark them as `"unspecified_by_source"`, `"unknown"`, or `"unverified"` rather than guessing.
5. **Validate & Regenerate**:
   ```bash
   python3 scripts/validate_datasets.py data/datasets/<slug>.json
   python3 scripts/generate_catalog.py
   pytest
   npm test --prefix frontend
   npm run lint --prefix frontend
   ```
6. **Submit**: See [CONTRIBUTING.md](CONTRIBUTING.md) for complete details on opening pull requests.

---

## License

Application code is licensed under the [MIT License](LICENSE). Metadata records are compiled from publicly available research documentation. Cataloged datasets remain under their publishers' respective licenses.
