"""Regression checks for workflow execution modes and failure boundaries."""

from __future__ import annotations

import os
import re
import subprocess
from pathlib import Path

import pytest

from scripts.validate_triage_result import validated_outputs

WORKFLOWS = Path(__file__).resolve().parents[1] / ".github/workflows"


def workflow(name: str) -> str:
    return (WORKFLOWS / name).read_text(encoding="utf-8")


def shell_step(name: str, step: str) -> str:
    block = workflow(name).split(f"- name: {step}\n", 1)[1].split("\n      - name:", 1)[0]
    script = block.split("run: |\n", 1)[1]
    return "\n".join(line[10:] for line in script.splitlines() if line.startswith(" " * 10))


def test_workflows_pinned_and_no_untrusted_pr_target():
    for path in WORKFLOWS.glob("*.yml"):
        source = path.read_text(encoding="utf-8")
        assert "pull_request_target" not in source
        assert "pip install --upgrade pip" not in source
        for ref in re.findall(r"^\s*uses:\s*([\w./@-]+)", source, re.M):
            assert re.fullmatch(r".+@[0-9a-f]{40}", ref), (path.name, ref)


def test_source_monitor_artifact_is_visible_and_privileged_job_gated():
    source = workflow("source-link-monitor.yml")
    assert "github.ref == format('refs/heads/{0}', github.event.repository.default_branch)" in source
    assert "ref: ${{ github.event.repository.default_branch }}" in source
    assert "inputs.dry_run != true" in source
    assert "${{ runner.temp }}/source-link-reports/state.json" in source
    assert '"$RUNNER_TEMP/source-link-artifact/state.json"' in source
    assert ".monitoring_state/" not in source
    assert "if-no-files-found: error" in source


@pytest.mark.parametrize(
    ("event", "day", "bench", "tests", "val", "expected"),
    [
        ("pull_request", 7, "", "", "", ("pr-lightweight", "", "", "--run-validation")),
        ("schedule", 7, "", "", "", ("weekly-benchmark", "--benchmark", "", "--run-validation")),
        ("schedule", 1, "", "", "", ("daily-lightweight", "", "", "--run-validation")),
        ("workflow_dispatch", 7, "false", "true", "false", ("test-run", "", "--run-tests", "")),
        ("workflow_dispatch", 1, "true", "false", "true", ("weekly-benchmark", "--benchmark", "", "--run-validation")),
    ],
)
def test_health_mode(tmp_path, event, day, bench, tests, val, expected):
    script = shell_step("repo-health.yml", "Determine execution mode")
    for key, value in {
        "github.event_name": event,
        "inputs.benchmark": bench,
        "inputs.run_tests": tests,
        "inputs.run_validation": val,
    }.items():
        script = script.replace("${{ " + key + " }}", value)
    script = script.replace("$(date -u +%u)", str(day))
    output = tmp_path / "outputs"
    subprocess.run(["bash", "-e", "-c", script], env={**os.environ, "GITHUB_OUTPUT": str(output)}, check=True)
    assert dict(line.split("=", 1) for line in output.read_text().splitlines()) == dict(
        zip(("mode", "benchmark_flag", "tests_flag", "val_flag"), expected, strict=True)
    )


@pytest.mark.parametrize(
    ("event", "day", "benchmark"), [("schedule", 7, False), ("schedule", 6, True), ("workflow_dispatch", 7, True)]
)
def test_nightly_standard_benchmark_dedup(event, day, benchmark):
    source = workflow("nightly-heavy.yml")
    assert "pytest -m heavy --durations=10" in source
    script = shell_step("nightly-heavy.yml", "Execute repository health audit with benchmark")
    script = script.replace("${{ github.event_name }}", event).replace("$(date -u +%u)", str(day))
    script = script.replace("python3 scripts/repo_health.py", "printf '%s\\n' scripts/repo_health.py")
    result = subprocess.run(["bash", "-e", "-c", script], capture_output=True, text=True, check=True)
    assert ("--benchmark" in result.stdout.splitlines()) == benchmark
    assert "--run-validation" in result.stdout.splitlines()


@pytest.mark.parametrize("exit_code", ["", "256", "bad", "0\n1"])
def test_scientific_gate_rejects_invalid_or_nonzero_outputs(exit_code):
    script = shell_step("ci.yml", "Propagate scientific review and audit execution status")
    result = subprocess.run(
        ["bash", "-e", "-c", script],
        env={
            **os.environ,
            "EVENT_NAME": "pull_request",
            "REV_OUTCOME": "success",
            "REV_EXIT": exit_code,
            "REVIEW_UPLOAD": "success",
            "AUDIT_EXIT": "0",
            "WITHIN_BUDGET": "true",
            "AUDIT_UPLOAD": "success",
        },
        capture_output=True,
    )
    assert result.returncode == 1


