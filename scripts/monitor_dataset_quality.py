#!/usr/bin/env python3
"""Read-only incremental metadata quality monitoring (Phase 8).

Local quality indicators describe recorded documentation, not data quality or
permission. Network observations are review evidence, never metadata edits.
"""

from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
from typing import Any

from jsonschema.validators import validator_for

REPO_ROOT = Path(__file__).resolve().parents[1]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from scripts.audit_metadata_quality import audit_catalog_metadata_quality  # noqa: E402
from scripts.pr_doi_validator import DOI_RATE_LIMITED, verify_single_doi  # noqa: E402
from scripts.pr_duplicate_screener import screen_incremental_duplicates  # noqa: E402
from scripts.pr_url_validator import NetworkBudget  # noqa: E402
from scripts.validation_helpers import normalize_doi, normalize_title  # noqa: E402

VERSION = "1"
MAX_STATE_BYTES = 8 * 1024 * 1024


def digest(value: Any) -> str:
    return hashlib.sha256(
        json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()
    ).hexdigest()


def load_records(data_dir: Path, schema_path: Path) -> list[dict[str, Any]]:
    schema = json.loads(schema_path.read_text(encoding="utf-8"))
    validator_type = validator_for(schema)
    validator_type.check_schema(schema)
    validator = validator_type(schema)
    records = []
    ids, slugs = set(), set()
    for path in sorted(data_dir.glob("*.json")):
        if path.is_symlink():
            raise ValueError(f"Unexpected symlink: {path.name}")
        record = json.loads(path.read_text(encoding="utf-8"))
        errors = list(validator.iter_errors(record))
        if errors:
            raise ValueError(f"Schema error in {path.name}: {errors[0].message}")
        did, slug = record["id"], record["slug"]
        if did != path.stem or did in ids or slug in slugs:
            raise ValueError(f"Duplicate or mismatched identity: {path.name}")
        ids.add(did)
        slugs.add(slug)
        records.append(record)
    if not records:
        raise ValueError("Empty catalog; refusing to overwrite monitoring state")
    return records


def empty_state() -> dict[str, Any]:
    return {"version": VERSION, "fingerprints": {}, "duplicate_matches": [], "doi_observations": {}}


def load_state(path: Path) -> dict[str, Any]:
    if not path.exists():
        return empty_state()
    if path.is_symlink() or not path.is_file() or path.stat().st_size > MAX_STATE_BYTES:
        raise ValueError("Invalid or oversized quality monitoring state")
    state = json.loads(path.read_text(encoding="utf-8"))
    if (
        not isinstance(state, dict)
        or state.get("version") != VERSION
        or not isinstance(state.get("fingerprints"), dict)
        or not isinstance(state.get("duplicate_matches"), list)
        or not isinstance(state.get("doi_observations"), dict)
    ):
        raise ValueError("Unsupported or malformed monitoring state; preserve for manual review")
    for key, value in state["fingerprints"].items():
        if not isinstance(key, str) or not isinstance(value, str) or len(value) != 64:
            raise ValueError("Malformed record fingerprint")
    for match in state["duplicate_matches"]:
        if not isinstance(match, dict) or not isinstance(match.get("pair_id"), str):
            raise ValueError("Malformed duplicate observation")
        for side in ("dataset_a", "dataset_b"):
            if not isinstance(match.get(side), dict) or not isinstance(match[side].get("id"), str):
                raise ValueError("Malformed duplicate observation identity")
    for key, value in state["doi_observations"].items():
        if not isinstance(key, str) or not isinstance(value, dict):
            raise ValueError("Malformed DOI observation")
        if not isinstance(value.get("checked_at"), str) or not isinstance(value.get("outcome"), str):
            raise ValueError("Malformed DOI observation status")
    return state


