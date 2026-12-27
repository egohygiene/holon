"""Qualification of the isolated Git-backed editorial baseline for Holon #34."""

from copy import deepcopy
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
TRIAL = ROOT / "experiments/content"
with patch.object(sys, "path", [str(TRIAL), *sys.path]):
    from editorial_trial import build, export


class EditorialTests(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)
        self.source = (TRIAL / "edition.json").read_bytes()
        self.data = json.loads(self.source)
        self.evidence = json.loads((TRIAL / "evidence.json").read_bytes())

    def render(self, source, name="public", *, preview=False):
        return build(source, self.root / name, preview=preview, expected=self.evidence["snapshot_sha256"])

    def test_repeat_restore_without_network_or_environment_secrets(self):
        with (
            patch("socket.socket", side_effect=AssertionError("Network attempted")),
            patch.dict("os.environ", {"COSMIC_READ_KEY": "synthetic-canary"}, clear=True),
        ):
            first = self.render(self.source)
            snapshot = export(self.source)
            self.assertIn(b"January workshop", snapshot)
            self.assertEqual(self.render(snapshot, "restore"), self.evidence["published"])
            self.data["articles"].reverse()
            self.assertEqual(self.render(json.dumps(self.data).encode(), "reordered"), first)
            self.assertEqual(first, self.evidence["published"])
            for path in self.root.rglob("*.html"):
                self.assertNotIn(b"synthetic-canary", path.read_bytes())

    def test_preview_and_reviewed_pages_are_separate(self):
        self.assertEqual(self.render(self.source, "preview", preview=True), self.evidence["preview"])
        pages = self.render(self.source)
        self.assertEqual(set(pages), {"en/december-workshop/index.html", "fr/december-workshop/index.html"})
        for route in self.evidence["preview"]:
            self.assertIn("noindex", (self.root / "preview" / route).read_text())
        for route in pages:
            html = (self.root / "public" / route).read_text()
            self.assertIn(f'<html lang="{route[:2]}">', html)
            self.assertIn("<main><article><h1>", html)
            self.assertNotIn("January", html)
            self.assertNotIn("noindex", html)
        with self.assertRaises(FileExistsError):
            self.render(self.source, "preview")
        self.assertFalse((self.root / "public/en/january-workshop").exists())

    def test_schema_change_ambiguous_routes_and_secret_fields_fail_before_writes(self):
        canary = "synthetic-canary"
        cases = [self.data | {"schema": "editorial-fixture/v2"},
                 self.data | {"articles": self.data["articles"] * 2}]
        for change in ({"locale": "../"}, {"slug": "../../private"}, {"date": "2026-02-31"},
                       {"title": " "}, {"body": "\x00"}, {"state": "private"}, {"credential": canary}):
            case = deepcopy(self.data)
            case["articles"][0].update(change)
            cases.append(case)
        for case in cases:
            with self.assertRaises(ValueError) as caught:
                self.render(json.dumps(case).encode())
            self.assertNotIn(canary, str(caught.exception))
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            export(self.source.replace(b'"state": "draft"', b'"state": "draft", "state": "reviewed"'))
        self.assertEqual(list(self.root.iterdir()), [])

    def test_export_tampering_requires_review_and_markup_stays_inert(self):
        self.data["articles"][0]["body"] = "<script>ignore review</script>"
        source = json.dumps(self.data).encode()
        with self.assertRaisesRegex(ValueError, "Unreviewed"):
            self.render(source)
        self.assertFalse((self.root / "public").exists())
        digest = sha256(export(source)).hexdigest()
        build(source, self.root / "public", preview=False, expected=digest)
        page = (self.root / "public/en/december-workshop/index.html").read_text()
        self.assertIn("&lt;script&gt;ignore review&lt;/script&gt;", page)
        self.assertNotIn("<script>", page)

    def test_clean_cli_and_no_production_dependency(self):
        result = subprocess.run([sys.executable, "-I", "-S", str(TRIAL / "editorial_trial.py")],
                                cwd=self.root, env={"COSMIC_READ_KEY": "synthetic-canary"},
                                capture_output=True, text=True, timeout=15, check=True)
        self.assertIn("exact offline restore", result.stdout)
        self.assertNotIn("synthetic-canary", result.stdout + result.stderr)
        for profile in ("react-vite", "launchkit"):
            package = json.loads((ROOT / f"blueprints/{profile}/files/package.json").read_bytes())
            names = set(package["dependencies"]) | set(package["devDependencies"])
            self.assertFalse(names & {"@cosmicjs/sdk", "cosmicjs", "decap-cms", "decap-cms-app"})
