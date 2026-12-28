"""Compose a bounded two-app pnpm workspace using Holon's existing ownership engine."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import shutil
import sys
import tempfile

from holon_contract import load_json, resolve_manifest
import launchkit_blueprint as launch
from materialization import MaterializationError, build_plan, render_plan, rollback_target, verify_target
from materialization.common import (
    TEMPLATE_TOKEN_RE, canonical_bytes, load_state, pretty_json_bytes, read_regular_file,
    render_source_bytes, sha256_bytes, tree_digest, validate_path_components, validate_target_root,
)
from react_vite_blueprint import EXPECTED_PARAMETERS, load_strict_json, validate_parameters

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "blueprints/react-vite/files"
OVERLAY = ROOT / "blueprints/launchkit/files"
WORKSPACE = ROOT / "blueprints/react-vite-workspace/files"
PROFILE = "holon.react-vite-workspace/v1"
SHARED = "src/styles/identity-fallback.css"


def projection(manifest: dict) -> dict:
    """Select the dedicated workspace scope without qualifying unrelated foundation capabilities."""
    result, errors = resolve_manifest(load_json(ROOT / "catalog/foundation.json"), manifest)
    if errors or result is None:
        raise MaterializationError("invalid foundation inputs: " + ", ".join(errors))
    selected = {"site-react-vite", "landing-launchkit"} & set(result["capabilities"])
    if "site-react-vite" not in selected:
        raise MaterializationError("workspace requires site-react-vite")
    params = dict(result["parameters"])
    preview = params.pop("workspace_preview", None)
    errors = validate_parameters(preview)
    if "landing-launchkit" in selected:
        if set(params) != launch.EXPECTED_PARAMETERS:
            raise MaterializationError("expected complete LaunchKit site parameters")
        errors += launch.validate_content(params["launchkit_content"], "launchkit_content")
        for name in ("identity_favicon_url", "identity_social_image_url"):
            errors += launch.validate_link(params[name], name)
        errors += validate_parameters({k: params[k] for k in EXPECTED_PARAMETERS})
    else:
        errors += validate_parameters(params)
    if errors:
        raise MaterializationError("invalid workspace applications: " + ", ".join(errors))
    if len({params["package_name"], preview["package_name"], "@holon/tokens", "@holon/web-workspace"}) != 4:
        raise MaterializationError("workspace packages need distinct names")
    if any(app["identity_stylesheet"] != "./identity-fallback.css" for app in (params, preview)):
        raise MaterializationError("this pilot shares the canonical identity-fallback.css only")
    return {
        **result, "capabilities": sorted(selected),
        "workspace_projection": {
            "schema_version": PROFILE, "foundation_qualification": "unqualified",
            "foundation_manifest": manifest,
            "foundation_resolved_sha256": sha256_bytes(canonical_bytes(result)),
            "unqualified_capabilities": sorted(set(result["capabilities"]) - selected),
        },
    }


def compose(scoped: dict, output: Path) -> None:
    """Lift the existing templates into workspace packages. Never execute a consumer script here."""
    validate_path_components(WORKSPACE, kind="directory")
    tree_digest(WORKSPACE)
    shutil.copytree(WORKSPACE, output)
    shared = output / "packages/tokens/theme.css"
    shared.write_bytes(read_regular_file(BASE / SHARED))
    for name in ("site", "preview"):
        app = output / "apps" / name
        sources = [BASE]
        parameters = scoped["parameters"]
        if name == "preview":
            parameters = parameters["workspace_preview"]
        elif "landing-launchkit" in scoped["capabilities"]:
            sources.append(OVERLAY)
        for root in sources:
            validate_path_components(root, kind="directory")
            tree_digest(root)
            for path in sorted(root.rglob("*")):
                relative = path.relative_to(root).as_posix()
                if path.is_dir() or relative in {".node-version", ".npmrc", ".gitignore", "pnpm-lock.yaml", SHARED}:
                    continue
                dest = app / relative
                dest.parent.mkdir(exist_ok=True, parents=True)
                data = render_source_bytes(read_regular_file(path), {**scoped, "parameters": parameters}, relative)
                # Reject a second interpolation by the generic render-source adapter.
                if TEMPLATE_TOKEN_RE.search(data.decode("utf-8", errors="ignore")):
                    raise MaterializationError("workspace inputs cannot contain template tokens")
                if relative == "package.json":
                    package = json.loads(data)
                    package.pop("packageManager")
                    package["dependencies"]["@holon/tokens"] = "workspace:*"
                    data = (json.dumps(package, indent=2) + "\n").encode()
                elif relative == "src/styles/identity.css":
                    data = b'@import "@holon/tokens/theme.css" layer(identity);\n'
                dest.write_bytes(data)


def check_scope(target: Path) -> None:
    state = load_state(validate_target_root(target))
    if state is None:
        return
    existing = state["resolved_manifest"]
    if not isinstance(existing, dict):
        raise MaterializationError("invalid workspace state")
    scope = existing.get("workspace_projection")
    if (not isinstance(scope, dict) or scope.get("schema_version") != PROFILE
            or existing != projection(scope.get("foundation_manifest", {}))):
        raise MaterializationError("refusing to replace a different materialization scope")


def workspace_plan(manifest: dict, target: Path, *, approved: str | None = None) -> dict:
    """Preview or re-create the exact approved plan before applying it."""
    check_scope(target)
    resolved = projection(manifest)
    with tempfile.TemporaryDirectory(prefix="holon-nx-") as name:
        pack = Path(name) / "workspace"
        compose(resolved, pack)
        plan, _ = build_plan(resolved, target, render_source=pack)
        if plan["summary"].get("preserve"):
            raise MaterializationError("workspace output collides with a preserve boundary")
        if approved is not None:
            if approved != plan["plan_id"]:
                raise MaterializationError("workspace inputs or target changed. Review a new plan.")
            if set(plan["summary"]) != {"noop"}:
                render_plan(plan, target, render_source=pack)
        return plan


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    tasks = parser.add_subparsers(dest="action", required=True)
    for action in ("plan", "apply", "verify", "rollback"):
        task = tasks.add_parser(action)
        task.add_argument("--target", type=Path, required=True)
        if action in {"plan", "apply"}:
            task.add_argument("--manifest", type=Path, required=True)
            task.add_argument("--plan", type=Path, required=True)
        if action == "apply":
            task.add_argument("--reviewed-plan-id", required=True)
    args = parser.parse_args()
    try:
        target = validate_target_root(args.target)
        if args.action in {"verify", "rollback"}:
            check_scope(target)
            if args.action == "rollback":
                rollback_target(target)
            elif errors := verify_target(target):
                raise MaterializationError(", ".join(errors))
        else:
            path = validate_path_components(args.plan, kind="file")
            if path.resolve().is_relative_to(target) or any(p.casefold() == ".git" for p in path.parts):
                raise MaterializationError("use an external plan path outside Git metadata")
            manifest = load_strict_json(args.manifest)
            if args.action == "plan":
                plan = workspace_plan(manifest, target)
                with path.open("xb") as stream:
                    stream.write(pretty_json_bytes(plan))
            else:
                plan = load_strict_json(path)
                if plan != workspace_plan(manifest, target):
                    raise MaterializationError("plan changed. Generate and review a fresh plan.")
                workspace_plan(manifest, target, approved=args.reviewed_plan_id)
            print(json.dumps({"plan_id": plan["plan_id"], "summary": plan["summary"]}))
        return 0
    except (OSError, ValueError, MaterializationError) as exc:
        print(f"workspace refused: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
