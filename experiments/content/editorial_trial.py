"""Exercise a synthetic editorial collection offline. No provider integrations."""

from datetime import date
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
FIELDS = {"slug", "date", "locale", "state", "title", "body"}


def unique_fields(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("Duplicate editorial field")
    return result


def export(source: bytes) -> bytes:
    """Validate and normalize the complete private backup, including synthetic drafts."""
    data = json.loads(source.decode("utf-8"), object_pairs_hook=unique_fields)
    if (type(data) is not dict or set(data) != {"schema", "articles"}
            or data["schema"] != "editorial-fixture/v1"
            or type(data["articles"]) is not list or not data["articles"]):
        raise ValueError("Unsupported collection")
    seen = set()
    for item in data["articles"]:
        if (type(item) is not dict or set(item) != FIELDS
                or any(type(v) is not str or not v.strip() or not v.isprintable() for v in item.values())
                or item["locale"] not in ("en", "fr")
                or item["state"] not in ("reviewed", "draft")
                or not re.fullmatch(r"[a-z]+(?:-[a-z]+)*", item["slug"])):
            raise ValueError("Invalid article")
        try:
            stamp = date.fromisoformat(item["date"])
        except ValueError:
            raise ValueError("Invalid article date") from None
        if stamp.isoformat() != item["date"]:
            raise ValueError("Noncanonical date")
        key = (item["locale"], item["slug"])
        if key in seen:
            raise ValueError("Duplicate localized route")
        seen.add(key)
    data["articles"].sort(key=lambda item: (item["locale"], item["slug"]))
    return (json.dumps(data, sort_keys=True, ensure_ascii=False) + "\n").encode("utf-8")


def build(source: bytes, destination: Path, *, preview: bool, expected: str) -> dict:
    """Use a fresh output tree to avoid mixing drafts and public pages."""
    snapshot = export(source)
    if sha256(snapshot).hexdigest() != expected:
        raise ValueError("Unreviewed snapshot")
    pages = {}
    for item in json.loads(snapshot)["articles"]:
        if not preview and item["state"] != "reviewed":
            continue
        title = escape(item["title"])
        robots = '<meta name="robots" content="noindex">' if preview else ""
        route = f'{item["locale"]}/{item["slug"]}/index.html'
        pages[route] = (
            f'<!doctype html><html lang="{item["locale"]}"><head><meta charset="utf-8">'
            f'{robots}<title>{title}</title></head><body><main><article><h1>{title}</h1>'
            f'<time datetime="{item["date"]}">{item["date"]}</time>'
            f'<p>{escape(item["body"])}</p></article></main></body></html>\n'
        ).encode("utf-8")
    if not pages:
        raise ValueError("Empty edition")
    destination.mkdir()
    for route, content in pages.items():
        path = destination / route
        path.parent.mkdir(parents=True)
        path.write_bytes(content)
    return {route: sha256((destination / route).read_bytes()).hexdigest() for route in pages}


def main() -> None:
    source = (HERE / "edition.json").read_bytes()
    expected = json.loads((HERE / "evidence.json").read_bytes())
    digest = expected["snapshot_sha256"]
    with TemporaryDirectory() as folder:
        root = Path(folder)
        preview = build(source, root / "preview", preview=True, expected=digest)
        public = build(source, root / "public", preview=False, expected=digest)
        backup = root / "private.json"
        backup.write_bytes(export(source))
        recovered = build(backup.read_bytes(), root / "restore", preview=False, expected=digest)
        if recovered != public or expected != {
            "snapshot_sha256": digest, "preview": preview, "published": public,
        }:
            raise SystemExit("Content diverged from the reviewed fixture")
        print(f"PASS {len(preview)} previews, {len(public)} published pages, exact offline restore")


if __name__ == "__main__":
    main()
