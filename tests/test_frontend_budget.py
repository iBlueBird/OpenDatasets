from pathlib import Path

import pytest

from scripts.check_frontend_budget import LIMITS, enforce, measure


def fixture_dist(tmp_path: Path, html: str) -> Path:
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets/entry.js").write_bytes(b"let a = 1")
    (tmp_path / "assets/preload.js").write_bytes(b"let b = 2")
    (tmp_path / "assets/theme.css").write_bytes(b"body{}")
    (tmp_path / "assets/lazy.js").write_bytes(b"x" * 100_000)
    (tmp_path / "index.html").write_text(html, encoding="utf-8")
    return tmp_path


def test_eager_assets_count_once_and_exclude_lazy_chunks(tmp_path):
    dist = fixture_dist(tmp_path, '''
      <script type="module" src="/OpenDatasets/assets/entry.js"></script>
      <link rel="modulepreload" href="/OpenDatasets/assets/preload.js">
      <link rel="modulepreload" href="/OpenDatasets/assets/entry.js">
      <link rel="stylesheet" href="/OpenDatasets/assets/theme.css">
      <script type="application/ld+json">{}</script>''')
    totals = measure(dist)
    assert totals["js"]["files"] == 2 and totals["js"]["raw"] == 18
    assert totals["css"]["raw"] == 6
    enforce(totals)
    (dist / "assets/entry.js").write_bytes(b"x" * (LIMITS["js"]["raw"] + 1))
    with pytest.raises(ValueError, match="exceeds"):
        enforce(measure(dist))


@pytest.mark.parametrize("src", ["https://example.com/x.js", "/OpenDatasets/assets/missing.js",
                                "/OpenDatasets/assets/../../outside.js"])
def test_invalid_asset_reference_fails(tmp_path, src):
    dist = fixture_dist(tmp_path, f'<script src="{src}"></script><link rel="stylesheet" href="assets/theme.css">')
    with pytest.raises(ValueError):
        measure(dist)
