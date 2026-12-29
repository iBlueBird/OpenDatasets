"""Bounded HTTP transport for known static metadata paths."""
from __future__ import annotations

import re
import time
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
                "Accept-Encoding": "identity",
                "User-Agent": "bluebird-opendatasets/0.1",
            })
            try:
                with self._opener.open(request, timeout=self.timeout) as response:
                    if response.status != 200:
                        raise NetworkError(f"HTTP {response.status} for {path}")
                    length = response.headers.get("Content-Length")
                    if length is not None:
                        try:
                            size = int(length)
                        except ValueError as exc:
                            raise IntegrityError("Invalid metadata Content-Length") from exc
                        if size < 0 or size > maximum:
                            raise IntegrityError(f"Response exceeds size limit for {path}")
                    if response.headers.get("Content-Encoding", "identity").lower() != "identity":
                        raise IntegrityError("Unsupported metadata content encoding")
                    chunks = bytearray()
                    read = getattr(response, "read1", response.read)
                    while True:
                        if time.monotonic() > deadline:
                            raise TimeoutError("Metadata response deadline exceeded")
                        part = read(min(65536, maximum + 1 - len(chunks)))
                        if not part:
                            break
                        chunks.extend(part)
                        if len(chunks) > maximum:
                            raise IntegrityError(f"Response exceeds size limit for {path}")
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
