# Phase 7 — Metadata quality and provenance audit

Audit date: 2026-12-29. Trusted starting commit: `a698168f0e74c249cf4cac62598d50a483cd0d22`. Scope: metadata-only corrections; all 1,400 existing identities retained. No dataset files were downloaded, redistributed, or scientifically validated. No new schema or feature functionality.

## Method and baseline

Run the existing deterministic audit against canonical records:

```sh
python scripts/audit_metadata_quality.py --audit-task phase7 --audit-date 2026-12-29 \
  --output-json /tmp/phase7-quality.json --output-md /tmp/phase7-quality.md
python scripts/validate_datasets.py --ratchet --trusted-base a698168
```

The audit covers declared field presence, source traceability, license/access metadata, consistency heuristics and documentation-based research suitability. Its tiers are not scientific validity rankings or an independent rights determination.

| Field/heuristic | Before | After |
|---|---:|---:|
| size | 617 | 617 |
| sample_count | 1064 | 1064 |
| citation | 1357 | 1357 |
| dates_published | 1286 | 1286 |
| dates_last_updated | 263 | 263 |
| provenance | 308 | 310 |
| languages | 351 | 357 |
| geographic_coverage | 152 | 152 |
| publisher_url | 1258 | 1258 |
| total_flagged_datasets | 87 | 83 |
| duplicate_source_reference_urls_count | 4 | 0 |
| partition_split_count_mismatches_count | 2 | 2 |
| Documentation completeness (applicable fields only) | 71.4% | 71.5% |

License record baseline: 829 verified-open; 226 verified-noncommercial; 154 custom-permissive; 48 public-domain; 42 unspecified-by-source; 96 unknown; 5 proprietary. Commercial-use values: 922 allowed, 276 forbidden, 202 unknown. Declared access: 1,129 open, 223 registration, 35 credentialed/DUA, 13 otherwise gated. These are catalog interpretations, not current access tests. The completeness audit lists 138 license-review candidates, 45 custom non-commercial license-review candidates, 2 split-count inconsistencies, and 66 heterogeneous split structures. Preserve unknowns instead of inferring permissions.

## Confirmed citation corrections

Entries below have mismatched paper identifiers corrected using title/author evidence from authoritative Crossref/DataCite metadata or the publisher repository. Crossref title-candidate evidence from the prior Phase 1 lookup was re-reviewed, with a new direct registry pass where available; we do not claim every registry request succeeded. Matching paper title/author does not verify edition, sample counts, dataset license, or every source URL. Data DOI and paper DOI are distinct.

