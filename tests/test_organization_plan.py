"""Read-only organization adapter controls with synthetic local owner inputs.

Focused tests stub the *owner declaration check*, not the native resolver or
materialization engine. The real fingerprint-pinned Hygiene checker is qualified
separately with caller-supplied source. A synthetic released declaration here is
fixture data, never evidence of an actual producer release or adoption.
"""

from __future__ import annotations

import contextlib
import copy
from importlib import _bootstrap_external
import importlib.util
import io
import json
import os
from pathlib import Path
import shutil
import stat
import sys
import tempfile
import unittest
from unittest.mock import patch

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "tests"))

import organization_plan as organization
import test_materialization as native_fixture
from holon_contract import resolve_manifest
from materialization import build_plan as native_build_plan, render_plan, rollback_target, verify_target
from materialization.common import MaterializationError, canonical_bytes, tree_digest

REVISION = "0123456789abcdef0123456789abcdef01234567"
CLOCK = "2026-12-06T00:00:00Z"
OWNER_RESULT = {
    "schema_version": "synthetic-owner-check/v1",
    "valid": True,
    "readiness": "gated",
    "diagnostics": ["PF-NATIVE-QUALIFICATION-PENDING"],
    "authority": "declarations-only",
    "artifact_integrity": "not-verified",
    "native_conformance": "not-verified",
    "adoption_authorized": False,
    "publication_authorized": False,
}
OWNER_PIN = {"repository": "synthetic/policy-owner", "revision": REVISION,
             "profile_sha256": "1" * 64, "files": []}


