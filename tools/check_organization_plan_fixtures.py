#!/usr/bin/env python3
"""Qualify read-only organization source plans against exact local Hygiene bytes.

The shared declaration fixtures are owner data, not a copied owner validator.
No real private inventory, provider, release, migration or adoption is accessed.
"""
from __future__ import annotations

import argparse
import copy
from datetime import datetime, timezone
import json
from pathlib import Path
import tempfile

from jsonschema import Draft202012Validator

from organization_plan import (
    ROOT, OrganizationPlanError, binding, build_organization_plan, canonical_bytes,
    check_owner, load, sha, write_plan,
)


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def prepared(profile, distribution, state, context, target, *, mode):
    """Author explicit local native intents; do not infer class from provider kind."""
    context.mkdir()
    catalog = ROOT / "catalog/foundation.json"
    (context / "catalog.json").write_bytes(catalog.read_bytes())
    rows, roots = [], []
    for index, repository in enumerate(state["repositories"]):
        name = repository["repository"]["name"]
        manifest = load(ROOT / "examples/library.manifest.json")
        manifest["repository"] = name
        manifest_path = f"repository-{index}.manifest.json"
        data = (json.dumps(manifest, indent=2) + "\n").encode()
        (context / manifest_path).write_bytes(data)
        capabilities = {cap["id"]: cap for cap in distribution["capabilities"]}
        rows.append({"repository": repository["repository"], "depends_on": [],
            "catalog": {"path": "catalog.json", "sha256": sha(catalog.read_bytes())},
            "manifest": {"path": manifest_path, "sha256": sha(data)}, "render_pack": None,
            "capability_bindings": [{"capability_id": item["id"],
                "native_id": capabilities[item["id"]]["native_id"], "native_capability": None,
                "native_context": "external-owner/v1", "pin_roles": []}
                for item in repository["capabilities"]]})
        root = target / str(index)
        if mode == "adopt":
            root.mkdir(parents=True)
            (root / "README.md").write_text("Repository-authored preservation sentinel.\n")
        roots.append({"repository": repository["repository"], "root": str(root),
                      "render_source": None, "aether_source": None})
    return {"schema_version": "holon.organization-intents/v1alpha1", "profile": binding(profile),
            "distribution": binding(distribution), "visibility": profile["privacy"]["visibility"],
            "mode": mode, "repositories": rows}, {
            "schema_version": "holon.organization-runtime/v1alpha1", "repositories": roots, "artifacts": []}


def snapshot(root):
    return {path.relative_to(root).as_posix(): sha(path.read_bytes())
            for path in root.rglob("*") if path.is_file()}


