#!/usr/bin/env python3
"""Replay only the pinned, synthetic Pace external fixture against Holon.

No inventory export, repository writes, plan substitution or fleet convergence.
Exit zero means that the expected incompatibility was reproduced.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from holon_contract import resolve_manifest
from organization_plan import (
    ROOT, MaterializationError, OrganizationPlanError, _order, binding,
    canonical_bytes, check_owner, checked_reference, load, require,
    sha,
)

PACE_REVISION = "fe3cc92808090d9151f2d248f0c170c3c27cc362"
INPUTS_SHA256 = "e69baff5a1884c419beec0acee521bd4dab3d3ce8ed7a3eb629b3302b9f9d307"
AS_OF = "2026-12-07T00:00:00Z"
FOUNDATION = "https://egohygiene.io/schemas/holon/foundation-manifest.v1.schema.json"
EXPECTED_MISSING = ("aether", "adr_policy", "realm")


def check_alignment(profile, distribution, state, inputs, fleet):
    """Compare the common declarations without interpreting Pace lock policy."""
    require(inputs["schema_version"] == "egohygiene.pace.organization-input/v1alpha1"
            and fleet["schema"] == "egohygiene.pace.fleet-convergence-manifest/v1",
            "PACE-VERSION")
    require(inputs["assessment_as_of"] == AS_OF
            and inputs["visibility"] == profile["privacy"]["visibility"] == "private"
            and inputs["consumer_id"] == profile["id"]
            and inputs["profile"] == state["profile"] == binding(profile)
            and inputs["distribution"] == state["distribution"] == profile["distribution"] == binding(distribution)
            and inputs["state_sha256"] == sha(canonical_bytes(state)), "PACE-SOURCE-BINDING")
    subjects = {row["repository"]["name"]: row for row in state["repositories"]}
    rows = {row["repository"]: row for row in fleet["repositories"]}
    require(len(subjects) == len(state["repositories"]) == len(rows) == len(fleet["repositories"]) == 3
            and subjects.keys() == rows.keys(), "PACE-REPOSITORIES")
    require(all(row["holon_plan"] is None for row in rows.values()), "PACE-PLAN-SLOT")
    ordering = _order([{"repository": subjects[name]["repository"], "depends_on": row["depends_on"]}
                       for name, row in rows.items()])
    native = {cap["id"]: cap["native_id"] for cap in distribution["capabilities"]}
    expected = {(name, cap["id"], native[cap["id"]])
                for name, row in subjects.items() for cap in row["capabilities"]}
    actual = [(cap["repository"], cap["capability_id"], cap["native_id"])
              for cap in inputs["capability_bindings"]]
    require(len(actual) == len(expected) and set(actual) == expected, "PACE-CAPABILITIES")
    refs = [ref for ref in inputs["native_inputs"] if ref["kind"] == "foundation_manifest"]
    lookup = {ref["repository"]: ref for ref in refs}
    require(len(refs) == len(lookup) and lookup.keys() == rows.keys(), "PACE-NATIVE-SET")
    for name, ref in lookup.items():
        require(ref["path"] == rows[name]["foundation_manifest"] and ref["contract"] == FOUNDATION,
                "PACE-NATIVE-REFERENCE")
    return [lookup[name] for name in ordering]


def check_native(catalog, manifest, subject):
    require(manifest["repository"] == subject, "PACE-NATIVE-SUBJECT")
    resolved, errors = resolve_manifest(catalog, manifest)
    # A new error, a weaker floor or a newly valid manifest all need review.
    expected = [f"pin {role} must use an immutable tag, commit, or OCI digest" for role in EXPECTED_MISSING]
    require(resolved is None and errors == sorted(expected)
            and all(role not in manifest["pins"] for role in EXPECTED_MISSING), "PACE-NATIVE-DRIFT")


def replay(pace_source: Path, hygiene_source: Path):
    root = pace_source / "examples/organization-convergence/external"
    inputs = checked_reference(root, {"path": "inputs.json", "sha256": INPUTS_SHA256})
    profile, distribution, state = [load(root / f"{name}.json") for name in ("profile", "distribution", "state")]
    fleet = checked_reference(root, inputs["manifest"])
    refs = check_alignment(profile, distribution, state, inputs, fleet)
    owner, pin = check_owner(profile, distribution, state, hygiene_source=hygiene_source,
                             as_of=AS_OF, public_output=False)
    require(owner["readiness"] == "gated" and {"PF-SOURCE-PREVIEW", "PF-UNAVAILABLE"}
            <= set(owner["diagnostics"]), "PACE-OWNER-DRIFT")
    catalog = load(ROOT / "catalog/foundation.json")
    for ref in refs:
        check_native(catalog, checked_reference(root, ref), ref["repository"])
    return {"fixture": "pace-external", "pace_source_revision": PACE_REVISION,
            "inputs_sha256": INPUTS_SHA256, "hygiene_source_revision": pin["revision"],
            "assessment_as_of": AS_OF, "status": "expected-blockers", "repositories": len(refs),
            "owner_diagnostics": owner["diagnostics"], "native_diagnostic": "ORG-NATIVE-RESOLUTION",
            "missing_pins_per_manifest": list(EXPECTED_MISSING), "apply_authorized": False}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pace-source", required=True, type=Path)
    parser.add_argument("--hygiene-source", required=True, type=Path)
    args = parser.parse_args(argv)
    try:
        print(json.dumps(replay(args.pace_source, args.hygiene_source), sort_keys=True))
        return 0
    except (MaterializationError, OrganizationPlanError, OSError, ValueError, KeyError, TypeError,
            RecursionError, AttributeError) as error:
        code = str(error) if isinstance(error, OrganizationPlanError) else "PACE-INVALID-INPUT"
        print(json.dumps({"status": "rejected", "diagnostic": code, "apply_authorized": False}))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
