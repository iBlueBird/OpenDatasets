# Phase 8 workflow reliability and security audit

Baseline: main commit `41cfccf`. Reviewed all nine existing workflows, the source-link state persistence path and suggestion result handling. Findings below describe inspected code and local reproduction, not claims about historic scheduled executions.

| Workflow | Finding / disposition |
| --- | --- |
| CI | Preserve required Python, frontend, scientific review, dependency and deployment checks. Install lock and CI requirements in a single resolver invocation; audit both locked and CI dependencies (including transitive dependencies) with strict pip-audit. Pass generated outputs through environment variables to the gate; reject failed/malformed exit codes with nonzero shell status. |
| CodeQL | Retain pinned actions, Python and JS/TS analysis, read-only repository access except the security-events reporting permission. No suppressions or reductions. |
| SDK | Retain Python 3.11–3.14 clean package build/install/test matrix; cache invalidates on package and workflow/tool version changes. |
| Dataset suggestion | Read-only, no automatic merge/comment/publication. Remove blanket process error suppression; validate expected advisory states and process status, generated draft filename, regular file containment and required report. |
| Metadata drift | Retain read-only monitor, trusted default-branch-only persistence, bounds and explicit artifacts. Allow 20 minutes for up to 15 minutes of checks plus setup, remove unpinned pip upgrade. |
| Source link | Fix hidden state artifact exclusion, explicit artifact file set, isolated default-branch-only write job and shared branch preservation. Increase timeout from 25 to 35 minutes for up to 30 minutes of probes plus setup. |
| Nightly heavy | Retain exhaustive heavy suite, duplicate audit and schema validation daily. On Sunday scheduled runs omit only the redundant standard-suite benchmark; required reports must exist and fit the existing 2 MiB budget. |
| Repository health | Preserve daily health, Sunday scheduled benchmark and requested manual modes. PR runs retain schema and offline health checks without a duplicate standard pytest invocation. Fail closed on missing execution/budget outputs. |
| PR review comment | Already verifies workflow origin, run and PR association and validates artifact before extraction; trusted default branch code, only narrowly scoped write permission. Retained without changes. |

## Priority findings and fixes

- **High: persistent source-link state artifact could be omitted.** The pinned upload-artifact v4 excludes hidden files by default ([action documentation](https://github.com/actions/upload-artifact/blob/4cec3d8aa04e39d1a68397de0c4cd6fb9dce8ec1/README.md#uploading-hidden-files)). The previous state path `.monitoring_state/state.json` was hidden, while the downstream write job assumed an exact downloaded path. State and all three reports now use explicit, non-hidden names beneath runner temporary storage; existence/nonempty checks and JSON parsing happen before upload. Dry runs do not upload or persist state. Non-default refs cannot run the privileged persistence job.
- **High: source-link state push could remove unrelated monitoring-branch files.** The old tree was built solely from the source-link primary and backup entries. A local bare-Git regression reproduces the intended shared-tree preservation: both the metadata drift primary file and nested unrelated files retain their entries on the new source-link commit. New trees start from the fetched parent entries and replace only the source-link primary/backup, without a checkout or force push. Concurrent update reconciliation and normal fast-forward push semantics are retained.
- **Medium: hidden pipeline failures.** Triage previously ignored every process exit code; CI and health gates accepted shell-propagated numeric output that could wrap modulo 256. Expected advisory outcomes remain non-blocking, but malformed status, path injection and process failures now fail explicitly. Missing nightly/health reports also fail.
- **Medium: redundant execution and drifting dependencies.** All nine workflows continue to use commit-SHA-pinned actions, no `pull_request_target` triggers, narrow token permissions and bounded job execution. Removed seven unpinned pip-self-upgrade commands and moved two workflows from floating development requirements to the existing lockfile. No dependency additions.

## Quantified scheduling change

| Standard-suite pytest invocations | Before | After |
| --- | ---: | ---: |
| Normally scheduled nightly + repository health in a seven-day UTC week | 8 | 7 |
| Duplicate run when a PR triggers both CI and repository health | 1 | 0 |
| Exhaustive nightly heavy runs per normal week | 7 | 7 |
| SDK supported-version matrix | 4 | 4 |

The scheduled standard-suite invocation count is reduced by 12.5%; this is a configuration count, **not** a measured cloud runtime or billing saving. GitHub schedules may be delayed; UTC weekday checks account for the normal cadence, not exact scheduling guarantees. A manually requested benchmark remains available. CI retains the full standard suite on every applicable PR.

## Validation and remaining limitations

Local regression tests execute the real workflow shell snippets under fixture event/day/output values, check artifact and permission requirements, and test the suggestion-output validator. The Git plumbing tests use temporary bare repositories and never touch a real state branch. Local `pip-audit -r requirements-lock.txt -r requirements-ci.txt --strict` reported no known vulnerabilities. Full integrated tests and live PR CI/CodeQL are recorded separately; the pinned third-party artifact service and default-branch-only scheduled persistence are not executed locally. State history grows with link inventory and future recovery still requires explicit operator intervention if both primary and backup are missing/corrupt. No historical source-link observations were altered and no external monitoring job was dispatched.
