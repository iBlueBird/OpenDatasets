"""Optional offline LSA feasibility experiment; no production dependency/model.

Usage: python frontend/benchmarks/semantic-feasibility.py
Run with an existing NumPy/scikit-learn environment. It compares the same
metadata and fixed qrels; does not write or redistribute any catalog data.
"""
import json
import math
from pathlib import Path
from time import perf_counter

import numpy as np
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.preprocessing import normalize

HERE = Path(__file__).resolve().parent
catalog = json.loads((HERE.parent / "public/data/catalog.json").read_text())
queries = json.loads((HERE / "search-queries.json").read_text())
probes = json.loads((HERE / "semantic-probes.json").read_text())
slugs = [row["slug"] for row in catalog]
assert all(slug in slugs for query in queries + probes for slug in query["relevant"])
texts = [
    " ".join([row["name"], row["name"], row["id"], row["description"],
              row["publisher"]["name"], *row["tasks"], *row["tags"], *row["modalities"],
              *row.get("languages", []), *row.get("geographic_coverage", [])])
    for row in catalog
]
start = perf_counter()
# An intentionally modest, corpus-local unsupervised latent semantic index.
# No Internet, language model, API, or persisted embeddings.
vectorizer = TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True)
matrix = vectorizer.fit_transform(texts)
svd = TruncatedSVD(n_components=96, n_iter=7, random_state=42)
latent = normalize(svd.fit_transform(matrix))
fit_ms = (perf_counter() - start) * 1000

def evaluate(group):
    rows = []
    for query in group:
        start = perf_counter()
        vector = normalize(svd.transform(vectorizer.transform([query["query"]])))[0]
        scores = latent @ vector
        order = sorted(range(len(slugs)), key=lambda i: (-scores[i], slugs[i]))
        # An out-of-vocabulary or non-positive score is not a retrieval hit.
        ranked = [slugs[i] for i in order if scores[i] > 0]
        rel = query["relevant"]
        gains = [rel.get(slug, 0) for slug in ranked[:5]]
        def dcg(gs):
            return sum((2**g-1)/math.log2(i+2) for i,g in enumerate(gs))
        ideal = dcg(sorted(rel.values(), reverse=True)[:5])
        rr = next((1/(i+1) for i,slug in enumerate(ranked) if rel.get(slug,0)>0),0)
        rows.append({"query":query["query"],"precisionAt5":sum(g>0 for g in gains)/5,
                     "mrr":rr,"ndcgAt5":dcg(gains)/ideal if ideal else 0,
                     "latencyMs":(perf_counter()-start)*1000,"top5":ranked[:5]})
    return {"summary":{key:float(np.mean([r[key] for r in rows])) for key in
                       ("precisionAt5","mrr","ndcgAt5","latencyMs")},"records":rows}

print(json.dumps({"fitMs":fit_ms,"components":96,"matrixShape":matrix.shape,
                  "latentBytes":latent.nbytes,
                  "gradedQueries":evaluate(queries),"paraphrases":evaluate(probes)},indent=2))
