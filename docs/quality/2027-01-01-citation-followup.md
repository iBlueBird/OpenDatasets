# Citation follow-up — seven publisher-verified records

Review date: 2027-01-01. Started with the [Phase 7 unresolved DOI queue](phase7-metadata.md#doi-retry-and-outstanding-limitations).
The exact paper IDs below were checked against original publisher or official
bibliographic sources and independently retrieved using Crossref
`https://api.crossref.org/works/<DOI>`. All seven returned matching
title and author metadata. This is a bounded correction, not a claim that
all 40 historical unresolved identifiers or every record in the catalog have
been independently checked.

| Record | Previous DOI | Correct publication DOI | Publisher / source evidence |
|---|---|---|---|
| `ptb-xl` | 10.1038/s41597-020-0386-4 | 10.1038/s41597-020-0495-6 | [Scientific Data](https://www.nature.com/articles/s41597-020-0495-6) |
| `m4-forecasting-competition` | 10.1016/j.ijforecast.2019.04.144 | 10.1016/j.ijforecast.2019.04.014 | [Elsevier article](https://www.sciencedirect.com/science/article/pii/S0169207019301128) |
| `voxconverse` | 10.21437/Interspeech.2020-2139 | 10.21437/Interspeech.2020-2337 | [ISCA archive](https://www.isca-archive.org/interspeech_2020/chung20_interspeech.html) |
| `indicnlg-suite` | 10.18653/v1/2022.findings-emnlp.592 | 10.18653/v1/2022.emnlp-main.360 | [ACL Anthology](https://aclanthology.org/2022.emnlp-main.360/) |
| `crema-d` | 10.1109/TAFFC.2014.2315612 | 10.1109/TAFFC.2014.2336244 | [NLM publication record](https://pubmed.ncbi.nlm.nih.gov/25653738/) |
| `dex-ycb` | 10.1109/CVPR42600.2021.01519 | 10.1109/CVPR46437.2021.00893 | [IEEE Xplore](https://ieeexplore.ieee.org/abstract/document/9578786), [author preprint](https://arxiv.org/abs/2104.04631) |
| `fleurs` | 10.1109/SLT54892.2023.10023140 | 10.1109/SLT54892.2023.10023141 | [IEEE Xplore](https://ieeexplore.ieee.org/document/10023141/), [Google Research](https://research.google/pubs/fleurs-few-shot-learning-evaluation-of-universal-representations-of-speech/) |

The published records also establish the correct author lists for VoxConverse
(5), IndicNLG (9; main EMNLP, not Findings), DexYCB (12), and FLEURS (9). The
record, citation URL, BibTeX and source reference now agree. A preprint is
retained where it was already present and matches the paper. No missing DOI
was guessed; dataset archive identifiers are distinct from paper DOIs.

The remaining 33 distinct original queue entries remain pending this follow-up.
Unreachable or ambiguous identifiers are not proof of invalidity. All dataset
IDs, slugs, sources other than corrected paper references, and dataset license
and sample-count claims are unchanged. No raw data downloaded, no record
added/deleted, and no inference about validity or suitability was made.

Local validation: schema/ratchet passed all 5,000 records (0 fatal/new, 104
unchanged grandfathered warnings). Required full CI and browser checks remain
separate merge gates.
Targeted validation: 100 Python tests passed (citation regression, metadata
validation, API, and curated relationships). All 5,000 unique IDs/slugs and
record counts are retained; all seven edited records keep license, sample
count, size, task, modality and homepage. Ruff and `git diff --check` passed.
