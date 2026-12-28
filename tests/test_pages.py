"""Protect direct-entry and legacy dataset links on static hosting."""

import importlib.util
from pathlib import Path

import pytest

spec = importlib.util.spec_from_file_location(
    "prepare_pages", Path(__file__).resolve().parents[1] / "scripts" / "prepare_pages.py"
)
pages = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pages)


def test_static_host_gets_canonical_legacy_and_category_entries(tmp_path):
    shell = b'<html><script src="/OpenDatasets/assets/app.js"></script></html>'
    (tmp_path / "index.html").write_bytes(shell)
    pages.prepare_pages(tmp_path, ["mnist", "cifar-10"])
    for route in ("explore", "about", "datasets", "submit", "compare", "dataset/mnist", "datasets/mnist",
                  "dataset/cifar-10", "datasets/computer-vision", "datasets/graph"):
        assert (tmp_path / route / "index.html").read_bytes() == shell
    assert (tmp_path / "404.html").read_bytes() == shell
    assert (tmp_path / ".nojekyll").exists()


def test_supported_aliases_get_entry_points_only_when_their_target_exists(tmp_path):
    shell = b"app shell"
    (tmp_path / "index.html").write_bytes(shell)
    pages.prepare_pages(tmp_path, ["weatherbench-2", "online-shoppers-purchasing-intention"])
    for alias in ("weatherbench2", "uci-online-shoppers-intention"):
        for prefix in ("dataset", "datasets"):
            assert (tmp_path / prefix / alias / "index.html").read_bytes() == shell


def test_missing_alias_target_is_not_published(tmp_path):
    (tmp_path / "index.html").write_text("app shell")
    pages.prepare_pages(tmp_path, ["mnist"])
    assert not (tmp_path / "dataset/weatherbench2/index.html").exists()
    assert not (tmp_path / "datasets/uci-online-shoppers-intention/index.html").exists()


def test_missing_build_is_not_silently_published(tmp_path):
    with pytest.raises(ValueError, match="missing"):
        pages.prepare_pages(tmp_path, ["mnist"])


@pytest.mark.parametrize("slug", ["../outside", "nested/path", "", "a?b"])
def test_output_cannot_escape_static_directory(tmp_path, slug):
    (tmp_path / "index.html").write_text("app shell")
    with pytest.raises(ValueError, match="Unsafe"):
        pages.prepare_pages(tmp_path, [slug])
