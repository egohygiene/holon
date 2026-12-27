"""Offline profile invariants. The clean install and browser trial are separate."""
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
PACKAGE = Path("packages/structured-logging")
SOURCE = ROOT / "blueprints/structured-logging/files" / PACKAGE
FIXTURE = ROOT / "tests/fixtures/structured-logging"


class StructuredLoggingTests(unittest.TestCase):
    def test_pinned_private_package_has_no_default_or_browser_node_export(self):
        manifest = json.loads((SOURCE / "package.json").read_text())
        self.assertTrue(manifest["private"])
        self.assertEqual(manifest["version"], "1.0.0")
        self.assertNotIn(".", manifest["exports"])
        self.assertIsNone(manifest["exports"]["./node"]["browser"])
        self.assertEqual(manifest["exports"]["./browser"], "./browser.ts")
        lock = json.loads((SOURCE / "package-lock.json").read_text())["packages"]
        for name, version in manifest["dependencies"].items():
            self.assertEqual(lock[f"node_modules/{name}"]["version"], version)
        for path, entry in lock.items():
            if path:
                self.assertTrue(entry["integrity"].startswith("sha512-"))
                self.assertTrue(entry["resolved"].startswith("https://registry.npmjs.org/"))

    def test_generic_site_has_no_runtime_logging_dependency(self):
        site = ROOT / "blueprints/react-vite/files"
        manifest = json.loads((site / "package.json").read_text())
        names = set(manifest["dependencies"]) | set(manifest["devDependencies"])
        self.assertTrue(names.isdisjoint({"pino", "loglayer", "@loglayer/transport-pino", "@local/structured-logging"}))
        self.assertFalse((site / PACKAGE).exists())

    def test_browser_and_core_work_without_installed_packages(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            package = target / PACKAGE
            package.mkdir(parents=True)
            for name in ("core.ts", "browser.ts", "package.json"):
                shutil.copy2(SOURCE / name, package)
            shutil.copy2(FIXTURE / "core.test.mjs", target)
            subprocess.run(["node", "--test", "core.test.mjs"], cwd=target, check=True, timeout=30)
