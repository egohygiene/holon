"""The Nx pilot is a scoped projection. Local metadata must never break a single-site default."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

from holon_contract import load_json
from materialization import MaterializationError, rollback_target, verify_target
from react_vite_workspace import BASE, OVERLAY, WORKSPACE, projection, workspace_plan


class WorkspaceTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.temp = Path(tmp.name)
        self.root = self.temp / "workspace"
        self.manifest = load_json(ROOT / "examples/react-vite-workspace.manifest.json")

    def apply(self):
        plan = workspace_plan(self.manifest, self.root)
        workspace_plan(self.manifest, self.root, approved=plan["plan_id"])
        return plan

    def test_single_sites_keep_pnpm_and_workspace_owns_its_lock(self):
        for files in (BASE, OVERLAY):
            self.assertNotIn('"nx"', (files / "package.json").read_text())
            self.assertFalse((files / "nx.json").exists())
        profile = load_json(WORKSPACE / "nx.json")
        versions = load_json(WORKSPACE / "package.json")["devDependencies"]
        self.assertEqual({versions[key] for key in ["nx", "@nx/vite", "@nx/vitest"]}, {"24.2.1"})
        self.assertTrue(profile["neverConnectToCloud"])
        self.assertFalse(profile["analytics"])
        self.assertEqual([p["plugin"] for p in profile["plugins"]], ["@nx/vite/plugin", "@nx/vitest"])
        cached = [name for name, t in profile["targetDefaults"].items() if t.get("cache")]
        self.assertEqual(cached, ["build"])
        self.assertIn("^default", profile["targetDefaults"]["build"]["inputs"])

    def test_exact_plan_repeated_apply_upgrade_and_rollback(self):
        plan = workspace_plan(self.manifest, self.root)
        self.assertFalse(self.root.exists())
        self.assertEqual(plan, workspace_plan(self.manifest, self.temp / "other"))
        self.assertEqual(plan, self.apply())
        self.assertEqual(verify_target(self.root), [])
        preview = self.root / "apps/preview"
        self.assertFalse((preview / "pnpm-lock.yaml").exists())
        self.assertEqual(load_json(preview / "package.json")["dependencies"]["@holon/tokens"], "workspace:*")
        self.assertTrue((self.root / "packages/tokens/theme.css").is_file())
        self.assertEqual(set(self.apply()["summary"]), {"noop"})
        authored = self.root / "notes.md"
        authored.write_text("keep me")
        self.manifest["parameters"]["workspace_preview"]["site_title"] = "Changed"
        self.assertIn("update", self.apply()["summary"])
        self.assertIn("<title>Changed</title>", (preview / "index.html").read_text())
        rollback_target(self.root)
        self.assertIn("<title>Preview</title>", (preview / "index.html").read_text())
        rollback_target(self.root)
        self.assertFalse((self.root / "nx.json").exists())
        self.assertEqual(authored.read_text(), "keep me")

    def test_launchkit_keep_static_and_preview_remains_generic(self):
        base = self.manifest
        self.manifest = load_json(ROOT / "examples/launchkit-mantle.manifest.json")
        self.manifest["parameters"]["workspace_preview"] = base["parameters"]["workspace_preview"]
        self.apply()
        site = load_json(self.root / "apps/site/package.json")
        preview = load_json(self.root / "apps/preview/package.json")
        self.assertIn("check-performance-budget", site["scripts"]["build"])
        self.assertNotIn("check-performance-budget", preview["scripts"]["build"])

    def test_manifest_conflicts_and_unreviewed_changes_fail_closed(self):
        plan = workspace_plan(self.manifest, self.root)
        with self.assertRaises(MaterializationError):
            workspace_plan(self.manifest, self.root, approved="0" * 64)
        self.root.mkdir()
        config = self.root / "nx.json"
        config.write_text("consumer")
        with self.assertRaises(MaterializationError):
            workspace_plan(self.manifest, self.root, approved=plan["plan_id"])
        self.assertEqual(config.read_text(), "consumer")
        self.assertEqual(workspace_plan(self.manifest, self.root)["summary"]["conflict"], 1)
        self.manifest["preserve_paths"].append("nx.json")
        with self.assertRaises(MaterializationError):
            workspace_plan(self.manifest, self.root)

    def test_empty_preview_unsafe_package_or_shared_identity_mismatch(self):
        params = self.manifest["parameters"]
        preview = params["workspace_preview"]
        for key, value in (("package_name", "@holon/tokens"), ("package_name", params["package_name"]),
                           ("package_name", "../../bad"), ("identity_stylesheet", "unexpected.css"),
                           ("site_title", "{{repository}}")):
            original = preview[key]
            preview[key] = value
            with self.assertRaises(MaterializationError):
                workspace_plan(self.manifest, self.root)
            preview[key] = original
        del params["workspace_preview"]
        with self.assertRaises(MaterializationError):
            projection(self.manifest)

    @unittest.skipUnless(shutil.which("node"), "requires Node")
    def test_affected_uses_exact_history_and_falls_back_safely(self):
        self.apply()
        # Stub only the package entrypoint. Use a real Git branch, merge base and dirty check.
        package = self.root / "node_modules/nx"
        package.mkdir(parents=True)
        (package / "package.json").write_text('{"bin":{"nx":"probe.cjs"}}')
        (package / "probe.cjs").write_text("console.log(JSON.stringify(process.argv.slice(2)))")

        def git(*args):
            return subprocess.check_output(["git", *args], cwd=self.root, text=True).strip()

        def commit():
            git("add", ".")
            git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "edit")
            return git("rev-parse", "HEAD")

        def selection(*args):
            output = subprocess.run(["node", "tools/check-workspace.mjs", "--affected", *args],
                                    cwd=self.root, check=True, capture_output=True, text=True)
            return json.loads(output.stdout)

        git("init", "-q", "-b", "master")
        base = commit()
        (self.root / "apps/preview/notes.md").write_text("preview")
        head = commit()
        self.assertEqual(selection(base, head)[:3], ["affected", "--base=" + base, "--head=" + head])
        self.assertEqual(selection("main", "HEAD")[0], "run-many")
        self.assertEqual(selection("0" * 40, head)[0], "run-many")
        self.assertEqual(selection(base, base)[0], "run-many")
        (self.root / "top-level.md").write_text("root")
        self.assertEqual(selection(base, head)[0], "run-many")
        self.assertEqual(selection(head, commit())[0], "run-many")
