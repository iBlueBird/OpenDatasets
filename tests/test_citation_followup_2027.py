"""Regression coverage for publisher-backed January 2027 citation corrections."""

from pathlib import Path
import json

import pytest

DATA = Path(__file__).resolve().parents[1] / "data" / "datasets"


@pytest.mark.parametrize(
    ("dataset_id", "doi", "author_count"),
    [
        ("ptb-xl", "10.1038/s41597-020-0495-6", 7),
        ("m4-forecasting-competition", "10.1016/j.ijforecast.2019.04.014", 3),
        ("voxconverse", "10.21437/Interspeech.2020-2337", 5),
        ("indicnlg-suite", "10.18653/v1/2022.emnlp-main.360", 9),
        ("crema-d", "10.1109/TAFFC.2014.2336244", 6),
        ("dex-ycb", "10.1109/CVPR46437.2021.00893", 12),
        ("fleurs", "10.1109/SLT54892.2023.10023141", 9),
    ],
)
def test_publication_doi_and_citation_agree(dataset_id, doi, author_count):
    """Keep the verified paper DOI, source and export aligned."""
    record = json.loads((DATA / f"{dataset_id}.json").read_text(encoding="utf-8"))
    citation = record["citation"]
    assert record["id"] == dataset_id
    assert citation["doi"] == doi
    assert citation["paper_url"] == f"https://doi.org/{doi}"
    assert doi in citation["bibtex"]
    assert len(citation["authors"]) == author_count
    assert any(ref["type"] == "original_paper" for ref in record["source_references"])


@pytest.mark.parametrize("dataset_id", ["cifar-10", "cifar-100"])
def test_cifar_technical_report_has_sole_author(dataset_id):
    """The report's author and the dataset contributors are distinct."""
    record = json.loads((DATA / f"{dataset_id}.json").read_text(encoding="utf-8"))
    citation = record["citation"]
    assert citation["authors"] == ["Alex Krizhevsky"]
    assert "author={Krizhevsky, Alex}" in citation["bibtex"].replace(" = ", "=")
    assert "Vinod Nair" in record["description"]
    assert "Geoffrey Hinton" in record["description"]
