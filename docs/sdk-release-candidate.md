# BlueBird OpenDatasets SDK v0.1.0 — release candidate (not published)

## Draft release notes

The first planned release of `bluebird-opendatasets` provides a typed, read-only Python SDK and command-line interface for discovering and inspecting research dataset **metadata**. It targets Python 3.11+ and has no third-party runtime dependencies. It works with the public, versioned static OpenDatasets API v1.

- **Discovery:** search and combine recorded modality, task, license, language, year, file format, geography and category filters locally; inspect individual records and catalog statistics.
- **Reproducibility:** retrieve the catalog manifest/version, release information and dataset records; retain metadata and recorded source references; verify artifact byte lengths and SHA-256 digests.
- **Offline use:** explicit local cache management, bounded timeouts/retries, and strict offline behavior that does not fetch missing data.
- **Exports:** JSON, CSV and available citation metadata; no guessed or invented citation, no implicit output overwrite.
- **CLI:** `search`, `info`, `stats`, `export`, `cite`, and `cache`. The Python API and CLI use the same local filtering logic.

**Limitations:** This SDK is an alpha release candidate. It does not download raw datasets, perform dynamic server-side search, create accounts, or equate metadata verification with actual dataset quality. SDK lexical matching is not guaranteed to rank results identically to the web frontend. A current catalog version does not, by itself, guarantee a historically hosted snapshot. Cite the original creators/license/access conditions separately; BlueBird owns neither the underlying third-party datasets nor all source-derived metadata. Treat unknown values as unknown. The metadata API is read-only, static and hosted independently of the package. SHA-256 checks are consistency and integrity controls, not signatures or endorsements.

### Local installation before publication

From the reviewed repository checkout:

```sh
python -m venv .venv
# Activate the environment for your operating system.
python -m pip install ./sdk
bluebird-opendatasets --version
bluebird-opendatasets search "image classification" --modality vision --limit 5
bluebird-opendatasets info cifar-10
```

For an offline package installation from the reviewed artifact, use `python -m pip install ./bluebird_opendatasets-0.1.0-py3-none-any.whl` and compare its checksum before installing. Do not confuse this candidate with the unrelated PyPI package `opendatasets`. Do not advertise a PyPI install command as working before publication is verified.

Reference documentation: [SDK and CLI](sdk-cli.md), [API v1](api.md), [release engineering](release-engineering.md), [dataset versioning](dataset-versioning.md), [VisionAudit integration](visionaudit-integration.md).

## Approval-gated publishing checklist

