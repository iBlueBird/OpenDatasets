# Research collections

OpenDatasets provides short, manually curated starting points for a research
question rather than a ranking of datasets. All selections reference records
already in the catalog; they do not redistribute raw data or guarantee that a
record is suitable for a particular experiment.

The initial five collections cover Computer Vision, Medical AI, Bangla NLP,
Multimodal AI & Reasoning, and Climate & Earth Observation. Every dataset has
a reason for inclusion, and every collection describes evaluation and usage
considerations. Dataset detail pages remain the source of record for metadata,
links, verification status and licensing notes. Expected access and license
conditions should always be checked at the original source.

## Maintaining collections

Edit `frontend/src/data/researchCollections.json`, the shared ordered manifest
used for UI routes and the static Pages build. Each collection has a unique
URL-safe `slug`, title, description, research notes and an ordered list of
entries referencing an existing dataset slug with a short, factual rationale.
Record membership should be manually justified. Avoid duplication inside
a collection and note overlapping datasets or shared image sources where
relevant to experimental design. Prefer records with checked metadata and
source references; this does not establish raw-data quality or clinical validity.

The static Pages generation validates collection membership before emitting
direct-entry routes. Frontend tests validate manifest slugs, membership, Bangla
language scope, and canonical dataset links against the generated catalog.
Nothing is added to or removed from the dataset catalog when a collection changes.
