"""Synthetic tests for the external comparison. The pinned replay is separate."""

import contextlib
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

import check_pace_organization_fixture as pace
from organization_plan import OrganizationPlanError, binding, canonical_bytes, load, sha


class PaceFixtureTests(unittest.TestCase):
    def setUp(self):
        self.distribution = {"id": "foundation", "version": "1", "capabilities": [{"id": "a", "native_id": "b"}]}
        self.profile = {"id": "consumer", "version": "1", "privacy": {"visibility": "private"},
                        "distribution": binding(self.distribution)}
        self.state = {"profile": binding(self.profile), "distribution": binding(self.distribution),
                      "repositories": []}
        self.fleet = {"schema": "egohygiene.pace.fleet-convergence-manifest/v1", "repositories": []}
        self.inputs = {"schema_version": "egohygiene.pace.organization-input/v1alpha1",
                       "consumer_id": "consumer", "assessment_as_of": pace.AS_OF, "visibility": "private",
                       "profile": binding(self.profile), "distribution": binding(self.distribution),
                       "native_inputs": [], "capability_bindings": []}
        for name in ("sample/z", "sample/a", "sample/b"):
            path = name[-1] + ".json"
            self.state["repositories"].append({"repository": {"name": name}, "capabilities": [{"id": "a"}]})
            self.fleet["repositories"].append({"repository": name, "holon_plan": None,
                "foundation_manifest": path, "depends_on": ["sample/z"] if name == "sample/a" else []})
            self.inputs["native_inputs"].append({"repository": name, "kind": "foundation_manifest",
                "path": path, "contract": pace.FOUNDATION})
            self.inputs["capability_bindings"].append({"repository": name, "capability_id": "a", "native_id": "b"})
        self.inputs["state_sha256"] = sha(canonical_bytes(self.state))

    def compare(self):
        return pace.check_alignment(self.profile, self.distribution, self.state, self.inputs, self.fleet)

    def test_dependencies_before_dependents_and_no_plan_substitution(self):
        refs = self.compare()
        self.assertEqual([r["path"] for r in refs], ["z.json", "a.json", "b.json"])
        self.fleet["repositories"][0]["holon_plan"] = "organization-plan.json"
        with self.assertRaisesRegex(OrganizationPlanError, "PACE-PLAN-SLOT"):
            self.compare()

    def test_rejects_stale_or_duplicated_inputs(self):
        for row, key, changed, code in [
            (self.inputs, "assessment_as_of", "2026-12-08T00:00:00Z", "PACE-SOURCE-BINDING"),
            (self.inputs, "visibility", "public", "PACE-SOURCE-BINDING"),
            (self.inputs, "state_sha256", "0" * 64, "PACE-SOURCE-BINDING"),
            (self.inputs["native_inputs"][0], "path", "a.json", "PACE-NATIVE-REFERENCE"),
            (self.inputs["native_inputs"][0], "repository", "sample/a", "PACE-NATIVE-SET"),
            (self.inputs["capability_bindings"][0], "native_id", "other", "PACE-CAPABILITIES"),
            (self.fleet["repositories"][0], "depends_on", ["sample/a"], "ORG-DEPENDENCY-CYCLE"),
        ]:
            with self.subTest(code=code), patch.dict(row, {key: changed}):
                with self.assertRaisesRegex(OrganizationPlanError, code):
                    self.compare()

    def test_only_expected_missing_pins_are_accepted(self):
        catalog = load(ROOT / "catalog/foundation.json")
        manifest = {"repository": "sample/tool", "schema_version": "1.0.0",
                    "repository_class": "tool", "security_level": "hardened",
                    "capabilities": {"include": [], "exclude": []}, "sites": [], "parameters": {},
                    "preserve_paths": ["README.md"], "pins": {"architecture": "sample/a@v1.0.0",
                                                             "foundation": "sample/b@v1.0.0"}}
        pace.check_native(catalog, manifest, "sample/tool")
        with self.assertRaisesRegex(OrganizationPlanError, "PACE-NATIVE-SUBJECT"):
            pace.check_native(catalog, manifest, "sample/other")
        manifest["pins"]["aether"] = "sample/c@v1.0.0"
        with self.assertRaisesRegex(OrganizationPlanError, "PACE-NATIVE-DRIFT"):
            pace.check_native(catalog, manifest, "sample/tool")

    def test_cli_does_not_echo_untrusted_source(self):
        output = io.StringIO()
        with patch.object(pace, "replay", side_effect=OSError("sensitive-value")), contextlib.redirect_stdout(output):
            status = pace.main(["--pace-source", "sensitive-path", "--hygiene-source", "other-path"])
        self.assertEqual(status, 2)
        self.assertEqual(json.loads(output.getvalue()), {"status": "rejected",
                         "diagnostic": "PACE-INVALID-INPUT", "apply_authorized": False})