- [ ] Review and merge the intended Phase 10 candidate only with owner approval. Confirm exact main SHA, complete CI and CodeQL, Python SDK compatibility matrix, 1,400 canonical records, and verified Pages API checksums.
- [ ] Recheck the [PyPI JSON endpoint](https://pypi.org/pypi/bluebird-opendatasets/json) and package name/ownership. On 2026-12-29 the endpoint returned HTTP 404 (no returned project record); this is **not** a reserved name, guaranteed acceptance, or published project.
- [ ] Review package metadata, license, documentation and release notes. Keep project/version `bluebird-opendatasets 0.1.0` unchanged unless versioned source is intentionally updated.
- [ ] Build from the final approved main commit with `SOURCE_DATE_EPOCH` set to its commit timestamp. Use the existing manual candidate workflow with `publish=false`, only after owner approval. Retain independently reproduced wheel and normalized sdist hashes and the metadata snapshot hash; compare artifact contents and review CI logs. A local candidate checksum below describes its exact source and toolchain, not a future main-commit release or uploaded package.
- [ ] Obtain **separate explicit approval** to configure PyPI/GitHub publication. For an unpublished project, the [official pending Trusted Publisher](https://docs.pypi.org/trusted-publishers/creating-a-project-through-oidc/) procedure configures the publisher without reserving the name; check availability again before publishing.
- [ ] Use `iBlueBird/OpenDatasets`, workflow `release-candidate.yml`, environment `pypi`; protect the environment with a reviewer, self-review prevention, main-only deployment and prevention of administrator bypass as supported. If these controls cannot be enforced, stop before publishing. Avoid long-lived package tokens; [Trusted Publishing](https://docs.pypi.org/trusted-publishers/) uses short-lived OIDC credentials. Do not create any account or credential without approval.
- [ ] Keep publication disabled. Only after the specific publication approval set `PYPI_PUBLISH_ENABLED=true` for the approved release window and run the reviewed workflow with `publish=true`, version `0.1.0`, confirmation `PUBLISH bluebird-opendatasets 0.1.0`. Independently review the exact run and artifact hashes before approving the protected publish job.
- [ ] Verify registry project/version, distributed artifact hashes and attestations, clean direct package installation, CLI version and live API smoke after publication. Restore disabled publishing settings. Published package versions are immutable; use a reviewed new version for corrections. Do not use skip-existing to mask an inconsistent release.
- [ ] Archive versioned metadata-only snapshot/checksums after rights and separate archive/public-release approval. Do not claim a DOI, public package downloads, release date or citations before verified.

**No release workflow was dispatched, no account/publisher/credential configured, and no package, tag, listing or public release created by Phase 10 candidate preparation.**

## Candidate validation evidence (2026-12-29)

The SDK, normalizer and release guard are unchanged in the Phase 9 reviewed tree compared with source commit `7fa173d93d07b2139190c0382c8bd895390eb4e7`. Test package source was extracted from that commit and built with `SOURCE_DATE_EPOCH=1798556275` under Python 3.12.16. The existing workflow pins `build==1.6.1`, `twine==6.2.0`, `pytest==9.2.0`, `ruff==0.17.7`, and PEP 517 build backend `setuptools==84.2.1` / `wheel==0.48.0`; the same tools were used locally. Two independent source copies were built in isolated environments, then the repository's normalizer was applied to each sdist (archive metadata only).

| Candidate file | Bytes | SHA-256 |
| --- | ---: | --- |
| `bluebird_opendatasets-0.1.0-py3-none-any.whl` | 19,960 | `f664c0a36a8b547a8229004f8d220b202aba7d4383c1113f31d5b4ed8f4435d1` |
| `bluebird_opendatasets-0.1.0.tar.gz` (normalized) | 21,740 | `d589c6963b6ca5e4cfb9ef945cf56ab719b1b0ce7541d49428e3f0373ef8c180` |

Both final files were identical across the two builds. Twine strict check passed for both, Ruff passed with the repository's existing configuration. Archive inventory inspected: wheel 17 members; sdist 28 members; package code, type marker, license, metadata and sdist tests only, no catalog raw data. Reproducibility is scoped to this source epoch, Python/tool versions and platform rather than a promise of cross-environment byte identity.

Clean install validation passed for both artifacts in independent virtual environments (`pip install --no-deps <artifact>`, `pip check`, both command entry points, exact version 0.1.0 and zero third-party runtime requirements). The normalized sdist built the same wheel SHA-256 when installed. Installed-wheel SDK tests: **90 passed in 1.63 seconds** (`python -m pytest -q sdk/tests`). The release request guard accepted the exact preparation-only request and rejected a publish request when publication was disabled. This was a local test of the guard, not execution of the workflow.

After Phase 9 merged, an exact Git diff against OpenDatasets main `f7687c445b5287248d0b8456709ba6826b7535b4` found no differences in SDK source, release workflow, normalizer, release guard or test/lint config compared with the validated source. The hashes above use the earlier source epoch, and must be regenerated under the eventual approved release commit's epoch. A separate live stats attempt from the wheel initially hit a network timeout during catalog retrieval; retry with an explicitly bounded 60-second timeout and one additional attempt succeeded against the public Pages API (1,400 records, matching catalog version below). This does not replace the wider deployment/production suite.

A further installed-wheel smoke against the actual Phase 9 production-build artifacts served on loopback succeeded: 1,400 metadata records, API 1.0 / schema 1.0.0 and catalog version `9d549f0cc9d5db168265b4360874b667af67c21a27ee7f8152306e36d8efcd30`; `info cifar-10` returned CIFAR-10; primed-cache offline statistics were byte-identical to online loopback statistics. This validates integration with static metadata artifacts, not any remote dataset acquisition.
