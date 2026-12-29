# Security policy

## Supported scope

Report vulnerabilities in the currently maintained main branch, static website,
metadata API, and unreleased SDK. Historical commits are not maintained as
separate supported releases. VisionAudit has its own repository and security policy.

## Reporting

Use [GitHub's private vulnerability reporting form](https://github.com/iBlueBird/OpenDatasets/security/advisories/new)
if enabled. If it is not available, create a minimal public issue asking for a
private reporting channel **without disclosing the vulnerability**, secrets,
affected private data, or exploit details. Do not upload raw datasets or
participant-level data to issues. For an ordinary broken source link or inaccurate
metadata, use the metadata correction issue form instead.

Include the affected commit/version, component, expected behavior, a safe
synthetic reproduction and the potential impact through the private channel.
Use only systems you own or are authorized to test. Avoid disruptive testing,
access to other people's data, or live exploitation.

We aim to acknowledge reports within seven days, subject to maintainer capacity;
this is a target, not a guaranteed response time. Coordinate disclosure with the
maintainer. No bug bounty or payment is implied.

Existing CI, dependency audit, and CodeQL checks are documented in
[engineering quality](docs/quality/phase8-workflow-audit.md). Passing automated
checks is not proof of absence of vulnerabilities.
