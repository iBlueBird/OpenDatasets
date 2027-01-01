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

## Bangladesh & South Asia expansion (2027-01-01)

Eleven existing records add a tenth collection, for 90 distinct selections in
total. The nine previous definitions, their order, all canonical dataset records,
and their URLs remain unchanged. Locations below are stated by the source
documentation, not inferred from uploader names or affiliations. Some canonical
records lack geographic facets; this editorial collection does not modify them.

| Dataset | Source-reviewed geographic scope | Declared license | Research caveat |
| --- | --- | --- | --- |
| [BanglaRegionalTextCorpus](https://data.mendeley.com/datasets/92r62h4k5k/4) | Rangpur, Barisal, Narail and Khulna dialects, Bangladesh; aligned standard Bangla/English | CC BY 4.0 | Group translations and common source material |
| [JaalTaka](https://data.mendeley.com/datasets/2m7wk5cy4c/2) | Images of Bangladeshi banknotes | CC BY 4.0 | Group images of the same physical note |
| [MangoLeafBD](https://data.mendeley.com/datasets/hxsnvwty3r/1) | Mango leaves collected at four orchards in Bangladesh | CC BY-NC 3.0 | Non-commercial; separate augmented copies and related leaves |
| [Bangladesh rainfall](https://data.mendeley.com/datasets/8ms3b33tmw/1) | Hourly Open-Meteo-derived data covering Bangladesh, 2022–2023 | CC BY 4.0 | Chronological holdout; verify timestamp/forecast availability and upstream terms |
| [ICRISAT district data](https://data.mendeley.com/datasets/ywp3y5j9vv/1) | 560 districts in 20 Indian states, 1990–2015 | CC BY 4.0 | Unbalanced district panel; spatial and temporal splits |
| [Cyclone-associated rice field images](https://data.mendeley.com/datasets/sbdty226f5/1) | Vijayawada area, India | CC BY 4.0 | No stress labels or matched pre-event/control images; no causal attribution |
| [Vaccine carrier thermal data](https://data.mendeley.com/datasets/j277dvs69g/1) | 24 health posts in Nepal | CC BY 4.0 | Group repeated temperature readings by site/round |
| [Tibial shaft X-rays](https://data.mendeley.com/datasets/wnj7cydgtd/1) | Kalmunai Ashraf Memorial Hospital, Sri Lanka | CC BY 4.0 | Raw/annotated and related views; separate patients, check privacy |
| [Maternal Health Risk](https://archive.ics.uci.edu/dataset/863/maternal%2Bheal) | Facility-collected clinical measurements in Bangladesh | CC BY 4.0 | Group patients and collection sites where identifiable; no clinical readiness claim |
| [Heart Failure Clinical Records](https://archive.ics.uci.edu/dataset/519/heart+failure+clinical+records) ([original study](https://doi.org/10.1186/s12911-020-1023-5)) | Faisalabad hospital cohort, Pakistan | CC BY 4.0 | Do not use observed follow-up duration at death as a baseline predictor |
| [Distracted-driving survey](https://data.mendeley.com/datasets/b9ntj8tn8c/1) | Self-reported driver behaviour, Pakistan | CC BY 4.0 | Non-probability sampling; not objective crash-risk data |

All eleven version-specific repository pages or original source records were
reviewed on 2027-01-01. All selected catalog records have metadata verification
status verified and matching declared license identifiers. The collection spans
five countries; it is not a census of South Asia or a representative sample of
its populations. Raw data, individual identities, full rights chains, actual
download availability, empirical performance and external validity were not
audited. Review source terms and applicable ethical requirements before reuse.
