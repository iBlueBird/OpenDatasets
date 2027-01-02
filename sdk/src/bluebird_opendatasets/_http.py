"""Bounded HTTP transport for known static metadata paths."""
from __future__ import annotations

import re
import time
import zlib
from http.client import HTTPException
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

from .errors import IntegrityError, NetworkError

_BASE_PATH = re.compile(r"/(?:[A-Za-z0-9_-]+/)*")
_RETRY_STATUS = {408, 429, 500, 502, 503, 504}


def normalize_base_url(base_url: str) -> str:
    if not isinstance(base_url, str) or any(ch.isspace() or ord(ch) < 32 for ch in base_url):
        raise ValueError("base_url must be a valid HTTPS site root")
    try:
        parts = urlsplit(base_url)
        hostname = parts.hostname
        port = parts.port
    except ValueError as exc:
        raise ValueError("Invalid base_url") from exc
    if (
        not hostname or parts.username is not None or parts.password is not None
        or parts.query or parts.fragment or parts.scheme not in {"https", "http"}
        or not _BASE_PATH.fullmatch((parts.path or "/").rstrip("/") + "/")
        or not re.fullmatch(r"[A-Za-z0-9.-]+|::1", hostname)
        or (parts.scheme == "http" and hostname.lower() not in {"localhost", "127.0.0.1", "::1"})
    ):
        raise ValueError("base_url must be HTTPS (HTTP permitted only for loopback tests)")
    # Keep the site path, but canonicalize common equivalent origins.
    netloc = f"[{hostname.lower()}]" if ":" in hostname else hostname.lower()
    if port is not None and not (parts.scheme == "https" and port == 443 or parts.scheme == "http" and port == 80):
        netloc += f":{port}"
    path = (parts.path or "/").rstrip("/") + "/"
    return urlunsplit((parts.scheme, netloc, path, "", ""))


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _header_values(headers, name: str) -> list[str]:
    # HTTPMessage.items() preserves repeated fields, unlike .get().
    # This also works with mapping-based response fixtures.
    return [value for key, value in headers.items() if key.lower() == name]


class Transport:
    def __init__(self, base_url: str, timeout: float, retries: int) -> None:
        self.base_url = base_url
        self.timeout = timeout
        self.retries = retries
        # Local loopback tests never travel through a configured proxy.
        self._opener = (
            build_opener(ProxyHandler({}), _NoRedirect())
            if base_url.startswith("http://") else build_opener(_NoRedirect())
        )

    def get(self, path: str, maximum: int) -> bytes:
        # Callers validate exact artifact paths and slug grammar; double-check
        # here to prevent accidentally converting future untrusted values to URLs.
        if not re.fullmatch(r"(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_-]+\.json", path):
            raise IntegrityError("Invalid metadata artifact path")
        for attempt in range(self.retries + 1):
            deadline = time.monotonic() + self.timeout
            request = Request(self.base_url + path, headers={
                "Accept": "application/json",
                "Accept-Encoding": "gzip, identity",
                "User-Agent": "bluebird-opendatasets/0.1",
            })
            try:
                with self._opener.open(request, timeout=self.timeout) as response:
                    if response.status != 200:
                        raise NetworkError(f"HTTP {response.status} for {path}")
                    encodings = _header_values(response.headers, "content-encoding")
                    encoding = ",".join(encodings).strip(" \t").lower() if encodings else "identity"
                    if encoding not in {"identity", "gzip"}:
                        raise IntegrityError("Unsupported metadata content encoding")
                    # Content-Length is the wire length, not the manifest's
                    # decoded length. Allow bounded gzip framing/deflate overhead
                    # even for very small or incompressible artifacts.
                    wire_maximum = maximum
                    if encoding == "gzip":
                        wire_maximum += max(65536, maximum // 100)
                    size = None
                    for length in _header_values(response.headers, "content-length"):
                        length = length.strip(" \t")
                        # urllib's framing parser uses the first field. Only
                        # allow individual decimal fields with the same value;
                        # reject coalesced lists rather than read ambiguous framing.
                        if not re.fullmatch(r"[0-9]+", length):
                            raise IntegrityError("Invalid metadata Content-Length")
                        try:
                            value = int(length)
                        except ValueError as exc:
                            raise IntegrityError("Invalid metadata Content-Length") from exc
                        if size is not None and value != size:
                            raise IntegrityError("Conflicting metadata Content-Length")
                        size = value
                    if size is not None and size > wire_maximum:
                        raise IntegrityError(f"Response exceeds size limit for {path}")
                    chunks = bytearray()
                    wire_size = 0
                    decoder = zlib.decompressobj(16 + zlib.MAX_WBITS) if encoding == "gzip" else None
                    read = getattr(response, "read1", response.read)
                    while True:
                        if time.monotonic() > deadline:
                            raise TimeoutError("Metadata response deadline exceeded")
                        part = read(min(65536, wire_maximum + 1 - wire_size))
                        if not part:
                            break
                        wire_size += len(part)
                        if wire_size > wire_maximum:
                            raise IntegrityError(f"Response exceeds size limit for {path}")
                        if decoder is None:
                            chunks.extend(part)
                        else:
                            # RFC 1952 permits multiple concatenated members.
                            # Bound each inflate operation, including members
                            # that decode to no data, and never flush unbounded.
                            while part:
                                if time.monotonic() > deadline:
                                    raise TimeoutError("Metadata response deadline exceeded")
                                if decoder.eof:
                                    decoder = zlib.decompressobj(16 + zlib.MAX_WBITS)
                                try:
                                    chunks.extend(decoder.decompress(part, maximum + 1 - len(chunks)))
                                except zlib.error as exc:
                                    raise IntegrityError(f"Malformed gzip metadata for {path}") from exc
                                if len(chunks) > maximum:
                                    raise IntegrityError(f"Response exceeds size limit for {path}")
                                part = decoder.unused_data if decoder.eof else decoder.unconsumed_tail
                    if decoder is not None:
                        if not decoder.eof:
                            raise IntegrityError(f"Truncated gzip metadata for {path}")
                        if size is not None and wire_size != size:
                            raise IntegrityError(f"Invalid gzip metadata Content-Length for {path}")
                    return bytes(chunks)
            except HTTPError as exc:
                status = exc.code
                exc.close()
                if status not in _RETRY_STATUS or attempt == self.retries:
                    raise NetworkError(f"HTTP {status} for {path}") from exc
            except (URLError, OSError, HTTPException) as exc:
                if attempt == self.retries:
                    raise NetworkError(f"Network error or timeout fetching {path}") from exc
            # Bounded backoff, no untrusted Retry-After delay.
            time.sleep(min(0.5, 0.1 * (2 ** attempt)))
        raise NetworkError(f"Network error fetching {path}")
