"""Exercise the opt-in workspace, compare local builds and inspect the pinned Turbo topology."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import tempfile
import time

from check_launchkit_fixtures import materialize
from check_react_vite_fixture import write_aether_fixture
from holon_contract import load_json
from materialization import rollback_target, verify_target
from materialization.common import sha256_file, tree_digest
from react_vite_workspace import ROOT, WORKSPACE, workspace_plan

TURBO_SOURCE = "89fc70440f9c3cf32d37a6da83c7a2b969efa97d"
CURRENT_SOURCE = "c7b06f5c0b4e9b7f44cdc296312a667f2cd67dea"
APPS = ("apps/site", "apps/preview")
NX = ["pnpm", "exec", "nx"]
INSTALL = ["pnpm", "install", "--frozen-lockfile", "--ignore-scripts"]


def run(cwd, *args):
    result = subprocess.run(args, cwd=cwd, text=True, capture_output=True, timeout=180)
    if result.returncode:
        raise RuntimeError(f"{args} failed\n{result.stdout[-2500:]}\n{result.stderr[-1500:]}")
    return result.stdout.strip()


def commit(target):
    run(target, "git", "add", ".")
    run(target, "git", "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
        "commit", "-qm", "Local fixture")
    return run(target, "git", "rev-parse", "HEAD")


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def elapsed(target, row, name, *command):
    print(name, flush=True)
    start = time.monotonic()
    output = run(target, *command)
    row[name] = {"argv": [Path(command[0]).name, *command[1:]], "ms": round((time.monotonic() - start) * 1000)}
    return output


def website(source, directory, turbo, row, revision=TURBO_SOURCE):
    """Derive a Turbo planning control from exact tracked package metadata. No site scripts run."""
    directory.mkdir()
    names = run(source, "git", "ls-tree", "-r", "--name-only", revision, "--",
                "apps", "packages").splitlines()
    manifests = [name for name in names if name.endswith("/package.json") and name.count("/") == 2]
    for path in ["package.json", "pnpm-workspace.yaml", "pnpm-lock.yaml", "turbo.json", *manifests]:
        file = directory / path
        file.parent.mkdir(parents=True, exist_ok=True)
        data = subprocess.check_output(["git", "show", f"{revision}:{path}"], cwd=source)
        file.write_bytes(data)
    row["source"] = revision
    row["config_sha256"] = sha256_file(directory / "turbo.json")
    for phase in ("cold", "repeat"):
        plan = json.loads(elapsed(directory, row, phase, turbo, "run", "build", "--dry=json"))
        require(plan["turboVersion"] == "2.10.8", "use Turbo 2.10.8")
        require(len(plan["tasks"]) == len(manifests), "unexpected site graph")
    row["tasks"] = len(plan["tasks"])
    row["edges"] = sum(len(task["dependencies"]) for task in plan["tasks"])
    return directory / "turbo.json"


def outputs(root):
    return [tree_digest(root / app / "dist") for app in APPS]


def builds(root, metrics, turbo, config):
    baseline = None
    for name, command in [
        ("pnpm", ["pnpm", "--parallel", "--filter", "./apps/*", "run", "build"]),
        ("nx", [*NX, "run-many", "-t", "build", "--output-style=static"]),
        ("turbo", [turbo, "run", "build", "--cache=local:rw"]),
    ]:
        if name == "turbo":
            shutil.copyfile(config, root / "turbo.json")
        for phase in ("cold", "repeat"):
            for app in APPS:
                shutil.rmtree(root / app / "dist", ignore_errors=True)
            out = elapsed(root, metrics, f"{name}_{phase}", *command)
            if phase == "repeat" and name == "nx":
                require("2/2 hit" in out, "Nx did not restore both builds")
            if phase == "repeat" and name == "turbo":
                require("2 cached" in out, "Turbo did not restore both builds")
            baseline = baseline or outputs(root)
            require(outputs(root) == baseline, f"output differs in {name}_{phase}")
    (root / "turbo.json").unlink()
    metrics["dist_sha256"] = baseline


def affected(root, metrics, site_name, base):
    for label, source, names in [
        ("app", "apps/preview/src/app.tsx", ["@holon/preview"]),
        ("shared", "packages/tokens/theme.css", [site_name, "@holon/preview", "@holon/tokens"]),
    ]:
        path = root / source
        original = path.read_bytes()
        if label == "app":
            path.write_bytes(original + b"// local edit\n")
        else:
            path.write_bytes(original.replace(b"#4058b8", b"#4962ab"))
        head = commit(root)
        args = ["--base=" + base, "--head=" + head]
        selected = json.loads(run(root, *NX, "show", "projects", "--affected", "--json", *args))
        require(sorted(selected) == sorted(names), f"wrong graph for {label}: {selected}")
        metrics[label + "_affected"] = sorted(selected)
        if label == "app":
            out = elapsed(root, metrics, "affected_check", "pnpm", "affected", base, head)
            # Avoid storing host-specific commit identifiers in the receipt.
            metrics["affected_check"]["argv"][-2:] = ["BASE", "HEAD"]
            require("@holon/preview" in out and site_name not in out, "unexpected affected selection")
        else:
            before = outputs(root)
            elapsed(root, metrics, "shared_build", *NX, "affected", "-t", "build", *args)
            metrics["shared_build"]["argv"][-2:] = ["--base=BASE", "--head=HEAD"]
            require(all(a != b for a, b in zip(before, outputs(root))), "stale shared build cache")
        path.write_bytes(original)
        base = commit(root)


def trial(staging, source, turbo):
    result = {"platform": [platform.system(), platform.machine()],
              "node": run(staging, "node", "--version"), "pnpm": run(staging, "pnpm", "--version"),
              "turbo_control": {}, "single_launchkit": {}, "workspace": {}}
    config = website(source, staging / "topology", turbo, result["turbo_control"])
    result["current_control"] = {}
    updated = website(source, staging / "current-topology", turbo, result["current_control"], CURRENT_SOURCE)
    require(load_json(config)["tasks"]["build"] == load_json(updated)["tasks"]["build"],
            "website build pipeline changed")
    example = Path("examples/launchkit-mantle.manifest.json")
    solo = staging / "single"
    write_aether_fixture(staging / "aether")
    materialize(ROOT, example, solo, staging / "aether")
    for name, command in [("install", INSTALL), ("cold", ["pnpm", "build"]), ("repeat", ["pnpm", "build"])]:
        elapsed(solo, result["single_launchkit"], name, *command)
    root = staging / "workspace"
    manifest = load_json(ROOT / example)
    manifest["parameters"]["workspace_preview"] = load_json(
        ROOT / "examples/react-vite-workspace.manifest.json")["parameters"]["workspace_preview"]
    plan = workspace_plan(manifest, root)
    workspace_plan(manifest, root, approved=plan["plan_id"])
    run(root, "git", "init", "-q", "-b", "main")
    base = commit(root)
    metrics = result["workspace"]
    metrics["lock_bytes"] = (root / "pnpm-lock.yaml").stat().st_size
    metrics["single_lock_bytes"] = (solo / "pnpm-lock.yaml").stat().st_size
    metrics["nx_config_bytes"] = (WORKSPACE / "nx.json").stat().st_size
    elapsed(root, metrics, "install", *INSTALL)
    builds(root, metrics, turbo, config)
    elapsed(root, metrics, "check", "pnpm", "check")
    run(root, "pnpm", "graph")
    graph = load_json(root / "graph.json")["graph"]["dependencies"]
    metrics["dependencies"] = {key: sorted(e["target"] for e in graph[key]) for key in sorted(graph)}
    require(run(root, "git", "status", "--porcelain") == "", "generated commands dirtied sources")
    affected(root, metrics, manifest["parameters"]["package_name"], base)
    require(not verify_target(root), "ownership drift after local builds")
    require(set(workspace_plan(manifest, root)["summary"]) == {"noop"}, "regeneration drift")
    rollback_target(root)
    require(not (root / "nx.json").exists(), "workspace did not roll back")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--website", type=Path, required=True)
    parser.add_argument("--turbo", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    os.environ.update(CI="true", NX_NO_CLOUD="true", NX_DAEMON="false", NX_TUI="false",
                      NX_ISOLATE_PLUGINS="true", TURBO_TELEMETRY_DISABLED="1", GIT_CONFIG_GLOBAL=os.devnull)
    with tempfile.TemporaryDirectory(prefix="holon-workspace-") as staging:
        report = trial(Path(staging), args.website.resolve(), str(args.turbo.absolute()))
    with args.output.open("x") as stream:
        json.dump(report, stream, indent=2)
        stream.write("\n")


if __name__ == "__main__":
    main()
