"""Offline checks for the disposable presentation experiment."""
import hashlib
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from experiments.presentation.qualify import CLASSES, HERE, PINS, switch, trial_env, write_overlay
from check_react_vite_fixture import SOURCE, materialize_example, write_aether_fixture
from holon_contract import load_json
from materialization import verify_target


class PresentationExperimentTests(unittest.TestCase):
    def setUp(self):
        home = tempfile.TemporaryDirectory()
        self.addCleanup(home.cleanup)
        self.home = Path(home.name)
        self.aether = self.home / "aether"
        self.site = self.home / "site"
        write_aether_fixture(self.aether)
        materialize_example(ROOT, self.site, self.aether)

    def test_only_opt_in_consumers_receive_the_lab_pins_and_no_theme_presets(self):
        for source in (ROOT / SOURCE, ROOT / "blueprints/launchkit/files", self.site):
            for name in ("package.json", "pnpm-lock.yaml"):
                path = source / name
                if path.exists():
                    for package in PINS:
                        self.assertNotIn(package, path.read_text())

        original = {p.relative_to(self.site): p.read_bytes() for p in self.site.rglob("*")
                    if p.is_file() and ".holon" not in p.relative_to(self.site).parts}
        note = self.site / "notes.txt"
        note.write_text("Consumer content")
        for arm in CLASSES:
            with self.subTest(arm=arm):
                overlay = self.home / arm
                write_overlay(overlay, arm)
                switch(self.site, self.aether, overlay)
                package = load_json(self.site / "package.json")
                lock = (self.site / "pnpm-lock.yaml").read_text()
                for name, pin in PINS.items():
                    self.assertEqual(package["devDependencies"][name], pin)
                    self.assertIn(f"{name}@{pin}", lock)
                css = (self.site / "src/presentation.css").read_text()
                self.assertEqual("themes: false" in css, arm == "daisy")
                self.assertEqual("@plugin" in css, arm == "daisy")
                self.assertNotIn("themes: all", css)
                self.assertNotIn("@radix-ui", (self.site / "src/app.tsx").read_text())
                self.assertNotIn("lab-btn", (self.site / "src/app.tsx").read_text())
                switch(self.site, self.aether, None)
                self.assertEqual(verify_target(self.site), [])
                self.assertEqual(note.read_text(), "Consumer content")
                restored = {p.relative_to(self.site): p.read_bytes() for p in self.site.rglob("*")
                            if p.is_file() and p != note and ".holon" not in p.relative_to(self.site).parts}
                self.assertEqual(restored, original)

    def test_runner_keeps_credentials_and_unrequested_preloads_out_of_builds(self):
        with patch.dict("os.environ", {"PATH": "/bin", "NODE_OPTIONS": "private",
                                      "NPM_TOKEN": "private", "VITE_PUBLIC_VALUE": "private",
                                      "HTTPS_PROXY": "http://localhost:1234"}, clear=True):
            for registry in (False, True):
                env = trial_env(self.home, registry=registry)
                self.assertEqual(env["HOME"], str(self.home))
                self.assertEqual("HTTPS_PROXY" in env, registry)
                self.assertNotIn("private", env.values())

    def test_measured_inputs_and_results_match_the_trial(self):
        evidence = load_json(HERE / "results-linux-x64.json")
        lock = (HERE / "trial-lock.yaml").read_bytes()
        self.assertEqual(evidence["lab_lock_sha256"], hashlib.sha256(lock).hexdigest())
        self.assertEqual(evidence["packages"], PINS)
        variants = evidence["variants"]
        for arm in CLASSES:
            self.assertEqual(variants[arm]["theme_markers"], 0)
            self.assertEqual(variants[arm]["accessibility"]["axe_violations"], 0)
        control = variants["daisy-themes"]
        self.assertGreater(control["theme_markers"], 0)
        self.assertGreater(control["css"]["bytes"], variants["daisy"]["css"]["bytes"])

    def test_removal_refuses_to_erase_a_modified_component(self):
        overlay = self.home / "daisy"
        write_overlay(overlay, "daisy")
        switch(self.site, self.aether, overlay)
        consumer = self.site / "src/disclosure.tsx"
        consumer.write_text("// Local review\n")
        with self.assertRaisesRegex(ValueError, "conflict"):
            switch(self.site, self.aether, None)
        self.assertEqual(consumer.read_text(), "// Local review\n")
