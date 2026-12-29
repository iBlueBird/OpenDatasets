"""Verify deterministic archive normalization without changing package file bytes."""

import io
import tarfile

import pytest

from scripts.normalize_sdk_sdist import normalize_sdist

FILENAME = "bluebird_opendatasets-0.1.0.tar.gz"
ROOT = FILENAME.removesuffix(".tar.gz")


def build_dummy(path, mtime, *, bad=None):
    with tarfile.open(path, "w:gz") as archive:
        for filename, data in [("PKG-INFO", b"metadata"), ("pyproject.toml", b"project"), ("src/my.py", b"code")]:
            member = tarfile.TarInfo(f"{ROOT}/{filename}")
            member.size = len(data)
            member.mtime = mtime
            archive.addfile(member, io.BytesIO(data))
        if bad:
            member = tarfile.TarInfo(bad)
            archive.addfile(member)


def test_normalizes_only_archive_metadata(tmp_path):
    paths = []
    for build, mtime in [("a", 100), ("b", 200)]:
        source = tmp_path / build / "in" / FILENAME
        output = tmp_path / build / "out" / FILENAME
        source.parent.mkdir(parents=True)
        output.parent.mkdir()
        build_dummy(source, mtime)
        normalize_sdist(source, output, 10)
        with tarfile.open(source) as old, tarfile.open(output) as new:
            assert set(old.getnames()) == set(new.getnames())
            for member in new.getmembers():
                assert member.mtime == 10
                assert member.uid == member.gid == 0
                assert new.extractfile(member).read() == old.extractfile(member.name).read()
        paths.append(output)
    assert paths[0].read_bytes() == paths[1].read_bytes()


def test_rejects_traversal_and_existing_output(tmp_path):
    source = tmp_path / FILENAME
    output_dir = tmp_path / "out"
    output_dir.mkdir()
    output = output_dir / FILENAME
    build_dummy(source, 100, bad=f"{ROOT}/../escape")
    with pytest.raises(ValueError):
        normalize_sdist(source, output, 10)
    assert not output.exists()
    build_dummy(source, 100)
    output.write_bytes(b"existing")
    with pytest.raises(FileExistsError):
        normalize_sdist(source, output, 10)
    assert output.read_bytes() == b"existing"
