"""Developer packs use the generic planner, including ownership and rollback."""
from __future__ import annotations

import itertools
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

from check_react_vite_fixture import write_aether_fixture
from holon_contract import load_json, resolve_manifest
from holon_materialize import resolve_foundation_manifest
from materialization import MaterializationError, build_plan, render_plan, rollback_target, verify_target
from materialization import developer_profiles

MANIFEST = ROOT / "examples/developer-profiles.manifest.json"
CATALOG = ROOT / "catalog/foundation.json"
PROFILES = developer_profiles.PROFILES


class DeveloperProfileTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        self.target = self.home / "consumer"
        self.aether = self.home / "aether"
        write_aether_fixture(self.aether)
        self.catalog = load_json(CATALOG)
        self.profiles = developer_profiles.bundled_profiles()

    def resolve(self, profiles=PROFILES, manifest=MANIFEST):
        source = load_json(manifest)
        source["capabilities"]["include"] = list(profiles)
        resolved, errors = resolve_manifest(self.catalog, source)
        self.assertEqual(errors, [])
        return resolved

    def plan(self, resolved, **kwargs):
        return build_plan(resolved, self.target, aether_source=self.aether, **kwargs)[0]

    def render(self, plan, **kwargs):
        return render_plan(plan, self.target, aether_source=self.aether, **kwargs)

    def test_example_cannot_replace_another_repository_or_break_rollback(self):
        original = self.resolve(["local-hooks"])
        original["repository"] = "egohygiene/original"
        self.render(self.plan(original))
        with self.assertRaisesRegex(MaterializationError, "different repository"):
            self.plan(self.resolve())
        self.assertEqual(verify_target(self.target), [])
        rollback_target(self.target)
        for path in self.profiles["local-hooks"]["outputs"]:
            self.assertFalse((self.target / path).exists())

    def test_installed_launchers_block_removal_and_rollback(self):
        self.render(self.plan(self.resolve(["local-hooks"])))
        hook = self.target / ".git/hooks/commit-msg"
        hook.parent.mkdir(parents=True)
        content = b"#!/bin/sh\n# Holon local-hooks v1\nexec python3 .config/holon/hooks/lifecycle.py run commit-msg\n"
        hook.write_bytes(content)
        with self.assertRaisesRegex(MaterializationError, "uninstall local hooks"):
            self.plan(self.resolve(()))
        with self.assertRaisesRegex(MaterializationError, "uninstall local hooks"):
            rollback_target(self.target)
        self.assertEqual(hook.read_bytes(), content)
        self.assertEqual(verify_target(self.target), [])
        hook.write_text("#!/bin/sh\n# consumer hook\n")
        rollback_target(self.target)
        self.assertIn("consumer hook", hook.read_text())

    def test_outputs_are_exact_and_opt_in_for_every_class(self):
        outputs = set()
        for name, profile in self.profiles.items():
            source = ROOT / "blueprints" / name / "files"
            files = sorted(p.relative_to(source).as_posix() for p in source.rglob("*")
                           if p.is_file() and "__pycache__" not in p.parts)
            self.assertEqual(profile["outputs"], files)
            self.assertFalse(outputs.intersection(files))
            outputs.update(files)
            self.assertIn(f"blueprints/{name}/files", load_json(
                ROOT / "catalog/distribution-candidate.json")["included_paths"])
            self.assertEqual(profile["version"], "1.0.0")
        for policy in self.catalog["repository_classes"].values():
            for name in PROFILES:
                self.assertIn(name, policy["allowed_capabilities"])
                self.assertNotIn(name, policy["default_capabilities"] + policy["required_capabilities"])

    def test_every_combination_is_independent_and_reversible(self):
        for count in range(len(PROFILES) + 1):
            for names in itertools.combinations(PROFILES, count):
                with self.subTest(names=names):
                    manifest = self.resolve(names)
                    plan = self.plan(manifest)
                    self.assertEqual(plan, self.plan(self.resolve(reversed(names))))
                    self.assertFalse(self.target.exists())
                    state = self.render(plan)
                    for kind, record in (("plan", plan), ("state", state)):
                        schema = load_json(ROOT / f"schemas/materialization-{kind}.v1.schema.json")
                        Draft202012Validator(schema).validate(record)
                    for name, profile in self.profiles.items():
                        for path in profile["outputs"]:
                            dest = self.target / path
                            self.assertEqual(dest.is_file(), name in names)
                            if name in names:
                                self.assertEqual(dest.read_bytes(),
                                    (ROOT / "blueprints" / name / "files" / path).read_bytes())
                    self.assertFalse((self.target / ".git").exists())
                    self.assertEqual(verify_target(self.target), [])
                    self.assertEqual(set(self.plan(manifest)["summary"]), {"noop"})
                    rollback_target(self.target)
                    self.assertFalse(any(p.is_file() for p in self.target.rglob("*")
                                         if ".holon" not in p.parts))
                    shutil.rmtree(self.target)

    def test_removal_and_rollback_leave_consumer_work_intact(self):
        self.render(self.plan(self.resolve()))
        app = self.target / "consumer.ts"
        app.write_text("// authored\n")
        clean = self.resolve(())
        plan = self.plan(clean)
        self.assertEqual(plan["summary"]["delete"], sum(len(p["outputs"]) for p in self.profiles.values()))
        self.render(plan)
        self.assertFalse((self.target / "lefthook.json").exists())
        rollback_target(self.target)
        self.assertEqual(verify_target(self.target), [])
        self.assertTrue((self.target / "lefthook.json").exists())
        self.assertEqual(app.read_text(), "// authored\n")
        (self.target / "lefthook.json").write_text("edited")
        plan = self.plan(clean)
        self.assertEqual(plan["summary"]["conflict"], 1)
        with self.assertRaises(MaterializationError):
            self.render(plan)
        self.assertEqual((self.target / "lefthook.json").read_text(), "edited")

    def test_foreign_files_overlays_and_partial_profile_preserves_fail(self):
        self.target.mkdir()
        (self.target / "lefthook.json").write_text("{}")
        resolved = self.resolve()
        self.assertEqual(self.plan(resolved)["summary"]["conflict"], 1)
        with self.assertRaisesRegex(MaterializationError, "exclusive ownership"):
            self.plan(resolved, render_overlays=[self.target])
        resolved["preserve_paths"].append(".config")
        with self.assertRaisesRegex(MaterializationError, "exclusive ownership"):
            self.plan(resolved)

    def test_mutated_bundle_and_symlinks_do_not_reach_render(self):
        plan = self.plan(self.resolve())
        bundle = self.home / "bundle"
        (bundle / "catalog").mkdir(parents=True)
        shutil.copy(CATALOG, bundle / "catalog")
        for name in PROFILES:
            relative = Path("blueprints") / name / "files"
            shutil.copytree(ROOT / relative, bundle / relative)
        path = bundle / "blueprints/local-hooks/files/lefthook.json"
        with patch.object(developer_profiles, "ROOT", bundle):
            path.write_text("{}")
            with self.assertRaises(MaterializationError):
                self.render(plan)
            path.unlink()
            path.symlink_to(CATALOG)
            with self.assertRaises(MaterializationError):
                self.plan(self.resolve())
        self.assertFalse(self.target.exists())

    def test_custom_catalog_cannot_redirect_builtin_outputs(self):
        catalog = self.home / "alternate.json"
        self.catalog["capabilities"]["local-hooks"]["outputs"] = ["other"]
        catalog.write_text(json.dumps(self.catalog))
        with self.assertRaisesRegex(MaterializationError, "bundled contract"):
            resolve_foundation_manifest(catalog, MANIFEST)
