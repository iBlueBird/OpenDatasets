# Contributing to OpenDatasets

Thank you for helping make dataset information easier to discover and check.

## Choose a contribution

- Suggest a dataset using the dataset suggestion issue form.
- Correct metadata with a link to an authoritative source.
- Report a reproducible UI bug or propose an improvement.
- Improve documentation or help with an open roadmap issue.

For a guided first contribution, see [starter tasks](docs/community/starter-tasks.md) or the [contributor quick-start](docs/community/contributing-quickstart.md).

Search existing issues and catalog entries before starting. For larger changes, discuss the approach in an issue first.

## First contribution (no coding required)

Start with a single issue. Search the catalog by its original name, aliases and DOI,
then check existing issues. Use [dataset suggestion](https://github.com/iBlueBird/OpenDatasets/issues/new?template=dataset_suggestion.yml),
[metadata correction](https://github.com/iBlueBird/OpenDatasets/issues/new?template=metadata_correction.yml)
or [bug report](https://github.com/iBlueBird/OpenDatasets/issues/new?template=bug_report.yml).
A publisher URL and a precise correction are more valuable than an unsupported bulk list.
You can propose a small fix from the [starter tasks](docs/community/starter-tasks.md)
without running the application. Security or sensitive reports belong in the
[security policy](SECURITY.md), not public issues.

## Local setup

Fork the repository, clone your fork, and create a focused branch. Use Python 3.11 or 3.12 for the locked dependencies, Node 24 or later, and npm 10 or later.

From the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\Activate.ps1
python -m pip install -r requirements-lock.txt -r requirements-ci.txt
cd frontend
npm ci
npm run dev
```

The frontend development command regenerates the catalog using Python. See [README](README.md) for the architecture and additional commands.

## Add or correct a dataset

1. Check `data/datasets/` for an existing entry and choose unique IDs and slugs.
2. Follow `schemas/dataset.v1.schema.json`; use an existing entry as a structural example, not as evidence for factual values.
3. Use the original publisher's website, documentation, or paper for names, counts, splits, licenses, dates, and collection details.
4. Include source references and accurate verification information. Preserve explicit unknown or unspecified states when a source does not establish a value. Do not guess a license or verification date.
5. Do not mark a dataset as open merely because a download link is public. Describe restrictions and access conditions accurately.
6. Store metadata only. Do not commit raw datasets, credentials, private personal information, or material you lack permission to redistribute.
7. Regenerate `frontend/public/data/catalog.json` locally to verify the source records. Commit the canonical source JSON only; generated catalog files are ignored and rebuilt by CI.

Metadata verification means checking documented claims against sources. The offline validator checks structure and URL syntax; it does not check live links or audit the underlying dataset's quality, bias, or labels.

## Validate your change

From the repository root:

```bash
python3 scripts/validate_datasets.py --ratchet --trusted-base origin/main --summary
python3 scripts/generate_catalog.py
pytest
cd frontend
npm test
npm run lint
npm run build
```

For documentation-only changes, check spelling, links, and command accuracy; explain in the PR when runtime checks were not applicable. For UI changes, include screenshots at desktop and mobile sizes and keyboard-navigation observations. For data changes, cite the sources you checked.

## Submit a pull request

Dataset corrections should be one record or one clearly related set of records.
Explain which fields changed, why, and how the source supports each claim.
Do not change identifiers, merge distinct versions/subsets or widen redistribution rights
without maintainer review. Use existing issue forms rather than creating a parallel workflow.
A small documentation fix can be reviewed without a local full-stack environment.

- Keep each PR focused and explain the user-visible change.
- Link the related issue, when there is one.
- Include validation results and any remaining limitations.
- Respond respectfully to review feedback.
- Wait for applicable CI checks before requesting a merge.

The application code uses the [MIT License](LICENSE). External datasets keep their original licenses; catalog inclusion does not change their terms.

