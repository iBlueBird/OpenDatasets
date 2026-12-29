#!/usr/bin/env python3
"""Normalize a generated SDK source distribution's archive metadata (not file contents)."""

from __future__ import annotations

import argparse
import gzip
import os
import re
import tarfile
import tempfile
from pathlib import Path


def normalize_sdist(source: Path, destination: Path, epoch: int) -> None:
    """Create a fresh PEP 517 sdist with deterministic archive timestamps and ownership."""
    if not 0 <= epoch < 2**32:
        raise ValueError("SOURCE_DATE_EPOCH must fit a gzip timestamp")
    if not re.fullmatch(r"bluebird_opendatasets-[0-9]+\.[0-9]+\.[0-9]+\.tar\.gz", source.name):
        raise ValueError("Expected generated BlueBird SDK sdist filename")
    if destination.name != source.name:
        raise ValueError("Keep the SDK distribution filename unchanged")
    root = source.name.removesuffix(".tar.gz")
    temporary: Path | None = None
    try:
        with tarfile.open(source, "r:gz") as original:
            members = original.getmembers()
            if not members or len(members) > 1000 or sum(item.size for item in members) > 64 * 1024 * 1024:
                raise ValueError("Unexpected sdist archive size")
            seen: set[str] = set()
            for item in members:
                parts = item.name.split("/")
                if (
                    parts[0] != root
                    or any(part in ("", ".", "..") or "\\" in part for part in parts)
                    or item.name in seen
                    or not (item.isfile() or item.isdir())
                ):
                    raise ValueError(f"Unsafe sdist archive member: {item.name}")
                seen.add(item.name)
            if f"{root}/PKG-INFO" not in seen or f"{root}/pyproject.toml" not in seen:
                raise ValueError("Missing sdist release metadata")
            with tempfile.NamedTemporaryFile(dir=destination.parent, prefix=".sdist-", delete=False) as handle:
                temporary = Path(handle.name)
                with gzip.GzipFile(filename="", mode="wb", fileobj=handle, mtime=epoch, compresslevel=9) as compressed:
                    with tarfile.open(fileobj=compressed, mode="w", format=tarfile.PAX_FORMAT) as normalized:
                        for item in sorted(members, key=lambda member: member.name):
                            info = tarfile.TarInfo(item.name)
                            info.type = item.type
                            info.mode = 0o755 if item.isdir() or item.mode & 0o111 else 0o644
                            info.uid = info.gid = 0
                            info.uname = info.gname = ""
                            info.mtime = epoch
                            info.size = item.size
                            if item.isfile():
                                data = original.extractfile(item)
                                if data is None:
                                    raise ValueError(f"Missing file contents: {item.name}")
                                with data:
                                    normalized.addfile(info, data)
                            else:
                                normalized.addfile(info)
        os.link(temporary, destination)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--epoch", type=int, default=os.environ.get("SOURCE_DATE_EPOCH"))
    args = parser.parse_args()
    if args.epoch is None:
        parser.error("Set SOURCE_DATE_EPOCH or provide --epoch")
    try:
        normalize_sdist(args.source, args.destination, args.epoch)
    except (OSError, ValueError, tarfile.TarError) as exc:
        parser.exit(1, f"SDK source distribution: {exc}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
