"""Export an explicitly versioned public metadata shortlist; no data downloads."""
import argparse
import hashlib
import json
from pathlib import Path

from bluebird_opendatasets import Client, export_csv, export_json


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New directory for metadata exports")
    parser.add_argument("--base-url", help="Optional compatible site root URL (not the /api/v1 suffix)")
    parser.add_argument("--cache-dir", type=Path, help="Writable local SDK cache")
    parser.add_argument("--timeout", type=float, default=10, help="Per-request timeout in seconds")
    args = parser.parse_args()
    if args.output.exists() or args.output.is_symlink():
        parser.error("Output directory already exists; choose a new one.")
    kwargs = {"base_url": args.base_url} if args.base_url else {}
    client = Client(cache_dir=args.cache_dir, timeout=args.timeout, retries=2, **kwargs)
    manifest = client.manifest()
    records = client.search("image classification", modality="vision", limit=3)
    if not records:
        raise SystemExit("No matching records; no files exported.")
    args.output.mkdir(exist_ok=False)
    exports = {
        "manifest.json": json.dumps(manifest, indent=2) + "\n",
        "shortlist.json": export_json(records),
        "shortlist.csv": export_csv(records),
        "selection.json": json.dumps({
            "query": "image classification",
            "modality": "vision",
            "limit": 3,
            "catalog_version": manifest["catalog_version"],
            "ids": [record["id"] for record in records],
        }, indent=2) + "\n",
    }
    hashes = []
    for name, content in exports.items():
        payload = content.encode("utf-8")
        (args.output / name).write_bytes(payload)
        hashes.append(f"{hashlib.sha256(payload).hexdigest()}  {name}")
    (args.output / "SHA256SUMS").write_text("\n".join(hashes) + "\n", encoding="utf-8")
    print(f"Exported {len(records)} metadata records from catalog {manifest['catalog_version']}.")
    for record in records:
        print(record["id"], record["homepage_url"])


if __name__ == "__main__":
    main()
