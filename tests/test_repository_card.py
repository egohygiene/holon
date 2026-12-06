"""Offline canonical-reference verification and existing-engine card lifecycle."""

from __future__ import annotations

import copy
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from jsonschema import Draft202012Validator
from referencing import Registry, Resource

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

from materialization.common import MaterializationError, STATE_RELATIVE_PATH, pretty_json_bytes
from materialization.repository_card import (
    apply_card_plan, build_card_plan, rollback_card_target, verify_card_target,
)
from repository_card import digest, load_json, render_bundle, validate_source, verify_bundle, write_pack

NOW = "2026-12-06T17:00:00Z"
BASE = "569262f64373e73a4caca766a244e0922d95fc0c"


class RepositoryCardTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="holon-card-test-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.target = self.root / "consumer"
        self.target.mkdir()
        self.source = load_json(ROOT / "examples/holon-repository-card.v1.json")
        self.manifest = load_json(ROOT / "examples/holon-repository-card.manifest.json")
        for reference in self.source["references"]:
            if "path" in reference:
                path = self.target / reference["path"]
                path.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(ROOT / reference["path"], path)

    def verify(self, source=None, **kwargs):
        return validate_source(source or self.source, self.target, now=kwargs.pop("now", NOW),
                               expected_revision=kwargs.pop("expected_revision", BASE),
                               which=kwargs.pop("which", lambda _: "/synthetic/tool"), **kwargs)

    def codes(self, source=None, **kwargs):
        return {item["code"] for item in self.verify(source, **kwargs)}

    def snapshot(self):
        return {p.relative_to(self.target).as_posix(): p.read_bytes()
                for p in self.target.rglob("*") if p.is_file()}

    def plan(self, source=None):
        return build_card_plan(self.manifest, source or self.source, self.target, project=ROOT,
                               now=NOW, expected_revision=BASE)

    def apply(self, plan, source=None):
        return apply_card_plan(plan, self.manifest, source or self.source, self.target, project=ROOT,
                               now=NOW, expected_revision=BASE, reviewed_plan_id=plan["plan_id"])

    def test_actual_source_validates_and_machine_schema_matches(self):
        self.assertFalse([d for d in self.verify() if d["severity"] == "error"])
        self.assertEqual(self.codes(), {"CARD-EVIDENCE-REVISION"})
        source_schema = load_json(ROOT / "schemas/repository-card-source.v1.schema.json")
        machine_schema = load_json(ROOT / "schemas/repository-card.v1.schema.json")
        Draft202012Validator.check_schema(source_schema)
        Draft202012Validator.check_schema(machine_schema)
        registry = Registry().with_resource(source_schema["$id"], Resource.from_contents(source_schema))
        machine = json.loads(render_bundle(self.source)["repository-card.v1.json"])
        Draft202012Validator(machine_schema, registry=registry).validate(machine)
        self.assertEqual(machine["source"], self.source)
        self.assertLess(len(render_bundle(self.source)["ORIENTATION.md"]), 16384)

    def test_all_profile_types_have_explicit_varying_slots_and_commands(self):
        for kind in ["library", "cli", "site", "publication", "application", "private"]:
            with self.subTest(kind=kind):
                source = copy.deepcopy(self.source)
                source["repository"]["kind"] = kind
                if kind == "private":
                    source["repository"].update(visibility="private", publication="internal")
                    source["slots"]["privacy"] = {"state": "unknown", "references": [],
                                                  "reason": "Synthetic private repository; no publication selected."}
                self.assertFalse([d for d in self.verify(source) if d["severity"] == "error"])
        del source["slots"]["privacy"]
        self.assertIn("CARD-SLOT-MISSING", self.codes(source))
        source = copy.deepcopy(self.source)
        source["repository"]["kind"] = "site"
        del source["slots"]["lifecycle"]
        self.assertIn("CARD-SLOT-MISSING", self.codes(source))
        source["commands"] = [c for c in source["commands"] if c["role"] != "preview"]
        self.assertIn("CARD-COMMAND-MISSING", self.codes(source))

    def test_unknown_not_applicable_stale_inferred_and_blocked_are_preserved(self):
        source = copy.deepcopy(self.source)
        states = ["unknown", "not-applicable", "stale", "inferred", "blocked"]
        for name, state in zip(sorted(source["slots"]), states):
            source["slots"][name] = {"state": state, "references": [], "reason": "Explicit bounded state."}
        self.assertFalse([d for d in self.verify(source) if d["severity"] == "error"])
        output = render_bundle(source)["ORIENTATION.md"].decode()
        for state in states:
            self.assertIn("— " + state, output)

    def test_missing_stale_contradictory_and_broken_fragment_diagnostics_are_precise(self):
        source = copy.deepcopy(self.source)
        source["references"][0]["fragment"] = "missing-heading"
        self.assertIn("CARD-LINK-BROKEN", self.codes(source))
        source["references"][0]["sha256"] = "0" * 64
        self.assertIn("CARD-REFERENCE-STALE", self.codes(source))
        source["slots"]["purpose"]["excerpt"]["text"] = "UNSUPPORTED invented claim"
        self.assertIn("CARD-CONTRADICTION", self.codes(source))
        (self.target / "README.md").unlink()
        self.assertIn("CARD-REFERENCE-MISSING", self.codes(source))

    def test_unsafe_paths_and_external_links_cannot_be_read_or_fetched(self):
        source = copy.deepcopy(self.source)
        source["references"][0]["path"] = "../outside"
        self.assertIn("CARD-SCHEMA", self.codes(source))
        source = copy.deepcopy(self.source)
        outside = self.root / "outside"
        outside.write_text("private sentinel")
        (self.target / "README.md").unlink()
        (self.target / "README.md").symlink_to(outside)
        self.assertIn("CARD-REFERENCE-MISSING", self.codes(source))
        source["references"].append({"id": "remote", "url": "https://example.invalid/docs",
                                     "visibility": "public", "kind": "navigation"})
        with patch("socket.create_connection", side_effect=AssertionError("network attempted")):
            self.assertIn("CARD-LINK-UNVERIFIED", self.codes(source))
        source["references"][-1]["url"] = "https://user:password@example.invalid/docs?token=private"
        self.assertIn("CARD-LINK-UNSAFE", self.codes(source))

    def test_private_output_is_internal_and_diagnostics_do_not_echo_private_data(self):
        source = copy.deepcopy(self.source)
        source["references"][0]["visibility"] = "private"
        source["references"][0]["path"] = "private-business-secret.md"
        output = json.dumps(self.verify(source))
        self.assertIn("CARD-VISIBILITY", output)
        self.assertNotIn("private-business-secret", output)
        self.assertNotIn("CARD-REFERENCE-MISSING", output)
        source["repository"].update(visibility="private", publication="public")
        self.assertIn("CARD-VISIBILITY", self.codes(source))
        source["repository"]["publication"] = "internal"
        source["references"][0] = self.source["references"][0]
        self.assertNotIn("CARD-VISIBILITY", self.codes(source))
        source["commands"][0]["tools"].append("sensitive-private-tool-name")
        diagnostics = self.verify(source, which=lambda _: None)
        self.assertIn("CARD-TOOL-MISSING", {d["code"] for d in diagnostics})
        self.assertNotIn("sensitive-private-tool-name", json.dumps(diagnostics))

    def test_verifier_never_executes_command_and_checks_exact_argv_tools_and_cwd(self):
        with patch("subprocess.run", side_effect=AssertionError("command executed")), \
                patch("subprocess.Popen", side_effect=AssertionError("command executed")):
            self.assertNotIn("CARD-COMMAND-CONTRADICTION", self.codes())
            self.assertIn("CARD-TOOL-MISSING", self.codes(which=lambda _: None))
        source = copy.deepcopy(self.source)
        source["commands"][0]["argv"].append("--unsupported")
        self.assertIn("CARD-COMMAND-CONTRADICTION", self.codes(source))
        source["commands"][0]["cwd"] = "missing-directory"
        self.assertIn("CARD-COMMAND-CWD", self.codes(source))
        source["commands"][0]["tools"] = ["different-tool"]
        self.assertIn("CARD-COMMAND-TOOL", self.codes(source))

    def test_evidence_clock_revision_and_staleness_are_explicit(self):
        self.assertIn("CARD-EVIDENCE-STALE", self.codes(now="2026-12-20T00:00:00Z"))
        self.assertIn("CARD-EVIDENCE-FUTURE", self.codes(now="2026-11-01T00:00:00Z"))
        self.assertIn("CARD-REVISION", self.codes(expected_revision="a" * 40))
        self.assertIn("CARD-CLOCK", self.codes(now="not-a-time"))
        source = copy.deepcopy(self.source)
        source["evidence"][0]["observed_at"] = "2026-99-01T00:00:00Z"
        self.assertTrue(self.codes(source) & {"CARD-SCHEMA", "CARD-EVIDENCE-TIME"})

    def test_duplicate_unknown_and_extra_fields_are_rejected(self):
        source = copy.deepcopy(self.source)
        source["references"].append(source["references"][0])
        self.assertIn("CARD-REFERENCE-DUPLICATE", self.codes(source))
        source["slots"]["architecture"]["references"] = ["undeclared"]
        self.assertIn("CARD-REFERENCE-UNKNOWN", self.codes(source))
        source["commands"].append(source["commands"][0])
        self.assertIn("CARD-COMMAND-DUPLICATE", self.codes(source))
        source["extra-field"] = "sensitive text must not echo"
        self.assertIn("CARD-SCHEMA", self.codes(source))
        self.assertNotIn("sensitive text", json.dumps(self.verify(source)))
        duplicate = self.root / "duplicate.json"
        duplicate.write_text('{"a": 1, "a": 2}')
        with self.assertRaisesRegex(ValueError, "duplicate"):
            load_json(duplicate)

    def test_human_projection_escapes_markup_and_generic_template_tokens(self):
        source = copy.deepcopy(self.source)
        text = '<script>alert(1)</script> [private](https://example.invalid) {{repository}}'
        (self.target / "README.md").write_text(text)
        source["references"][0]["sha256"] = digest(text.encode())
        source["slots"]["purpose"]["excerpt"]["text"] = text
        output = render_bundle(source)
        self.assertNotIn(b"<script>", output["ORIENTATION.md"])
        self.assertNotIn(b"[private]", output["ORIENTATION.md"])
        for data in output.values():
            self.assertNotIn(b"{{repository}}", data)
        self.assertEqual(json.loads(output["repository-card.v1.json"])["source"], source)
        reversed_slots = copy.deepcopy(source)
        reversed_slots["slots"] = dict(reversed(list(source["slots"].items())))
        self.assertEqual(output, render_bundle(reversed_slots))

    def test_generated_ownership_marker_machine_provenance_and_pack_boundary(self):
        bundle = render_bundle(self.source)
        self.assertEqual(len(verify_bundle(self.source, self.target)), 2)
        for name, data in bundle.items():
            (self.target / name).write_bytes(data)
        self.assertEqual(verify_bundle(self.source, self.target), [])
        (self.target / "ORIENTATION.md").write_text("authored drift")
        codes = {d["code"] for d in verify_bundle(self.source, self.target)}
        self.assertIn("CARD-GENERATED-OWNERSHIP", codes)
        self.assertIn("CARD-GENERATED-DRIFT", codes)
        with self.assertRaises(ValueError):
            write_pack(bundle, self.target / "pack", self.target)
        output = self.root / "external-pack"
        write_pack(bundle, output, self.target)
        with self.assertRaises(ValueError):
            write_pack(bundle, output, self.target)

    def test_selected_projection_resolves_complete_intent_without_fake_artifacts(self):
        before = self.snapshot()
        plan = self.plan()
        self.assertEqual(before, self.snapshot())
        scope = plan["resolved_manifest"]["repository_card_projection"]
        self.assertEqual(scope["foundation_qualification"], "unqualified")
        self.assertIn("aether-agents", scope["unqualified_capabilities"])
        self.assertEqual(plan["resolved_manifest"]["capabilities"], [])
        self.assertIsNone(plan["inputs"]["aether"])
        self.assertEqual(plan, self.plan())
        self.source["repository"]["id"] = "example/different-target"
        with self.assertRaises(MaterializationError):
            self.plan()

    def test_existing_engine_lifecycle_preserves_authored_content_and_exact_noop_recovery(self):
        authored = self.snapshot()
        plan = self.plan()
        state = self.apply(plan)
        self.assertEqual(verify_card_target(self.target, project=ROOT), [])
        self.assertEqual(verify_bundle(self.source, self.target), [])
        for name, data in authored.items():
            self.assertEqual((self.target / name).read_bytes(), data)
        created = self.snapshot()
        noop = self.plan()
        self.assertEqual(set(noop["summary"]), {"noop"})
        self.apply(noop)
        self.assertEqual(self.snapshot(), created)
        state_sha = digest((self.target / STATE_RELATIVE_PATH).read_bytes())
        with self.assertRaises(MaterializationError):
            rollback_card_target(self.target, project=ROOT, expected_state_sha256="0" * 64)
        rollback_card_target(self.target, project=ROOT, expected_state_sha256=state_sha)
        for name, data in authored.items():
            self.assertEqual((self.target / name).read_bytes(), data)
        self.assertFalse((self.target / "ORIENTATION.md").exists())
        self.assertFalse((self.target / STATE_RELATIVE_PATH).exists())

    def test_unmanaged_matching_bytes_drift_wrong_plan_and_incompatible_scope_refused(self):
        (self.target / "ORIENTATION.md").write_bytes(render_bundle(self.source)["ORIENTATION.md"])
        conflict = self.plan()
        before = self.snapshot()
        with self.assertRaises(MaterializationError):
            self.apply(conflict)
        self.assertEqual(self.snapshot(), before)
        (self.target / "ORIENTATION.md").unlink()
        plan = self.plan()
        with self.assertRaises(MaterializationError):
            apply_card_plan(plan, self.manifest, self.source, self.target, project=ROOT,
                            now=NOW, expected_revision=BASE, reviewed_plan_id="0" * 64)
        self.apply(plan)
        (self.target / "ORIENTATION.md").write_text("unreviewed authored edit")
        drift = self.plan()
        self.assertGreater(drift["summary"].get("conflict", 0), 0)
        before = self.snapshot()
        with self.assertRaises(MaterializationError):
            self.apply(drift)
        self.assertEqual(self.snapshot(), before)
        state_path = self.target / STATE_RELATIVE_PATH
        state = json.loads(state_path.read_bytes())
        del state["resolved_manifest"]["repository_card_projection"]
        state_path.write_bytes(pretty_json_bytes(state))
        with self.assertRaisesRegex(MaterializationError, "orientation-only"):
            self.plan()

    def test_reviewed_update_and_rollback_preserve_later_authored_change(self):
        self.apply(self.plan())
        initial = self.snapshot()
        source = copy.deepcopy(self.source)
        changed = self.target / "README.md"
        changed.write_bytes(changed.read_bytes() + b"\nAuthored maintenance.\n")
        self.assertIn("CARD-REFERENCE-STALE", self.codes())
        source["references"][0]["sha256"] = digest(changed.read_bytes())
        plan = self.plan(source)
        self.apply(plan, source)
        state_sha = digest((self.target / STATE_RELATIVE_PATH).read_bytes())
        # A digest-only maintenance update changes machine JSON, not the human
        # card. The card façade still refuses drift in that unchanged owned
        # output before delegating affected-path recovery to the generic engine.
        human = self.target / "ORIENTATION.md"
        reviewed_human = human.read_bytes()
        human.write_bytes(reviewed_human + b"\nUnreviewed human-card edit.\n")
        drifted = self.snapshot()
        with self.assertRaisesRegex(MaterializationError, "drifted"):
            rollback_card_target(self.target, project=ROOT, expected_state_sha256=state_sha)
        self.assertEqual(self.snapshot(), drifted)
        human.write_bytes(reviewed_human)
        rollback_card_target(self.target, project=ROOT, expected_state_sha256=state_sha)
        self.assertTrue(changed.read_bytes().endswith(b"Authored maintenance.\n"))
        self.assertEqual((self.target / STATE_RELATIVE_PATH).read_bytes(), initial[STATE_RELATIVE_PATH])
        for name in ["ORIENTATION.md", "repository-card.v1.json"]:
            self.assertEqual((self.target / name).read_bytes(), initial[name])

    def test_public_cli_is_json_only_and_verifies_committed_projection(self):
        result = subprocess.run([sys.executable, str(ROOT / "tools/repository_card.py"), "verify",
                                 "--source", str(ROOT / "examples/holon-repository-card.v1.json"),
                                 "--repository", str(self.target), "--now", NOW,
                                 "--expected-revision", BASE], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertFalse(json.loads(result.stdout)["commands_executed"])
        self.assertFalse(json.loads(result.stdout)["network_used"])


if __name__ == "__main__":
    unittest.main()
