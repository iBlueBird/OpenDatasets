# Practical research workflows and citation

OpenDatasets is a source-linked metadata discovery catalog. Use it to create
and document a shortlist, not to infer that a dataset is open, unbiased,
leakage-free or suitable for a scientific question. The original publisher
controls data access and licensing.

## 1. Researcher: select a benchmark

1. Search the [live catalog](https://ibluebird.github.io/OpenDatasets/datasets/)
   for "image classification" or another task. Inspect source documentation,
   geographic and language coverage, sample count units, splits and limitations.
2. Compare two or three candidates in a category. A missing field is not a
   zero; a verified metadata record still requires checking the current source.
3. In the [research workspace](research-workspace.md), create a named shortlist
   and export JSON and citations. Record the selection rationale, catalog
   version, publisher-specific dataset version, access date and terms in your
   experiment notes. A browser export is not independently checksum-verified.
4. Obtain the chosen dataset solely through its authorized publisher mechanism.

## 2. Engineer: create checksum-verified metadata evidence

Install from a reviewed checkout with Python >=3.11:

```sh
python -m pip install ./sdk
python examples/research_shortlist.py ./research-metadata
```

The example uses the static API and SDK with bounded retry and timeout options;
it records the server manifest and up to three results for a reproducible query.
It writes public metadata only to a new local directory, refuses an empty
selection or overwrite, and records checksums of its local exports. The
checksums detect changed bytes, not publisher authorship or data integrity.
To test offline against an already built API, use the local server described
in the [SDK guide](sdk-cli.md) and `--base-url http://127.0.0.1:8000/OpenDatasets/` (adjust the port and mount; do not add the API suffix). Use `--cache-dir ./sdk-cache` when the default cache is not writable; adjust `--timeout` for slow connections.

Review original citations, source references and licenses before publication.
The JSON includes the complete input metadata, while CSV is for inspection.
Recorded citation JSON is not an assurance of bibliographic accuracy.

## 3. Vision researcher: audit locally

Use [VisionAudit](https://github.com/iBlueBird/VisionAudit) independently to
inspect authorized local images. From an OpenDatasets vision record download the
optional public descriptor, obtain the actual data from the authorized source,
and follow [the integration guide](visionaudit-integration.md) to scan and
associate the local report with the catalog identity. A synthetic checkerboard
fixture can exercise the workflow without using third-party data. Keep reports
local unless disclosure is authorized; they can contain private paths.
Association is not a proof that the files match the publisher's dataset.

## Citing the catalog and source datasets

- Cite **the original dataset paper or repository**, including its release or
  version, DOI where verified, access date where appropriate, and attribution
  required by the publisher. Review exported BibTeX against the original source.
- If you used OpenDatasets for discovery, cite the separate software project
  via [CITATION.cff](../CITATION.cff). Cite the exact catalog content hash,
  source commit if known, and date accessed; retain the manifest and selected
  records. Example (fill in observed values): Md Naim Babu, BlueBird and
  OpenDatasets contributors. *OpenDatasets*.
  GitHub repository. Catalog version: &lt;actual SHA-256&gt;; accessed
  &lt;date&gt;. https://github.com/iBlueBird/OpenDatasets.
- If you used VisionAudit, cite that project and exact software commit/version
  independently. Record audit configuration and report checksum. Never imply
  catalog inclusion means that BlueBird owns or audited a dataset.

## Future archival release

The Pages API serves the current version; it is not a permanent historical
archive. Use the [reproducible snapshot procedure](release-engineering.md)
to retain a reviewed snapshot, outer ZIP SHA-256, source commit and manifest.
Before any public archival deposit, independently assess rights to metadata,
descriptions and attribution; the MIT code license is not a blanket license
to third-party datasets or their source text. Do not include raw files or
private reports. An approved archive provider such as
[Zenodo](https://support.zenodo.org/help/en-gb/1-upload-deposit/97-what-is-doi-versioning)
could issue a version DOI for a rights-cleared immutable snapshot and a concept
DOI for a series. No such DOI, deposit, or release is asserted here.
