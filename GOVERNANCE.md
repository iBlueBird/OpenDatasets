# Project governance

OpenDatasets is a maintainer-led BlueBird project, not an independent research
institution or dataset certification authority. Maintainers review contributions,
prioritize privacy, provenance, accessibility and reproducibility, and decide
merges/releases. The repository's [CODEOWNERS](.github/CODEOWNERS) identifies
the current reviewer; it does not grant anyone permissions.

## Founder and lead maintainer

Md Naim Babu ([by-naim](https://github.com/by-naim)) founded OpenDatasets and leads its maintenance under BlueBird. Code, metadata corrections, reviews, documentation and other contributions are credited to their respective contributors; see the [public contributor history](https://github.com/iBlueBird/OpenDatasets/graphs/contributors).

- GitHub: [by-naim](https://github.com/by-naim)
- Professional email: [naim.cse2004@gmail.com](mailto:naim.cse2004@gmail.com)
- LinkedIn: [Md Naim Babu](https://www.linkedin.com/in/md-naim-00a164381/)
- Hugging Face: [by-naim](https://huggingface.co/by-naim)

Use repository issues for ordinary project feedback and the security policy for vulnerability reports. Personal contact channels are optional, not a contribution requirement.

## Participate

- Use the [contribution guide](CONTRIBUTING.md), existing issue forms and
  [starter tasks](docs/community/starter-tasks.md).
- Discuss significant design, source licensing or scope changes before writing code.
- Treat contributors respectfully; discuss evidence, not people. No harassment,
  spam, impersonation, artificial engagement, or misrepresentation of datasets.
- Do not include scraped personal data, restricted datasets, secrets or private
  audit results. Use [private security reporting](SECURITY.md) for vulnerabilities.

## Review and release

A focused PR explains evidence, test results, limitations and impact. Maintainers
may request corrections, defer unsupported claims or close duplicates with an
explanation. Merge requires applicable checks and maintainer approval. The
[release procedure](docs/release-engineering.md) additionally requires separate
publishing approval; no contributor should assume that a merged PR authorizes
PyPI, an archive deposit, third-party listings or public announcements.

When contributions involve source rights, clarify the provider and access terms
before integrating. Researchers remain responsible for the suitability and
lawful use of third-party datasets. See the [maintenance plan](docs/community/adoption-plan.md).