| Dataset | Previous DOI | Replacement | Evidence |
|---|---|---|---|
| `ai2d` | `10.1007/978-3-319-46484-8_29` | 10.1007/978-3-319-46493-0_15 | [A Diagram is Worth a Dozen Images](https://api.crossref.org/works/10.1007/978-3-319-46493-0_15) |
| `fashioniq` | `10.1109/cvpr46437.2021.01114` | 10.1109/cvpr46437.2021.01115 | [Fashion IQ: A New Dataset Towards Retrieving Images by Natural Language Feedback](https://api.crossref.org/works/10.1109/cvpr46437.2021.01115) |
| `ithaca365` | `10.1109/cvpr52688.2022.00325` | 10.1109/cvpr52688.2022.02069 | [Ithaca365: Dataset and Driving Perception under Repeated and Challenging Weather Conditions](https://api.crossref.org/works/10.1109/cvpr52688.2022.02069) |
| `flickr30k-entities` | `10.1109/iccv.2015.432` | 10.1109/iccv.2015.303 | [Flickr30k Entities: Collecting Region-to-Phrase Correspondences for Richer Image-to-Sentence Models](https://api.crossref.org/works/10.1109/iccv.2015.303) |
| `a-okvqa` | `10.1007/978-3-031-19775-8_38` | 10.1007/978-3-031-20074-8_9 | [A-OKVQA: A Benchmark for Visual Question Answering Using World Knowledge](https://api.crossref.org/works/10.1007/978-3-031-20074-8_9) |
| `prima-layout-analysis` | `10.1109/icdar.2009.231` | 10.1109/icdar.2009.271 | [A Realistic Dataset for Performance Evaluation of Document Layout Analysis](https://api.crossref.org/works/10.1109/icdar.2009.271) |
| `calvin-robot-manipulation` | `10.1109/lra.2022.3155823` | 10.1109/lra.2022.3180108 | [CALVIN: A Benchmark for Language-Conditioned Policy Learning for Long-Horizon Robot Manipulation Tasks](https://api.crossref.org/works/10.1109/lra.2022.3180108) |
| `culane` | `10.1609/aaai.v32i1.12268` | 10.1609/aaai.v32i1.12301 | [Spatial as Deep: Spatial CNN for Traffic Scene Understanding](https://api.crossref.org/works/10.1609/aaai.v32i1.12301) |
| `apolloscape` | `10.1109/cvprw.2018.00143` | 10.1109/cvprw.2018.00141 | [The ApolloScape Dataset for Autonomous Driving](https://api.crossref.org/works/10.1109/cvprw.2018.00141) |
| `ai4i-predictive-maintenance` | `10.1109/bigdata50022.2020.9378126` | 10.1109/ai4i49448.2020.00023 | [Explainable Artificial Intelligence for Predictive Maintenance Applications](https://api.crossref.org/works/10.1109/ai4i49448.2020.00023) |
| `penn-fudan` | `10.1007/978-3-540-76386-4_19` | 10.1007/978-3-540-76386-4_17 | [Object Detection Combining Recognition and Segmentation](https://api.crossref.org/works/10.1007/978-3-540-76386-4_17) |
| `nlvr2` | `10.18653/v1/p19-1061` | 10.18653/v1/p19-1644 | [A Corpus for Reasoning about Natural Language Grounded in Photographs](https://api.crossref.org/works/10.18653/v1/p19-1644) |
| `visual7w` | `10.1109/cvpr.2016.539` | 10.1109/cvpr.2016.540 | [Visual7W: Grounded Question Answering in Images](https://api.crossref.org/works/10.1109/cvpr.2016.540) |
| `contactpose` | `10.1007/978-3-030-58580-8_33` | 10.1007/978-3-030-58601-0_22 | [ContactPose: A Dataset of Grasps with Object Contact and Hand Pose](https://api.crossref.org/works/10.1007/978-3-030-58601-0_22) |
| `audioset` | `10.1109/icassp.2017.7952132` | 10.1109/icassp.2017.7952261 | [Audio Set: An ontology and human-labeled dataset for audio events](https://api.crossref.org/works/10.1109/icassp.2017.7952261) |
| `dair-v2x` | `10.1109/cvpr52688.2022.02068` | 10.1109/cvpr52688.2022.02067 | [DAIR-V2X: A Large-Scale Dataset for Vehicle-Infrastructure Cooperative 3D Object Detection](https://api.crossref.org/works/10.1109/cvpr52688.2022.02067) |
| `winoground` | `10.1109/cvpr52688.2022.00516` | 10.1109/cvpr52688.2022.00517 | [Winoground: Probing Vision and Language Models for Visio-Linguistic Compositionality](https://api.crossref.org/works/10.1109/cvpr52688.2022.00517) |
| `cebs-database` | `10.13026/C2KW23` | paper URL (dataset DOI retained in source) | [A comparison of heartbeat detectors for the seismocardiogram](https://physionet.org/content/cebsdb/1.0.0/) |
| `mit-bih-atrial-fibrillation` | `10.13026/C2MW2D` | paper URL (dataset DOI retained in source) | [A new method for detecting atrial fibrillation using R-R intervals](https://physionet.org/content/afdb/1.0.0/) |
| `mit-bih-noise-stress-test` | `10.13026/C2HS3T` | paper URL (dataset DOI retained in source) | [A noise stress test for arrhythmia detectors](https://physionet.org/content/nstdb/1.0.0/) |
| `amos22` | `10.48550/arXiv.2206.08020` | 10.48550/arXiv.2206.08023 | [AMOS: A Large-Scale Abdominal Multi-Organ Benchmark for Versatile Medical Image Segmentation](https://api.datacite.org/dois/10.48550/arXiv.2206.08023) |
| `maniskill-3-demos` | `10.48550/arXiv.2410.07080` | 10.48550/arXiv.2410.00425 | [ManiSkill3: GPU Parallelized Robotics Simulation and Rendering for Generalizable Embodied AI](https://api.datacite.org/dois/10.48550/arXiv.2410.00425) |
| `phenobench` | `10.48550/arXiv.2306.03507` | 10.48550/arXiv.2306.04557 | [PhenoBench -- A Large Dataset and Benchmarks for Semantic Image Interpretation in the Agricultural Domain](https://api.datacite.org/dois/10.48550/arXiv.2306.04557) |
| `homes-of-new-york-dobb-e` | `10.48550/arXiv.2311.13564` | 10.48550/arXiv.2311.16098 | [On Bringing Robots Home](https://api.datacite.org/dois/10.48550/arXiv.2311.16098) |
| `visdial` | `10.1109/CVPR.2017.13` | 10.1109/cvpr.2017.121 | [Visual Dialog](https://api.crossref.org/works/10.1109/cvpr.2017.121) |


In particular, the PhysioNet original publications are independently linked from the official release pages. Their data DOIs remain in repository references; no paper DOI is invented. The ApolloScape replacement registry supplies a malformed page range; the ambiguous field is omitted instead of perpetuating a misleading range. Citation-only changes retain prior verification dates and append scoped notes.

## Source/annotation and limitations

- [AudioSet official download documentation](https://research.google.com/audioset/download.html): the dataset's CC BY 4.0 and ontology's CC BY-SA 4.0 terms differ. Segment-label CSV/feature records are not an unlimited redistribution grant for the underlying YouTube clips. Documented weak labels and source media availability without inventing raw file sizes or access outcomes.
- [QuAC paper Table 2 and Section 2.1](https://aclanthology.org/D18-1241.pdf): the authors report 98,407 overall questions but their partitions sum to 98,275. Existing counts preserved; added data lineage and methodological caveat for release-level validation.
- [WHU official release](https://gpcv.whu.edu.cn/data/building_dataset.html): published headline 8,189 aerial tiles, listed partitions sum to 8,188; preserve both. Clarified raster/COCO/vector release types and cross-source analysis limits. No license upgrade from a third-party mirror.
- `fmow`: merge duplicate SpaceNet archive URL references into one, preserving distinct full and RGB S3 endpoints and existing sizes. No archive payload inspected.
- Six previously missing textual language tags are explicitly `und` (undetermined), since the full coverage was not established with available bibliographic evidence; no fabricated English-only or multilingual claim.

## DOI retry and outstanding limitations

Phase 1 unresolved registry list contained 70 distinct citation DOIs. Retried all 70 (Crossref/DataCite), plus residual known old and proposed replacements: 107 record candidates, 133 distinct queried DOI strings, 79 returned bibliographic metadata. Of the previous unresolved list specifically, 30 returned metadata and 40 still did not return metadata. A response is not automatic title correctness; e.g. Seoul Bike, Turkish Crowdfunding, M5 show bibliographic differences that need source-specific verification. Failure to retrieve metadata is not proof of invalid DOI. Rejected proposed identifiers whose titles did not match (including incorrect candidate arXiv and ACL IDs). Registry API endpoints are standard: `https://api.crossref.org/works/<DOI>` and `https://api.datacite.org/dois/<DOI>`.

Newly returned previous unresolved DOI identifiers:

`10.1007/s100320200071`, `10.1007/s10278-019-00299-9`, `10.1007/s10346-020-01353-2`, `10.1007/s10845-019-01476-x`, `10.1007/s11263-014-0733-5`, `10.1007/s11263-015-0816-y`, `10.1007/s11263-016-0981-7`, `10.1007/s11263-020-01316-z`, `10.1007/s11263-021-01531-2`, `10.1007/s11837-013-0755-4`, `10.1007/s13748-013-0040-3`, `10.1016/0002-9149(89)90524-9`, `10.1016/j.apsusc.2013.09.002`, `10.1016/j.comcom.2020.02.007`, `10.1016/j.compag.2019.105162`, `10.1016/j.compag.2020.105527`, `10.1016/j.compind.2021.103459`, `10.1016/j.compmedimag.2015.02.007`, `10.1016/j.cose.2014.05.011`, `10.1016/j.csl.2016.10.005`, `10.1016/j.dib.2017.03.035`, `10.1016/j.dib.2019.104414`, `10.1016/j.dib.2022.108043`, `10.1016/j.dib.2023.108941`, `10.1016/j.dss.2014.03.001`, `10.1016/j.elerap.2023.101340`, `10.1016/j.enbuild.2015.11.071`, `10.1016/j.enbuild.2017.01.083`, `10.1016/j.future.2019.05.041`, `10.1016/j.ijforecast.2021.11.013`

Still unresolved DOI retrieval:

`10.1007/11677406_3`, `10.1007/978-3-030-86540-5_37`, `10.1007/978-3-031-26316-2_26`, `10.1007/s00371-019-01779-1`, `10.1007/s10579-008-9076-4`, `10.1007/s10618-019-00619-1`, `10.1007/s11263-018-1140-0`, `10.1016/j.biocon.2013.11.003`, `10.1016/j.commatsci.2012.02.005`, `10.1016/j.compag.2020.105507`, `10.1016/j.dib.2024.110268`, `10.1016/j.dib.2025.112377`, `10.1016/j.dss.2009.05.016`, `10.1016/j.ijforecast.2019.04.144`, `10.1016/j.scitotenv.2020.141387`, `10.1016/s1389-9457(02)00012-x`, `10.1038/s41597-020-0386-4`, `10.1038/s41597-023-02357-5`, `10.1038/s41597-023-02408-x`, `10.1073/pnas.2013790118`, `10.1109/cic.2012.6463428`, `10.1109/cvpr42600.2021.01519`, `10.1109/dsaa52396.2021.00045`, `10.1109/icassp43922.2022.9746358`, `10.1109/icra48855.2023.10161476`, `10.1109/jiot.2020.3015952`, `10.1109/jstars.2021.3117565`, `10.1109/lra.2021.3096144`, `10.1109/mim.2009.5167960`, `10.1109/slt54892.2023.10023140`, `10.1109/taffc.2014.2315612`, `10.1145/1518701.1518880`, `10.1175/jcli-d-18-0394.1`, `10.1186/s13040-020-00219-3`, `10.1609/aaai.v35i12.12644`, `10.1609/aaai.v35i15.17642`, `10.17632/2xx4j3kjg2.1`, `10.18653/v1/2022.findings-emnlp.592`, `10.21437/interspeech.2020-2139`, `10.34911/rdnt.xs6s88`


Manual queue remains: confirm residual title mismatches against authors/publisher; seek explicit source license grants and commercial permissions; verify dataset release manifests and applicability of split arithmetic before changing counts; inspect annotation coverage, geography, language, and suitability on a record-by-record basis. Rechecking all records for metadata structure does not verify all underlying facts, all links, current license terms, privacy risk, or sampling bias. No new metadata field claims were created simply to increase completeness. No raw data distribution or automated removal occurred.

## Validation

See the PR checks for complete CI and generated artifact validation. Local schema and ratchet validation: all 1,400 files, zero fatal errors/new violations, 104 existing grandfathered exceptions after pruning eight resolved exceptions only against trusted historical base. Regression tests assert corrected DOI URL/BibTeX consistency, data vs paper identity, documented split discrepancies, AudioSet scope and archive path preservation.

- Reconciled metadata/audit regression suite: 29 passed (including 4 new tests). Initial full-suite attempt was started before reconciling the historical duplicate-source expectation; it cannot serve as a final green result.
- Deterministic catalog generation: two byte-identical outputs; SHA-256 `78f49c23a66dc99e20ec219c3cd1d443e8a2d2511801043173e6b23e30a2e7de`.

Final independent integration checks: strict catalog generation and API v1.0
generation/verify-only both passed against all 1,400 records, 1,400 detail
snapshots and seven categories. All 24 existing Phase 4 graded search query
top-five results were unchanged after these metadata corrections
(P@5 0.491667, MRR 0.972222, nDCG@5 0.902553).
