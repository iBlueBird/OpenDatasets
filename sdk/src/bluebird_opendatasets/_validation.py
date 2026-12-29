"""Fail closed on malformed, oversized or incompatible metadata."""
from __future__ import annotations

import hashlib
import json
import math
import re
from typing import Any, cast

from .errors import IntegrityError
from .models import Artifact, Dataset, DatasetEntry, Manifest

API_VERSION = "1.0"
SCHEMA_VERSION = "1.0.0"
MAX_BYTES = 128 * 1024 * 1024
MAX_MANIFEST_BYTES = 1024 * 1024
MAX_DETAIL_BYTES = 4 * 1024 * 1024
HEX = re.compile(r"[a-f0-9]{64}")
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
ID = re.compile(r"[a-z0-9][a-z0-9_-]{1,62}[a-z0-9]")
CATEGORY_ID = SLUG

PATHS = {
    "catalog": "data/catalog.json",
    "datasets": "api/v1/datasets.json",
    "categories": "api/v1/categories.json",
    "release": "api/v1/release.json",
}


def parse_json(raw: bytes) -> Any:
    def pairs(items: list[tuple[str, Any]]) -> dict[str, Any]:
        result = {}
        for key, value in items:
            if key in result:
                raise ValueError("duplicate JSON object key")
            result[key] = value
        return result

    def finite_number(value: str) -> float:
        number = float(value)
        if not math.isfinite(number):
            raise ValueError("non-finite JSON number")
        return number

    def invalid_constant(_: str) -> Any:
        raise ValueError("non-finite JSON constant")

    try:
        return json.loads(
            raw.decode("utf-8"), object_pairs_hook=pairs,
            parse_float=finite_number, parse_constant=invalid_constant,
        )
    except (ValueError, UnicodeError, RecursionError) as exc:
        raise IntegrityError("Invalid UTF-8 JSON metadata") from exc


def integer(value: Any, maximum: int = MAX_BYTES) -> bool:
    return type(value) is int and 0 <= value <= maximum


def string(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def string_list(value: Any) -> bool:
    return isinstance(value, list) and all(isinstance(item, str) for item in value)


def matching(pattern: re.Pattern[str], value: Any) -> bool:
    return isinstance(value, str) and pattern.fullmatch(value) is not None


def artifact(value: Any, path: str, maximum: int = MAX_BYTES) -> Artifact:
    if (
        not isinstance(value, dict) or value.get("path") != path
        or not matching(HEX, value.get("sha256"))
        or not integer(value.get("bytes"), maximum)
        or value["bytes"] < 1
    ):
        raise IntegrityError(f"Invalid artifact descriptor for {path}")
    return cast(Artifact, value)


def manifest(value: Any) -> Manifest:
    if (
        not isinstance(value, dict) or value.get("api_version") != API_VERSION
        or value.get("schema_version") != SCHEMA_VERSION
        or not matching(HEX, value.get("catalog_version"))
        or not integer(value.get("dataset_count"), 1_000_000)
    ):
        raise IntegrityError("Unsupported or malformed metadata API manifest")
    for name, path in PATHS.items():
        artifact(value.get(name), path)
    return cast(Manifest, value)


def verify(raw: bytes, descriptor: Artifact) -> None:
    if len(raw) != descriptor["bytes"] or hashlib.sha256(raw).hexdigest() != descriptor["sha256"]:
        raise IntegrityError(f"Checksum or byte length mismatch for {descriptor['path']}")


def record(value: Any) -> Dataset:
    if (
        not isinstance(value, dict) or value.get("schema_version") != SCHEMA_VERSION
        or not matching(ID, value.get("id")) or not matching(SLUG, value.get("slug"))
        or not all(string(value.get(k)) for k in ("name", "description", "homepage_url"))
        or not all(string_list(value.get(k)) for k in ("modalities", "tasks", "tags"))
        or not value["modalities"]
        or not isinstance(value.get("publisher"), dict)
        or not string(value["publisher"].get("name")) or not string(value["publisher"].get("type"))
        or not isinstance(value.get("license"), dict)
        or not string(value["license"].get("status")) or not string(value["license"].get("name"))
        or not isinstance(value.get("verification"), dict)
        or not string(value["verification"].get("status"))
        or not isinstance(value.get("source_references"), list)
        or not all(
            isinstance(ref, dict) and string(ref.get("title")) and string(ref.get("url"))
            and string(ref.get("type")) for ref in value["source_references"]
        )
    ):
        raise IntegrityError("Malformed dataset record")
    for name in ("citation", "dates", "size", "sample_count", "provenance"):
        if name in value and not isinstance(value[name], dict):
            raise IntegrityError(f"Malformed dataset {name}")
    for name in ("languages", "geographic_coverage"):
        if name in value and not string_list(value[name]):
            raise IntegrityError(f"Malformed dataset {name}")
    if "breakdown" in value and (
        not isinstance(value["breakdown"], list) or not all(isinstance(part, dict) for part in value["breakdown"])
    ):
        raise IntegrityError("Malformed dataset breakdown")
    return cast(Dataset, value)


def listing(value: Any, count: int) -> list[DatasetEntry]:
    if not isinstance(value, list) or len(value) != count:
        raise IntegrityError("Dataset listing count mismatch")
    ids: set[str] = set()
    slugs: set[str] = set()
    for item in value:
        if (
            not isinstance(item, dict) or not matching(ID, item.get("id"))
            or not matching(SLUG, item.get("slug")) or item["id"] in ids or item["slug"] in slugs
            or not string_list(item.get("categories"))
            or not all(matching(CATEGORY_ID, v) for v in item["categories"])
            or len(set(item["categories"])) != len(item["categories"])
        ):
            raise IntegrityError("Malformed or duplicate dataset listing entry")
        artifact(item, f"data/datasets/{item['slug']}.json", MAX_DETAIL_BYTES)
        ids.add(item["id"])
        slugs.add(item["slug"])
    return cast(list[DatasetEntry], value)


def catalog(value: Any, count: int) -> list[Dataset]:
    if not isinstance(value, list) or len(value) != count:
        raise IntegrityError("Catalog record count mismatch")
    ids: set[str] = set()
    slugs: set[str] = set()
    result = []
    for item in value:
        data = record(item)
        if data["id"] in ids or data["slug"] in slugs:
            raise IntegrityError("Duplicate catalog dataset identifier")
        ids.add(data["id"])
        slugs.add(data["slug"])
        result.append(data)
    return result
