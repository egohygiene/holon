#!/usr/bin/env python3
"""Read-only portable organization planning over existing owner/native contracts.

No provider, downloader, shell, apply, Git or fleet reconciliation interface.
Local roots and payload locations are separate runtime inputs, never portable
identity. Source-preview/unavailable declarations cannot admit materialization.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import types

from jsonschema import Draft202012Validator

from holon_contract import resolve_manifest
from materialization import build_plan
from materialization.common import (
    MaterializationError, canonical_bytes, load_state, read_regular_file,
    safe_relative_path, target_path, validate_path_components,
    validate_target_root,
)

ROOT = Path(__file__).resolve().parents[1]
OWNER_PROFILE = ROOT / "catalog/portable-foundation-owner.v1alpha1.json"
MAX_BYTES = 2 * 1024 * 1024
MAX_ARTIFACT_BYTES = 64 * 1024 * 1024
PLAN_SCHEMA = "holon.organization-plan/v1alpha1"
CATALOG_ADMISSION = "bundled-semantics; distribution-bound producers; source-only"


class OrganizationPlanError(ValueError):
    """Codes only: private rejected paths, names or values must not enter logs."""


def require(condition, code):
    if not condition:
        raise OrganizationPlanError(code)


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def decode(data: bytes):
    require(0 < len(data) <= MAX_BYTES, "ORG-INPUT-SIZE")
    def unique(pairs):
        value = {}
        for key, item in pairs:
            require(key not in value, "ORG-DUPLICATE-KEY")
            value[key] = item
        return value
    value = json.loads(data, object_pairs_hook=unique,
                       parse_constant=lambda _: require(False, "ORG-NONFINITE"))
    require(isinstance(value, dict), "ORG-INPUT-SHAPE")
    return value


def load(path: Path):
    path = validate_path_components(path, kind="file")
    require(0 < path.stat().st_size <= MAX_BYTES, "ORG-INPUT-SIZE")
    return decode(read_regular_file(path))


def binding(value):
    return {"id": value["id"], "version": value["version"], "sha256": sha(canonical_bytes(value))}


def checked_reference(context: Path, reference: dict):
    path = target_path(context, safe_relative_path(reference["path"]), kind="file")
    require(0 < path.stat().st_size <= MAX_BYTES, "ORG-INPUT-SIZE")
    data = read_regular_file(path)
    require(sha(data) == reference["sha256"], "ORG-REFERENCE-STALE")
    return decode(data)


def check_owner(profile, distribution, state, *, hygiene_source: Path, as_of: str, public_output: bool):
    """Verify pinned owner bytes before loading its one explicit validator API."""
    pin = load(OWNER_PROFILE)
    hygiene_source = validate_path_components(hygiene_source, kind="directory")
    verified = {}
    for artifact in pin["files"]:
        path = target_path(hygiene_source, artifact["path"], kind="file")
        data = read_regular_file(path)
        require(sha(data) == artifact["sha256"], "ORG-OWNER-PIN")
        verified[artifact["path"]] = data
    require("tools/portable_foundation.py" in verified, "ORG-OWNER-VALIDATOR")
    # Execute the retained, verified source bytes, never SourceFileLoader's
    # potentially unverified timestamp-valid .pyc. Retain all four owner files
    # in a temporary exact-byte tree so the validator's schema reads cannot
    # reopen a changed caller checkout after the pin check either.
    with tempfile.TemporaryDirectory(prefix="holon-hygiene-owner-") as temporary:
        isolated = Path(temporary)
        for relative, data in verified.items():
            path = isolated / safe_relative_path(relative)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        module = types.ModuleType("holon_pinned_hygiene_portable_foundation")
        module.__file__ = str(isolated / "tools/portable_foundation.py")
        prior = sys.dont_write_bytecode
        try:
            sys.dont_write_bytecode = True
            exec(compile(verified["tools/portable_foundation.py"], module.__file__, "exec"), module.__dict__)
            result = module.validate(profile, distribution, state, as_of=as_of, public_output=public_output)
        except Exception as error:
            raise OrganizationPlanError("ORG-OWNER-REJECTED") from error
        finally:
            sys.dont_write_bytecode = prior
    require(result.get("valid") is True and result.get("authority") == "declarations-only"
            and result.get("adoption_authorized") is False
            and result.get("publication_authorized") is False, "ORG-OWNER-AUTHORITY")
    return result, {"repository": pin["repository"], "revision": pin["revision"],
                    "profile_sha256": sha(canonical_bytes(pin)), "files": pin["files"]}


def diagnostic(code, index=None):
    return {"code": code, "location": "/repositories/" + str(index) if index is not None else "/"}


def catalog_semantics(catalog):
    """Project only concrete producer coordinates out of the native contract.

    The bundled catalog remains the single semantic authority. In particular,
    repository classes, required/default/allowed capabilities, floors, outputs,
    dependency and conflict rules are compared without weakening or merging.
    """
    result = copy.deepcopy(catalog)
    capabilities = result.get("capabilities")
    require(isinstance(capabilities, dict), "ORG-UNSUPPORTED-NATIVE-CATALOG")
    for capability in capabilities.values():
        require(isinstance(capability, dict), "ORG-UNSUPPORTED-NATIVE-CATALOG")
        capability.pop("owner", None)
    return result


def admit_catalog(catalog):
    """Admit source semantics, never an executable distribution artifact."""
    semantics = catalog_semantics(catalog)
    require(semantics == catalog_semantics(load(ROOT / "catalog/foundation.json")),
            "ORG-UNSUPPORTED-NATIVE-CATALOG")
    return sha(canonical_bytes(semantics))


def candidate_handoff(intent, resolved, semantics_sha256, catalog, artifacts, bindings, choices, gates):
    """Describe an independent review unit using existing native owner contracts.

    This is a source handoff, not an ownership ledger, executable plan or human
    disposition. A later adapter must admit actual released bytes to a tree and
    replan against the exact target before the native lifecycle can be used.
    """
    return {
        "schema_version": "holon.repository-candidate-handoff/v1alpha1",
        "manifest": intent["manifest"], "catalog": intent["catalog"],
        "catalog_semantics_sha256": semantics_sha256,
        "resolved_manifest_sha256": sha(canonical_bytes(resolved)),
        "native_interface": {
            "tool": "tools/holon_materialize.py",
            "plan_schema": "holon.materialization-plan/v1",
            "state_schema": "holon.materialization-state/v1",
            "rollback_schema": "holon.materialization-rollback/v1",
            "operations": ["plan", "render", "verify", "rollback"],
        },
        "required_inputs": [{
            "capability_id": item["capability_id"], "producer": item["producer"],
            "artifact_sha256": item["artifact"]["sha256"],
            "native_context": bindings[item["capability_id"]]["native_context"],
            "pin_roles": bindings[item["capability_id"]]["pin_roles"],
            "profile": choices[item["capability_id"]]["profile"],
            # Keep owner-validated override identity without projecting raw
            # consumer values into a public source handoff.
            "overrides_sha256": sha(canonical_bytes(choices[item["capability_id"]]["overrides"])),
            "override_count": len(choices[item["capability_id"]]["overrides"]),
        } for item in artifacts],
        "release_gate": {"status": "blocked" if gates else "pending-native-qualification",
                         "diagnostics": sorted(set(gates)), "artifact_tree_verified": False},
        "human_gate": {"status": "required", "disposition": "not-recorded",
                       "apply_authorized": False},
        "preservation": {
            "repository_class": resolved["repository_class"],
            "security_floor": catalog["repository_classes"][resolved["repository_class"]]["security_floor"],
            "security_level": resolved["security_level"],
            "preserve_paths": resolved["preserve_paths"],
            "unowned_files": "fail-closed-on-conflict",
        },
        "recovery": {"status": "not-qualified", "owner": "holon.materialization-state/v1",
                     "state_path": ".holon/materialization-state.v1.json",
                     "backup_namespace": ".holon/backups",
                     "requires": ["native-verify", "reviewed-current-state", "unchanged-owned-files",
                                  "complete-validated-preimages"]},
        "apply_authorized": False,
    }


def _order(repositories):
    """Order explicitly declared repository edges; native capability order stays native."""
    by_name = {item["repository"]["name"].casefold(): item for item in repositories}
    require(len(by_name) == len(repositories), "ORG-DUPLICATE-REPOSITORY")
    visiting, visited, result = set(), set(), []
    def visit(name):
        require(name not in visiting, "ORG-DEPENDENCY-CYCLE")
        if name in visited:
            return
        visiting.add(name)
        for dependency in sorted(by_name[name]["depends_on"], key=str.casefold):
            require(dependency.casefold() in by_name, "ORG-UNKNOWN-DEPENDENCY")
            visit(dependency.casefold())
        visiting.remove(name)
        visited.add(name)
        result.append(name)
    for name in sorted(by_name):
        visit(name)
    return result


def _runtime(runtime, names):
    roots, artifacts, repositories = {}, {}, {}
    for item in runtime["repositories"]:
        name = item["repository"]["name"].casefold()
        require(name in names and name not in repositories, "ORG-RUNTIME-SUBJECT")
        require(Path(item["root"]).is_absolute(), "ORG-RUNTIME-ABSOLUTE-PATH")
        for key in ("render_source", "aether_source"):
            require(item[key] is None or Path(item[key]).is_absolute(), "ORG-RUNTIME-ABSOLUTE-PATH")
        root = validate_target_root(Path(item["root"]))
        require(all(root != old and root not in old.parents and old not in root.parents
                    for old in roots.values()), "ORG-OVERLAPPING-ROOTS")
        roots[name], repositories[name] = root, item
    require(set(repositories) == set(names), "ORG-RUNTIME-INCOMPLETE")
    for item in runtime["artifacts"]:
        require(item["sha256"] not in artifacts, "ORG-DUPLICATE-ARTIFACT")
        require(Path(item["path"]).is_absolute(), "ORG-RUNTIME-ABSOLUTE-PATH")
        path = validate_path_components(Path(item["path"]), kind="file")
        require(0 < path.stat().st_size <= MAX_ARTIFACT_BYTES, "ORG-ARTIFACT-SIZE")
        data = read_regular_file(path)
        require(sha(data) == item["sha256"], "ORG-ARTIFACT-INTEGRITY")
        artifacts[item["sha256"]] = True
    return roots, repositories, artifacts


def build_organization_plan(profile, distribution, state, intents, runtime, *, context: Path,
                            hygiene_source: Path, as_of: str, public_output=False):
    """Return a path-independent plan; no native apply authority is created."""
    for name, value in [("organization-intents", intents), ("organization-runtime", runtime)]:
        schema = load(ROOT / "schemas" / (name + ".v1alpha1.schema.json"))
        require(Draft202012Validator(schema).is_valid(value), "ORG-" + name.upper() + "-SHAPE")
    owner, owner_pin = check_owner(profile, distribution, state, hygiene_source=hygiene_source,
                                   as_of=as_of, public_output=public_output)
    require(intents["profile"] == binding(profile) and intents["distribution"] == binding(distribution),
            "ORG-INTENT-BINDING")
    require(not public_output or intents["visibility"] == "public", "ORG-PRIVATE-PROJECTION")
    require(intents["visibility"] == profile["privacy"]["visibility"], "ORG-INTENT-VISIBILITY")
    expected = {item["repository"]["name"].casefold(): item for item in state["repositories"]}
    names = _order(intents["repositories"])
    require(set(names) == set(expected), "ORG-INTENT-REPOSITORIES")
    roots, contexts, artifact_bytes = _runtime(runtime, names)
    caps = {item["id"]: item for item in distribution["capabilities"]}
    choices = {item["id"]: item for item in profile["capabilities"]}
    entries, all_diagnostics = {}, []
    for index, intent in enumerate(intents["repositories"]):
        name = intent["repository"]["name"].casefold()
        require(intent["repository"] == expected[name]["repository"], "ORG-REPOSITORY-BINDING")
        root, local = roots[name], contexts[name]
        require(local["repository"] == intent["repository"], "ORG-RUNTIME-SUBJECT")
        if intents["mode"] == "greenfield":
            require(not root.exists(), "ORG-GREENFIELD-EXISTS")
        else:
            require(root.is_dir(), "ORG-ADOPTION-MISSING")
        manifest = checked_reference(context, intent["manifest"])
        catalog = checked_reference(context, intent["catalog"])
        # Owner coordinates are context, while every native semantic remains
        # exactly the bundled source contract. Do not accept an opaque consumer
        # inventory or allow a distribution to redefine class/security floors.
        semantics_sha256 = admit_catalog(catalog)
        require(manifest.get("repository") == intent["repository"]["name"], "ORG-NATIVE-SUBJECT")
        resolved, errors = resolve_manifest(catalog, manifest)
        require(resolved is not None and not errors, "ORG-NATIVE-RESOLUTION")
        bindings = {item["capability_id"]: item for item in intent["capability_bindings"]}
        selected = {item["id"] for item in expected[name]["capabilities"]}
        require(len(bindings) == len(intent["capability_bindings"]) and set(bindings) == selected,
                "ORG-NATIVE-BINDINGS")
        gates, native_ids, artifact_records, pin_roles = [], [], [], set()
        for capability in sorted(selected):
            cap, declared = caps[capability], bindings[capability]
            if choices[capability]["profile"] is not None:
                gates.append("ORG-NATIVE-PROFILE-MAPPING-UNQUALIFIED")
            if choices[capability]["overrides"]:
                gates.append("ORG-NATIVE-OVERRIDE-MAPPING-UNQUALIFIED")
            require(declared["native_id"] == cap["native_id"], "ORG-NATIVE-ID")
            native = declared["native_capability"]
            if native is not None:
                require(native in catalog["capabilities"] and native not in native_ids, "ORG-UNKNOWN-NATIVE-CAPABILITY")
                # A neutral source catalog may omit concrete owners. If it
                # declares one, it must agree with the exact selected lock.
                native_owner = catalog["capabilities"][native].get("owner")
                require("owner" not in catalog["capabilities"][native]
                        or native_owner == cap["producer"]["name"], "ORG-NATIVE-OWNER")
                native_ids.append(native)
            else:
                gates.append("ORG-EXTERNAL-NATIVE-CONTEXT")
            native_context = declared["native_context"]
            if native_context == "holon-render-source/v1":
                require(native is not None and native != "aether-agents", "ORG-UNSUPPORTED-NATIVE-CONTEXT")
                if cap["native_id"] != "holon.render-source/v1" or {
                        "id": "holon.render-source/v1", "version": "1.0.0"} not in cap["contracts"]:
                    gates.append("ORG-UNSUPPORTED-NATIVE-CONTEXT")
                # A separately declared tree hash does not prove that a tree
                # came from the selected immutable artifact. This checkpoint
                # has no owner-format artifact-to-tree admission adapter, so
                # it must not read/render arbitrary runtime contents into a
                # candidate (especially a purported public projection).
                gates.append("ORG-RENDER-ARTIFACT-TREE-UNQUALIFIED")
            elif native_context == "holon-aether-release/v1":
                require(native == "aether-agents", "ORG-UNSUPPORTED-NATIVE-CONTEXT")
                if cap["native_id"] != "aether.projection-manifest/v1" or {
                        "id": "aether.projection-manifest/v1", "version": "1.0.0"} not in cap["contracts"]:
                    gates.append("ORG-UNSUPPORTED-NATIVE-CONTEXT")
                gates.append("ORG-AETHER-ARTIFACT-TREE-UNQUALIFIED")
            else:
                require(native_context == "external-owner/v1" and native is None,
                        "ORG-UNSUPPORTED-NATIVE-CONTEXT")
            artifact = cap["artifact"]
            actual = artifact["sha256"] in artifact_bytes
            artifact_records.append({"capability_id": capability, "native_id": cap["native_id"],
                                     "native_capability": native, "producer": cap["producer"],
                                     "artifact": artifact, "local_bytes_verified": actual})
            if distribution["lifecycle"] != "released" or artifact["type"] == "source-contract":
                gates.append("ORG-SOURCE-PREVIEW")
            if cap["availability"] != "available" or cap["lifecycle"] != "supported":
                gates.append("ORG-ARTIFACT-UNAVAILABLE")
            if not actual:
                gates.append("ORG-ARTIFACT-NOT-VERIFIED")
            for role in declared["pin_roles"]:
                require(role not in pin_roles, "ORG-DUPLICATE-PIN-ROLE")
                pin_roles.add(role)
                # Git-based pin binding only. OCI/provider-specific resolution
                # stays with its owner and is not guessed from an HTTP URL.
                require(artifact["type"] != "oci", "ORG-UNSUPPORTED-PIN-CONTEXT")
                require(manifest["pins"].get(role) == cap["producer"]["name"] + "@" + artifact["revision"],
                        "ORG-NATIVE-PIN-BINDING")
        if set(native_ids) != set(resolved["capabilities"]):
            gates.append("ORG-NATIVE-SELECTION-UNBOUND")
        if pin_roles != set(resolved["pins"]):
            gates.append("ORG-NATIVE-PINS-UNBOUND")
        native_plan = None
        render = local["render_source"]
        aether = local["aether_source"]
        if intent["render_pack"] is None:
            if render is not None:
                gates.append("ORG-RENDER-PACK-UNBOUND")
        else:
            pack = intent["render_pack"]
            require(pack["artifact_sha256"] in {caps[key]["artifact"]["sha256"] for key in selected},
                    "ORG-RENDER-ARTIFACT-BINDING")
            if render is None:
                gates.append("ORG-RENDER-PACK-MISSING")
        if render is not None:
            gates.append("ORG-RENDER-ARTIFACT-TREE-UNQUALIFIED")
        if aether is not None:
            gates.append("ORG-AETHER-ARTIFACT-TREE-UNQUALIFIED")
        if not gates:
            try:
                native_plan, _ = build_plan(resolved, root,
                    render_source=Path(render) if render is not None else None,
                    aether_source=Path(aether) if aether is not None else None)
                if native_plan["summary"].get("conflict"):
                    gates.append("ORG-NATIVE-CONFLICT")
            except (MaterializationError, OSError, ValueError):
                gates.append("ORG-NATIVE-INPUT-UNAVAILABLE")
        # Declared tree metadata is retained as intent, not admitted payload.
        # Existing native planning is composed only after actual owner-format
        # artifact-to-tree admission; the current contexts remain gated above.
        entry = {"repository": intent["repository"], "mode": intents["mode"],
                 "depends_on": intent["depends_on"], "manifest": intent["manifest"], "catalog": intent["catalog"],
                 "resolved_manifest": resolved, "resolved_manifest_sha256": sha(canonical_bytes(resolved)),
                 "catalog_admission": CATALOG_ADMISSION,
                 "artifacts": artifact_records, "diagnostics": sorted(set(gates)),
                 "render_pack": intent["render_pack"],
                 "artifact_tree_admission": "not-verified; no native candidate authority",
                 "status": "native-preview" if native_plan is not None and not gates else "blocked",
                 "native_plan": native_plan,
                 "ownership_reference": {"owner": "holon.materialization-state/v1",
                                         "path": ".holon/materialization-state.v1.json",
                                         "present": load_state(root) is not None},
                 "apply_authorized": False}
        entry["candidate_handoff"] = candidate_handoff(intent, resolved, semantics_sha256, catalog,
                                                       artifact_records, bindings, choices, gates)
        entries[name] = entry
        all_diagnostics.extend(diagnostic(code, index) for code in sorted(set(gates)))
    for name in names:
        entry = entries[name]
        if any(entries[dependency.casefold()]["status"] == "blocked" for dependency in entry["depends_on"]):
            entry["status"] = "blocked"
            entry["diagnostics"].append("ORG-DEPENDENCY-BLOCKED")
            entry["candidate_handoff"]["release_gate"]["status"] = "blocked"
            entry["candidate_handoff"]["release_gate"]["diagnostics"].append("ORG-DEPENDENCY-BLOCKED")
            all_diagnostics.append(diagnostic("ORG-DEPENDENCY-BLOCKED"))
    payload = {"schema_version": PLAN_SCHEMA, "profile": binding(profile), "distribution": binding(distribution),
               "assessment_as_of": as_of,
               "state_sha256": sha(canonical_bytes(state)),
               "intents_sha256": sha(canonical_bytes(intents)), "mode": intents["mode"],
               "visibility": intents["visibility"], "owner_validation": owner, "owner_pin": owner_pin,
               "readiness": owner["readiness"], "qualification": "native-source-preview",
               "native_engine": {"interface": "holon.materialization-plan/v1", "source_version": "1.0.0",
                                 "authority": "source-local-preview"},
               "repositories": [entries[name] for name in names], "diagnostics": all_diagnostics,
               "status": "blocked" if any(item["status"] == "blocked" for item in entries.values()) else "preview",
               "adoption_authorized": False, "apply_authorized": False, "publication_authorized": False,
               "provider_writes_authorized": False, "native_conformance": "not-verified"}
    return {**payload, "plan_id": sha(canonical_bytes(payload))}


def write_plan(path: Path, plan, *, protected_roots):
    path = validate_path_components(path, kind="file")
    require(not path.exists(), "ORG-OUTPUT-EXISTS")
    for root in protected_roots:
        root = validate_path_components(root, kind="directory")
        require(path != root and root not in path.parents, "ORG-OUTPUT-IN-TARGET")
    path.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_NOFOLLOW", 0), 0o600)
    with os.fdopen(fd, "wb") as stream:
        stream.write((json.dumps(plan, sort_keys=True, indent=2, ensure_ascii=False) + "\n").encode())


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["plan"])
    for name in ["profile", "distribution", "state", "intents", "runtime", "context", "hygiene-source", "output"]:
        parser.add_argument("--" + name, required=True, type=Path)
    parser.add_argument("--as-of", required=True)
    parser.add_argument("--public-output", action="store_true")
    args = parser.parse_args(argv)
    try:
        profile, distribution, state, intents, runtime = [load(getattr(args, name))
            for name in ["profile", "distribution", "state", "intents", "runtime"]]
        plan = build_organization_plan(profile, distribution, state, intents, runtime, context=args.context,
                                      hygiene_source=args.hygiene_source, as_of=args.as_of,
                                      public_output=args.public_output)
        write_plan(args.output, plan, protected_roots=[args.context, args.hygiene_source, ROOT,
            *(Path(item["root"]) for item in runtime["repositories"])])
        print(json.dumps({"schema_version": "holon.organization-plan-result/v1alpha1", "status": plan["status"],
                          "plan_id": plan["plan_id"], "repositories": len(plan["repositories"]),
                          "diagnostics": plan["diagnostics"], "apply_authorized": False}, sort_keys=True))
        return 0
    except (OrganizationPlanError, MaterializationError, OSError, ValueError, KeyError, TypeError) as error:
        code = str(error) if isinstance(error, OrganizationPlanError) else "ORG-INPUT"
        print(json.dumps({"schema_version": "holon.organization-plan-result/v1alpha1", "status": "rejected",
                          "diagnostics": [diagnostic(code)], "apply_authorized": False}, sort_keys=True))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
