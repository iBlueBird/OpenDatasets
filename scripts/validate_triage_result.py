"""Verify dataset suggestion outcomes before exposing CI artifact outputs.

Invalid and duplicate suggestions are expected advisory outcomes. Process
crashes, malformed output and paths outside the generated drafts directory
are execution failures, not advisory outcomes.
"""

from __future__ import annotations

import argparse
import json
import os
import re
from pathlib import Path

STATUS_CODES = {"unsupported": 0, "valid": 0, "invalid": 1, "duplicate": 2}
DRAFT_PATTERN = re.compile(r"drafts/[a-z0-9]+(?:-[a-z0-9]+)*-issue[1-9][0-9]*\.draft\.json")


def validated_outputs(result: dict, exit_code: int, cwd: Path) -> dict[str, str]:
    """Return only allowlisted CI outputs; never trust raw result paths."""
    if not isinstance(result, dict):
        raise ValueError("Malformed triage result")
    status = result.get("status")
    if (
        not isinstance(status, str)
        or status not in STATUS_CODES
        or type(result.get("exit_code")) is not int
        or result["exit_code"] != exit_code
        or STATUS_CODES[status] != exit_code
    ):
        raise ValueError("Triage status is missing, unexpected or inconsistent with process exit code")

    draft = result.get("draft_path")
    if draft is not None:
        if not isinstance(draft, str) or not DRAFT_PATTERN.fullmatch(draft):
            raise ValueError("Unexpected triage draft path")
        path = cwd / draft
        drafts = cwd / "drafts"
        if drafts.is_symlink() or path.is_symlink() or not path.is_file() or path.resolve().parent != drafts.resolve():
            raise ValueError("Triage draft is not a regular generated file")
    return {"status": status, "draft_path": draft or ""}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--result", required=True, type=Path)
    parser.add_argument("--report", required=True, type=Path)
    parser.add_argument("--exit-code", required=True, type=int)
    args = parser.parse_args()
    try:
        result = json.loads(args.result.read_text(encoding="utf-8"))
        if not args.report.is_file() or args.report.stat().st_size == 0:
            raise ValueError("No triage review report was produced")
        outputs = validated_outputs(result, args.exit_code, Path.cwd())
        with Path(os.environ["GITHUB_OUTPUT"]).open("a", encoding="utf-8") as out:
            for name, value in outputs.items():
                out.write(f"{name}={value}\n")
    except (OSError, KeyError, ValueError) as exc:
        print(f"::error::Dataset suggestion triage failed: {exc}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
