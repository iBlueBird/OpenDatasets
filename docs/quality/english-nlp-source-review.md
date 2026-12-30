# English NLP expansion — source review (2026-12-30)

Scope: 50 additional English-language dataset metadata records and a separate 12-entry curated collection drawn from existing catalog records. Before: 1,500; after: 1,550. No raw data files, participant data, or models were downloaded or redistributed.

## Evidence and limitations

- Queried the Hugging Face dataset API for public English-language dataset records; reviewed each source card and confirmed each of the 50 homepage links returned HTTP 200. Descriptions are concise paraphrases of source documentation, not claims from raw-data experiments.
- The publisher field identifies the documented source/Hub distribution; the original dataset paper or repository is separately linked when it could be verified. Upstream dataset editions and access terms remain authoritative.
- 46 additional source-linked documents were reachable; 37 citations have title/author evidence from original paper pages; 12 DOI values matched source titles in Crossref. Omitted unverifiable bibliographic fields and release dates rather than guessing.
- 19 records have source-declared counts with units; all other counts, sizes and dates were left unspecified where not confirmed. No claims of independently measured counts.
- Declared license scope: 24 open/permissive, 11 non-commercial, 15 unknown or unresolved. A declared distribution license is not a blanket guarantee of rights in constituent data.
- The 15 uncertain cases retain provisional verification and unknown commercial use, including social-media, scholarly, transcript and public-domain notice scope. Check the original source terms before use.
- Disfl-QA and XSum Factuality are distinct annotation resources derived from existing SQuAD 2.0 and XSum records; they must not be treated as independent corpora. No changes were made to existing dataset files.
- Initial incremental duplicate screener run compared 6,837 candidate pairs involving the 50 added records; zero matches. This is candidate screening, not proof that text contents have no overlap.
- The English NLP research collection includes 12 distinct existing records; original eight collection memberships and URLs are retained.

## Record-level evidence

