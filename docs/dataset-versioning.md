# Dataset relationships, versions and reproducible metadata history

## Keep three independent version concepts separate

- **Upstream dataset version** belongs to the original publisher or benchmark organizer. Consult its versioned landing page, DOI, and applicable access terms. A later catalog revision does not imply a new upstream release.
- **OpenDatasets metadata snapshot** identifies the exact canonical catalog bytes (SHA-256) and schema version; it describes metadata, not the downloaded samples.
- **OpenDatasets build/release fingerprint** is the existing API v1 manifest `catalog_version`. A code/build change can change this fingerprint even if the canonical catalog bytes are unchanged. Record both the fingerprint and the manifest catalog checksum; never use the build fingerprint as proof of an upstream data revision.

API v1 URLs, schema and response shapes remain unchanged. No historical archive is automatically hosted by this work, and no package release or public tag is created.

## Curated relationships

The supplemental [relationship manifest](../frontend/src/data/datasetRelationships.json) records a small initial set of explicitly documented relationships between canonical IDs, rather than attempting to infer lineage from titles or machine recommendations. Each entry records the source and target IDs with their current names and slugs, direction, scope, and links to primary source evidence. The manifest has its own version `1.0.0`; it is independent of the dataset schema and not an API v1 contract extension.

| Type | Meaning |
|---|---|
| `version_of` | Source is an upstream update or successor generation of the target. Not necessarily a drop-in revision or the same cohort. |
| `subset_of` | A documented constituent selection of the target's data; scope (e.g. images rather than labels) is explicit. |
| `extension_of` | A documented augmentation or additional modality, annotation or compatible benchmark extension. May share only a subset of samples, or extend a format instead of the actual samples. |
| `benchmark_family` | Documented related benchmark releases/tasks or explicitly format-compatible successors; symmetric and neither necessarily a strict subset nor a version of the other. |

An absent edge means **unknown**, not independent, unrelated or sample-disjoint. Relationships are not transitively inferred. For train/test isolation, audit sample/patient/group overlap separately, including upstream licensing/terms for every joined dataset. The related-dataset ranking is a distinct, heuristic discovery mechanism; it is not lineage evidence.

Initial curation uses official dataset pages, original papers and documented references already in the catalog. It covers selected COCO, MIMIC, CIFAR, MNIST, KITTI, GLUE, BraTS, ISIC and NIH chest radiograph benchmarks. Source claims were reviewed from existing metadata and primary evidence; live evidence was spot-checked (e.g. MIMIC generations/matched modules, COCO-Stuff, ISIC 2019 constituent attribution and the RSNA source paper). The validator checks identities, supported vocabulary, HTTPS source links, duplicate edges, and cycles among directional edges. It does not validate raw samples, re-download each upstream source, establish release-wide independence, or exhaustively resolve every catalog relationship.

When correcting names, slugs or IDs, update the relevant supplemental identity fields and rerun:

```sh
python scripts/validate_dataset_relationships.py
python -m pytest tests/test_dataset_relationships.py tests/test_catalog_changelog.py
```

## Reconstruct and compare catalog snapshots

Archive only metadata and reproducibility artifacts; do not redistribute upstream dataset files. For a reproducible previous or current release, record:

1. Full Git commit SHA and exact checkout (including generated release/build code).
2. API v1 manifest plus catalog bytes and manifest-reported checksum.
3. Schema version and build/release fingerprint; record package version separately.
4. The deterministic metadata changelog and, when relevant, upstream version/DOI/access terms of the datasets selected.

Example, from two clean checked-out source revisions with the repository dependencies installed in that environment:

```sh
# In the earlier checkout
python scripts/generate_catalog.py --output /tmp/catalog-before.json

# In the later checkout
python scripts/generate_catalog.py --output /tmp/catalog-after.json
python scripts/catalog_changelog.py /tmp/catalog-before.json /tmp/catalog-after.json \
  --output /tmp/metadata-changelog.json
sha256sum /tmp/catalog-before.json /tmp/catalog-after.json
```

The generator validates canonical input against the schema on that checkout, and sorts deterministically. The changelog accepts those generated arrays; it rejects ambiguous/invalid JSON keys, duplicate IDs/slugs, missing identities, and non-finite values. It reports added/removed/changed IDs, changed top-level fields, record digests, file digests, and normalized metadata digests. Input array and object-key order/whitespace do not count as metadata changes; array order inside a record and missing/null differences do. It reports no raw dataset or upstream changelog claims. A renamed ID appears as a removal and addition, not inferred continuity.

The exact file SHA-256 identifies the bytes and is suitable for manifest integrity checks; normalized metadata SHA-256 is a separate stable comparison identity. The normalized digest uses sorted IDs/object keys and compact UTF-8 JSON, not an external canonicalization standard.

### Real historical comparison

Validated locally against the actual canonical files of `988eacf7f18c661e9e9b9259aa7551c068888a92` and `a698168f0e74c249cf4cac62598d50a483cd0d22`:

| Metric | Earlier | Later |
|---|---:|---:|
| Record count | 1,350 | 1,400 |
| File SHA-256 | `fca70a769698d9800ad0a5ce6e07058b6f9ad962f2c0e031a4c62fc6acb7c79d` | `3d6c3fa237b3036a47223da09a9ec2f9611913f34f47378e79a2bbfa68021162` |

50 added, 0 removed, 61 metadata records changed, 1,289 unchanged. Comparing the later 1,400-record snapshot to itself yielded 0 changes. Reports were generated locally, not published as a release. These counts describe repository metadata history only.

For a reviewed future release, retain the corresponding immutable Git commit, copy its manifest/catalog and changelog into a separately approved release artifact, and publish those exact bytes. The latest live API alone is not a historical archive. A public tag, release or external archive requires separate approval.

For the deterministic metadata release ZIP, protected release-candidate workflow, and rollback checklist, see [Release engineering](release-engineering.md).
