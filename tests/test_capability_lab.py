"""Offline source, planning, dependency and removal contracts for the opt-in lab."""

from copy import deepcopy
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from jsonschema import ValidationError

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from experiments.capabilities import lab


class CapabilityTests(unittest.TestCase):
    def setUp(self):
        self.doc = json.loads((ROOT / "catalog/frontend-capabilities.v1.json").read_bytes())

    def test_lossless_source_and_measured_trials(self):
        trials = lab.validate(self.doc)
        self.assertEqual(len(trials), 12)
        original = (lab.HERE / "requested.txt").read_bytes()
        self.assertEqual(original, (", ".join(r["requested"] for r in self.doc["candidates"]) + "\n").encode())
        results = json.loads((lab.HERE / "results-linux-x64.json").read_bytes())["results"]
        self.assertEqual(len(results), len(trials))
        self.assertEqual({r["category"] for r in results}, set(trials))
        for result in results:
            item = trials[result["category"]]
            self.assertEqual(result["package"], item["requested"])
            self.assertEqual(result["version"], item["registry"]["version"])
            self.assertEqual(result["license"], item["registry"]["license"])
            self.assertEqual(result["lock_sha256"], item["lock_sha256"])
            self.assertEqual(result["fixture_sha256"], lab.digest(lab.HERE / item["fixture"]))
            self.assertEqual(result["runtime"], "node" if item["boundary"] == "node" else "browser")
            self.assertEqual(result["smoke"], "passed")
            self.assertEqual(result["audit_findings"], 0)
            self.assertGreater(result["probe_bytes"], 0)
            self.assertGreater(result["installed_bytes"], 0)
            lock = lab.HERE / "locks" / (item["requested"] + ".json")
            self.assertEqual(result["new_lock_bytes"], lock.stat().st_size)

    def test_missing_reordered_duplicated_or_substituted_request_denied(self):
        for change in ("missing", "reorder", "duplicate", "substitution"):
            data = deepcopy(self.doc)
            rows = data["candidates"]
            if change == "missing":
                rows.pop()
            elif change == "reorder":
                rows.reverse()
            elif change == "duplicate":
                rows[-1] = rows[0]
            else:
                rows[0]["requested"] = "lookalike"
            with self.subTest(change=change), self.assertRaises((ValidationError, ValueError)):
                lab.validate(data)

    def test_unsafe_promotions_and_hidden_risks_are_rejected(self):
        for name, update in [
            ("redux-toolkit", {"resolved": "@reduxjs/toolkit"}),
            ("xlsx", {"flags": []}),
            ("quill", {"status": "deferred"}),
            ("auto-animate", {"status": "trial"}),
            ("fuse.js", {"fixture": "../fixture.mjs"}),
            ("fuse.js", {"boundary": "service"}),
            ("prismjs", {"lock_sha256": "0" * 64}),
            ("hls.js", {"framework": "vue"}),
            ("ws", {"ssr": "untested"}),
        ]:
            data = deepcopy(self.doc)
            next(r for r in data["candidates"] if r["requested"] == name).update(update)
            with self.subTest(name=name, update=update), self.assertRaises((ValidationError, ValueError)):
                lab.validate(data)

    def test_tampered_inventory_or_lock_denied_before_installation(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "lab"
            shutil.copytree(lab.HERE, path)
            for rel in ("requested.txt", "locks/ky.json", "locks/esbuild.json"):
                file = path / rel
                original = file.read_bytes()
                file.write_bytes(original + b" ")
                with self.assertRaises(ValueError):
                    lab.validate(self.doc, path)
                file.write_bytes(original)
            (path / "fixtures/uplot.mjs").unlink()
            with self.assertRaisesRegex(ValueError, "fixture"):
                lab.validate(self.doc, path)

    def test_dry_run_and_index_never_install_or_change_consumer_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            (work / "package.json").write_text('{"private": true}\n')
            original = (work / "package.json").read_bytes()
            def invoke(*args, ok=True):
                proc = subprocess.run([sys.executable, "-B", lab.__file__, *args],
                                      cwd=work, capture_output=True, env={**os.environ, "PATH": ""})
                self.assertEqual(proc.returncode == 0, ok, proc.stderr[-300:])
                return json.loads(proc.stdout) if ok else None
            preview = invoke("--category", "storage")
            self.assertEqual(preview["trials"][0]["manifest"]["dependencies"], {"idb-keyval": "6.3.0"})
            index = invoke("--index")["categories"]
            self.assertEqual(sum(map(len, index.values())), 189)
            invoke("--category", "../escape", ok=False)
            invoke("--output", "package.json", ok=False)
            invoke("--output", str(ROOT / "new-lab-output.json"), ok=False)
            invoke("--run", "--index", ok=False)
            self.assertEqual(list(work.iterdir()), [work / "package.json"])
            self.assertEqual((work / "package.json").read_bytes(), original)

    def test_candidate_process_cannot_inherit_registry_bindings(self):
        with patch.dict(os.environ, {"NPM_TOKEN": "fake", "NODE_OPTIONS": "fake", "HTTPS_PROXY": "fake"}):
            with patch.object(subprocess, "run") as call:
                call.return_value.returncode = 0
                lab.run(ROOT, "node", "example.js")
                self.assertFalse(set(call.call_args.kwargs["env"]) & {"NPM_TOKEN", "NODE_OPTIONS", "HTTPS_PROXY"})

    def test_no_production_dependency_on_trial_graph(self):
        trials = {r["requested"] for r in self.doc["candidates"] if r["status"] == "trial"}
        for path in [ROOT / "package.json", *ROOT.glob("blueprints/*/files/package.json")]:
            package = json.loads(path.read_bytes())
            for key in ("dependencies", "devDependencies", "optionalDependencies"):
                self.assertFalse(trials.intersection(package.get(key, {})), path.name)
        catalog = json.loads((ROOT / "catalog/foundation.json").read_bytes())
        self.assertNotIn("experiments/capabilities", json.dumps(catalog))
        archive = json.loads((ROOT / "catalog/distribution-candidate.json").read_bytes())
        self.assertFalse(any(path.startswith("experiments") for path in archive["included_paths"]))
