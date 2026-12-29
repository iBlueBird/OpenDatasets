# BlueBird OpenDatasets Python SDK

A lightweight, standard-library-only client and command-line tool for finding
and inspecting research dataset **metadata** from the [OpenDatasets catalog](https://ibluebird.github.io/OpenDatasets/).
It does not download or redistribute the underlying datasets. Follow the publisher's original terms
and check the catalog's verification status before using a dataset.

## Local installation (publication pending)

From a checkout of the OpenDatasets repository with Python 3.11 or newer:

```sh
python -m pip install ./sdk
bluebird-opendatasets --help
```

The package name is `bluebird-opendatasets`, not the unrelated
`opendatasets` downloader; the import name is `bluebird_opendatasets`.
The package is prepared for an initial release; it is not published by this PR.
The static v1 API also requires deployment of the corresponding catalog release.

See the [SDK & CLI guide](https://github.com/iBlueBird/OpenDatasets/blob/main/docs/sdk-cli.md)
and [API reference](https://github.com/iBlueBird/OpenDatasets/blob/main/docs/api.md).
Application code is MIT licensed; cataloged datasets retain their publishers' terms.
