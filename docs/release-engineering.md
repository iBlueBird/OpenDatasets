# Release preparation and recovery

The metadata catalog and Python SDK have independent version identities. See the [dataset-versioning guide](dataset-versioning.md) and [API v1 contract](api.md). The current SDK version is **0.1.0**, prepared but not published. A catalog snapshot does not redistribute raw datasets and does not declare scientific verification beyond the original metadata scope.

## Release-candidate workflow (no publication by default)

`.github/workflows/release-candidate.yml` runs only on explicit workflow dispatch on `iBlueBird/OpenDatasets` main. There are no push, tag, PR, or automatic release triggers.

1. Confirm the reviewed main commit, green CI, CodeQL security gate, SDK compatibility matrix, and a successful Pages deployment. Verify the live versioned API manifest and catalog checksum.
2. Ensure the requested SDK version matches `sdk/pyproject.toml`. Review version updates, release notes, dependency changes, upstream licensing, and API compatibility. Version inputs currently accept stable numeric versions (`MAJOR.MINOR.PATCH`).
3. Run **Versioned release candidate** with the exact version, `publish=false`, confirmation blank. The workflow builds the wheel and sdist twice with commit-derived `SOURCE_DATE_EPOCH`, normalizes only generated sdist archive metadata, and compares both sets byte-for-byte. It checks distributions with Twine, installs wheel and sdist into clean virtual environments, checks dependency and CLI metadata and runs SDK tests.
4. The workflow prepares the production metadata API and a deterministic checksum-bearing metadata ZIP. The publisher remains skipped. Download candidate artifacts and their checksums for review; ordinary Actions artifacts expire after 14 days. They are not GitHub Releases or public tags.
5. Keep the exact commit SHA, SDK version, reviewed package hashes, metadata snapshot hash, and validation logs. Review both source and generated artifact contents before approval.

The SDK's standard-library-only runtime is unchanged. Build tooling is pinned in the workflow and setuptools/wheel in `sdk/pyproject.toml`; transitive build-tool environment can change. Reproducibility checks require the same Python/toolchain and compression library; do not claim cross-platform byte identity.

## Reproducible local metadata snapshot

From a clean exact Git checkout, use the existing [production build and API generation](deployment.md) commands first. Then:

```sh
python scripts/prepare_catalog_release.py --output /tmp/metadata-snapshot.zip
python scripts/prepare_catalog_release.py --verify /tmp/metadata-snapshot.zip
sha256sum /tmp/metadata-snapshot.zip
```

To include a changelog, first reconstruct the previous approved canonical catalog as described in [dataset-versioning.md](dataset-versioning.md), then add:

```sh
python scripts/prepare_catalog_release.py --previous-catalog /tmp/catalog-before.json \
  --output /tmp/metadata-snapshot-with-changelog.zip
```

The snapshot contains the exact served catalog, detail JSONs, detail manifest, API v1 manifest/list/categories/release JSON, checked-in schemas, and a snapshot-level manifest with checksums and source commit. The optional changelog describes metadata changes only. The tool validates source/served integrity before archiving and checks membership, file digests, API cross-references and ZIP integrity without extraction. It refuses overwrites, path traversal, and unexpected member types. Its source commit attribution assumes the operator built the dist from that exact clean checkout; the workflow meets that assumption. It is not a signed authenticity proof: retain the independently reviewed outer ZIP SHA-256 or a trusted release attestation. No automatically hosted historical archive is introduced.

The snapshot directory layout matches existing static API paths, so an approved historical archive can be extracted after verification into a separate directory and served with a loopback HTTP server for archived metadata access. No frontend/UI files are included.

## PyPI publication gate (future, separate approval)

Do **not** publish or configure a trusted publisher merely because a candidate PR passed. The following setup requires owner approval and must be done before a future explicit publication request:

- Recheck package-name availability/ownership on the [PyPI project page](https://pypi.org/project/bluebird-opendatasets/) and confirm an unused version. For a new package, use PyPI's **pending trusted publisher**; for an existing package, confirm project ownership.
- Configure GitHub environment `pypi`: restrict deployment to main, require an authorized independent reviewer, prevent self-review and disable administrator bypass where supported. If these controls cannot be enforced, do not enable publication.
- Bind PyPI Trusted Publishing to owner `iBlueBird`, repository `OpenDatasets`, workflow filename `release-candidate.yml`, environment `pypi`. Do not create a long-lived token or add a PyPI password as a repository secret.
- Keep repository Actions variable `PYPI_PUBLISH_ENABLED` absent or false until separate owner approval. After configuring and testing the protection rules, the owner may explicitly set it to `true` for the approved release window.

Only after these prerequisites and explicit approval does the owner dispatch on main with `publish=true`, the exact SDK version, and confirmation text `PUBLISH bluebird-opendatasets <version>`. Build and snapshot jobs have read-only repository permissions; the isolated publish job has only `id-token: write`, downloads only the checked same-run artifact by its ID, fails on digest mismatch, builds nothing, and requests PyPI's OIDC token. The reviewer checks the actual commit plus artifact hashes before approving the protected job. The pinned publishing action checks metadata, does not skip pre-existing distributions, and requests attestations. No public tag or GitHub Release is created by this workflow. Re-disable publication after verification.

After a separately authorized upload, verify the PyPI project/version, actual wheel and sdist hashes and attestations, clean package installation, CLI version and live metadata API. Do not report success before the registry confirms it.

Primary guidance: [PyPI Trusted Publishing](https://docs.pypi.org/trusted-publishers/), [PyPI publish action](https://github.com/pypa/gh-action-pypi-publish), [GitHub deployment protection](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments).

## Failure and rollback

- **Failed candidate:** stop before approval. Preserve logs and hashes, fix on a reviewed PR and create a fresh candidate. Never override a failed checksum or security check.
- **Pages deployment failure/incompatible metadata:** identify the last known-good approved commit and deployment, preserve current metadata and audit logs, and make a focused revert/fix PR. Rebuild using the standard CI flow; verify canonical data count and live manifest/catalog checksums and SDK smoke tests. Don't force-push main, manually overwrite generated artifacts, or infer that a code rollback means upstream datasets changed.
- **PyPI partial/failed upload:** do not use skip-existing or replace artifacts blindly. Inspect the registry and compare uploaded hashes; preserve the failed run and recover only after review. Published versions are immutable; use a new version for changed files. If a bad version reached users, consider authorized yanking and publish a corrected version after a new approval, with a documented migration/recovery note.
- **Compromised credentials or publisher:** disable publication, revoke affected publisher access and credentials with owner approval, inspect repository and registry audit events, then restore trusted publisher configuration only after remediation. Preserve evidence.
- **Historical archive:** retain reviewed copies outside short-lived Actions artifacts via a separately approved archival/release process, along with outer ZIP digest, exact source SHA and changelog. The latest Pages API is not an immutable archive.

No PyPI or GitHub release configuration, dispatch, tag, or public publication is performed by this implementation.

## Local preparation validation (Phase 8)

Observed against merged source `41cfccf3e399fa7bdc13508697b4b6048d32547d`:

- Full production build and strict metadata API verification passed for 1,400 canonical datasets. Two snapshot builds with the prior Phase 6 catalog as changelog input were byte-identical: 1,410 ZIP members, 24,321,887 uncompressed bytes, 6,846,617 compressed bytes. ZIP SHA-256 `450e8ffbc0d338c856ed947b0cf88b62b673c7deb3bd128663ec7ed90c7aa6e0`. Prior snapshot comparison: 0 added, 0 removed, 28 changed, 1,372 unchanged.
- Initial sdist builds differed only in timestamp/archive metadata; the normalization step produced byte-identical sdists without changing member contents. Two local wheel builds were also byte-identical. Wheel SHA-256 `23db3a5af6dcc03de40da9f513a1ded1db88d2af43164dbd24ff23468974abcc`; normalized sdist SHA-256 `adf39398b7a5d09e374190d977d1f30058ca4d08f05f104030de167e84d350ed`.
- Twine strict checks passed for wheel and sdist, as did independent clean installs, dependency checks, CLI version check, and 90 SDK tests (Python 3.12 locally). 54 targeted release/snapshot/changelog/API tests and Ruff passed.
- The official PyPI JSON endpoint for `bluebird-opendatasets` returned 404 when checked; this indicates no returned project record, not a guarantee of package-name availability. Recheck before registering.
- YAML was parsed and action commit pins were verified against the upstream tags. The remote actionlint binary download timed out; the manual workflow itself was not dispatched and no external publication gate or Trusted Publishing identity was configured.

Hashes describe these exact local artifacts and toolchain, not a future release or an already published package.