@pytest.mark.parametrize(("status", "code"), [("valid", 0), ("unsupported", 0), ("invalid", 1), ("duplicate", 2)])
def test_triage_advisory_outcomes(tmp_path, status, code):
    assert validated_outputs({"status": status, "exit_code": code}, code, tmp_path) == {
        "status": status,
        "draft_path": "",
    }


@pytest.mark.parametrize(
    "draft", ["../secret", "drafts/*", "drafts/test-issue1.draft.json\nstatus=valid", "/tmp/test.json"]
)
def test_triage_rejects_injected_paths(tmp_path, draft):
    with pytest.raises(ValueError, match="path"):
        validated_outputs({"status": "valid", "exit_code": 0, "draft_path": draft}, 0, tmp_path)


@pytest.mark.parametrize(
    ("result", "code"), [({}, 0), ({"status": "valid", "exit_code": 0}, 1), ({"status": "valid", "exit_code": True}, 1)]
)
def test_triage_fails_closed(tmp_path, result, code):
    with pytest.raises(ValueError):
        validated_outputs(result, code, tmp_path)


def test_triage_validated_draft_regular_file(tmp_path):
    draft = "drafts/topic-issue1.draft.json"
    (tmp_path / "drafts").mkdir()
    file = tmp_path / draft
    file.write_text("{}")
    result = {"status": "valid", "exit_code": 0, "draft_path": draft}
    assert validated_outputs(result, 0, tmp_path)["draft_path"] == draft
    file.unlink()
    file.symlink_to(tmp_path / "secret")
    with pytest.raises(ValueError, match="regular"):
        validated_outputs(result, 0, tmp_path)


def test_monitoring_default_branch_and_postdeploy_read_only():
    health = workflow("repo-health.yml").split("  catalog-monitoring:", 1)[1]
    assert "github.ref == format('refs/heads/{0}', github.event.repository.default_branch)" in health
    assert "github.event_name == 'schedule' || github.event_name == 'workflow_dispatch'" in health
    assert "permissions:\n      contents: read" in health
    assert "actions/cache/restore@" in health and "actions/cache/save@" in health
    assert "steps.quality.outcome == 'success' && steps.budget.outcome == 'success'" in health
    assert "--live --max-dois 25 --max-requests 75 --max-runtime 45" in health
    ci = workflow("ci.yml")
    assert ci.index("Browser functional and accessibility regressions") < ci.index("Upload Pages artifact")
    postdeploy = ci.split("  verify-pages:", 1)[1]
    assert "needs: [frontend-quality, deploy-pages]" in postdeploy
    assert "permissions:\n      contents: read" in postdeploy
    assert "id-token: write" not in postdeploy
    assert '--expected-version "$EXPECTED_VERSION"' in postdeploy


@pytest.mark.parametrize(("outcomes", "expected_code", "attempts"), [
    (["pass"], 0, 1),
    (["inconclusive", "pass"], 0, 2),
    (["fail", "fail"], 1, 2),
    (["inconclusive", "inconclusive"], 1, 2),
])
def test_postdeploy_retry_requires_confirmed_pass(tmp_path, outcomes, expected_code, attempts):
    script = shell_step("ci.yml", "Verify deployed catalog version with bounded retry")
    script = script.replace("sleep 30", ":")
    stub = tmp_path / "scripts"
    stub.mkdir()
    (stub / "monitor_production.py").write_text(
        "import json, pathlib, sys\n"
        "output = pathlib.Path(sys.argv[sys.argv.index('--output-dir') + 1]); output.mkdir(parents=True)\n"
        f"outcomes = {outcomes!r}\n"
        "outcome = outcomes[int(output.name.split('-')[-1]) - 1]\n"
        "(output / 'production-monitor.json').write_text(json.dumps({'overall': outcome}))\n"
        "sys.exit(outcome == 'fail')\n",
        encoding="utf-8",
    )
    run = subprocess.run(
        ["bash", "-e", "-c", script],
        cwd=tmp_path,
        env={**os.environ, "EXPECTED_VERSION": "a" * 64,
             "RUNNER_TEMP": str(tmp_path), "GITHUB_STEP_SUMMARY": str(tmp_path / "summary")},
        capture_output=True, text=True,
    )
    assert run.returncode == expected_code, run.stderr
    assert len(list((tmp_path / "post-deploy-monitor").glob("attempt-*"))) == attempts