| Record | Source card (HTTP 200) | License declaration | Additional verified reference |
| --- | --- | --- | --- |
| `rewardbench` | [allenai/reward-bench](https://huggingface.co/datasets/allenai/reward-bench) | verified_open | [Source](https://arxiv.org/abs/2403.13787) |
| `pes2o` | [allenai/peS2o](https://huggingface.co/datasets/allenai/peS2o) | verified_open | [Source](https://github.com/allenai/s2orc) |
| `mathqa` | [allenai/math_qa](https://huggingface.co/datasets/allenai/math_qa) | verified_open | [Source](https://aclanthology.org/N19-1245/) |
| `quartz` | [allenai/quartz](https://huggingface.co/datasets/allenai/quartz) | verified_open | Not verified |
| `frames-benchmark` | [google/frames-benchmark](https://huggingface.co/datasets/google/frames-benchmark) | verified_open | [Source](https://arxiv.org/abs/2409.12941) |
| `deepsearchqa` | [google/deepsearchqa](https://huggingface.co/datasets/google/deepsearchqa) | verified_open | [Source](https://storage.googleapis.com/deepmind-media/DeepSearchQA/DeepSearchQA_benchmark_paper.pdf) |
| `facts-grounding-public` | [google/FACTS-grounding-public](https://huggingface.co/datasets/google/FACTS-grounding-public) | verified_open | [Source](https://storage.googleapis.com/deepmind-media/FACTS/FACTS_grounding_paper.pdf) |
| `airdialogue` | [google/air_dialogue](https://huggingface.co/datasets/google/air_dialogue) | verified_non_commercial | [Source](https://aclanthology.org/D18-1419/) |
| `wikiprofile` | [google/WikiProfile](https://huggingface.co/datasets/google/WikiProfile) | verified_open | [Source](https://arxiv.org/abs/2602.14080) |
| `cfq` | [google-research-datasets/cfq](https://huggingface.co/datasets/google-research-datasets/cfq) | unknown | [Source](https://arxiv.org/abs/1912.09713) |
| `poem-sentiment` | [google-research-datasets/poem_sentiment](https://huggingface.co/datasets/google-research-datasets/poem_sentiment) | verified_open | [Source](https://arxiv.org/abs/2011.02686) |
| `google-wellformed-query` | [google-research-datasets/google_wellformed_query](https://huggingface.co/datasets/google-research-datasets/google_wellformed_query) | verified_open | [Source](https://github.com/google-research-datasets/query-wellformedness) |
| `disfl-qa` | [google-research-datasets/disfl_qa](https://huggingface.co/datasets/google-research-datasets/disfl_qa) | verified_open | [Source](https://github.com/google-research-datasets/disfl-qa) |
| `totto` | [google-research-datasets/totto](https://huggingface.co/datasets/google-research-datasets/totto) | unknown | [Source](https://arxiv.org/abs/2004.14373) |
| `gap-coreference` | [google-research-datasets/gap](https://huggingface.co/datasets/google-research-datasets/gap) | unknown | [Source](https://arxiv.org/abs/1810.05201) |
| `xsum-factuality` | [google-research-datasets/xsum_factuality](https://huggingface.co/datasets/google-research-datasets/xsum_factuality) | verified_open | [Source](https://aclanthology.org/2020.acl-main.173/) |
| `coarse-discourse` | [google-research-datasets/coarse_discourse](https://huggingface.co/datasets/google-research-datasets/coarse_discourse) | unknown | [Source](https://github.com/google-research-datasets/coarse-discourse) |
| `timedial` | [google-research-datasets/time_dial](https://huggingface.co/datasets/google-research-datasets/time_dial) | verified_non_commercial | [Source](https://arxiv.org/abs/2106.04571) |
| `summedits` | [Salesforce/summedits](https://huggingface.co/datasets/Salesforce/summedits) | verified_open | [Source](https://github.com/salesforce/factualNLG) |
| `summhay` | [Salesforce/summary-of-a-haystack](https://huggingface.co/datasets/Salesforce/summary-of-a-haystack) | verified_open | [Source](https://arxiv.org/abs/2407.01370) |
| `herb` | [Salesforce/HERB](https://huggingface.co/datasets/Salesforce/HERB) | verified_non_commercial | [Source](https://arxiv.org/abs/2506.23139) |
| `hard2verify` | [Salesforce/Hard2Verify](https://huggingface.co/datasets/Salesforce/Hard2Verify) | verified_non_commercial | [Source](https://arxiv.org/abs/2510.13744) |
| `orca-math-word-problems-200k` | [microsoft/orca-math-word-problems-200k](https://huggingface.co/datasets/microsoft/orca-math-word-problems-200k) | verified_open | [Source](https://arxiv.org/abs/2402.14830) |
| `recoreact` | [microsoft/RecoReact](https://huggingface.co/datasets/microsoft/RecoReact) | verified_open | Not verified |
| `crd3` | [microsoft/crd3](https://huggingface.co/datasets/microsoft/crd3) | unknown | [Source](https://aclanthology.org/2020.acl-main.459/) |
| `metalwoz` | [microsoft/meta_woz](https://huggingface.co/datasets/microsoft/meta_woz) | unknown | [Source](https://www.microsoft.com/en-us/research/project/metalwoz/) |
| `babi-qa` | [facebook/babi_qa](https://huggingface.co/datasets/facebook/babi_qa) | verified_open | [Source](https://arxiv.org/abs/1502.05698) |
| `empathetic-dialogues` | [facebook/empathetic_dialogues](https://huggingface.co/datasets/facebook/empathetic_dialogues) | verified_non_commercial | [Source](https://arxiv.org/abs/1811.00207) |
| `md-gender-bias` | [facebook/md_gender_bias](https://huggingface.co/datasets/facebook/md_gender_bias) | unknown | [Source](https://aclanthology.org/2020.emnlp-main.23/) |
| `imppres` | [facebook/imppres](https://huggingface.co/datasets/facebook/imppres) | verified_non_commercial | [Source](https://aclanthology.org/2020.acl-main.768/) |
| `curiosity-dialogs` | [facebook/curiosity_dialogs](https://huggingface.co/datasets/facebook/curiosity_dialogs) | verified_non_commercial | [Source](https://aclanthology.org/2020.emnlp-main.655/) |
| `lcfo` | [facebook/LCFO](https://huggingface.co/datasets/facebook/LCFO) | verified_non_commercial | [Source](https://arxiv.org/abs/2412.08268) |
| `webquestions` | [stanfordnlp/web_questions](https://huggingface.co/datasets/stanfordnlp/web_questions) | unknown | Not verified |
| `concurrentqa` | [stanfordnlp/concurrentqa](https://huggingface.co/datasets/stanfordnlp/concurrentqa) | unknown | [Source](https://aclanthology.org/2023.tacl-1.51/) |
| `blimp` | [nyu-mll/blimp](https://huggingface.co/datasets/nyu-mll/blimp) | verified_open | [Source](https://arxiv.org/abs/1912.00582) |
| `crows-pairs` | [nyu-mll/crows_pairs](https://huggingface.co/datasets/nyu-mll/crows_pairs) | verified_open | [Source](https://aclanthology.org/2020.emnlp-main.154/) |
| `pg19` | [deepmind/pg19](https://huggingface.co/datasets/deepmind/pg19) | unknown | [Source](https://arxiv.org/abs/1911.05507) |
| `peerqa` | [UKPLab/PeerQA](https://huggingface.co/datasets/UKPLab/PeerQA) | verified_non_commercial | [Source](https://arxiv.org/abs/2502.13668) |
| `scicoqa` | [UKPLab/scicoqa](https://huggingface.co/datasets/UKPLab/scicoqa) | verified_open | [Source](https://arxiv.org/abs/2601.12910) |
| `haluquestqa` | [UKPLab/HaluQuestQA](https://huggingface.co/datasets/UKPLab/HaluQuestQA) | verified_non_commercial | [Source](https://arxiv.org/abs/2407.11930) |
| `viggo` | [GEM/viggo](https://huggingface.co/datasets/GEM/viggo) | verified_open | Not verified |
| `sportsett-basketball` | [GEM/sportsett_basketball](https://huggingface.co/datasets/GEM/sportsett_basketball) | unknown | [Source](https://aclanthology.org/2020.intellang-1.4/) |
| `cochrane-simplification` | [GEM/cochrane-simplification](https://huggingface.co/datasets/GEM/cochrane-simplification) | unknown | [Source](https://aclanthology.org/2021.naacl-main.395/) |
| `squality` | [GEM/squality](https://huggingface.co/datasets/GEM/squality) | verified_open | [Source](https://arxiv.org/abs/2205.11465) |
| `topiocqa` | [McGill-NLP/TopiOCQA](https://huggingface.co/datasets/McGill-NLP/TopiOCQA) | verified_non_commercial | [Source](https://arxiv.org/abs/2110.00768) |
| `repliqa` | [ServiceNow/repliqa](https://huggingface.co/datasets/ServiceNow/repliqa) | verified_open | [Source](https://arxiv.org/abs/2406.11811) |
| `few-nerd` | [DFKI-SLT/few-nerd](https://huggingface.co/datasets/DFKI-SLT/few-nerd) | verified_open | [Source](https://aclanthology.org/2021.acl-long.248/) |
| `wnut2017` | [tner/wnut2017](https://huggingface.co/datasets/tner/wnut2017) | unknown | [Source](https://aclanthology.org/W17-4418/) |
| `tweetner7` | [tner/tweetner7](https://huggingface.co/datasets/tner/tweetner7) | unknown | [Source](https://arxiv.org/abs/2210.03797) |
| `ncbi-disease` | [ncbi/ncbi_disease](https://huggingface.co/datasets/ncbi/ncbi_disease) | unknown | [Source](https://www.ncbi.nlm.nih.gov/research/bionlp/Data/disease) |

The existing automated scientific review also runs on the PR. Network reachability can change after this audit; transient failures do not establish broken links.
