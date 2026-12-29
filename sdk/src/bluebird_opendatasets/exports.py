"""Metadata and supplied citation exports; no raw dataset redistribution."""
from __future__ import annotations

import csv
import io
import json
from collections.abc import Iterable
from typing import Any

from .errors import CitationUnavailableError
from .models import Dataset


def export_json(records: Iterable[Dataset]) -> str:
    """Preserve the complete metadata in a UTF-8 JSON array."""
    return json.dumps(list(records), ensure_ascii=False, allow_nan=False, indent=2) + "\n"


def _cell(value: Any) -> str:
    # Encode nested structures with JSON rather than lossy comma-joining.
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, allow_nan=False)
    # Spreadsheet applications may interpret formula strings regardless of CSV
    # quoting. Protect formula prefixes, leading control characters and spaces.
    if text and (
        ord(text[0]) < 32 or text[0] == "\ufeff"
        or text.lstrip().startswith(("=", "+", "-", "@", "\uff1d", "\uff0b", "\uff0d", "\uff20"))
    ):
        return "'" + text
    return text


def export_csv(records: Iterable[Dataset]) -> str:
    """Export every present top-level field; nested values are JSON strings.

    Formula-like scalar strings are prefixed with an apostrophe for spreadsheet
    safety. Use JSON export for lossless value types and exact string values.
    """
    rows = list(records)
    preferred = ["schema_version", "id", "slug", "name"]
    keys = set().union(*(row.keys() for row in rows)) if rows else set()
    columns = preferred + sorted(keys - set(preferred))
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=columns, lineterminator="\r\n")
    writer.writerow({key: _cell(key) for key in columns})
    for row in rows:
        writer.writerow({key: _cell(value) for key, value in row.items()})
    return output.getvalue()


def export_citations(records: Iterable[Dataset], format: str = "bibtex") -> str:
    """Export only curated citation fields; never construct invented references.

    For BibTeX, require every selected dataset to carry a supplied BibTeX entry.
    JSON retains the source citation object, identified by its dataset ID.
    A citation's presence does not independently verify bibliographic accuracy.
    """
    if format not in {"bibtex", "json"}:
        raise ValueError("citation format must be 'bibtex' or 'json'")
    entries: list[Any] = []
    for record in records:
        citation = record.get("citation")
        if not isinstance(citation, dict) or not citation:
            raise CitationUnavailableError(f"No supplied citation for {record['id']}")
        if format == "bibtex":
            text = citation.get("bibtex")
            if not isinstance(text, str) or not text.strip():
                raise CitationUnavailableError(f"No supplied BibTeX for {record['id']}; use JSON citation export")
            entries.append(text.rstrip())
        else:
            entries.append({"id": record["id"], "citation": citation})
    if format == "bibtex":
        return "\n\n".join(entries) + ("\n" if entries else "")
    return json.dumps(entries, ensure_ascii=False, allow_nan=False, indent=2) + "\n"