def citation_targets(records: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Deduplicate identical citation evidence, not DOI alone (titles can disagree)."""
    targets: dict[str, dict[str, Any]] = {}
    for record in records:
        citation = record.get("citation") or {}
        raw = citation.get("doi")
        if not isinstance(raw, str) or not raw.strip():
            continue
        norm = normalize_doi(raw)
        identity = {
            "doi": norm,
            "paper_title": normalize_title(citation.get("paper_title", "")),
            "authors": sorted(normalize_title(a) for a in citation.get("authors", [])),
        }
        key = digest(identity)
        if key not in targets:
            targets[key] = {
                "dataset_id": record["id"],
                "dataset_name": record["name"],
                "doi": raw,
                "citation": {k: citation[k] for k in ("paper_title", "authors") if k in citation},
                "dataset_ids": [],
                "normalized_doi": norm,
            }
        targets[key]["dataset_ids"].append(record["id"])
    return targets


def select_citations(targets: dict[str, Any], observations: dict[str, Any], limit: int) -> list[str]:
    """First observe unseen/changed citations, then oldest attempts (including transient errors)."""
    return sorted(targets, key=lambda key: (observations.get(key, {}).get("checked_at", ""), key))[:limit]


def compact_observation(result: dict[str, Any], target: dict[str, Any], timestamp: str) -> dict[str, Any]:
    remote = result.get("external_metadata") or {}
    expected = target["citation"].get("paper_title", "")
    remote_title = remote.get("title")
    title_exact = bool(
        expected and isinstance(remote_title, str) and normalize_title(expected) == normalize_title(remote_title)
    )
    # Registry metadata match is evidence, not a global verification statement.
    outcome = result["outcome"]
    if outcome in ("valid_doi", "datacite_only_doi") and not remote_title:
        outcome = "inconclusive"
    authors = remote.get("authors") or []
    # Structured, bounded provenance. No arbitrary response body is persisted.
    return {
        "checked_at": timestamp,
        "outcome": outcome,
        "handle_resolved": bool(result.get("handle_resolved")),
        "registry": remote.get("source"),
        "registry_title": remote_title[:500] if isinstance(remote_title, str) else None,
        "registry_authors": [str(a)[:160] for a in authors[:10]],
        "registry_year": remote.get("year") if isinstance(remote.get("year"), int) else None,
        "normalized_title_exact": title_exact,
        "review_required": not (outcome in ("valid_doi", "datacite_only_doi") and title_exact),
        "notes": [str(note)[:300] for note in result.get("notes", [])[:3]],
    }


def monitor(
    records: list[dict[str, Any]],
    state: dict[str, Any],
    *,
    live: bool = False,
    max_dois: int = 25,
    max_requests: int = 75,
    max_runtime: float = 45.0,
    timeout: float = 8.0,
    now: str | None = None,
) -> tuple[dict[str, Any], dict[str, Any]]:
    timestamp = now or datetime.now(timezone.utc).isoformat(timespec="seconds")
    fingerprints = {r["id"]: digest(r) for r in records}
    previous = state["fingerprints"]
    affected = {did for did, fp in fingerprints.items() if previous.get(did) != fp}
    removed = set(previous) - set(fingerprints)
    # Keep only pairs whose two endpoints still exist and were unchanged.
    retained = {
        m["pair_id"]: m
        for m in state["duplicate_matches"]
        if all(m[side]["id"] in fingerprints and m[side]["id"] not in affected for side in ("dataset_a", "dataset_b"))
    }
    delta = screen_incremental_duplicates(records, affected)
    retained.update({m["pair_id"]: m for m in delta["matches"]})
    matches = [retained[key] for key in sorted(retained)]
    targets = citation_targets(records)
    observations = {k: v for k, v in state["doi_observations"].items() if k in targets}
    selected = select_citations(targets, observations, max_dois) if live else []
    budget = NetworkBudget(max_requests=max_requests, max_runtime_seconds=max_runtime)
    attempted = []
    for key in selected:
        if budget.exhausted_reason or budget.requests_made >= max_requests:
            break
        result = verify_single_doi(targets[key], timeout=timeout, budget=budget)
        # No evidence from a budget-skipped citation: leave its previous observation untouched.
        if budget.exhausted_reason:
            break
        observations[key] = compact_observation(result, targets[key], timestamp)
        attempted.append(key)
        if result["outcome"] == DOI_RATE_LIMITED:
            break
    all_issues = [
        {
            "citation_key": k,
            "doi": targets[k]["normalized_doi"],
            "dataset_ids": targets[k]["dataset_ids"],
            **obs,
        }
        for k, obs in sorted(observations.items())
    ]
    quality = audit_catalog_metadata_quality(records, audit_task="Phase 8 monitoring", audit_date=timestamp[:10])
    next_state = {
        "version": VERSION,
        "fingerprints": fingerprints,
        "duplicate_matches": matches,
        "doi_observations": observations,
    }
    report = {
        "schema_version": VERSION,
        "run_at": timestamp,
        "catalog_sha256": digest(fingerprints),
        "catalog_records": len(records),
        "new_or_changed_ids": sorted(affected),
        "removed_ids": sorted(removed),
        "local_quality": quality,
        "duplicate_review": {
            "incremental_comparisons": delta["comparisons_evaluated"],
            "candidate_pairs_generated": delta["candidate_pairs_generated"],
            "retained_and_new_candidates": len(matches),
            "classification_counts": dict(Counter(m["classification"] for m in matches)),
            "matches": matches,
        },
        "citation_review": {
            "network_enabled": live,
            "citation_targets": len(targets),
            "unique_normalized_dois": len({t["normalized_doi"] for t in targets.values()}),
            "attempted": len(attempted),
            "requests_made": budget.requests_made,
            "budget_exhausted": budget.exhausted_reason,
            "not_yet_observed": len(targets) - len(observations),
            "latest_observation_counts": dict(Counter(o["outcome"] for o in observations.values())),
            "review_required": sum(bool(o.get("review_required", True)) for o in observations.values()),
            "observations": all_issues,
        },
        "limitations": [
            "Documentation and duplicate heuristics are review aids, not proof of data quality or duplicate identity.",
            "Registry outcomes are latest attempts, not author, license, publication edition or raw-data validation.",
            "Rate limits, timeouts, missing registry records and budget exhaustion do not prove an invalid DOI.",
            "Offline mode performs no DOI network requests; retained observations may be stale.",
            "Source health and provider revision drift are tracked by the independent existing monitors.",
        ],
    }
    return report, next_state


def atomic_write(path: Path, value: dict[str, Any], *, max_bytes: int | None = None) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    encoded = (json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + "\n").encode()
    if max_bytes is not None and len(encoded) > max_bytes:
        raise ValueError("Generated state exceeds configured size bound")
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as fp:
        temp = Path(fp.name)
        fp.write(encoded)
    try:
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=REPO_ROOT / "data/datasets")
    parser.add_argument("--schema", type=Path, default=REPO_ROOT / "schemas/dataset.v1.schema.json")
    parser.add_argument("--state-file", type=Path, default=REPO_ROOT / ".monitoring_state/quality-state.json")
    parser.add_argument("--output", type=Path, default=REPO_ROOT / "monitoring_output/dataset-quality-report.json")
    parser.add_argument("--live", action="store_true", help="Opt-in to bounded live DOI registry checks")
    parser.add_argument("--max-dois", type=int, default=25)
    parser.add_argument("--max-requests", type=int, default=75)
    parser.add_argument("--max-runtime", type=float, default=45.0)
    parser.add_argument("--timeout", type=float, default=8.0)
    args = parser.parse_args(argv)
    if not (
        1 <= args.max_dois <= 100
        and 1 <= args.max_requests <= 300
        and 1 <= args.max_runtime <= 900
        and 0.1 <= args.timeout <= 15
    ):
        parser.error("DOI count, request, runtime or timeout limit out of supported range")
    outputs = [args.state_file.resolve(), args.output.resolve()]
    if outputs[0] == outputs[1] or any(
        p == args.schema.resolve()
        or p.is_relative_to(args.data_dir.resolve())
        or p.is_relative_to((REPO_ROOT / "data").resolve())
        for p in outputs
    ):
        parser.error("Report and state must be distinct and outside canonical data/schema paths")
    try:
        report, state = monitor(
            load_records(args.data_dir, args.schema),
            load_state(args.state_file),
            live=args.live,
            max_dois=args.max_dois,
            max_requests=args.max_requests,
            max_runtime=args.max_runtime,
            timeout=args.timeout,
        )
        # State publication only after the corresponding report was written.
        atomic_write(args.output, report)
        atomic_write(args.state_file, state, max_bytes=MAX_STATE_BYTES)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f"Quality monitor failed safely: {exc}", file=sys.stderr)
        return 1
    print(
        f"Quality monitor: {report['catalog_records']} records, "
        f"{len(report['new_or_changed_ids'])} changed, "
        f"{report['duplicate_review']['incremental_comparisons']} duplicate comparisons, "
        f"{report['citation_review']['attempted']} DOI attempts."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
