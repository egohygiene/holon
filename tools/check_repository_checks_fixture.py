#!/usr/bin/env python3
"""Exercise both rendered review commands inside a disposable Git consumer."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

from check_react_vite_fixture import write_aether_fixture, write_json
from holon_contract import load_json, resolve_manifest
from materialization import (
    MaterializationError, build_plan, render_plan, rollback_target, verify_target,
)
from materialization.common import read_regular_file, sha256_bytes, validate_path_components

ROOT = Path(__file__).resolve().parents[1]
PROFILE = "repository-checks"
SCRIPT = ".config/holon/repository-checks/review.cjs"


class CheckFailed(RuntimeError):
    """Only fixed check labels may reach diagnostics."""


def expect(condition, label):
    if not condition:
        raise CheckFailed(label)


def snapshot(root, *, recovery=True):
    """Compare file bytes, including index, rules, authored files and managed state."""
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in root.rglob("*")
            if p.is_file() and (recovery or not p.is_relative_to(root / ".holon/backups"))}


def exercise(work, hygiene):
    target, aether = work / "consumer", work / "aether"
    target.mkdir()
    write_aether_fixture(aether)
    catalog = load_json(ROOT / "catalog/foundation.json")
    outputs = set(catalog["capabilities"][PROFILE]["outputs"])

    def plan(enabled):
        manifest = load_json(ROOT / "examples/developer-profiles.manifest.json")
        manifest["capabilities"]["include"] = [PROFILE] if enabled else []
        resolved, errors = resolve_manifest(catalog, manifest)
        expect(resolved is not None and not errors, "manifest")
        return build_plan(resolved, target, aether_source=aether)[0]

    # Never inherit Git index/worktree overrides, user configuration or NODE_OPTIONS.
    env = {k: os.environ[k] for k in ("PATH", "SYSTEMROOT", "TEMP", "TMP") if k in os.environ}
    env.update(HOME=str(work), USERPROFILE=str(work), XDG_CONFIG_HOME=str(work),
               GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull)

    def run(*command, status=0):
        result = subprocess.run(command, cwd=target, env=env, capture_output=True,
                                stdin=subprocess.DEVNULL, timeout=30)
        step = command[1] if command[0] == "git" else command[2]
        expect(result.returncode == status, f"{step} exit status")
        if status:
            expect(not result.stdout and result.stderr.strip() ==
                   b"Cannot complete review. Check arguments, policy digest and checkout root.",
                   "refusal privacy")
        elif command[0] == "node":
            expect(not result.stderr, "unexpected diagnostic")
        return result.stdout

    run("git", "init", "-q", "--template=")
    (target / "tracked.txt").write_bytes(b"already staged\n")
    run("git", "add", "--", "tracked.txt")
    (target / ".git/info").mkdir(exist_ok=True)
    (target / ".git/info/exclude").write_bytes(b"private-*\n")
    (target / "private-note").write_bytes(b"local\n")
    (target / "src").mkdir()
    (target / "src/.gitignore").write_bytes(b"*.ts\n")
    (target / "src/local.ts").write_bytes(b"fixture\n")
    (target / ".gitignore").write_bytes(b".env*\n!.env.example\nnode_modules/\ntracked.txt\n")
    (target / ".env.example").write_bytes(b"PORT=8000\n")
    (target / "README.md").write_bytes(b"Authored work\n")
    section = {"type": "feat", "section": "Features", "hidden": False}
    write_json(target / "local.json", {"releaseTitle": "Example", "types": [
        dict(section, emoji="✨", semver="minor")]})
    write_json(target / "release-please-config.json", {
        "pull-request-title-pattern": "Example", "changelog-sections": [section]})

    original = snapshot(target)
    first = plan(True)
    expect(first == plan(True) and snapshot(target) == original, "dry run")
    render_plan(first, target, aether_source=aether)
    expect(not verify_target(target), "initial verification")
    installed = snapshot(target)
    expect(all(installed.get(k) == v for k, v in original.items()), "preserve consumer")
    expect(set(plan(True)["summary"]) == {"noop"}, "repeat plan")

    # Copy only the exact policy input to the fixture. The rendered CLI checks it again.
    pin = load_json(target / Path(SCRIPT).with_name("contract.json"))["history"]
    source = validate_path_components(hygiene / "catalog/change-history-policy.json", kind="file")
    expect(source.stat().st_size <= 1024 * 1024, "policy size")
    data = read_regular_file(source)
    expect(sha256_bytes(data) == pin["sha256"], "policy digest")
    policy = work / "policy.json"
    policy.write_bytes(data)
    history = ("node", SCRIPT, "history", str(policy), "local.json", "release-please-config.json")
    expect(json.loads(run(*history)) == {
        "mode": "observe", "shared": 1, "localOnly": 0,
        "upstreamOnly": len(json.loads(data)["types"]) - 1,
        "emojiDifferences": 0, "releaseHintDifferences": 0,
        "titleMatches": True, "sectionsMatch": True,
    }, "history")
    policy.write_bytes(data + b" ")
    run(*history, status=2)
    expect(json.loads(run("node", SCRIPT, "ignores")) == {
        "mode": "observe", "ignoredUntracked": 2, "trackedMatching": 1,
        "unexpectedlyHidden": ["src/holon-probe.ts"], "unexpectedlyVisible": [],
    }, "ignores")
    expect(snapshot(target) == installed, "read-only commands")

    # A local edit must block removal before any backup, state or output changes.
    script = target / SCRIPT
    script.write_bytes(installed[SCRIPT] + b"// local edit\n")
    edited = snapshot(target)
    blocked = plan(False)
    expect(blocked["summary"].get("conflict") == 1, "edit conflict")
    try:
        render_plan(blocked, target, aether_source=aether)
    except MaterializationError:
        expect(snapshot(target) == edited, "edit preservation")
    else:
        raise CheckFailed("edited file removal accepted")
    script.write_bytes(installed[SCRIPT])

    removal = plan(False)
    deleted = {op["path"] for op in removal["operations"] if op["action"] == "delete"}
    expect(deleted == outputs, "removal scope")
    render_plan(removal, target, aether_source=aether)
    expect(not verify_target(target) and all(not (target / path).exists() for path in outputs),
           "removal verification")
    removed = snapshot(target)
    expect(all(removed.get(k) == v for k, v in original.items()), "preserve on removal")
    rollback_target(target)
    restored = snapshot(target, recovery=False)
    expect(restored == {k: v for k, v in installed.items() if not k.startswith(".holon/backups/")}
           and not verify_target(target), "restore profile")
    rollback_target(target)
    expect(snapshot(target, recovery=False) == original, "restore original")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hygiene-source", type=Path, required=True)
    args = parser.parse_args()
    try:
        with tempfile.TemporaryDirectory(prefix="holon-review-") as directory:
            exercise(Path(directory).resolve(), args.hygiene_source)
    except CheckFailed as error:
        print(f"Repository review fixture failed at {error}.", file=sys.stderr)
        return 1
    except (MaterializationError, OSError, ValueError, subprocess.TimeoutExpired):
        print("Check tool availability, source inputs and fixture boundaries.", file=sys.stderr)
        return 1
    print("Rendered history and ignore reviews, edit refusal, removal and rollback passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
