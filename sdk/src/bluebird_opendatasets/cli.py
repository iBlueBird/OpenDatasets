"""Command-line entry point for the read-only OpenDatasets metadata client."""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any, Sequence

# These helpers are shared with Python users rather than reimplemented here.
from . import Client, Dataset, OpenDatasetsError, __version__, export_citations, export_csv, export_json


def _timeout(raw: str) -> float:
    try:
        value = float(raw)
    except ValueError as exc:
        raise argparse.ArgumentTypeError("must be a positive finite number no greater than 120") from exc
    if not math.isfinite(value) or not 0 < value <= 120:
        raise argparse.ArgumentTypeError("must be a positive finite number no greater than 120")
    return value


def _nonnegative_int(raw: str) -> int:
    try:
        value = int(raw)
    except ValueError as exc:
        raise argparse.ArgumentTypeError("must be a non-negative integer") from exc
    if value < 0:
        raise argparse.ArgumentTypeError("must be a non-negative integer")
    return value


def _retries(raw: str) -> int:
    value = _nonnegative_int(raw)
    if value > 5:
        raise argparse.ArgumentTypeError("must be between 0 and 5")
    return value


def _year(raw: str) -> int:
    year = _nonnegative_int(raw)
    if year < 1000 or year > 9999:
        raise argparse.ArgumentTypeError("must be a four-digit year")
    return year


def _add_filters(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--modality", help="Match a recorded modality, e.g. vision")
    parser.add_argument("--task", help="Match a recorded task")
    parser.add_argument("--license", help="Match a recorded license identifier or status")
    parser.add_argument("--language", help="Match a recorded language")
    parser.add_argument("--year", type=_year, help="Match the publication year")
    parser.add_argument("--category", help="Research category identifier")
    parser.add_argument("--file-format", help="Match a recorded dataset file format")
    parser.add_argument("--geography", help="Match recorded geographic coverage")
    parser.add_argument("--verified-only", action="store_true", help="Include only verified metadata records")
    parser.add_argument("--limit", type=_nonnegative_int, help="Limit output records (0 returns none)")


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="bluebird-opendatasets",
        description="Discover and export OpenDatasets metadata. Does not download raw datasets.",
    )
    parser.add_argument("--version", action="version", version=f"%(prog)s {__version__}")
    parser.add_argument("--base-url", help="Static API site base URL")
    parser.add_argument("--cache-dir", type=Path, help="Local catalog cache directory")
    parser.add_argument("--offline", action="store_true", help="Use only previously cached, verified metadata")
    parser.add_argument("--timeout", type=_timeout, help="Network timeout in seconds (>0, up to 120)")
    parser.add_argument("--retries", type=_retries, help="Additional retry attempts (0–5)")

    commands = parser.add_subparsers(dest="command", required=True)
    search = commands.add_parser("search", help="Search catalog metadata (JSON)")
    search.add_argument("query", nargs="?", default="", help="Keyword query (quote phrases with spaces)")
    _add_filters(search)

    info = commands.add_parser("info", help="Retrieve complete metadata for a dataset (JSON)")
    info.add_argument("identifier", help="Exact dataset ID or slug")

    commands.add_parser("stats", help="Display catalog statistics (JSON)")

    export = commands.add_parser("export", help="Export matching metadata")
    export.add_argument("--query", default="", help="Keyword query; omit to export all records")
    _add_filters(export)
    export.add_argument("--format", choices=("json", "csv"), default="json", help="Export format (default: json)")
    export.add_argument("-o", "--output", type=Path, help="Create a new output file instead of writing to stdout")

    cite = commands.add_parser("cite", help="Export a citation from recorded metadata")
    cite.add_argument("identifier", help="Exact dataset ID or slug")
    cite.add_argument("--format", choices=("bibtex", "json"), default="bibtex")
    cite.add_argument("-o", "--output", type=Path, help="Create a new output file instead of writing to stdout")

    cache = commands.add_parser("cache", help="Manage cached metadata")
    actions = cache.add_subparsers(dest="cache_command", required=True)
    actions.add_parser("info", help="Inspect the local cache (JSON)")
    clear = actions.add_parser("clear", help="Remove cached metadata for this site")
    clear.add_argument("--yes", action="store_true", required=True, help="Confirm removal of cached metadata")
    return parser


def _filter_records(client: Client, args: argparse.Namespace) -> list[Dataset]:
    # Keep the SDK in charge of matching and never query external datasets.
    filters = {
        name: getattr(args, name)
        for name in ("modality", "task", "license", "language", "year", "category", "geography", "limit")
        if getattr(args, name) is not None
    }
    if args.file_format is not None:
        filters["format"] = args.file_format
    if args.verified_only:
        filters["verified_only"] = True
    return client.search(args.query, **filters)


def _json(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n"


def _write(text: str, path: Path | None = None) -> None:
    if not text.endswith("\n"):
        text += "\n"
    if path is None:
        sys.stdout.write(text)
        sys.stdout.flush()
        return
    # Exclusive creation prevents overwriting existing files, even symlinks.
    with path.open("x", encoding="utf-8", newline="") as stream:
        stream.write(text)


def _dispatch(client: Client, args: argparse.Namespace) -> None:
    if args.command == "search":
        _write(_json(_filter_records(client, args)))
    elif args.command == "info":
        _write(_json(client.get(args.identifier)))
    elif args.command == "stats":
        _write(_json(client.stats()))
    elif args.command == "export":
        records = _filter_records(client, args)
        _write(export_json(records) if args.format == "json" else export_csv(records), args.output)
    elif args.command == "cite":
        _write(export_citations([client.get(args.identifier)], format=args.format), args.output)
    elif args.cache_command == "info":
        _write(_json(client.cache_info()))
    else:
        _write(_json({"removed": client.clear_cache()}))


def main(argv: Sequence[str] | None = None) -> int:
    """Run the CLI; return zero on success, one on operational errors."""
    args = _parser().parse_args(argv)
    kwargs = {
        key: getattr(args, key)
        for key in ("base_url", "cache_dir", "timeout", "retries", "offline")
        if getattr(args, key) is not None
    }
    try:
        _dispatch(Client(**kwargs), args)
    except (OpenDatasetsError, OSError, ValueError) as exc:
        print(f"bluebird-opendatasets: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