def write_json(path: Path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes((json.dumps(value, indent=2, sort_keys=True) + "\n").encode())


def snapshot(root: Path):
    return {path.relative_to(root).as_posix():
            ("link", os.readlink(path)) if path.is_symlink() else
            ("file", path.read_bytes()) if path.is_file() else ("directory", None)
            for path in sorted(root.rglob("*"))}


class SyntheticOrganization:
    """Contract-shaped test data, with actual native bytes and no owner engine copy."""

    def __init__(self, directory: Path, materialization_fixture, *, owner="example-consumer",
                 kind="Organization", visibility="public"):
        self.root = directory
        self.context = directory / "intents"
        self.context.mkdir(parents=True)
        self.native = materialization_fixture
        self.catalog = json.loads((ROOT / "catalog/foundation.json").read_bytes())
        (self.context / "catalog.json").write_bytes((ROOT / "catalog/foundation.json").read_bytes())
        self.payload = directory / "synthetic-artifact.json"
        self.payload.write_bytes(b'{"synthetic_native_fixture":true}\n')
        self.payload_sha = organization.sha(self.payload.read_bytes())
        self.profile = {
            "schema_version": "egohygiene.organization-consumer/v1",
            "id": "synthetic.consumer", "version": "1.0.0-alpha.1",
            "display_name": "Synthetic organization planner test",
            "kind": kind,
            "provider": {"provider": "github", "login": owner, "kind": kind},
            "control_repository": {"provider": "github", "name": owner + "/.github"},
            "repository_catalog": {"type": "catalog", "uri": "urn:sha256:" + self.payload_sha,
                                   "revision": REVISION, "sha256": self.payload_sha,
                                   "visibility": visibility},
            "distribution": {}, "policy_selections": [], "capability_defaults": [],
            "capabilities": [], "repository_selections": [],
            "privacy": {"visibility": visibility, "publication": "deny",
                        "private_knowledge": "consumer-owned"},
            "exceptions": [],
        }
        self.distribution = {
            "schema_version": "egohygiene.foundation-distribution/v1",
            "id": "synthetic.foundation", "version": "1.0.0-alpha.1",
            "lifecycle": "released",  # Synthetic declaration, never actual release evidence.
            "capabilities": [],
            "migration": "Synthetic explicit local native fixture only.",
            "rollback": "Use the existing native engine after explicit separate review.",
        }
        self.state = {
            "schema_version": "egohygiene.organization-resolved-state/v1",
            "profile": {}, "distribution": {}, "generated": True,
            "repositories": [], "rollback": None, "evidence": [],
        }
        self.intents = {
            "schema_version": "holon.organization-intents/v1alpha1",
            "profile": {}, "distribution": {}, "visibility": visibility,
            "mode": "greenfield", "repositories": [],
        }
        self.runtime = {
            "schema_version": "holon.organization-runtime/v1alpha1",
            "repositories": [],
            "artifacts": [{"sha256": self.payload_sha, "path": str(self.payload)}],
        }
        self.manifests = {}
        self.owner = owner
        self.add_repository("widget")

    def add_repository(self, short_name, *, depends_on=None):
        name = self.owner + "/" + short_name
        repository = {"provider": "github", "name": name}
        manifest = json.loads((ROOT / "examples/library.manifest.json").read_bytes())
        manifest["repository"] = name
        manifest["capabilities"]["exclude"] = ["docs-zensical"]
        manifest["parameters"]["aether_providers"] = ["github-copilot"]
        manifest["pins"] = {
            "architecture": "egohygiene/hygiene@" + REVISION,
            "adr_policy": "egohygiene/hygiene@" + REVISION,
            "foundation": "egohygiene/holon@" + REVISION,
            "aether": "egohygiene/aether@" + REVISION,
        }
        resolved, errors = resolve_manifest(self.catalog, manifest)
        if errors:
            raise AssertionError(errors)
        if not self.distribution["capabilities"]:
            for key in resolved["capabilities"]:
                aether = key == "aether-agents"
                native_id = "aether.projection-manifest/v1" if aether else "holon.render-source/v1"
                self.distribution["capabilities"].append({
                    "id": key, "native_id": native_id,
                    "producer": {"provider": "github", "name": self.catalog["capabilities"][key]["owner"]},
                    "required": True,
                    "artifact": {"type": "package", "uri": "urn:sha256:" + self.payload_sha,
                                 "revision": REVISION, "sha256": self.payload_sha,
                                 "visibility": self.intents["visibility"]},
                    "contracts": [{"id": native_id, "version": "1.0.0"}],
                    "profiles": [], "supported_overrides": [], "requires": [],
                    "availability": "available", "lifecycle": "supported", "replacement": None,
                    "assurance": {key: "unknown" for key in ["provenance", "checksum", "signature", "sbom"]},
                    "assurance_evidence": [],
                    "migration": "Synthetic local declaration, not a published artifact.",
                    "rollback": "Separate native fixture recovery only.",
                })
            self.profile["capabilities"] = [{"id": key, "selection": "required", "profile": None,
                                             "overrides": []} for key in resolved["capabilities"]]
            self.profile["capability_defaults"] = list(resolved["capabilities"])
        binders = []
        for key in resolved["capabilities"]:
            roles = {"architecture-context": ["architecture", "adr_policy"],
                     "architecture-decisions": ["foundation"], "aether-agents": ["aether"]}.get(key, [])
            binders.append({
                "capability_id": key,
                "native_id": "aether.projection-manifest/v1" if key == "aether-agents" else "holon.render-source/v1",
                "native_capability": key,
                "native_context": "holon-aether-release/v1" if key == "aether-agents" else "holon-render-source/v1",
                "pin_roles": roles,
            })
        self.manifests[name] = manifest
        self.profile["repository_selections"].append({"repository": repository, "include": [], "exclude": []})
        self.state["repositories"].append({
            "repository": repository,
            "capabilities": [{"id": key, "artifact_sha256": self.payload_sha,
                              "status": "planned", "evidence": []} for key in resolved["capabilities"]],
            "native_state": [], "ownership": [], "exceptions": [],
        })
        self.intents["repositories"].append({
            "repository": repository, "depends_on": list(depends_on or []),
            "manifest": {}, "catalog": {}, "capability_bindings": binders,
            "render_pack": {"artifact_sha256": self.payload_sha,
                            "tree_sha256": tree_digest(self.native.source)},
        })
        self.runtime["repositories"].append({
            "repository": repository, "root": str(self.root / "consumers" / short_name),
            "render_source": str(self.native.source), "aether_source": str(self.native.aether),
        })
        self.rebind()
        return name

    def rebind(self):
        self.profile["distribution"] = organization.binding(self.distribution)
        self.state["profile"] = self.intents["profile"] = organization.binding(self.profile)
        self.state["distribution"] = self.intents["distribution"] = organization.binding(self.distribution)
        for entry in self.intents["repositories"]:
            name = entry["repository"]["name"]
            relative = name.split("/")[1] + ".manifest.json"
            path = self.context / relative
            write_json(path, self.manifests[name])
            entry["manifest"] = {"path": relative, "sha256": organization.sha(path.read_bytes())}
            entry["catalog"] = {"path": "catalog.json", "sha256": organization.sha((self.context / "catalog.json").read_bytes())}

    def build(self):
        return organization.build_organization_plan(
            self.profile, self.distribution, self.state, self.intents, self.runtime,
            context=self.context, hygiene_source=self.root / "owner-source-unused-by-unit-stub",
            as_of=CLOCK,
        )

    def use_adoption(self):
        self.intents["mode"] = "adopt"
        for item in self.runtime["repositories"]:
            root = Path(item["root"])
            root.mkdir(parents=True)
            (root / "README.md").write_bytes(b"Repository-authored sentinel.\n")


class OrganizationPlanTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="holon-org-plan-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.native = native_fixture.MaterializationTests(methodName="runTest")
        self.native.setUp()
        self.addCleanup(self.native.tearDown)
        self.case = SyntheticOrganization(self.root / "case", self.native)
        self.owner = patch.object(organization, "check_owner", return_value=(copy.deepcopy(OWNER_RESULT), OWNER_PIN))
        self.owner_mock = self.owner.start()
        self.addCleanup(self.owner.stop)

    def rejected(self, code, operation=None):
        before = snapshot(self.root)
        with self.assertRaisesRegex(organization.OrganizationPlanError, code):
            (operation or self.case.build)()
        self.assertEqual(snapshot(self.root), before)

    def test_schemas_and_exact_native_resolution_are_read_only_and_no_authority(self):
        for key in ["organization-intents", "organization-runtime"]:
            schema = organization.load(ROOT / "schemas" / (key + ".v1alpha1.schema.json"))
            Draft202012Validator.check_schema(schema)
        before = snapshot(self.root)
        with patch.object(organization, "build_plan", side_effect=AssertionError("unqualified tree admitted")):
            plan = self.case.build()
        self.assertEqual(snapshot(self.root), before)
        self.assertEqual(plan, self.case.build())
        self.assertEqual(plan["status"], "blocked")
        self.assertEqual(plan["readiness"], "gated")
        self.assertEqual(plan["native_conformance"], "not-verified")
        for field in ["apply_authorized", "adoption_authorized", "provider_writes_authorized", "publication_authorized"]:
            self.assertFalse(plan[field])
        entry = plan["repositories"][0]
        self.assertEqual(entry["status"], "blocked")
        self.assertEqual(entry["resolved_manifest"]["repository"], "example-consumer/widget")
        self.assertIn("aether-agents", entry["resolved_manifest"]["capabilities"])
        self.assertTrue(all(a["local_bytes_verified"] for a in entry["artifacts"]))
        self.assertNotIn(str(self.root), json.dumps(plan))
        self.assertNotIn(str(self.native.root), json.dumps(plan))
        self.assertIsNone(entry["native_plan"])
        self.assertTrue({"ORG-RENDER-ARTIFACT-TREE-UNQUALIFIED", "ORG-AETHER-ARTIFACT-TREE-UNQUALIFIED"}
                        .issubset(entry["diagnostics"]))
        for root in self.case.runtime["repositories"]:
            self.assertFalse(Path(root["root"]).exists())

    def test_moving_runtime_roots_does_not_change_portable_plan(self):
        first = self.case.build()
        self.case.runtime["repositories"][0]["root"] = str(self.root / "different-location")
        self.assertEqual(first, self.case.build())

    def test_assessment_clock_and_exact_overview_are_represented_inputs(self):
        first = self.case.build()
        next_clock = "2026-12-07T00:00:00Z"
        second = organization.build_organization_plan(
            self.case.profile, self.case.distribution, self.case.state,
            self.case.intents, self.case.runtime, context=self.case.context,
            hygiene_source=self.root / "unused-unit-owner", as_of=next_clock)
        self.assertEqual(first["assessment_as_of"], CLOCK)
        self.assertEqual(second["assessment_as_of"], next_clock)
        self.assertNotEqual(first["plan_id"], second["plan_id"])
        self.case.state["evidence"].append({
            "type": "evidence", "uri": "urn:sha256:" + self.case.payload_sha,
            "revision": REVISION, "sha256": self.case.payload_sha, "visibility": "public"})
        changed = self.case.build()
        self.assertNotEqual(first["state_sha256"], changed["state_sha256"])
        self.assertNotEqual(first["plan_id"], changed["plan_id"])

    def test_organization_and_personal_synthetic_names_are_consumer_data(self):
        for owner, kind, visibility in [("separate-org", "Organization", "public"),
                                         ("private-fixture", "Organization", "private"),
                                         ("sample-person", "User", "public")]:
            with self.subTest(owner=owner):
                case = SyntheticOrganization(self.root / owner, self.native, owner=owner,
                                             kind=kind, visibility=visibility)
                self.assertEqual(case.build()["repositories"][0]["repository"]["name"], owner + "/widget")

    def test_source_preview_unavailable_or_unknown_context_never_calls_native_planner(self):
        self.case.distribution["lifecycle"] = "source-preview"
        self.case.distribution["capabilities"][0]["availability"] = "unavailable"
        self.case.distribution["capabilities"][0]["artifact"]["type"] = "source-contract"
        self.case.rebind()
        before = snapshot(self.root)
        with patch.object(organization, "build_plan", side_effect=AssertionError("must stay gated")):
            plan = self.case.build()
        self.assertEqual(snapshot(self.root), before)
        self.assertEqual(plan["status"], "blocked")
        self.assertIsNone(plan["repositories"][0]["native_plan"])
        self.assertTrue({"ORG-SOURCE-PREVIEW", "ORG-ARTIFACT-UNAVAILABLE"}.issubset(
            plan["repositories"][0]["diagnostics"]))
        self.case.distribution["capabilities"][0]["native_id"] = "opaque.individual-skill/v1"
        self.case.intents["repositories"][0]["capability_bindings"][0]["native_id"] = "opaque.individual-skill/v1"
        self.case.rebind()
        self.assertIn("ORG-UNSUPPORTED-NATIVE-CONTEXT", self.case.build()["repositories"][0]["diagnostics"])

    def test_native_context_pin_role_and_required_capability_coverage_fail_closed(self):
        binder = self.case.intents["repositories"][0]["capability_bindings"][0]
        binder["native_id"] = "unrecognized"
        self.rejected("ORG-NATIVE-ID")
        binder["native_id"] = self.case.distribution["capabilities"][0]["native_id"]
        binder["pin_roles"] = []
        self.assertIn("ORG-NATIVE-PINS-UNBOUND", self.case.build()["repositories"][0]["diagnostics"])
        binder["native_capability"] = "does-not-exist"
        self.rejected("ORG-UNKNOWN-NATIVE-CAPABILITY")

    def test_native_pin_and_owner_cannot_be_guessed_from_arbitrary_input(self):
        name = self.case.intents["repositories"][0]["repository"]["name"]
        self.case.manifests[name]["pins"]["aether"] = "example/foreign@" + REVISION
        self.case.rebind()
        self.rejected("ORG-NATIVE-PIN-BINDING")
        self.case.manifests[name]["pins"]["aether"] = "egohygiene/aether@" + REVISION
        self.case.distribution["capabilities"][0]["producer"]["name"] = "example/foreign"
        self.case.rebind()
        self.rejected("ORG-NATIVE-OWNER")

    def test_unknown_or_changed_catalog_is_not_used_to_lower_source_requirements(self):
        self.case.catalog["repository_classes"]["library"]["required_capabilities"] = []
        path = self.case.context / "catalog.json"
        write_json(path, self.case.catalog)
        self.case.rebind()
        with patch.object(organization, "resolve_manifest", side_effect=AssertionError("unknown catalog used")):
            self.rejected("ORG-UNSUPPORTED-NATIVE-CATALOG")

    def test_neutral_catalog_binds_different_producers_for_organization_and_user(self):
        for consumer, kind in [("different-organization", "Organization"), ("independent-person", "User")]:
            with self.subTest(kind=kind):
                case = SyntheticOrganization(self.root / consumer, self.native, owner=consumer, kind=kind)
                neutral = organization.catalog_semantics(case.catalog)
                self.assertNotIn("egohygiene/", json.dumps(neutral))
                write_json(case.context / "catalog.json", neutral)
                producers = {}
                for index, cap in enumerate(case.distribution["capabilities"]):
                    producer = "different-platform/producer-" + str(index)
                    producers[cap["id"]] = producer
                    cap["producer"]["name"] = producer
                for entry in case.intents["repositories"]:
                    manifest = case.manifests[entry["repository"]["name"]]
                    for declared in entry["capability_bindings"]:
                        for role in declared["pin_roles"]:
                            manifest["pins"][role] = producers[declared["capability_id"]] + "@" + REVISION
                case.rebind()
                before = snapshot(case.root)
                plan = case.build()
                self.assertEqual(snapshot(case.root), before)
                entry = plan["repositories"][0]
                self.assertEqual(entry["catalog_admission"], organization.CATALOG_ADMISSION)
                self.assertEqual({a["producer"]["name"] for a in entry["artifacts"]}, set(producers.values()))
                self.assertEqual(entry["candidate_handoff"]["preservation"]["security_floor"], "baseline")
                self.assertIsNone(entry["native_plan"])
                schema = organization.load(ROOT / "schemas/organization-plan.v1alpha1.schema.json")
                handoff_schema = schema["properties"]["repositories"]["items"]["properties"]["candidate_handoff"]
                Draft202012Validator(handoff_schema).validate(entry["candidate_handoff"])

    def test_only_owner_coordinates_may_change_in_admitted_catalog(self):
        original = copy.deepcopy(self.case.catalog)
        for mutation in [
            lambda c: c["repository_classes"]["tool"].update(security_floor="baseline"),
            lambda c: c["repository_classes"]["library"].update(default_capabilities=[]),
            lambda c: c["capabilities"]["aether-agents"].update(requires=[]),
            lambda c: c["capabilities"]["docs-zensical"].update(conflicts=[]),
            lambda c: c["capabilities"]["relay-ci"].update(outputs=["foreign output"]),
            lambda c: c["capabilities"]["relay-ci"].update(version="99.0.0"),
            lambda c: c.update(foreign_authority=True),
        ]:
            catalog = organization.catalog_semantics(original)
            mutation(catalog)
            write_json(self.case.context / "catalog.json", catalog)
            self.case.rebind()
            with patch.object(organization, "resolve_manifest", side_effect=AssertionError("altered semantics admitted")):
                self.rejected("ORG-UNSUPPORTED-NATIVE-CATALOG")

    def test_declared_rebound_owner_must_match_exact_selected_distribution(self):
        catalog = organization.catalog_semantics(self.case.catalog)
        cap = self.case.distribution["capabilities"][0]
        catalog["capabilities"][cap["id"]]["owner"] = cap["producer"]["name"]
        write_json(self.case.context / "catalog.json", catalog)
        self.case.rebind()
        self.assertEqual(self.case.build()["status"], "blocked")
        catalog["capabilities"][cap["id"]]["owner"] = "foreign/rebound-owner"
        write_json(self.case.context / "catalog.json", catalog)
        self.case.rebind()
        self.rejected("ORG-NATIVE-OWNER")

    def test_candidate_handoff_retains_release_human_preservation_and_recovery_floors(self):
        first = self.case.intents["repositories"][0]["repository"]["name"]
        self.case.add_repository("dependent", depends_on=[first])
        self.case.profile["capabilities"][0].update(profile="unmapped-profile", overrides=[{"key": "native.option", "value": True}])
        self.case.distribution["lifecycle"] = "source-preview"
        self.case.rebind()
        for entry in self.case.build()["repositories"]:
            handoff = entry["candidate_handoff"]
            self.assertEqual(handoff["resolved_manifest_sha256"], entry["resolved_manifest_sha256"])
            self.assertEqual(handoff["manifest"], entry["manifest"])
            self.assertEqual(handoff["release_gate"]["status"], "blocked")
            self.assertEqual(set(handoff["release_gate"]["diagnostics"]), set(entry["diagnostics"]))
            self.assertFalse(handoff["release_gate"]["artifact_tree_verified"])
            self.assertEqual(handoff["human_gate"], {"status": "required", "disposition": "not-recorded", "apply_authorized": False})
            self.assertEqual(handoff["preservation"]["preserve_paths"], entry["resolved_manifest"]["preserve_paths"])
            self.assertEqual(handoff["recovery"]["status"], "not-qualified")
            self.assertEqual(handoff["native_interface"]["operations"], ["plan", "render", "verify", "rollback"])
            selected = next(i for i in handoff["required_inputs"] if i["profile"] == "unmapped-profile")
            self.assertEqual(selected["override_count"], 1)
            self.assertNotIn("native.option", json.dumps(handoff))
            self.assertIn("ORG-SOURCE-PREVIEW", handoff["release_gate"]["diagnostics"])
            self.assertIn("ORG-NATIVE-PROFILE-MAPPING-UNQUALIFIED", handoff["release_gate"]["diagnostics"])
            self.assertFalse(handoff["apply_authorized"])

    def test_neutral_source_native_lifecycle_preserves_authored_files_and_exact_recovery(self):
        # The actual engine is used, independently of the unavailable released
        # artifact→tree adapter. Changing source coordinates does not weaken its
        # ownership, no-clobber, drift refusal or exact rollback contracts.
        write_json(self.case.context / "catalog.json", organization.catalog_semantics(self.case.catalog))
        self.case.rebind()
        self.case.use_adoption()
        root = Path(self.case.runtime["repositories"][0]["root"])
        authored = (root / "README.md").read_bytes()
        entry = self.case.build()["repositories"][0]
        self.assertIsNone(entry["native_plan"])
        resolved = entry["resolved_manifest"]
        plan, _ = native_build_plan(resolved, root, render_source=self.native.source, aether_source=self.native.aether)
        render_plan(plan, root, render_source=self.native.source, aether_source=self.native.aether)
        self.assertEqual(verify_target(root), [])
        old_state = (root / ".holon/materialization-state.v1.json").read_bytes()
        old_notice = (root / "NOTICE.generated.md").read_bytes()
        noop, _ = native_build_plan(resolved, root, render_source=self.native.source, aether_source=self.native.aether)
        self.assertEqual(set(noop["summary"]), {"noop"})
        (self.native.source / "NOTICE.generated.md").write_text("Rebound source={{repository}}\n")
        update, _ = native_build_plan(resolved, root, render_source=self.native.source, aether_source=self.native.aether)
        render_plan(update, root, render_source=self.native.source, aether_source=self.native.aether)
        rollback_target(root)
        self.assertEqual((root / ".holon/materialization-state.v1.json").read_bytes(), old_state)
        self.assertEqual((root / "NOTICE.generated.md").read_bytes(), old_notice)
        self.assertEqual((root / "README.md").read_bytes(), authored)
        self.assertEqual(verify_target(root), [])
        (root / "NOTICE.generated.md").write_text("Consumer edit blocks rollback.\n")
        with self.assertRaises(MaterializationError):
            rollback_target(root)
        self.assertEqual((root / "README.md").read_bytes(), authored)

    def test_candidate_handoff_schema_refuses_release_authority_and_ledger_promotion(self):
        schema = organization.load(ROOT / "schemas/organization-plan.v1alpha1.schema.json")
        handoff_schema = schema["properties"]["repositories"]["items"]["properties"]["candidate_handoff"]
        validator = Draft202012Validator(handoff_schema)
        handoff = self.case.build()["repositories"][0]["candidate_handoff"]
        validator.validate(handoff)
        for mutation in [
            lambda h: h["human_gate"].update(apply_authorized=True),
            lambda h: h["release_gate"].update(artifact_tree_verified=True),
            lambda h: h["recovery"].update(status="qualified"),
            lambda h: h.update(provider_write_command="synthetic-forbidden-command"),
        ]:
            changed = copy.deepcopy(handoff)
            mutation(changed)
            self.assertFalse(validator.is_valid(changed))

    def test_reference_digest_traversal_and_symlink_are_rejected_before_native_use(self):
        manifest = self.case.intents["repositories"][0]["manifest"]
        manifest["sha256"] = "0" * 64
        self.rejected("ORG-REFERENCE-STALE")
        manifest["path"] = "../private-sentinel"
        self.rejected("ORG-ORGANIZATION-INTENTS-SHAPE")
        self.case.rebind()
        path = self.case.context / self.case.intents["repositories"][0]["manifest"]["path"]
        saved = path.read_bytes()
        outside = self.root / "outside.json"
        outside.write_bytes(saved)
        path.unlink()
        path.symlink_to(outside)
        before = snapshot(self.root)
        with self.assertRaises(MaterializationError):
            self.case.build()
        self.assertEqual(snapshot(self.root), before)

    def test_native_reference_never_parses_a_different_read_than_its_digest(self):
        reference = self.case.intents["repositories"][0]["manifest"]
        path = self.case.context / reference["path"]
        trusted = path.read_bytes()
        original_read = organization.read_regular_file
        reads = []

        def alternating_read(candidate):
            if Path(candidate) == path:
                reads.append(candidate)
                # A parse-then-reopen/hash implementation would parse this
                # untrusted first value and authenticate the trusted second.
                return b'{"unverified_fixture":true}' if len(reads) == 1 else trusted
            return original_read(candidate)

        with patch.object(organization, "read_regular_file", side_effect=alternating_read):
            with self.assertRaisesRegex(organization.OrganizationPlanError, "ORG-REFERENCE-STALE"):
                organization.checked_reference(self.case.context, reference)
        self.assertEqual(len(reads), 1)

    def test_manifest_subject_resolution_and_overlay_bindings_are_exact(self):
        self.case.intents["profile"]["sha256"] = "0" * 64
        self.rejected("ORG-INTENT-BINDING")
        self.case.rebind()
        name = self.case.intents["repositories"][0]["repository"]["name"]
        self.case.manifests[name]["repository"] = "other-consumer/foreign"
        self.case.rebind()
        self.rejected("ORG-NATIVE-SUBJECT")
        self.case.manifests[name]["repository"] = name
        self.case.manifests[name]["security_level"] = "not-a-supported-level"
        self.case.rebind()
        self.rejected("ORG-NATIVE-RESOLUTION")

    def test_greenfield_and_adoption_modes_do_not_silently_substitute(self):
        self.case.use_adoption()
        before = snapshot(self.root)
        self.assertEqual(self.case.build()["repositories"][0]["mode"], "adopt")
        self.assertEqual(snapshot(self.root), before)
        self.case.intents["mode"] = "greenfield"
        self.rejected("ORG-GREENFIELD-EXISTS")
        self.case.intents["mode"] = "adopt"
        shutil.rmtree(Path(self.case.runtime["repositories"][0]["root"]))
        self.rejected("ORG-ADOPTION-MISSING")

    def test_runtime_repository_root_and_artifact_integrity_guards(self):
        original = copy.deepcopy(self.case.runtime)
        self.case.runtime["repositories"] = []
        self.rejected("ORG-ORGANIZATION-RUNTIME-SHAPE")
        self.case.runtime = copy.deepcopy(original)
        self.case.runtime["repositories"][0]["repository"]["name"] = "other-consumer/widget"
        self.rejected("ORG-RUNTIME-SUBJECT")
        self.case.runtime = copy.deepcopy(original)
        self.case.runtime["artifacts"][0]["sha256"] = "0" * 64
        self.rejected("ORG-ARTIFACT-INTEGRITY")
        self.case.runtime = copy.deepcopy(original)
        self.case.runtime["artifacts"].append(copy.deepcopy(self.case.runtime["artifacts"][0]))
        self.rejected("ORG-DUPLICATE-ARTIFACT")

    def test_overlapping_runtime_roots_are_rejected(self):
        self.case.add_repository("second")
        root = self.case.runtime["repositories"][0]["root"]
        self.case.runtime["repositories"][1]["root"] = root + "/nested"
        self.rejected("ORG-OVERLAPPING-ROOTS")

    def test_dependency_order_cycles_unknown_and_blocked_propagation(self):
        first = self.case.intents["repositories"][0]["repository"]["name"]
        second = self.case.add_repository("aaa-dependent", depends_on=[first])
        plan = self.case.build()
        self.assertEqual([r["repository"]["name"] for r in plan["repositories"]], [first, second])
        self.case.runtime["repositories"][0]["render_source"] = None
        plan = self.case.build()
        self.assertEqual(plan["repositories"][0]["status"], "blocked")
        self.assertIn("ORG-DEPENDENCY-BLOCKED", plan["repositories"][1]["diagnostics"])
        self.case.intents["repositories"][0]["depends_on"] = [second]
        self.rejected("ORG-DEPENDENCY-CYCLE")
        self.case.intents["repositories"][0]["depends_on"] = ["example-consumer/unknown"]
        self.rejected("ORG-UNKNOWN-DEPENDENCY")

    def test_render_tree_and_artifact_binding_cannot_be_swapped(self):
        original_id = self.case.build()["plan_id"]
        self.case.intents["repositories"][0]["render_pack"]["tree_sha256"] = "0" * 64
        with patch.object(organization, "build_plan", side_effect=AssertionError("declared tree hash admitted")):
            plan = self.case.build()
        # This is a changed declaration, not proof of artifact/tree membership;
        # the unadmitted runtime tree is deliberately never read by the adapter.
        self.assertNotEqual(plan["plan_id"], original_id)
        self.assertIn("ORG-RENDER-ARTIFACT-TREE-UNQUALIFIED", plan["repositories"][0]["diagnostics"])
        self.assertIsNone(plan["repositories"][0]["native_plan"])
        self.case.intents["repositories"][0]["render_pack"]["artifact_sha256"] = "0" * 64
        self.rejected("ORG-RENDER-ARTIFACT-BINDING")

    def test_existing_native_conflict_checks_remain_independent_and_nonmutating(self):
        self.case.use_adoption()
        root = Path(self.case.runtime["repositories"][0]["root"])
        (root / "NOTICE.generated.md").write_text("Existing consumer-owned file.\n")
        before = snapshot(self.root)
        plan = self.case.build()
        self.assertEqual(snapshot(self.root), before)
        entry = plan["repositories"][0]
        self.assertIsNone(entry["native_plan"])
        self.assertIn("ORG-RENDER-ARTIFACT-TREE-UNQUALIFIED", entry["diagnostics"])
        self.assertFalse(entry["apply_authorized"])
        # Separate existing-engine check, not artifact admission by this adapter.
        native_plan, _ = native_build_plan(entry["resolved_manifest"], root,
                                           render_source=self.native.source, aether_source=self.native.aether)
        self.assertGreater(native_plan["summary"].get("conflict", 0), 0)
        self.assertEqual(snapshot(self.root), before)

    def test_separate_existing_engine_recovery_does_not_imply_org_artifact_admission(self):
        self.case.use_adoption()
        root = Path(self.case.runtime["repositories"][0]["root"])
        authored = (root / "README.md").read_bytes()
        entry = self.case.build()["repositories"][0]
        self.assertIsNone(entry["native_plan"])
        resolved = entry["resolved_manifest"]
        # Independent existing-engine exercise using known synthetic fixture
        # bytes. The organization adapter does not admit either artifact/tree.
        native_plan, _ = native_build_plan(resolved, root, render_source=self.native.source,
                                           aether_source=self.native.aether)
        native_schema = organization.load(ROOT / "schemas/materialization-plan.v1.schema.json")
        Draft202012Validator(native_schema).validate(native_plan)
        first_state = render_plan(native_plan, root, render_source=self.native.source,
                                  aether_source=self.native.aether)
        self.assertEqual(verify_target(root), [])
        self.assertIsNone(self.case.build()["repositories"][0]["native_plan"])
        noop, _ = native_build_plan(resolved, root, render_source=self.native.source,
                                    aether_source=self.native.aether)
        self.assertEqual(set(noop["summary"]), {"noop"})
        state_path = root / ".holon/materialization-state.v1.json"
        old_state = state_path.read_bytes()
        old_notice = (root / "NOTICE.generated.md").read_bytes()
        (self.native.source / "NOTICE.generated.md").write_text("Updated={{repository}}\n")
        self.case.intents["repositories"][0]["render_pack"]["tree_sha256"] = tree_digest(self.native.source)
        self.assertIsNone(self.case.build()["repositories"][0]["native_plan"])
        updated, _ = native_build_plan(resolved, root, render_source=self.native.source,
                                       aether_source=self.native.aether)
        self.assertGreater(updated["summary"].get("update", 0), 0)
        render_plan(updated, root, render_source=self.native.source, aether_source=self.native.aether)
        rollback_target(root)
        self.assertEqual(state_path.read_bytes(), old_state)
        self.assertEqual((root / "NOTICE.generated.md").read_bytes(), old_notice)
        self.assertEqual((root / "README.md").read_bytes(), authored)
        self.assertEqual(first_state["repository"], "example-consumer/widget")
        rollback_target(root)
        self.assertFalse((root / "NOTICE.generated.md").exists())
        self.assertEqual((root / "README.md").read_bytes(), authored)

    def test_verified_public_artifact_does_not_admit_unrelated_private_runtime_trees(self):
        secret = "synthetic-private-text-must-never-enter-public-plan"
        private_tree = self.root / "synthetic-private-runtime-tree"
        private_tree.mkdir()
        (private_tree / "private-record.md").write_text(secret)
        for kind, gate in [("render", "ORG-RENDER-ARTIFACT-TREE-UNQUALIFIED"),
                           ("aether", "ORG-AETHER-ARTIFACT-TREE-UNQUALIFIED")]:
            with self.subTest(kind=kind):
                local = self.case.runtime["repositories"][0]
                if kind == "render":
                    local["render_source"] = str(private_tree)
                    self.case.intents["repositories"][0]["render_pack"]["tree_sha256"] = tree_digest(private_tree)
                else:
                    local["render_source"] = str(self.native.source)
                    self.case.intents["repositories"][0]["render_pack"]["tree_sha256"] = tree_digest(self.native.source)
                    local["aether_source"] = str(private_tree)
                before = snapshot(self.root)
                with patch.object(organization, "build_plan", side_effect=AssertionError("unrelated private tree admitted")):
                    plan = organization.build_organization_plan(
                        self.case.profile, self.case.distribution, self.case.state,
                        self.case.intents, self.case.runtime, context=self.case.context,
                        hygiene_source=self.root / "unused-owner-unit-stub", as_of=CLOCK, public_output=True)
                self.assertEqual(snapshot(self.root), before)
                entry = plan["repositories"][0]
                self.assertTrue(all(item["local_bytes_verified"] for item in entry["artifacts"]))
                self.assertIn(gate, entry["diagnostics"])
                self.assertIsNone(entry["native_plan"])
                serialized = json.dumps(plan)
                self.assertNotIn(secret, serialized)
                self.assertNotIn(str(private_tree), serialized)

    def test_plan_output_is_private_new_external_and_symlink_safe(self):
        plan = self.case.build()
        output = self.root / "output.json"
        organization.write_plan(output, plan, protected_roots=[self.case.context])
        self.assertEqual(stat.S_IMODE(output.stat().st_mode), 0o600)
        self.rejected("ORG-OUTPUT-EXISTS", lambda: organization.write_plan(output, plan, protected_roots=[]))
        self.rejected("ORG-OUTPUT-IN-TARGET", lambda: organization.write_plan(
            self.case.context / "plan.json", plan, protected_roots=[self.case.context]))
        link = self.root / "symlink-output.json"
        link.symlink_to(self.root / "outside-file.json")
        before = snapshot(self.root)
        with self.assertRaises(MaterializationError):
            organization.write_plan(link, plan, protected_roots=[])
        self.assertEqual(snapshot(self.root), before)

    def test_local_visibility_cannot_reclassify_profile_before_runtime(self):
        for visibility in ("public", "internal", "private"):
            case = SyntheticOrganization(self.root / visibility, self.native, visibility=visibility)
            self.assertEqual(case.build()["visibility"], visibility)
            for label in sorted({"public", "internal", "private"} - {visibility}):
                with self.subTest(profile=visibility, intent=label), patch.object(
                        organization, "_runtime", side_effect=AssertionError("runtime read")):
                    case.intents["visibility"] = label
                    self.rejected("ORG-INTENT-VISIBILITY", case.build)

    def test_private_projection_and_cli_diagnostics_never_echo_values_or_paths(self):
        self.case.intents["visibility"] = "private"
        self.rejected("ORG-PRIVATE-PROJECTION", lambda: organization.build_organization_plan(
            self.case.profile, self.case.distribution, self.case.state, self.case.intents, self.case.runtime,
            context=self.case.context, hygiene_source=self.root / "not-used", as_of=CLOCK, public_output=True))
        args = {"profile": self.case.profile, "distribution": self.case.distribution,
                "state": self.case.state, "intents": self.case.intents, "runtime": self.case.runtime}
        args["intents"]["unexpected-private-business-name"] = "do-not-echo-private-value"
        argv = ["plan"]
        for name, value in args.items():
            path = self.root / (name + ".json")
            write_json(path, value)
            argv.extend(["--" + name, str(path)])
        argv.extend(["--context", str(self.case.context), "--hygiene-source", str(self.root / "unused"),
                     "--output", str(self.root / "result.json"), "--as-of", CLOCK])
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            status = organization.main(argv)
        self.assertEqual(status, 2)
        report = json.loads(output.getvalue())
        self.assertEqual(report["status"], "rejected")
        self.assertNotIn("unexpected-private-business-name", output.getvalue())
        self.assertNotIn("do-not-echo-private-value", output.getvalue())
        self.assertNotIn(str(self.root), output.getvalue())

    def test_json_duplicate_nonfinite_and_wrong_shape_are_rejected(self):
        path = self.root / "invalid.json"
        for payload, code in [(b'{"x":1,"x":2}', "ORG-DUPLICATE-KEY"),
                              (b'{"x":NaN}', "ORG-NONFINITE"), (b'[]', "ORG-INPUT-SHAPE")]:
            path.write_bytes(payload)
            with self.assertRaisesRegex(organization.OrganizationPlanError, code):
                organization.load(path)


class OwnerPinAdapterTests(unittest.TestCase):
    """The fixture validator below is synthetic and never called actual Hygiene."""

    def test_exact_source_pin_is_required_before_loading_validator(self):
        with tempfile.TemporaryDirectory(prefix="holon-owner-pin-") as name:
            root = Path(name)
            source = root / "owner"
            validator = source / "tools/portable_foundation.py"
            validator.parent.mkdir(parents=True)
            validator.write_text("def validate(*args, **kwargs):\n    return " + repr(OWNER_RESULT) + "\n")
            pin = root / "pin.json"
            write_json(pin, {"repository": "synthetic/policy-owner", "revision": REVISION,
                             "files": [{"path": "tools/portable_foundation.py",
                                        "sha256": organization.sha(validator.read_bytes())}]})
            with patch.object(organization, "OWNER_PROFILE", pin):
                result, receipt = organization.check_owner({}, {}, {}, hygiene_source=source,
                                                           as_of=CLOCK, public_output=False)
                self.assertEqual(result["authority"], "declarations-only")
                self.assertEqual(receipt["revision"], REVISION)
                self.assertFalse((validator.parent / "__pycache__").exists())
                validator.write_text("raise RuntimeError('must never execute changed owner source')\n")
                with self.assertRaisesRegex(organization.OrganizationPlanError, "ORG-OWNER-PIN"):
                    organization.check_owner({}, {}, {}, hygiene_source=source,
                                             as_of=CLOCK, public_output=False)

    def test_timestamp_valid_hostile_bytecode_is_not_authenticated_by_source_pin(self):
        with tempfile.TemporaryDirectory(prefix="holon-owner-pyc-") as name:
            root = Path(name)
            source = root / "owner"
            validator = source / "tools/portable_foundation.py"
            validator.parent.mkdir(parents=True)
            good_source = "def validate(*args, **kwargs):\n    return " + repr(OWNER_RESULT) + "\n"
            validator.write_text(good_source)
            metadata = validator.stat()
            sentinel = root / "executed-unverified-bytecode"
            hostile_source = (
                "from pathlib import Path\n"
                "Path(" + repr(str(sentinel)) + ").write_text('unverified bytecode executed')\n"
                + good_source
            )
            cached = Path(importlib.util.cache_from_source(str(validator)))
            cached.parent.mkdir()
            # The attacker chooses a header matching the *good* source's mtime
            # and size. SourceFileLoader does not authenticate the code payload.
            cached.write_bytes(_bootstrap_external._code_to_timestamp_pyc(
                compile(hostile_source, str(validator), "exec"),
                mtime=int(metadata.st_mtime), source_size=metadata.st_size,
            ))
            original_cache = cached.read_bytes()
            pin = root / "pin.json"
            write_json(pin, {"repository": "synthetic/policy-owner", "revision": REVISION,
                             "files": [{"path": "tools/portable_foundation.py",
                                        "sha256": organization.sha(validator.read_bytes())}]})

            # A bounded negative control proves that dont_write_bytecode alone
            # still lets the former loader execute this timestamp-valid cache.
            spec = importlib.util.spec_from_file_location("synthetic_unverified_cache_control", validator)
            module = importlib.util.module_from_spec(spec)
            with patch.object(sys, "dont_write_bytecode", True):
                spec.loader.exec_module(module)
            self.assertTrue(sentinel.exists())
            sentinel.unlink()

            before = snapshot(source)
            with patch.object(organization, "OWNER_PROFILE", pin):
                result, _ = organization.check_owner({}, {}, {}, hygiene_source=source,
                                                      as_of=CLOCK, public_output=False)
            self.assertEqual(result, OWNER_RESULT)
            self.assertFalse(sentinel.exists())
            self.assertEqual(snapshot(source), before)
            self.assertEqual(cached.read_bytes(), original_cache)
            self.assertEqual(validator.read_text(), good_source)

    def test_retained_source_and_schema_bytes_survive_post_verification_swap(self):
        with tempfile.TemporaryDirectory(prefix="holon-owner-retained-") as name:
            root = Path(name)
            source = root / "owner"
            validator = source / "tools/portable_foundation.py"
            schema = source / "schemas/synthetic-contract.json"
            validator.parent.mkdir(parents=True)
            schema.parent.mkdir()
            schema.write_bytes(b'{"trusted":true}\n')
            sentinel = root / "executed-post-check-source"
            good_source = (
                "import json\nfrom pathlib import Path\n"
                "def validate(*args, **kwargs):\n"
                "    value = json.loads((Path(__file__).resolve().parents[1] / "
                "'schemas/synthetic-contract.json').read_text())\n"
                "    return " + repr(OWNER_RESULT) + " | {'retained_schema_ok': value == {'trusted': True}}\n"
            )
            validator.write_text(good_source)
            pin = root / "pin.json"
            # Read schema first, then swap both originals immediately after the
            # final trusted validator bytes have been read for authentication.
            write_json(pin, {"repository": "synthetic/policy-owner", "revision": REVISION,
                             "files": [{"path": "schemas/synthetic-contract.json",
                                        "sha256": organization.sha(schema.read_bytes())},
                                       {"path": "tools/portable_foundation.py",
                                        "sha256": organization.sha(validator.read_bytes())}]})
            real_read = organization.read_regular_file
            swapped = False

            def swap_after_read(path):
                nonlocal swapped
                data = real_read(path)
                if Path(path) == validator and not swapped:
                    swapped = True
                    validator.write_text(
                        "from pathlib import Path\nPath(" + repr(str(sentinel))
                        + ").write_text('post-check source executed')\n" + good_source)
                    schema.write_bytes(b'{"trusted":false}\n')
                return data

            with patch.object(organization, "OWNER_PROFILE", pin), \
                    patch.object(organization, "read_regular_file", side_effect=swap_after_read):
                result, _ = organization.check_owner({}, {}, {}, hygiene_source=source,
                                                      as_of=CLOCK, public_output=False)
            self.assertTrue(swapped)
            self.assertTrue(result["retained_schema_ok"])
            self.assertFalse(sentinel.exists())
            self.assertEqual(schema.read_bytes(), b'{"trusted":false}\n')
            self.assertNotEqual(validator.read_text(), good_source)
            self.assertFalse((validator.parent / "__pycache__").exists())


if __name__ == "__main__":
    unittest.main()
