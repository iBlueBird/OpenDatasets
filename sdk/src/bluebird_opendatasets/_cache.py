"""Content-addressed disk cache for immutable, verified artifacts."""
from __future__ import annotations

import hashlib
import os
import re
import stat
import tempfile
from pathlib import Path

from .errors import CacheError, IntegrityError
from .models import CacheInfo

_FILENAME = re.compile(r"(?:manifest|[a-f0-9]{64})\.json")


class Cache:
    """One dedicated directory per normalized API origin and path."""

    def __init__(self, base_url: str, directory: str | Path | None) -> None:
        root = Path(directory).expanduser() if directory is not None else (
            Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache") / "bluebird-opendatasets"
        )
        self.path = root / hashlib.sha256(base_url.encode("utf-8")).hexdigest()

    def _check_dir(self, create: bool = False) -> bool:
        # Explicit user-provided parent directories are trusted local paths.
        # The namespace itself is always a real directory, never a symlink.
        try:
            if create:
                self.path.mkdir(mode=0o700, parents=True, exist_ok=True)
            mode = self.path.lstat().st_mode
            if not stat.S_ISDIR(mode):
                raise CacheError("Cache namespace is not a real directory")
            return True
        except FileNotFoundError:
            return False
        except OSError as exc:
            raise CacheError("Cannot access metadata cache directory") from exc

    def _file(self, key: str) -> Path:
        if not _FILENAME.fullmatch(key):
            raise CacheError("Invalid internal cache key")
        return self.path / key

    def read(self, key: str, maximum: int) -> bytes | None:
        if not self._check_dir():
            return None
        path = self._file(key)
        try:
            mode = path.lstat().st_mode
            if not stat.S_ISREG(mode):
                raise CacheError("Cache entry is not a regular file")
            flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
            fd = os.open(path, flags)
            with os.fdopen(fd, "rb") as stream:
                if not stat.S_ISREG(os.fstat(stream.fileno()).st_mode):
                    raise CacheError("Cache entry is not a regular file")
                raw = stream.read(maximum + 1)
        except FileNotFoundError:
            return None
        except OSError as exc:
            raise CacheError("Cannot read metadata cache entry") from exc
        if len(raw) > maximum:
            raise IntegrityError("Cache entry exceeds expected size; clear cache and retry")
        return raw

    def write(self, key: str, raw: bytes) -> None:
        self._check_dir(create=True)
        path = self._file(key)
        temp: str | None = None
        try:
            with tempfile.NamedTemporaryFile(mode="wb", dir=self.path, delete=False) as stream:
                temp = stream.name
                stream.write(raw)
                stream.flush()
                os.fsync(stream.fileno())
            os.replace(temp, path)
        except OSError as exc:
            raise CacheError("Cannot write metadata cache entry") from exc
        finally:
            if temp is not None:
                try:
                    os.unlink(temp)
                except FileNotFoundError:
                    pass
                except OSError:
                    pass

    def info(self) -> CacheInfo:
        files = 0
        bytes_ = 0
        manifest = False
        if self._check_dir():
            try:
                for path in self.path.iterdir():
                    if not _FILENAME.fullmatch(path.name):
                        continue
                    info = path.lstat()
                    if stat.S_ISREG(info.st_mode):
                        files += 1
                        bytes_ += info.st_size
                        manifest |= path.name == "manifest.json"
            except OSError as exc:
                raise CacheError("Cannot inspect metadata cache") from exc
        return {"path": str(self.path), "files": files, "bytes": bytes_, "has_manifest": manifest}

    def clear(self) -> int:
        # Never recursively delete or touch foreign filenames.
        removed = 0
        if self._check_dir():
            try:
                for path in self.path.iterdir():
                    if not _FILENAME.fullmatch(path.name):
                        continue
                    mode = path.lstat().st_mode
                    if stat.S_ISREG(mode) or stat.S_ISLNK(mode):
                        path.unlink()
                        removed += 1
            except OSError as exc:
                raise CacheError("Cannot clear metadata cache") from exc
        return removed
