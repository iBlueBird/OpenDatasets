"""Deterministic incremental monitoring, failure handling and network budget tests."""

import copy
import json
from pathlib import Path

import pytest

from scripts import monitor_dataset_quality as quality

DATA = Path(__file__).resolve().parents[1] / "data" / "datasets"


def record(dataset_id: str, *, doi="10.1000/example", title="Example paper"):
    result = json.loads((DATA / "iris.json").read_text())
    result.update(id=dataset_id, slug=dataset_id, name="Example dataset")
    result["citation"].update(doi=doi, paper_title=title)
    return result


def test_offline_full_then_incremental_reuse(monkeypatch):
    records = [record("alpha"), record("beta"), record("gamma", doi="10.1000/other")]
    calls = []
    original = quality.screen_incremental_duplicates

    def duplicate_scan(items, changed):
        calls.append(set(changed))
        return original(items, changed)

    monkeypatch.setattr(quality, "screen_incremental_duplicates", duplicate_scan)
    monkeypatch.setattr(quality, "verify_single_doi", lambda *a, **k: pytest.fail("Offline requested network"))
    before = copy.deepcopy(records)
    first, state = quality.monitor(records, quality.empty_state(), now="2026-12-29T12:00:00+00:00")
    assert first["new_or_changed_ids"] == ["alpha", "beta", "gamma"]
    assert first["citation_review"]["citation_targets"] == 2
    assert first["citation_review"]["not_yet_observed"] == 2
    second, state = quality.monitor(records, state, now="2026-12-29T12:01:00+00:00")
    assert second["catalog_sha256"] == first["catalog_sha256"]
    assert second["duplicate_review"]["matches"] == first["duplicate_review"]["matches"]
    assert second["duplicate_review"]["incremental_comparisons"] == 0
    assert records == before
    records[1]["description"] += " Changed."
    final, state = quality.monitor(records[:2], state, now="2026-12-29T12:02:00+00:00")
    assert final["new_or_changed_ids"] == ["beta"]
    assert final["removed_ids"] == ["gamma"]
    assert all(m["dataset_a"]["id"] != "gamma" and m["dataset_b"]["id"] != "gamma" for m in state["duplicate_matches"])
    assert calls == [{"alpha", "beta", "gamma"}, set(), {"beta"}]


def test_identical_doi_with_conflicting_titles_is_not_deduplicated():
    targets = quality.citation_targets([record("a"), record("b"), record("c", title="Different title")])
    assert len(targets) == 2
    assert sorted(len(t["dataset_ids"]) for t in targets.values()) == [1, 2]


def test_oldest_attempt_rotation_rate_limit_and_changed_citation(monkeypatch):
    records = [record("a", doi="10.1000/a"), record("b", doi="10.1000/b"), record("c", doi="10.1000/c")]
    seen = []

    def verifier(target, **kwargs):
        assert kwargs["budget"].try_consume_request()[0]
        seen.append(target["dataset_id"])
        return {"outcome": "rate_limited", "notes": ["HTTP 429"]}

    monkeypatch.setattr(quality, "verify_single_doi", verifier)
    report, state = quality.monitor(
        records, quality.empty_state(), live=True, max_dois=3, now="2026-12-29T12:00:00+00:00"
    )
    assert report["citation_review"]["attempted"] == 1
    assert report["citation_review"]["requests_made"] == 1
    assert report["citation_review"]["latest_observation_counts"] == {"rate_limited": 1}
    assert report["citation_review"]["review_required"] == 1
    report, state = quality.monitor(records, state, live=True, max_dois=3, now="2026-12-29T12:01:00+00:00")
    assert seen[0] != seen[1]
    assert report["citation_review"]["not_yet_observed"] == 1
    # A changed title invalidates the old observation, not the entire catalog.
    changed = next(r for r in records if r["id"] == seen[0])
    changed["citation"]["paper_title"] = "A new paper title"
    report, state = quality.monitor(records, state, now="2026-12-29T12:02:00+00:00")
    assert len(state["doi_observations"]) == 1
    assert report["citation_review"]["not_yet_observed"] == 2


def test_budget_skip_preserves_unknown_not_checked(monkeypatch):
    def verifier(target, **kwargs):
        budget = kwargs["budget"]
        assert budget.try_consume_request()[0]
        assert not budget.try_consume_request()[0]
        return {"outcome": "inconclusive", "notes": ["Global request budget exhausted"]}

    monkeypatch.setattr(quality, "verify_single_doi", verifier)
    report, state = quality.monitor([record("a")], quality.empty_state(), live=True, max_requests=1)
    assert report["citation_review"]["attempted"] == 0
    assert report["citation_review"]["requests_made"] == 1
    assert report["citation_review"]["budget_exhausted"]
    assert report["citation_review"]["not_yet_observed"] == 1
    assert not state["doi_observations"]


def test_weak_registry_response_is_not_marked_verified():
    target = {"citation": {"paper_title": "Expected title"}}
    result = quality.compact_observation({"outcome": "valid_doi", "external_metadata": {}}, target, "time")
    assert result["outcome"] == "inconclusive"
    assert result["review_required"]
    result = quality.compact_observation(
        {"outcome": "valid_doi", "external_metadata": {"title": "Different title", "source": "crossref"}},
        target,
        "time",
    )
    assert result["review_required"]
    assert not result["normalized_title_exact"]


def test_corrupt_state_refuses_to_reset(tmp_path):
    path = tmp_path / "state.json"
    path.write_text('{"version":"unsupported"}')
    with pytest.raises(ValueError):
        quality.load_state(path)


def test_cli_rejects_paths_inside_canonical_directory(tmp_path):
    with pytest.raises(SystemExit):
        quality.main(["--state-file", str(DATA / "iris.json"), "--output", str(tmp_path / "report.json")])


def test_scoped_candidates_equivalent_to_full_filter():
    from scripts.audit_semantic_duplicates import generate_candidate_pairs

    records = [
        record("a"),
        record("b"),
        record("c", doi="10.1000/c"),
        record("d", doi="10.1000/d"),
        record("e", title="Irrelevant"),
    ]
    records[2]["name"] = "Example dataset one"
    records[3]["name"] = "Example datasets"
    records[4]["name"] = "Different remote source"
    affected = {1, 3}
    for threshold in (0.0, 0.6, 0.8, 1.0):
        full = generate_candidate_pairs(records, fuzzy_threshold=threshold)
        expected = {(i, j) for i, j in full if i in affected or j in affected}
        assert generate_candidate_pairs(records, fuzzy_threshold=threshold, affected_indices=affected) == expected
    assert generate_candidate_pairs(records, affected_indices=set()) == set()
