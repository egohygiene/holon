"""Orientation-only projection over Holon's existing generic lifecycle.

Resolve the complete foundation unchanged, retain omitted requirements as
unqualified, and reuse the same state, exact-plan, conflict and recovery engine.
"""

from __future__ import annotations

import copy
from pathlib import Path
import tempfile

from holon_contract import load_json, resolve_manifest
from repository_card import PROFILE_PATH, digest, render_bundle, validate_source

from .common import (
    MaterializationError, canonical_bytes, load_state, pretty_json_bytes,
    read_regular_file, validate_target_root,
)
from .engine import build_plan, render_plan, rollback_target, verify_target

SCOPE = "holon.repository-card-projection/v1"


def _project(manifest: dict, source: dict, *, project: Path) -> dict:
    resolved, errors = resolve_manifest(load_json(project / "catalog/foundation.json"), manifest)
    if errors or resolved is None:
        raise MaterializationError("foundation intent is invalid: " + "; ".join(errors))
    if resolved["repository"] != source["repository"]["id"]:
        raise MaterializationError("orientation source and foundation select different repositories")
    scoped = copy.deepcopy(resolved)
    scoped["capabilities"] = []
    scoped["repository_card_projection"] = {
        "schema_version": SCOPE,
        "qualification": "orientation-only",
        "foundation_qualification": "unqualified",
        "foundation_manifest": copy.deepcopy(manifest),
        "foundation_resolved_sha256": digest(canonical_bytes(resolved)),
        "profile_sha256": digest(read_regular_file(PROFILE_PATH)),
        "source": copy.deepcopy(source),
        "source_sha256": digest(pretty_json_bytes(source)),
        "unqualified_capabilities": resolved["capabilities"],
    }
    return scoped


def _scope(resolved: dict, *, project: Path) -> None:
    if not isinstance(resolved, dict):
        raise MaterializationError("orientation projection must be an object")
    scope = resolved.get("repository_card_projection")
    if not isinstance(scope, dict) or scope.get("schema_version") != SCOPE:
        raise MaterializationError("target is not an explicit orientation-only projection")
    try:
        expected = _project(scope["foundation_manifest"], scope["source"], project=project)
    except (KeyError, TypeError, ValueError) as error:
        raise MaterializationError("orientation projection metadata is malformed") from error
    if resolved != expected:
        raise MaterializationError("orientation scope differs from its exact foundation, source or profile")


def _target_scope(target: Path, *, project: Path) -> None:
    state = load_state(validate_target_root(target))
    if state is not None:
        _scope(state["resolved_manifest"], project=project)


def _validate(source: dict, target: Path, *, now: str, expected_revision: str) -> None:
    diagnostics = validate_source(source, target, now=now, expected_revision=expected_revision)
    if any(item["severity"] == "error" for item in diagnostics):
        raise MaterializationError("orientation source is blocked; run the read-only card verifier for precise diagnostics")


def _pack(source: dict, directory: Path) -> None:
    for name, data in render_bundle(source).items():
        (directory / name).write_bytes(data)


def build_card_plan(manifest: dict, source: dict, target: Path, *, project: Path,
                    now: str, expected_revision: str) -> dict:
    _target_scope(target, project=project)
    _validate(source, target, now=now, expected_revision=expected_revision)
    resolved = _project(manifest, source, project=project)
    with tempfile.TemporaryDirectory(prefix="holon-card-pack-") as temporary:
        pack = Path(temporary)
        _pack(source, pack)
        plan, _ = build_plan(resolved, target, render_source=pack)
    # The projection cannot silently suppress one of its two selected outputs
    # using a generic preserve boundary.
    if any(operation["path"] in {"ORIENTATION.md", "repository-card.v1.json"}
           and operation["action"] == "preserve" for operation in plan["operations"]):
        raise MaterializationError("selected card outputs collide with repository preserve boundaries")
    return plan


def apply_card_plan(plan: dict, manifest: dict, source: dict, target: Path, *, project: Path,
                    now: str, expected_revision: str, reviewed_plan_id: str) -> dict:
    if reviewed_plan_id != plan.get("plan_id"):
        raise MaterializationError("reviewed orientation plan identifier does not match")
    expected = build_card_plan(manifest, source, target, project=project,
                               now=now, expected_revision=expected_revision)
    if expected != plan:
        raise MaterializationError("orientation plan changed; preview and review again")
    # A no-op must preserve the exact current recovery state; do not allocate a
    # redundant generic render attempt and replace the useful rollback point.
    if set(plan["summary"]) == {"noop"}:
        state = load_state(validate_target_root(target))
        assert state is not None
        return state
    with tempfile.TemporaryDirectory(prefix="holon-card-pack-") as temporary:
        pack = Path(temporary)
        _pack(source, pack)
        return render_plan(plan, target, render_source=pack)


def verify_card_target(target: Path, *, project: Path) -> list[str]:
    state = load_state(validate_target_root(target))
    if state is None:
        raise MaterializationError("orientation target has no materialization state")
    _scope(state["resolved_manifest"], project=project)
    return verify_target(target)


def rollback_card_target(target: Path, *, project: Path, expected_state_sha256: str) -> None:
    from .common import STATE_RELATIVE_PATH
    _target_scope(target, project=project)
    state_bytes = read_regular_file(validate_target_root(target) / STATE_RELATIVE_PATH)
    if digest(state_bytes) != expected_state_sha256:
        raise MaterializationError("orientation ownership state differs from the reviewed rollback state")
    if verify_target(target):
        raise MaterializationError("orientation owned files have drifted; preserve edits and reconcile before rollback")
    # Canonical inputs may have changed since creation; recovery restores only
    # owned projections/state and deliberately does not require old fact digests
    # to match now. Generic recovery still checks every generated preimage.
    rollback_target(target)
