# Phase 4: Advanced search engine

## Audit and scope

Baseline: main after Phase 2, commit `231da726dea1b76f0f3db7ca65267c6efd74aef9`. The previous implementation matched one case-insensitive substring across name, slug, ID, description, publisher, task and tag fields, with compact hyphen variants. It ranked matches in manually weighted whole-query tiers, recomputing scores in the sort comparator. It often missed terms distributed over different fields, misspellings and equivalent research terminology. It had no autocomplete or language, format or geography filters. Modality, category, task, license, year, sort, saved filters and URLs already existed and remain compatible.

This work changes client-side discovery only: no raw data, metadata record, route manifest, canonical URL, collection, dependency, workflow, backend, external API or icon changes. The home page continues to load only the compact catalog count.

## Search behavior

- Unicode NFKC/case folding with letter, mark and number tokens (Bengali vowel signs retained), meaningful C++/C# tokens, compact dataset IDs. Exact name/ID > prefix > partial > task/tag > descriptive fields; weighted token evidence averaged so long queries do not dominate scores.
- All significant query groups must match (AND across words or recognized phrases; OR among curated aliases). Existing whole-phrase substring behavior remains. Examples: `bengali NER`, `segmenation brain tumour`, `cifaar10`, `ASR Bengali`, `RAG Bengali legal`. No general Boolean operators, quoted-phrase language or natural-language question answering.
- Conservative one-edit insertion/deletion/substitution/transposition for Latin terms of at least five letters, using identity/task/tag vocabulary rather than body text; if a strong literal vocabulary term exists, it is not treated as a spelling error. Mixed identifiers preserve their numeric suffix (e.g. CIFAR-10 versus CIFAR-100). No unrestricted fuzzy matching on short acronyms, numbers or non-Latin script.
- Native datalist autocomplete and visible keyboard/touch suggestion buttons on Explore and dataset results; suggestions are local catalog names and honor the results page's current constraints. No search history or external suggestion service. The homepage sends the query to the full search page without loading the catalog on the homepage.
- URL `q`, category, modality, task, license, year, sort, saved remain supported; new `language`, `format`, `geo` parameters combine with them and unrelated params survive changes. Examples:
  - `/datasets?q=Bengali+NER&language=bn&format=csv&geo=bangladesh&license=verified_open`
  - `/datasets/computer-vision?q=brain+tumour&modality=vision`
- New facets use only explicit language/format/coverage fields of records marked reviewed in metadata; they do not infer coverage from publisher nationality or description. Language codes normalize common ISO 639 equivalents (`ben`/ `bn`, `eng`/ `en`); variant tags remain distinct, undetermined language is excluded. File formats normalize case but not arbitrary extensions; geography is exact documented label, not hierarchical inference. All facet counts are **catalog-wide**, not predicted results for the active filter combination. License remains the existing declared status, not a new determination of commercial rights. Year remains the catalog publication year field.
- Maximum 240 query characters and 16 normalized terms; extra text beyond the limit is not searched. Unrelated query parameters and explicit sort ordering are preserved.

## Offline reproducible benchmark

Fixed 24 manually defined graded research queries across exact IDs, misspellings, combined terms, acronyms and Bengali script, with grade 3 direct match, 2 strong related, 1 adjacent topic. The qrels are intentionally small and judged from catalog metadata, not raw datasets or an exhaustive human relevance annotation. Unjudged results count as zero; precision is divided by K even for fewer than K hits. These are *judged-only* results, not absolute retrieval quality. Qrels were recorded before search implementation; eight separate natural-language paraphrase probes were frozen for feasibility exploration rather than tuning.

From the repository root, with full Git history and Node 24+:

```sh
python3 scripts/generate_catalog.py --quiet
cd frontend
npm ci
node benchmarks/search-benchmark.mjs > search-results.json
```

The benchmark retrieves the exact baseline source with `git show` at the pinned commit, executes both real filter/rank entry points on the generated catalog and a synthetic 5x catalog with unique synthetic IDs. The 7,000-record scale is replicated metadata for latency only, not 7,000 new datasets. Four rounds of 24 distinct queries (96 samples per engine), fresh per-engine objects for cold first-query timing. Warm median and P95 describe search/filter/sort logic, not download, UI rendering or browser responsiveness.

Measured candidate-index implementation run on 1,400 records (Node 24.24.0):

| Judged metric | Previous | Phase 4 |
|---|---:|---:|
| Precision@5 | 0.2417 | 0.4917 |
| MRR | 0.5000 | 0.9722 |
| nDCG@5 | 0.4271 | 0.9026 |

| Catalog | Previous median / P95 | Phase 4 median / P95 |
|---|---:|---:|
| 1,400 | 9.35 / 19.04 ms | 7.19 / 15.94 ms |
| 7,000 synthetic | 67.29 / 144.47 ms | 40.17 / 98.98 ms |

Cold first query builds an in-memory postings vocabulary and normalized documents: 1,400 records ~381 ms versus ~12 ms before; at 7,000 ~3.46 s versus ~187 ms before on this machine. The browser now warms the already-loaded catalog in 48-record idle slices (timer fallback) before subsequent searches, rather than blocking on the entire warmup. A direct query can still pay the remaining cold index cost. No guarantees for low-end devices or very large catalogs; Phase 5 should measure memory, worker/index serialization and cold-start tradeoffs further. Score and postings caches use weak catalog/record identity; only one recent query retains its score/candidate cache, so no permanent per-query history. The current approach is intended for the current static catalog size.

Raw output: [graded queries, latency and per-query rankings](phase4-search-benchmark.json).

## Semantic feasibility (experiment only)

Optional offline corpus-local TF-IDF + 96-component truncated SVD (latent semantic indexing), run in an existing scientific Python environment; no embedding model or dependency is shipped, no remote service or vector DB. Reproduce with Python, NumPy, SciPy and scikit-learn already installed (tested NumPy 2.3.5, SciPy 1.17.0, scikit-learn 1.8.0):

```sh
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python3 frontend/benchmarks/semantic-feasibility.py
```

| Evaluation | Improved lexical P@5 / MRR / nDCG@5 | LSA P@5 / MRR / nDCG@5 |
|---|---:|---:|
| 24 graded queries | .492 / .972 / .903 | .392 / .581 / .539 |
| 8 paraphrase probes | .000 / .000 / .000 | .225 / .427 / .332 |

LSA fit took about 1.99 s; 1,400 x 96 float64 latent matrix ~1.08 MB, before vocabulary and model overhead. It retrieved some conceptually related results on long free-form probes, but underperformed improved lexical ranking overall and the tiny probe set provides no generalizable evidence for a semantic deployment. The lexical AND strategy deliberately does not interpret long natural-language questions; future separately reviewed work could collect independent paraphrase judgments, compare hybrid retrieval, measure download/cold-start/memory and add a model only if benefits are robust. Neither LSA artifacts nor a trained model are included in the app. [Raw optional experiment](phase4-semantic-feasibility.json).

## Validation and limitations

Local frontend and production build validation, GitHub CI, both CodeQL analyses and separate code-scanning gate, and real Chromium results are reported on the Phase 4 pull request. Dataset and sitemap integrity are checked against the authoritative baseline. Existing Vite bundle-size advisory remains; this phase adds only local code and no dependencies. The current benchmark is a fixed small relevance set, not a statistically powered independent test or a claim of perfect results; real relevance judgments from researchers are the next step.
