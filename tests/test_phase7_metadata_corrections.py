"""Regression coverage for Phase 7 verified metadata corrections.

This test verifies recorded source evidence; it does not fetch remote data or
claim that dataset payload or other scientific assertions have been audited.
"""

from pathlib import Path
import json

DATA = Path(__file__).resolve().parents[1] / "data" / "datasets"


def record(dataset_id):
    return json.loads((DATA / f"{dataset_id}.json").read_text(encoding="utf-8"))


def test_corrected_doi_consistency():
    corrected = {
        "ai2d": "10.1007/978-3-319-46493-0_15",
        "fashioniq": "10.1109/cvpr46437.2021.01115",
        "ithaca365": "10.1109/cvpr52688.2022.02069",
        "flickr30k-entities": "10.1109/iccv.2015.303",
        "a-okvqa": "10.1007/978-3-031-20074-8_9",
        "prima-layout-analysis": "10.1109/icdar.2009.271",
        "calvin-robot-manipulation": "10.1109/lra.2022.3180108",
        "culane": "10.1609/aaai.v32i1.12301",
        "apolloscape": "10.1109/cvprw.2018.00141",
        "ai4i-predictive-maintenance": "10.1109/ai4i49448.2020.00023",
        "penn-fudan": "10.1007/978-3-540-76386-4_17",
        "nlvr2": "10.18653/v1/p19-1644",
        "visual7w": "10.1109/cvpr.2016.540",
        "contactpose": "10.1007/978-3-030-58601-0_22",
        "audioset": "10.1109/icassp.2017.7952261",
        "dair-v2x": "10.1109/cvpr52688.2022.02067",
        "winoground": "10.1109/cvpr52688.2022.00517",
        "visdial": "10.1109/cvpr.2017.121",
        "homes-of-new-york-dobb-e": "10.48550/arXiv.2311.16098",
        "phenobench": "10.48550/arXiv.2306.04557",
        "maniskill-3-demos": "10.48550/arXiv.2410.00425",
        "amos22": "10.48550/arXiv.2206.08023",
    }
    for dataset_id, doi in corrected.items():
        dataset = record(dataset_id)
        citation = dataset["citation"]
        assert citation["doi"].lower() == doi.lower()
        assert citation["paper_url"].lower() == f"https://doi.org/{doi}".lower()
        assert doi.lower() in citation["bibtex"].lower()
        assert any(source["url"].lower() == f"https://doi.org/{doi}".lower() for source in dataset["source_references"])


def test_physionet_paper_and_data_identifiers_are_distinct():
    datasets = {
        "cebs-database": "10.13026/C2KW23",
        "mit-bih-atrial-fibrillation": "10.13026/C2MW2D",
        "mit-bih-noise-stress-test": "10.13026/C2HS3T",
    }
    for dataset_id, doi in datasets.items():
        dataset = record(dataset_id)
        citation = dataset["citation"]
        assert citation.get("doi", "").lower() != doi.lower()
        assert any(
            source["type"] == "repository" and doi.lower() in source["url"].lower()
            for source in dataset["source_references"]
        )
        assert any(
            source["type"] == "original_paper" and source["url"] == citation["paper_url"]
            for source in dataset["source_references"]
        )
        assert len({r["url"] for r in dataset["source_references"]}) == len(dataset["source_references"])


def test_uncertain_publisher_counts_are_not_invented():
    for dataset_id, total, split_sum in (
        ("quac", 98407, 98275),
        ("whu-building", 8189, 8188),
    ):
        dataset = record(dataset_id)
        sample = dataset["sample_count"]
        assert sample["total"] == total
        assert sum(sample["splits"].values()) == split_sum
        assert "discrep" in dataset["verification"]["notes"].lower() or (
            "discrep" in dataset["provenance"]["curation_notes"].lower()
        )


def test_audioset_license_scope_and_fmow_archives():
    dataset = record("audioset")
    assert "underlying third-party YouTube recordings" in dataset["license"]["notes"]
    assert "CC BY-SA 4.0" in dataset["license"]["notes"]
    fmow = record("fmow")
    archive = next(r for r in fmow["source_references"] if r["type"] == "archive")
    assert "fmow-full/" in archive["notes"] and "fmow-rgb/" in archive["notes"]
