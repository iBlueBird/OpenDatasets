"""BlueBird OpenDatasets static metadata SDK."""
from importlib.metadata import PackageNotFoundError, version

from .client import DEFAULT_BASE_URL, Client
from .errors import (
    CacheError,
    CitationUnavailableError,
    DatasetNotFoundError,
    IntegrityError,
    NetworkError,
    OfflineError,
    OpenDatasetsError,
)
from .exports import export_citations, export_csv, export_json
from .models import Artifact, CacheInfo, CatalogStats, Category, Dataset, DatasetEntry, Manifest, Release

try:
    __version__ = version("bluebird-opendatasets")
except PackageNotFoundError:  # direct source-tree development
    __version__ = "0.1.0"

__all__ = [
    "Artifact", "CacheError", "CacheInfo", "CatalogStats", "Category", "CitationUnavailableError",
    "Client", "DEFAULT_BASE_URL", "Dataset", "DatasetEntry", "DatasetNotFoundError",
    "IntegrityError", "Manifest", "NetworkError", "OfflineError", "OpenDatasetsError",
    "Release", "__version__", "export_citations", "export_csv", "export_json",
]
