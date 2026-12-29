"""Typed representations of the v1 metadata API's JSON objects.

Nested metadata is returned intact; these types do not strip optional fields.
"""
from typing import Any, NotRequired, TypedDict


class Artifact(TypedDict):
    path: str
    sha256: str
    bytes: int


class Manifest(TypedDict):
    api_version: str
    schema_version: str
    catalog_version: str
    dataset_count: int
    catalog: Artifact
    datasets: Artifact
    categories: Artifact
    release: Artifact


class DatasetEntry(Artifact):
    id: str
    slug: str
    categories: list[str]


class Publisher(TypedDict):
    name: str
    type: str
    url: NotRequired[str]


class License(TypedDict):
    status: str
    name: str
    spdx_id: NotRequired[str | None]
    url: NotRequired[str]
    commercial_use: NotRequired[str]
    notes: NotRequired[str]


class Verification(TypedDict):
    status: str
    verified_by: NotRequired[str | None]
    verified_date: NotRequired[str | None]
    notes: NotRequired[str]


class Citation(TypedDict, total=False):
    paper_title: str
    paper_url: str
    authors: list[str]
    bibtex: str
    doi: str


class Dataset(TypedDict):
    schema_version: str
    id: str
    slug: str
    name: str
    description: str
    homepage_url: str
    publisher: Publisher
    modalities: list[str]
    tasks: list[str]
    tags: list[str]
    license: License
    source_references: list[dict[str, Any]]
    verification: Verification
    citation: NotRequired[Citation]
    dates: NotRequired[dict[str, str]]
    languages: NotRequired[list[str]]
    geographic_coverage: NotRequired[list[str]]
    size: NotRequired[dict[str, Any]]
    sample_count: NotRequired[dict[str, Any]]
    provenance: NotRequired[dict[str, Any]]
    breakdown: NotRequired[list[dict[str, Any]]]


class Category(TypedDict):
    id: str
    name: str
    description: str
    dataset_count: int


class Release(TypedDict):
    api_version: str
    schema_version: str
    catalog_version: str
    catalog_sha256: str
    dataset_count: int


class CacheInfo(TypedDict):
    path: str
    files: int
    bytes: int
    has_manifest: bool

class CatalogStats(TypedDict):
    dataset_count: int
    api_version: str
    schema_version: str
    catalog_version: str
    modalities: dict[str, int]
    tasks: dict[str, int]
    licenses: dict[str, int]
    verification: dict[str, int]
    categories: dict[str, int]
