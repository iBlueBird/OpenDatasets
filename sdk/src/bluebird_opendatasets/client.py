"""Read-only client for OpenDatasets' static metadata API."""
from __future__ import annotations

import math
import unicodedata
from collections import Counter
from copy import deepcopy
from pathlib import Path
from collections.abc import Callable
from typing import Any, TypeVar, cast

from . import _validation as v
from ._cache import Cache
from ._http import Transport, normalize_base_url
from .errors import DatasetNotFoundError, IntegrityError, OfflineError
from .models import Artifact, CacheInfo, CatalogStats, Category, Dataset, DatasetEntry, Manifest, Release

_T = TypeVar("_T")
DEFAULT_BASE_URL = "https://ibluebird.github.io/OpenDatasets/"


def _normal(value: str) -> str:
    return unicodedata.normalize("NFKC", value).casefold().strip()


def _matches(value: Any, wanted: str) -> bool:
    if isinstance(value, str):
        return _normal(value) == wanted
    return isinstance(value, list) and any(isinstance(item, str) and _normal(item) == wanted for item in value)


def _counts(records: list[Dataset], field: str) -> dict[str, int]:
    counts: Counter[str] = Counter()
    for record in records:
        values = record.get(field, [])
        counts.update(set(values) if isinstance(values, list) else [])
    return dict(sorted(counts.items()))


