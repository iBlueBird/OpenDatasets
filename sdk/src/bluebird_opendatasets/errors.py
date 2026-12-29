"""Errors exposed by the public metadata client."""


class OpenDatasetsError(Exception):
    """Base class for metadata client and export errors."""


class NetworkError(OpenDatasetsError):
    """A bounded HTTP request failed."""


class IntegrityError(OpenDatasetsError):
    """The metadata response does not match the API contract or checksum."""


class OfflineError(OpenDatasetsError):
    """A required metadata artifact is not cached in offline mode."""


class CacheError(OpenDatasetsError):
    """Local cache access failed."""


class DatasetNotFoundError(OpenDatasetsError):
    """The requested dataset ID or slug is absent."""


class CitationUnavailableError(OpenDatasetsError):
    """No supplied citation exists in the requested format."""
