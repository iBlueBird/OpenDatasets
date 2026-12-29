"""Regression coverage for version, approval and owner enablement gates."""

import pytest

from scripts.check_sdk_release_request import check_request


@pytest.fixture
def project(tmp_path):
    p = tmp_path / "pyproject.toml"
    p.write_text('[project]\nname = "bluebird-opendatasets"\nversion = "0.1.0"\n')
    return p


def test_dry_run_default_and_explicit_publication_request(project):
    check_request("0.1.0", "false", "", "", project=project)
    check_request("0.1.0", "true", "PUBLISH bluebird-opendatasets 0.1.0", "true", project=project)


@pytest.mark.parametrize(
    "version,publish,confirmation,enabled",
    [
        ("0.2.0", "false", "", ""),
        ("0.1.0; echo injected", "false", "", ""),
        ("0.1.0", "", "", ""),
        ("0.1.0", "true", "PUBLISH bluebird-opendatasets 0.1.0", ""),
        ("0.1.0", "true", "", "true"),
        ("0.1.0", "true", "PUBLISH bluebird-opendatasets 0.2.0", "true"),
    ],
)
def test_release_gate_fails_closed(project, version, publish, confirmation, enabled):
    with pytest.raises(ValueError):
        check_request(version, publish, confirmation, enabled, project=project)
