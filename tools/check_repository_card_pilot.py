#!/usr/bin/env python3
"""Run the frozen, offline orientation-only Holon repository-card pilot.

This qualification runner executes fixed public baseline commands. The bootstrap
verifier itself executes no commands; card-provided argv is never executed here.
"""

from __future__ import annotations

import argparse
import copy
from datetime import datetime, timezone
import hashlib
import io
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys
import tarfile
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
BASELINE = "569262f64373e73a4caca766a244e0922d95fc0c"
PILOT_INPUT = ROOT / "tests/fixtures/repository-card/frozen-2026-12-06.json"
METHOD = ROOT / "docs/evidence/2026-12-06-repository-card-pilot-method.md"
BEFORE_INPUTS = (
    "README.md", "ARCHITECTURE.md", "requirements-test.txt",
    ".github/workflows/validate.yml", "docs/materialization-engine.md",
)
MAINTENANCE_SENTINEL = b"\n<!-- repository-card pilot: authored maintenance sentinel -->\n"


def sha(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


def require(condition: bool, message: str) -> None:
    if not condition:
        raise RuntimeError(message)


def authored_snapshot(repository: Path) -> dict[str, str]:
    """Ignore only generated state/output and bytecode from the fixed task."""
    excluded = {"ORIENTATION.md", "repository-card.v1.json"}
    return {
        path.relative_to(repository).as_posix(): sha(path.read_bytes())
        for path in sorted(repository.rglob("*"))
        if path.is_file()
        and path.relative_to(repository).parts[0] != ".holon"
        and "__pycache__" not in path.parts
        and path.relative_to(repository).as_posix() not in excluded
    }


def tree_snapshot(repository: Path) -> dict[str, tuple[str, str | None]]:
    return {path.relative_to(repository).as_posix():
            ("file", sha(path.read_bytes())) if path.is_file() else ("directory", None)
            for path in sorted(repository.rglob("*"))}


def extract_baseline(repository: Path) -> None:
    archive = subprocess.run(
        ["git", "-C", str(ROOT), "archive", "--format=tar", BASELINE],
        check=True, capture_output=True,
    ).stdout
    repository.mkdir()
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:") as handle:
        members = []
        for member in handle.getmembers():
            parts = Path(member.name).parts
            require(not Path(member.name).is_absolute() and ".." not in parts,
                    "unsafe baseline archive path")
            require(member.isdir() or member.isfile(), "baseline contains an unsupported link or special file")
            if parts and parts[0] != ".holon":
                members.append(member)
        handle.extractall(repository, members=members, filter="data")


def command_result(argv: list[str], cwd: Path, environment: dict[str, str]) -> dict:
    start = time.perf_counter()
    result = subprocess.run(argv, cwd=cwd, env=environment, capture_output=True, timeout=180)
    stdout, stderr = result.stdout, result.stderr
    text = (stdout + stderr).decode("utf-8", errors="replace")
    count = re.search(r"Ran (\d+) tests?", text)
    skipped = re.search(r"skipped=(\d+)", text)
    return {
        # Paths to disposable environments are deliberately excluded.
        "argv": ["<isolated-python>" if index == 0 else item for index, item in enumerate(argv)],
        "elapsed_seconds": round(time.perf_counter() - start, 6),
        "exit_code": result.returncode,
        "stdout_sha256": sha(stdout), "stderr_sha256": sha(stderr),
        "tests_run": int(count[1]) if count else None,
        "tests_skipped": int(skipped[1]) if skipped else 0,
        "failed_output_tail": text[-2000:] if result.returncode else None,
    }


def read_context(paths: list[Path]) -> tuple[list[bytes], float]:
    start = time.perf_counter()
    values = [path.read_bytes() for path in paths]
    return values, time.perf_counter() - start


def declared_command(source: dict, role: str) -> str:
    command = next((item for item in source["commands"]
                    if item["role"] == role and item["state"] == "known"), None)
    # Known-state vocabulary may be "supported" in a subsequent v1 profile.
    if command is None:
        command = next((item for item in source["commands"]
                        if item["role"] == role and item.get("argv")), None)
    require(command is not None, f"pilot requires one declared {role} command")
    return command.get("declaration") or " ".join(command["argv"])


def evaluate_context(repository: Path, source: dict, after: bool) -> dict:
    paths = [repository / path for path in (
        ("ORIENTATION.md", "repository-card.v1.json") if after else BEFORE_INPUTS
    )]
    values, elapsed = read_context(paths)
    combined = b"\n".join(values).decode("utf-8")
    projected = json.loads(values[1])["source"] if after else None
    if after:
        require(projected == source, "machine card differs from the canonical shared input")
    initial_paths = [path.relative_to(repository).as_posix() for path in paths]
    # A document already opened by the baseline arm is located even when its
    # prose does not repeat its own filename. The compact arm follows the
    # canonical materialization link rather than requiring a copied boundary.
    boundary_path = "docs/materialization-engine.md"
    followed = []
    boundary_text = ""
    if boundary_path in initial_paths:
        boundary_text = values[initial_paths.index(boundary_path)].decode("utf-8")
    elif boundary_path in combined:
        resolution_start = time.perf_counter()
        boundary_data = (repository / boundary_path).read_bytes()
        boundary_text = boundary_data.decode("utf-8")
        elapsed += time.perf_counter() - resolution_start
        followed.append({"path": boundary_path, "utf8_bytes": len(boundary_data),
                         "sha256": sha(boundary_data)})
    # These are fixed, mechanically answerable context items, not comprehension.
    answers = {
        "declared-dependency-setup": (bool(declared_command(projected, "setup")) if after
                                      else declared_command(source, "setup") in combined),
        "declared-full-python-test": (bool(declared_command(projected, "test")) if after
                                      else declared_command(source, "test") in combined),
        "canonical-architecture": ("ARCHITECTURE.md" in initial_paths
                                   or "ARCHITECTURE.md" in combined),
        "conflict-boundary": "conflict" in boundary_text.lower(),
        "documented-limitations": ("limitations" in combined.lower()
                                  or "unsupported" in combined.lower()),
    }
    referenced = {
        item["path"]: (repository / item["path"]).stat().st_size
        for item in source["references"] if "path" in item
    }
    initial_bytes = sum(map(len, values))
    return {
        "participant": "bounded-deterministic-task-runner",
        "initial_paths": initial_paths,
        "discovery_read_seconds": round(elapsed, 6),
        "context_items": answers,
        "unanswered_context_item_ids": [key for key, value in answers.items() if not value],
        "human_questions": None,
        "human_questions_status": "not-observed-no-human-participant",
        "initial_utf8_bytes": initial_bytes,
        "initial_context_estimate": math.ceil(initial_bytes / 4),
        "context_estimate_method": "ceil(UTF-8 bytes / 4); not tokenizer output",
        "followed_canonical_references": followed,
        "followed_canonical_reference_utf8_bytes": sum(item["utf8_bytes"] for item in followed),
        "total_task_context_utf8_bytes": initial_bytes + sum(item["utf8_bytes"] for item in followed),
        "available_canonical_reference_bytes": sum(referenced.values()),
        "available_canonical_reference_paths": sorted(referenced),
    }


def run_task(repository: Path, environment_directory: Path) -> dict:
    environment = dict(os.environ)
    environment["PYTHONDONTWRITEBYTECODE"] = "1"
    setup = command_result(
        [sys.executable, "-m", "venv", "--without-pip", str(environment_directory)],
        repository, environment,
    )
    setup["argv"][-1] = "<isolated-environment>"
    require(setup["exit_code"] == 0, "stdlib-only pilot environment setup failed")
    python = environment_directory / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    catalog = command_result(
        [str(python), "-B", "tools/holon_contract.py", "validate-catalog"], repository, environment,
    )
    tests = command_result(
        [str(python), "-B", "-m", "unittest", "discover", "--start-directory", "tests",
         "--pattern", "test_holon_contract.py", "--verbose"], repository, environment,
    )
    require(catalog["exit_code"] == tests["exit_code"] == 0, "a fixed pilot task command failed")
    return {
        "setup_scope": "stdlib-only selected task; full declared pip setup not attempted",
        "setup": setup, "catalog_validation": catalog, "focused_tests": tests,
        "command_failures": sum(item["exit_code"] != 0 for item in (setup, catalog, tests)),
        "time_to_first_selected_test_success_seconds": round(sum(
            item["elapsed_seconds"] for item in (setup, catalog, tests)), 6),
    }


def rejected_without_change(operation, repository: Path) -> bool:
    before = tree_snapshot(repository)
    try:
        operation()
    except Exception as error:
        from materialization.common import MaterializationError
        require(isinstance(error, MaterializationError), f"unexpected refusal type: {type(error).__name__}")
    else:
        raise RuntimeError("expected a guarded materialization refusal")
    after = tree_snapshot(repository)
    require(before == after, "guarded refusal changed repository bytes")
    return True


def write_pack(directory: Path, bundle: dict[str, bytes]) -> None:
    directory.mkdir()
    for name, content in bundle.items():
        require(name in {"ORIENTATION.md", "repository-card.v1.json"}, "unexpected card output")
        (directory / name).write_bytes(content)


def run_pilot(source_path: Path, now: str) -> dict:
    from materialization import build_plan, render_plan, rollback_target, verify_target
    from materialization.common import STATE_RELATIVE_PATH
    from repository_card import render_bundle, validate_source, verify_bundle

    source = json.loads(source_path.read_text(encoding="utf-8"))
    require(source["repository"]["represented_revision"] == BASELINE,
            "pilot input must represent the frozen baseline")
    observed_at = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    with tempfile.TemporaryDirectory(prefix="holon-repository-card-pilot-") as name:
        temporary = Path(name)
        before, after = temporary / "before", temporary / "after"
        extract_baseline(before)
        extract_baseline(after)
        baseline = authored_snapshot(before)
        require(authored_snapshot(after) == baseline, "pilot arms have different canonical source bytes")
        diagnostics = validate_source(source, after, now=now, expected_revision=BASELINE)
        require(not [item for item in diagnostics if item["severity"] == "error"],
                f"frozen card input verification failed: {diagnostics}")
        bundle = render_bundle(source)
        require(bundle == render_bundle(copy.deepcopy(source)), "card rendering is nondeterministic")
        pack = temporary / "pack"
        write_pack(pack, bundle)
        # This is a selected adapter fixture, never a resolved complete foundation.
        resolved = {
            "schema_version": "1.0.0", "repository": "egohygiene/holon",
            "repository_class": "tool", "security_level": "baseline",
            "pins": {"foundation": f"egohygiene/holon@{BASELINE}",
                     "architecture": "orientation-only-source-fixture"},
            "capabilities": [], "sites": [], "parameters": {},
            "preserve_paths": list(BEFORE_INPUTS),
            "ownership": {"generator": "egohygiene/holon", "preserve_paths": list(BEFORE_INPUTS)},
        }
        initial_snapshot = tree_snapshot(after)
        plan, _ = build_plan(resolved, after, render_source=pack)
        require(plan == build_plan(resolved, after, render_source=pack)[0], "preview is nondeterministic")
        require(tree_snapshot(after) == initial_snapshot, "preview changed repository content")
        collision = after / "ORIENTATION.md"
        collision.write_bytes(bundle["ORIENTATION.md"])
        conflict, _ = build_plan(resolved, after, render_source=pack)
        require(conflict["summary"].get("conflict", 0) == 1, "unmanaged matching bytes were silently adopted")
        unmanaged_refused = rejected_without_change(
            lambda: render_plan(conflict, after, render_source=pack), after,
        )
        collision.unlink()
        render_plan(plan, after, render_source=pack)
        require(not verify_target(after), "converted orientation bundle failed ownership verification")
        require(not verify_bundle(source, after), "converted orientation bundle failed exact projection verification")
        require(authored_snapshot(after) == baseline, "conversion changed repository-authored bytes")
        before_noop = tree_snapshot(after)
        noop, _ = build_plan(resolved, after, render_source=pack)
        require(set(noop["summary"]) == {"noop"}, "rerun plan is not a no-op")
        require(tree_snapshot(after) == before_noop, "no-op preview changed repository content")
        before_context = evaluate_context(before, source, after=False)
        before_task = run_task(before, temporary / "before-environment")
        after_context = evaluate_context(after, source, after=True)
        after_task = run_task(after, temporary / "after-environment")
        require(authored_snapshot(before) == authored_snapshot(after) == baseline,
                "bounded task execution changed authored content")
        original_generated = {name: (after / name).read_bytes() for name in bundle}
        original_state = (after / STATE_RELATIVE_PATH).read_bytes()
        maintenance_start = time.perf_counter()
        updated_source = copy.deepcopy(source)
        reference = next(item for item in updated_source["references"] if "path" in item)
        changed = after / reference["path"]
        changed.write_bytes(changed.read_bytes() + MAINTENANCE_SENTINEL)
        stale = validate_source(source, after, now=now, expected_revision=BASELINE)
        require(any("stale" in item["code"].lower() or "digest" in item["code"].lower()
                    or "sha256" in item["location"].lower() for item in stale),
                "controlled canonical change was not diagnosed as stale")
        reference["sha256"] = sha(changed.read_bytes())
        refreshed = validate_source(updated_source, after, now=now, expected_revision=BASELINE)
        require(not [item for item in refreshed if item["severity"] == "error"],
                f"refreshed controlled input failed verification: {refreshed}")
        new_bundle = render_bundle(updated_source)
        update_pack = temporary / "update-pack"
        write_pack(update_pack, new_bundle)
        update, _ = build_plan(resolved, after, render_source=update_pack)
        require(update["summary"].get("update", 0) > 0 and not update["summary"].get("conflict"),
                "controlled input did not produce a bounded update")
        render_plan(update, after, render_source=update_pack)
        require(not verify_target(after), "updated bundle failed ownership verification")
        require(not verify_bundle(updated_source, after), "updated bundle failed exact projection verification")
        maintenance_seconds = time.perf_counter() - maintenance_start
        drift_path = after / "ORIENTATION.md"
        reviewed_bytes = drift_path.read_bytes()
        drift_path.write_bytes(reviewed_bytes + b"\nUnreviewed generated drift.\n")
        drift_plan, _ = build_plan(resolved, after, render_source=update_pack)
        require(drift_plan["summary"].get("conflict", 0) > 0, "generated drift did not produce a conflict")
        drift_refused = rejected_without_change(
            lambda: render_plan(drift_plan, after, render_source=update_pack), after,
        )
        drift_path.write_bytes(reviewed_bytes)
        affected_path = next(name for name in bundle if bundle[name] != new_bundle[name])
        affected = after / affected_path
        affected_reviewed_bytes = affected.read_bytes()
        affected.write_bytes(affected_reviewed_bytes + b"\nUnreviewed affected-path drift.\n")
        rollback_drift_refused = rejected_without_change(lambda: rollback_target(after), after)
        affected.write_bytes(affected_reviewed_bytes)
        rollback_target(after)
        require({name: (after / name).read_bytes() for name in bundle} == original_generated,
                "update rollback did not restore exact generated bytes")
        require(not verify_bundle(source, after), "restored bundle failed exact projection verification")
        require((after / STATE_RELATIVE_PATH).read_bytes() == original_state,
                "update rollback did not restore exact generic state")
        require(changed.read_bytes().endswith(MAINTENANCE_SENTINEL), "rollback removed authored maintenance")
        rollback_target(after)
        require(not any((after / name).exists() for name in bundle), "initial rollback left generated outputs")
        require(not (after / STATE_RELATIVE_PATH).exists(), "initial rollback left generic ownership state")
        expected_authored = dict(baseline)
        expected_authored[reference["path"]] = reference["sha256"]
        require(authored_snapshot(after) == expected_authored, "recovery changed unrelated authored bytes")
        return {
            "schema_version": "holon.repository-card-pilot/v1",
            "observed_at": observed_at, "evaluation_clock": now,
            "method_version": "2", "method_sha256": sha(METHOD.read_bytes()),
            "runner_sha256": sha(Path(__file__).read_bytes()),
            "adapter_sha256": sha((ROOT / "tools/repository_card.py").read_bytes()),
            "prequalification_discovery": "Initial control expected whole-state rollback drift rejection; generic engine guards affected rollback destinations. Corrected before completed measurement.",
            "baseline_revision": BASELINE, "input_sha256": sha(source_path.read_bytes()),
            "scope": "public Holon local export; selected orientation adapter; no complete-foundation or release qualification",
            "canonical_inputs": {item["path"]: item["sha256"] for item in source["references"] if "path" in item},
            "before": {"context": before_context, "task": before_task},
            "after": {"context": after_context, "task": after_task},
            "lifecycle": {
                "deterministic_render_and_preview": True, "preview_authored_preservation": True,
                "generated_markers_and_machine_provenance_verified": True,
                "matching_unmanaged_file_refused": unmanaged_refused,
                "authored_files_preserved": len(baseline), "no_op_plan": noop["summary"],
                "generated_drift_refused_without_mutation": drift_refused,
                "affected_path_rollback_drift_refused_without_mutation": rollback_drift_refused,
                "rollback_drift_checked_path": affected_path,
                "update_rollback_exact_generated_bytes_and_state": True,
                "initial_rollback_removed_only_owned_outputs": True,
                "durable_recovery_records_retained": True,
            },
            "maintenance": {
                "elapsed_seconds": round(maintenance_seconds, 6),
                "canonical_reference_changed": reference["path"],
                "input_references_refreshed": 1,
                "generated_paths_changed": [name for name in bundle if bundle[name] != new_bundle[name]],
                "before_sha256": {name: sha(value) for name, value in bundle.items()},
                "after_sha256": {name: sha(value) for name, value in new_bundle.items()},
                "stale_diagnostics": stale,
                "repository_authored_change_preserved_by_recovery": True,
            },
            "limitations": [
                "No human or external model participant; unanswered fixed items are a narrow missing-context proxy.",
                "Single sequential run; wall-clock differences are cache/order-sensitive and establish no speedup.",
                "Context estimate is ceil(UTF-8 bytes / 4), not a tokenizer or billing count.",
                "Only a stdlib-only catalog/contract task executes; declared full pip setup/full suite are not qualified.",
                "Optional schema-dependent baseline contract tests can skip; exact skip counts are retained.",
                "No released owner inputs, full foundation, real consumer adoption, private consumer, provider writes, or publication.",
            ],
        }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=PILOT_INPUT)
    parser.add_argument("--now", required=True, help="Explicit RFC3339 evidence-evaluation clock")
    parser.add_argument("--output", type=Path, required=True)
    arguments = parser.parse_args()
    receipt = run_pilot(arguments.source, arguments.now)
    arguments.output.parent.mkdir(parents=True, exist_ok=True)
    arguments.output.write_text(json.dumps(receipt, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(f"Repository-card bounded pilot passed; receipt: {arguments.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
