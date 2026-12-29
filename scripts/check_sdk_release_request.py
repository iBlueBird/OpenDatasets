#!/usr/bin/env python3
"""Validate the exact release version and opt-in publication gates (no network calls)."""

from __future__ import annotations

import os
import re
import tomllib
from pathlib import Path

SDK_PROJECT = Path(__file__).resolve().parents[1] / "sdk/pyproject.toml"


def check_request(expected: str, publish: str, confirmation: str, enabled: str, *, project: Path = SDK_PROJECT) -> None:
    config = tomllib.loads(project.read_text(encoding="utf-8"))["project"]
    if config["name"] != "bluebird-opendatasets":
        raise ValueError("Unexpected package distribution name")
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", expected) or config["version"] != expected:
        raise ValueError("Expected exact stable release version matching pyproject.toml")
    if publish not in {"true", "false"}:
        raise ValueError("Publication flag must be true or false")
    if publish == "true":
        if enabled != "true":
            raise ValueError("PyPI publishing is not enabled by the repository owner")
        if confirmation != f"PUBLISH bluebird-opendatasets {expected}":
            raise ValueError("Publication confirmation is missing or does not match the reviewed version")


def main() -> int:
    try:
        check_request(
            os.environ.get("EXPECTED_VERSION", ""),
            os.environ.get("PUBLISH", ""),
            os.environ.get("CONFIRMATION", ""),
            os.environ.get("PUBLISH_ENABLED", ""),
        )
    except (OSError, ValueError, KeyError) as exc:
        raise SystemExit(f"Release request: {exc}") from exc
    print("Release request validation passed. No publication performed by this check.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
