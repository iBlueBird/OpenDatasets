"""Prepare reproducible, non-published metadata release artifacts."""

from __future__ import annotations

import hashlib
import json
import zipfile

import pytest

from scripts import generate_metadata_api as api
from scripts import prepare_catalog_release as snapshot

# Reuse the existing real-canonical fixture.
from tests import test_metadata_api as fixtures


@pytest.fixture(name="release")
def canonical_release(tmp_path):
    return fixtures.release.__wrapped__(tmp_path)


COMMIT = "a" * 40


def test_snapshot_preserves_verified_metadata_and_is_deterministic(release, tmp_path):
    output, source, records = release
    api.generate(output, source)
    payloads = snapshot.snapshot_payloads(output, source, COMMIT, output / api.CATALOG_PATH)
    first, second = tmp_path / "first.zip", tmp_path / "second.zip"
    snapshot.write_snapshot(first, payloads)
    snapshot.write_snapshot(second, payloads)
    assert first.read_bytes() == second.read_bytes()
    manifest = snapshot.verify_snapshot(first)
    assert manifest["source_commit"] == COMMIT
    assert manifest["dataset_count"] == len(records)
    assert manifest["catalog_sha256"] == hashlib.sha256((output / api.CATALOG_PATH).read_bytes()).hexdigest()
    with zipfile.ZipFile(first) as archive:
        assert archive.read(api.CATALOG_PATH) == (output / api.CATALOG_PATH).read_bytes()
        changes = json.loads(archive.read("metadata-changelog.json"))
        assert changes["summary"]["unchanged"] == len(records)
        assert changes["summary"]["changed"] == 0
        for entry in manifest["artifacts"]:
            assert entry["sha256"] == hashlib.sha256(archive.read(entry["path"])).hexdigest()
        assert set(archive.namelist()) == {
            snapshot.SNAPSHOT_MANIFEST,
            *(entry["path"] for entry in manifest["artifacts"]),
        }


def test_snapshot_refuses_overwrite(release, tmp_path):
    output, source, _ = release
    api.generate(output, source)
    path = tmp_path / "existing.zip"
    path.write_bytes(b"existing")
    with pytest.raises(FileExistsError):
        snapshot.write_snapshot(path, snapshot.snapshot_payloads(output, source, COMMIT))
    assert path.read_bytes() == b"existing"


def test_snapshot_rejects_stale_artifact(release):
    output, source, _ = release
    api.generate(output, source)
    (output / api.DATASETS_PATH).write_bytes(b"[]")
    with pytest.raises(ValueError, match="differs from canonical"):
        snapshot.snapshot_payloads(output, source, COMMIT)


@pytest.mark.parametrize("mutation", ["tamper", "traversal", "missing"])
def test_snapshot_verification_rejects_corrupt_archive(release, tmp_path, mutation):
    output, source, _ = release
    api.generate(output, source)
    payloads = snapshot.snapshot_payloads(output, source, COMMIT)
    if mutation == "tamper":
        payloads[api.CATALOG_PATH] += b" "
    elif mutation == "traversal":
        payloads["../escape"] = b"bad"
    else:
        del payloads[api.DATASETS_PATH]
    path = tmp_path / "bad.zip"
    with zipfile.ZipFile(path, "w") as archive:
        for name, data in payloads.items():
            archive.writestr(name, data)
    with pytest.raises(ValueError):
        snapshot.verify_snapshot(path)


def test_snapshot_rejects_non_commit_id(release):
    output, source, _ = release
    with pytest.raises(ValueError, match="commit SHA"):
        snapshot.snapshot_payloads(output, source, "main")
