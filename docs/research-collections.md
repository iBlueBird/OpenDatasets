# Research collections

OpenDatasets provides short, manually curated starting points for a research
question rather than a ranking of datasets. All selections reference records
already in the catalog; they do not redistribute raw data or guarantee that a
record is suitable for a particular experiment.

The original five collections cover Computer Vision, Medical AI, Bangla NLP,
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

## Phase 7 collection coverage

The five original collection URLs and all 37 original memberships are
preserved. Nine selections were added to those collections, with more explicit
split, metric and access considerations. Three additional collections each
contain seven distinct selections. The result is eight collections and 67
unique existing records (no raw datasets, metadata mutations or duplicate
memberships).

| Collection | Records | New selections / reason |
| --- | ---: | --- |
| Computer Vision | 8 | Open Images V7: object detection and segmentation at scale |
| Medical AI | 10 | PTB-XL, Bangladesh CKD risk prediction: ECG and tabular clinical methodology |
| Bangla NLP | 10 | BanglaParaphrase, Kingfisher Bangla Text Normalization: generation and normalization |
| Multimodal AI & Reasoning | 9 | OK-VQA, InfographicVQA: external knowledge and infographic QA |
| Climate & Earth Observation | 9 | ERA5-Land, CropHarvest: land reanalysis and crop mapping |
| Speech & Audio | 7 | Transcription, keyword spotting, spoken intent and environmental sound |
| Graph Learning | 7 | Citation, heterogeneous, product, molecular and protein graph benchmarks |
| Wearable & Activity Recognition | 7 | Multi-sensor, cross-device, body-position and physiological activity classification |

Selection evidence was reviewed against each canonical catalog record,
including descriptions, tasks, modalities, recorded verification status,
official source references, and license status. The three new areas are
distinct from the original collection themes and use verified metadata
records only. Examples of original source references are [OpenSLR
LibriSpeech](https://www.openslr.org/12), [OGB node property
prediction](https://ogb.stanford.edu/docs/nodeprop/),
[OGB graph property prediction](https://ogb.stanford.edu/docs/graphprop/),
and [UCI HARTH](https://archive.ics.uci.edu/dataset/779/harth).
Recorded source/license evidence is not a new live verification of all links.
The catalog's verification status describes metadata, not experimental validity.
Cora and CiteSeer have unclear licensing; audio datasets include restricted
terms, and wearable records may pose privacy risks. No collection makes claims
of scientific superiority, clinical readiness or guaranteed access.

Collection pages are deterministic static routes with canonical URLs, titles
and sitemap entries generated from the shared ordered manifest. Regression
tests check live source-catalog membership, unique slugs and entries, matching
language/modality scope, canonical links, rationale visibility, and handling
of unavailable records.

## English NLP expansion (2026-12-30)

The English NLP collection adds 12 existing verified metadata records, bringing
collection coverage to nine collections and 79 distinct records. All eight
previous collection definitions and URLs remain unchanged. CoNLL-2003 also
covers German, so use its English subset for English NLP comparisons.

| Dataset | Research use | Source reviewed |
| --- | --- | --- |
| Sentiment Labelled Sentences | Binary sentiment across review domains | [UCI](https://archive.ics.uci.edu/dataset/331/sentiment+labelled+sentences) |
| CLINC150 | Intent classification and out-of-scope rejection | [Original repository](https://github.com/clinc/oos-eval) |
| CoNLL-2003 | English named-entity recognition | [Original paper](https://aclanthology.org/W03-0419/) |
| SNLI | Natural language inference | [Original paper](https://aclanthology.org/D15-1075/) |
| SQuAD 2.0 | Extractive QA and abstention | [Official benchmark](https://rajpurkar.github.io/SQuAD-explorer/) |
| HotpotQA | Multi-hop QA and supporting facts | [Official benchmark](https://hotpotqa.github.io/) |
| SAMSum | Dialogue summarization | [Original paper](https://aclanthology.org/D19-5409/) |
| MS MARCO | Passage ranking and retrieval | [Microsoft portal](https://microsoft.github.io/msmarco/) |
| SciFact | Scientific claim and evidence verification | [Original repository](https://github.com/allenai/scifact) |
| WikiText-103 | English language modeling | [Publisher dataset card](https://huggingface.co/datasets/Salesforce/wikitext) |
| Spider | Cross-domain text-to-SQL | [Official benchmark](https://yale-lily.github.io/spider) |
| HellaSwag | Commonsense sentence completion | [Official benchmark](https://rowanzellers.com/hellaswag/) |

Selection and rationales were checked against recorded metadata and publisher
documentation or original papers. CoNLL and SNLI project pages were unavailable
in the web-check tool; original papers were accessible. This is not a new audit
of raw files, current access permissions or model performance. Check source terms
and record the dataset edition before use.