class Client:
    """Static metadata client, with explicit offline access and verified caching.

    Timeout is a positive per-attempt socket timeout and response deadline in
    seconds (deadline checked between reads, not a hard end-to-end wall clock);
    retries is the number of additional transient-failure attempts.
    Disk artifacts are keyed by their SHA-256 and the normalized site base URL.
    A client pins the manifest that it first reads until refresh() or clear_cache().
    """

    def __init__(
        self,
        base_url: str = DEFAULT_BASE_URL,
        cache_dir: str | Path | None = None,
        timeout: float = 10.0,
        retries: int = 2,
        offline: bool = False,
    ) -> None:
        if (
            isinstance(timeout, bool) or not isinstance(timeout, (int, float))
            or not math.isfinite(timeout) or not 0 < timeout <= 120
        ):
            raise ValueError("timeout must be >0 and <=120 seconds")
        if type(retries) is not int or not 0 <= retries <= 5:
            raise ValueError("retries must be an integer between 0 and 5")
        if type(offline) is not bool:
            raise ValueError("offline must be a boolean")
        self.base_url = normalize_base_url(base_url)
        self.offline = offline
        self._cache = Cache(self.base_url, cache_dir)
        self._transport = Transport(self.base_url, float(timeout), retries)
        self._manifest: Manifest | None = None
        self._catalog: list[Dataset] | None = None
        self._entries: list[DatasetEntry] | None = None

    def _get_manifest(self) -> Manifest:
        if self._manifest is None:
            if self.offline:
                raw = self._cache.read("manifest.json", v.MAX_MANIFEST_BYTES)
                if raw is None:
                    raise OfflineError("No cached API manifest; fetch online first")
            else:
                raw = self._transport.get("api/v1/manifest.json", v.MAX_MANIFEST_BYTES)
            value = v.manifest(v.parse_json(raw))
            if not self.offline:
                self._cache.write("manifest.json", raw)
            self._manifest = value
        return self._manifest

    def manifest(self) -> Manifest:
        return deepcopy(self._get_manifest())

    def refresh(self) -> Manifest:
        """Refresh the pinned manifest and discard in-memory metadata."""
        self._manifest = None
        self._catalog = None
        self._entries = None
        return self.manifest()

    def _artifact(self, descriptor: Artifact, validate: Callable[[Any], _T]) -> _T:
        key = descriptor["sha256"] + ".json"
        expected = descriptor["bytes"]
        raw = self._cache.read(key, expected)
        cached = raw is not None
        if raw is None:
            if self.offline:
                raise OfflineError(f"Not cached: {descriptor['path']}; fetch online first")
            raw = self._transport.get(descriptor["path"], expected)
        try:
            v.verify(raw, descriptor)
            value = validate(v.parse_json(raw))
        except IntegrityError as exc:
            if cached:
                raise IntegrityError(
                    f"Cached artifact failed integrity validation: {descriptor['path']}; clear cache and retry"
                ) from exc
            raise
        if not cached:
            self._cache.write(key, raw)
        return value

    def _get_catalog(self) -> list[Dataset]:
        manifest = self._get_manifest()
        if self._catalog is None:
            self._catalog = self._artifact(
                manifest["catalog"], lambda value: v.catalog(value, manifest["dataset_count"]),
            )
        return self._catalog

    def catalog(self) -> list[Dataset]:
        """Return the complete canonical record array, with optional metadata intact."""
        return deepcopy(self._get_catalog())

    def _get_entries(self) -> list[DatasetEntry]:
        manifest = self._get_manifest()
        if self._entries is None:
            self._entries = self._artifact(
                manifest["datasets"], lambda value: v.listing(value, manifest["dataset_count"]),
            )
        return self._entries

    def listing(self) -> list[DatasetEntry]:
        """Return the lightweight listing with dataset snapshot descriptors."""
        return deepcopy(self._get_entries())

    @staticmethod
    def _find_record(identifier: str, records: list[Dataset]) -> Dataset | None:
        # IDs are immutable; resolve a potential ID/slug collision in ID's favor.
        return next((d for d in records if d["id"] == identifier), None) or next(
            (d for d in records if d["slug"] == identifier), None,
        )

    def get(self, identifier: str) -> Dataset:
        """Resolve an exact canonical ID or slug and return its metadata."""
        if not v.matching(v.ID, identifier) and not v.matching(v.SLUG, identifier):
            raise DatasetNotFoundError("Invalid canonical dataset ID or slug")
        if self._catalog is not None:
            found = self._find_record(identifier, self._catalog)
            if found is not None:
                return deepcopy(found)
            raise DatasetNotFoundError(f"Dataset not found: {identifier}")

        def from_catalog() -> Dataset:
            found = self._find_record(identifier, self._get_catalog())
            if found is None:
                raise DatasetNotFoundError(f"Dataset not found: {identifier}")
            return deepcopy(found)

        try:
            entries = self._get_entries()
        except OfflineError:
            # A downloaded full catalog is enough for offline retrieval.
            return from_catalog()
        entry = next((item for item in entries if item["id"] == identifier), None) or next(
            (item for item in entries if item["slug"] == identifier), None,
        )
        if entry is None:
            raise DatasetNotFoundError(f"Dataset not found: {identifier}")
        version = self._get_manifest()["catalog_version"]

        def snapshot(value: Any) -> Dataset:
            if not isinstance(value, dict) or value.get("version") != version:
                raise IntegrityError("Dataset snapshot catalog version mismatch")
            data = v.record(value.get("dataset"))
            if data["id"] != entry["id"] or data["slug"] != entry["slug"]:
                raise IntegrityError("Dataset snapshot identifier mismatch")
            related = value.get("related")
            if not isinstance(related, list) or len(related) > 4:
                raise IntegrityError("Malformed related datasets")
            seen = {data["slug"]}
            seen_ids = {data["id"]}
            for row in related:
                other = v.record(row)
                if other["slug"] in seen or other["id"] in seen_ids:
                    raise IntegrityError("Duplicate related dataset")
                seen.add(other["slug"])
                seen_ids.add(other["id"])
            return data

        try:
            return self._artifact(entry, snapshot)
        except OfflineError:
            return from_catalog()

    def categories(self) -> list[Category]:
        manifest = self._get_manifest()

        def validate(value: Any) -> list[Category]:
            if not isinstance(value, list):
                raise IntegrityError("Malformed category metadata")
            seen: set[str] = set()
            for item in value:
                if (
                    not isinstance(item, dict) or not v.matching(v.CATEGORY_ID, item.get("id"))
                    or not v.string(item.get("name")) or not v.string(item.get("description"))
                    or not v.integer(item.get("dataset_count"), manifest["dataset_count"])
                    or item["id"] in seen
                ):
                    raise IntegrityError("Malformed or duplicate category")
                seen.add(item["id"])
            return cast(list[Category], value)

        return self._artifact(manifest["categories"], validate)

    def release(self) -> Release:
        manifest = self._get_manifest()

        def validate(value: Any) -> Release:
            if not isinstance(value, dict) or any(
                value.get(key) != manifest[key]
                for key in ("api_version", "schema_version", "catalog_version", "dataset_count")
            ) or not v.integer(value.get("dataset_count"), 1_000_000) or (
                value.get("catalog_sha256") != manifest["catalog"]["sha256"]
            ):
                raise IntegrityError("Release metadata does not match manifest")
            return cast(Release, value)

        return self._artifact(manifest["release"], validate)

    def search(
        self,
        query: str = "",
        *,
        modality: str | None = None,
        task: str | None = None,
        license: str | None = None,
        language: str | None = None,
        year: str | int | None = None,
        format: str | None = None,
        geography: str | None = None,
        category: str | None = None,
        verified_only: bool = False,
        limit: int | None = None,
    ) -> list[Dataset]:
        """Local normalized, AND-term substring search; case-insensitive exact facets.

        This SDK intentionally does not reproduce the website's ranked/fuzzy
        search. It never sends search strings or filters to a server.
        The default ordering is canonical catalog order.
        """
        if not isinstance(query, str) or len(query) > 1000:
            raise ValueError("query must be a string of at most 1000 characters")
        if limit is not None and (type(limit) is not int or limit < 0):
            raise ValueError("limit must be a non-negative integer or None")
        if year is not None and (
            isinstance(year, bool) or not isinstance(year, (str, int))
            or len(str(year)) != 4 or not str(year).isascii() or not str(year).isdigit()
        ):
            raise ValueError("year must be a four-digit publication year")
        if type(verified_only) is not bool:
            raise ValueError("verified_only must be a boolean")
        filters = {
            "modality": modality, "task": task, "license": license,
            "language": language, "format": format, "geography": geography,
            "category": category,
        }
        for name, item in filters.items():
            if item is not None and (not isinstance(item, str) or not item.strip()):
                raise ValueError(f"{name} must be a non-empty string or None")
        normalized = {name: _normal(item) for name, item in filters.items() if item is not None}
        categories: dict[str, list[str]] = {}
        if category is not None:
            categories = {item["id"]: item["categories"] for item in self._get_entries()}
        terms = _normal(query).split()
        result: list[Dataset] = []
        if limit == 0:
            return result
        for data in self._get_catalog():
            version_verified = data["verification"]["status"] == "verified"
            if verified_only and not version_verified:
                continue
            fields = {
                "modality": data["modalities"], "task": data["tasks"],
                "language": data.get("languages", []),
                "format": data.get("size", {}).get("file_formats", []),
                "geography": data.get("geographic_coverage", []),
                "category": categories.get(data["id"], []),
            }
            if any(
                not _matches(fields[name], wanted)
                for name, wanted in normalized.items() if name != "license"
            ):
                continue
            if license is not None and not any(
                _matches(data["license"].get(key), normalized["license"])
                for key in ("status", "name", "spdx_id")
            ):
                continue
            if year is not None:
                published = data.get("dates", {}).get("published", "")
                if not isinstance(published, str) or published[:4] != str(year):
                    continue
            if terms:
                citation = data.get("citation", {})
                text = " ".join([
                    data["id"], data["slug"], data["name"], data["description"],
                    data["publisher"]["name"], *data["modalities"], *data["tasks"], *data["tags"],
                    *(x for x in [citation.get("paper_title"), citation.get("doi")] if isinstance(x, str)),
                ])
                haystack = _normal(text)
                if not all(term in haystack for term in terms):
                    continue
            result.append(deepcopy(data))
            if limit is not None and len(result) >= limit:
                break
        return result

    def stats(self) -> CatalogStats:
        metadata = self._get_manifest()
        records = self._get_catalog()
        return {
            "dataset_count": len(records),
            "api_version": metadata["api_version"],
            "schema_version": metadata["schema_version"],
            "catalog_version": metadata["catalog_version"],
            "modalities": _counts(records, "modalities"),
            "tasks": _counts(records, "tasks"),
            "licenses": dict(sorted(Counter(d["license"]["status"] for d in records).items())),
            "verification": dict(sorted(Counter(d["verification"]["status"] for d in records).items())),
            "categories": {item["id"]: item["dataset_count"] for item in self.categories()},
        }

    def cache_info(self) -> CacheInfo:
        """Inspect the current base's cache without accessing the network."""
        return self._cache.info()

    def clear_cache(self) -> int:
        """Remove only cache entries managed by this client; return file count."""
        removed = self._cache.clear()
        self._manifest = None
        self._entries = None
        self._catalog = None
        return removed