def qualify(hygiene_source: Path, *, as_of: str, include_orientation_golden=True):
    owner_fixtures = hygiene_source / "fixtures/portable-foundation"
    distribution = load(owner_fixtures / "distribution.synthetic.json")
    plans, cases = {}, []
    schema = load(ROOT / "schemas/organization-plan.v1alpha1.schema.json")
    with tempfile.TemporaryDirectory(prefix="holon-org-qualification-") as temporary:
        temporary = Path(temporary)
        for case, owner_case, mode in [
            ("ego-reference", "egohygiene", "greenfield"),
            ("external-organization", "external", "greenfield"),
            ("personal-user", "personal", "greenfield"),
            ("authored-adoption", "external", "adopt"),
            ("partial-unavailable", "external", "greenfield"),
            ("synthetic-private", "external", "adopt"),
            ("actual-public-source", "egohygiene-source", "adopt"),
        ]:
            profile = load(owner_fixtures / f"consumer.{owner_case}.json")
            state = load(owner_fixtures / f"state.{owner_case}.json")
            lock = (load(owner_fixtures / "distribution.egohygiene-source.json")
                    if owner_case == "egohygiene-source" else copy.deepcopy(distribution))
            public = True
            if case == "partial-unavailable":
                lock["capabilities"][0]["availability"] = "unavailable"
                profile["distribution"] = binding(lock)
                state["distribution"], state["profile"] = binding(lock), binding(profile)
            if case == "synthetic-private":
                public = False
                profile["privacy"].update(visibility="private", publication="deny")
                profile["display_name"] = "Synthetic private fixture"
                state["profile"] = binding(profile)
            context, targets = temporary / case, temporary / (case + "-targets")
            intents, runtime = prepared(profile, lock, state, context, targets, mode=mode)
            before = snapshot(temporary)
            plan = build_organization_plan(profile, lock, state, intents, runtime, context=context,
                                           hygiene_source=hygiene_source, as_of=as_of, public_output=public)
            require(snapshot(temporary) == before, "organization plan mutated an input or target")
            repeated = build_organization_plan(profile, lock, state, intents, runtime, context=context,
                                               hygiene_source=hygiene_source, as_of=as_of, public_output=public)
            require(plan == repeated, "organization plan is nondeterministic")
            Draft202012Validator(schema).validate(plan)
            require(plan["status"] == "blocked" and plan["apply_authorized"] is False,
                    "source/unknown native declarations became materialization authority")
            require(all(entry["native_plan"] is None for entry in plan["repositories"]),
                    "source/unknown native context produced a candidate materialization")
            require(str(temporary) not in json.dumps(plan), "runtime root leaked into portable organization plan")
            if not public:
                try:
                    build_organization_plan(profile, lock, state, intents, runtime, context=context,
                        hygiene_source=hygiene_source, as_of=as_of, public_output=True)
                except OrganizationPlanError:
                    pass
                else:
                    raise RuntimeError("synthetic private profile allowed public projection")
            output = temporary / (case + ".plan.json")
            write_plan(output, plan, protected_roots=[context, targets, hygiene_source, ROOT])
            require(output.stat().st_mode & 0o777 == 0o600, "local plan output lacks private file mode")
            try:
                write_plan(output, plan, protected_roots=[])
            except OrganizationPlanError:
                pass
            else:
                raise RuntimeError("plan output silently overwrote a review artifact")
            plans[case] = plan
            cases.append({"id": case, "provider_kind": profile["kind"], "mode": mode,
                          "native_intent_scope": "explicit illustrative native fixture; not inferred from or adopted by a real repository",
                          "profile": binding(profile), "distribution": binding(lock),
                          "plan_id": plan["plan_id"], "status": plan["status"],
                          "repositories": len(plan["repositories"]),
                          "source_native_resolution": True, "target_bytes_preserved": True,
                          "no_runtime_paths_emitted": True,
                          "diagnostics": sorted({item["code"] for item in plan["diagnostics"]}),
                          "output_schema_valid": True, "output_mode": "0600", "overwrite_refused": True})
        # Same exact portable input and tree shape at different caller roots.
        base = "external-organization"
        profile = load(owner_fixtures / "consumer.external.json")
        state = load(owner_fixtures / "state.external.json")
        context = temporary / "renamed-context"
        intents, runtime = prepared(profile, distribution, state, context, temporary / "renamed-targets", mode="greenfield")
        renamed = build_organization_plan(profile, distribution, state, intents, runtime, context=context,
            hygiene_source=hygiene_source, as_of=as_of, public_output=True)
        require(renamed == plans[base], "runtime root names changed portable plan identity")
    golden = None
    if include_orientation_golden:
        from check_repository_card_pilot import run_pilot
        receipt = run_pilot(ROOT / "examples/holon-repository-card.v1.json", as_of)
        golden = {"scope": "existing orientation-only adapter on actual frozen public Holon exports; not organization/full-foundation adoption",
                  "baseline_revision": receipt["baseline_revision"], "method_sha256": receipt["method_sha256"],
                  "lifecycle": receipt["lifecycle"], "maintenance": receipt["maintenance"],
                  "selected_tests_per_arm": receipt["after"]["task"]["focused_tests"]["tests_run"],
                  "optional_schema_skips_per_arm": receipt["after"]["task"]["focused_tests"]["tests_skipped"]}
    return {"schema_version": "holon.organization-plan-qualification/v1alpha1",
            "observed_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "evaluation_clock": as_of, "runner_sha256": sha(Path(__file__).read_bytes()),
            "adapter_sha256": sha((ROOT / "tools/organization_plan.py").read_bytes()),
            "owner_profile_sha256": sha((ROOT / "catalog/portable-foundation-owner.v1alpha1.json").read_bytes()),
            "cases": cases, "path_independent": True, "orientation_only_golden": golden,
            "authority": "source-and-fixture-qualification-only", "apply_authorized": False,
            "limits": ["All organization previews remain blocked where native context/artifacts are unavailable or unqualified.",
                       "The actual public source candidate is a declaration/native-resolution check, not materialization/adoption.",
                       "Private fixture uses synthetic public data only; no actual private catalog or consumer is accessed.",
                       "Orientation-only recovery is a separate existing engine proof, not organization/full-foundation qualification.",
                       "Human contract approval, release/distribution artifacts, complete producer admission and real three-namespace adoption remain open."]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hygiene-source", type=Path, required=True)
    parser.add_argument("--as-of", required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    receipt = qualify(args.hygiene_source, as_of=args.as_of)
    write_plan(args.output, receipt, protected_roots=[ROOT, args.hygiene_source])
    print("Organization source/native-plan qualification passed; no apply or provider authority.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
