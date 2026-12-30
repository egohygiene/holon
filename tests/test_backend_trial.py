"""Disposable product consumers for the opt-in service trial in issue 83."""

import ast
import copy
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
LAB = ROOT / "experiments/backend"
PACK = LAB / "python/files"
sys.path.insert(0, str(ROOT / "tools"))

from check_react_vite_fixture import write_aether_fixture
from holon_contract import load_json, resolve_manifest
from materialization import (
    MaterializationError, build_plan, render_plan, rollback_target, verify_target,
)


def snapshot(root, *, backups=True):
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in root.rglob("*")
            if p.is_file() and (backups or not p.is_relative_to(root / ".holon/backups"))}


class BackendTrial(unittest.TestCase):
    def setUp(self):
        self.profile = load_json(LAB / "python.json")
        schema = load_json(LAB / "service.schema.json")
        Draft202012Validator.check_schema(schema)
        self.validator = Draft202012Validator(schema)
        self.validator.validate(self.profile)
        self.assertEqual(self.profile["foundation"]["manifest"], "product.manifest.json")
        manifest = load_json(LAB / "product.manifest.json")
        self.resolved, errors = resolve_manifest(load_json(ROOT / "catalog/foundation.json"), manifest)
        self.assertEqual(errors, [])
        self.assertEqual(self.profile["foundation"]["repository_class"], self.resolved["repository_class"])
        self.assertEqual(self.resolved["repository_class"], "product")
        self.assertNotIn("site-react-vite", self.resolved["capabilities"])
        self.assertNotIn("landing-launchkit", self.resolved["capabilities"])
        self.assertEqual(self.profile["ownership"]["render_source"], "python/files")
        self.assertEqual(self.profile["ownership"]["files"], {
            name: hashlib.sha256(data).hexdigest() for name, data in snapshot(PACK).items()
        })
        directory = tempfile.TemporaryDirectory(prefix="holon-service-")
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name).resolve()
        self.aether = self.root / "projection"
        write_aether_fixture(self.aether)
        self.inputs = {"render_source": PACK, "aether_source": self.aether}

    def test_contract_requires_isolation_and_explicit_dependency_strategy(self):
        for section, field, value in [
            ("configuration", "network", "public"),
            ("configuration", "credential", "sample"),
            ("runtime", "dependencies", "locked"),
            ("runtime", "lock", "../foreign.lock"),
            ("ownership", "recovery", "overwrite"),
            ("integration", "deployment", "automatic"),
            ("interface", "contract", "/unowned"),
        ]:
            with self.subTest(field=field):
                changed = copy.deepcopy(self.profile)
                changed[section][field] = value
                self.assertFalse(self.validator.is_valid(changed))
        locked = copy.deepcopy(self.profile)
        locked["runtime"].update(dependencies="locked", lock="service/uv.lock")
        self.assertTrue(self.validator.is_valid(locked))
        self.assertEqual(self.profile["runtime"]["dependencies"], "standard-library-only")
        self.assertEqual(self.profile["commands"], {
            "run": ["python3", "-I", "-B", "service/server.py"],
            "test": ["python3", "-I", "-B", "service/check.py"],
            "static_check": ["python3", "-I", "-B", "-m", "tabnanny", "service"],
        })

    def plan(self, target, **replacement):
        return build_plan(self.resolved, target, **(self.inputs | replacement))[0]

    def install(self, target):
        before = snapshot(target)
        plan = self.plan(target)
        self.assertEqual(plan["schema_version"], self.profile["ownership"]["engine"])
        self.assertEqual(set(plan["summary"]), {"create"})
        self.assertEqual(plan, self.plan(target))
        self.assertEqual(snapshot(target), before)
        state = render_plan(plan, target, **self.inputs)
        self.assertEqual(verify_target(target), [])
        owned = {f["path"] for f in state["managed_files"] if f["source"].startswith("render-source:")}
        self.assertEqual(owned, set(self.profile["ownership"]["files"]))
        installed = snapshot(target)
        self.assertEqual(set(self.plan(target)["summary"]), {"noop"})
        self.assertEqual(snapshot(target), installed)
        return plan, installed

    def test_two_clean_consumers_start_and_rebuild_identically(self):
        first = None
        for name in ("first", "second"):
            target = self.root / name
            target.mkdir()
            result = self.install(target)
            if first is not None:
                self.assertEqual(result, first)
            first = result
            contract = self.profile["interface"]
            self.assertEqual(contract["contract"], "service/openapi.json")
            api = load_json(target / "service/openapi.json")
            self.assertEqual(api["info"]["title"], self.resolved["repository"] + " health")
            health = contract["health"]
            operation = api["paths"][health["path"]][health["method"].lower()]
            self.assertIn(str(health["status"]), operation["responses"])
            for script in ("service/check.py", "service/server.py"):
                source = ast.parse((target / script).read_bytes())
                for node in ast.walk(source):
                    if isinstance(node, ast.Import):
                        for alias in node.names:
                            self.assertIn(alias.name.split(".")[0], sys.stdlib_module_names)
                    if isinstance(node, ast.ImportFrom):
                        self.assertIn(node.module.split(".")[0], sys.stdlib_module_names)
            # Use fixed, reviewed argv only. A declaration cannot execute a command.
            static = subprocess.run([sys.executable, "-I", "-B", "-m", "tabnanny", "service"],
                                    cwd=target, capture_output=True, timeout=15, check=True)
            self.assertEqual((static.stdout, static.stderr), (b"", b""))
            subprocess.run([sys.executable, "-I", "-B", "service/check.py"], cwd=target,
                           stdin=subprocess.DEVNULL, timeout=20, check=True)
            self.assertEqual(snapshot(target), result[1])
            rollback_target(target)
            self.assertEqual(snapshot(target, backups=False), {})

    def test_unowned_file_and_stale_plan_are_refused(self):
        target = self.root / "existing"
        (target / "service").mkdir(parents=True)
        stale = self.plan(target)
        (target / "service/server.py").write_bytes(b"# authored application\n")
        before = snapshot(target)
        conflict = self.plan(target)
        self.assertEqual(conflict["summary"]["conflict"], 1)
        for plan in (stale, conflict):
            with self.assertRaises(MaterializationError):
                render_plan(plan, target, **self.inputs)
            self.assertEqual(snapshot(target), before)

    def test_update_and_rollback_preserve_authored_work_and_refuse_drift(self):
        target = self.root / "adoption"
        target.mkdir()
        (target / "README.md").write_bytes(b"Authored instructions\n")
        (target / "notes.txt").write_bytes(b"Keep this file\n")
        original = snapshot(target)
        self.install(target)
        baseline = snapshot(target, backups=False)
        updated = self.root / "updated-pack"
        shutil.copytree(PACK, updated)
        path = "service/server.py"
        (updated / path).write_bytes((updated / path).read_bytes() + b"\n# new revision\n")
        change = self.plan(target, render_source=updated)
        self.assertEqual([op["path"] for op in change["operations"] if op["action"] != "noop"], [path])
        self.assertEqual(change["summary"]["update"], 1)
        render_plan(change, target, render_source=updated, aether_source=self.aether)
        self.assertEqual(verify_target(target), [])
        expected = (target / path).read_bytes()
        (target / path).write_bytes(expected + b"# consumer edit\n")
        edited = snapshot(target)
        self.assertTrue(verify_target(target))
        conflict = self.plan(target)
        self.assertEqual(conflict["summary"]["conflict"], 1)
        with self.assertRaises(MaterializationError):
            render_plan(conflict, target, **self.inputs)
        with self.assertRaises(MaterializationError):
            rollback_target(target)
        self.assertEqual(snapshot(target), edited)
        (target / path).write_bytes(expected)
        rollback_target(target)
        self.assertEqual(snapshot(target, backups=False), baseline)
        self.assertEqual(verify_target(target), [])
        rollback_target(target)
        self.assertEqual(snapshot(target, backups=False), original)


if __name__ == "__main__":
    unittest.main()
