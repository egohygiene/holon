"""Run Holon's disposable Git integration suite with all native tools required."""

import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
TOOLS = ("git", "python3", "sh", "lefthook", "task", "node", "rustfmt", "dart")
REQUIRED = {
    "test_real_commit_message_path_overlays_and_offline_push",
    "test_real_polyglot_staged_files_and_unchanged_worktree",
    "test_real_task_entrypoints",
    "test_native_project_overlays",
}
TIMEOUT = 300
RECEIPT = b"holon-native-suite-passed\n"
WORKER = """import runpy
import sys

worker = runpy.run_path(sys.argv[1])
sys.exit(worker["run_suite"]())
"""


def verdict(result, names):
    if not result.wasSuccessful():
        return 1
    if (result.skipped or result.expectedFailures or result.testsRun != len(names)
            or not REQUIRED.issubset(names)):
        return 3
    return 0


def run_suite():
    # Load only this suite, after enabling the import-time native test.
    os.environ["HOLON_HOOKS_POLYGLOT"] = "1"
    sys.path.insert(0, str(ROOT / "tests"))
    from test_local_hooks import LocalHooksTests

    suite = unittest.defaultTestLoader.loadTestsFromTestCase(LocalHooksTests)
    names = {test.id().rsplit(".", 1)[-1] for test in suite}
    result = unittest.TestResult()
    suite.run(result)
    status = verdict(result, names)
    if status == 0:
        sys.stdout.buffer.write(RECEIPT)
    return status


def run_worker(path):
    env = {"PATH": path}
    for key in ("HOME", "RUSTUP_HOME", "RUSTUP_TOOLCHAIN"):
        if key in os.environ:
            env[key] = os.environ[key]
    with tempfile.TemporaryDirectory(prefix="holon-git-tests-") as scratch:
        env["TMPDIR"] = scratch
        # Keep raw assertion text, child output and local paths out of the report.
        with subprocess.Popen(
            [sys.executable, "-I", "-B", "-c", WORKER, str(Path(__file__).resolve())],
            cwd=ROOT, env=env, start_new_session=True, stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
        ) as worker:
            try:
                output, _ = worker.communicate(timeout=TIMEOUT)
                if worker.returncode == 0 and output != RECEIPT:
                    return 3
                return worker.returncode
            finally:
                if worker.returncode is None:
                    try:
                        os.killpg(worker.pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass


def qualify(argv):
    system = {"darwin": "macos", "linux": "linux"}.get(sys.platform, "unsupported")
    context = argv[0] if argv in (["native"], ["devcontainer"]) else None
    report = {"schema_version": "holon.local-hooks-review/v1alpha1",
              "declared_context": context, "observed_os": system,
              "status": "blocked", "gui": "unverified", "ci": "unverified"}
    if not context or system == "unsupported" or (context == "devcontainer" and system != "linux"):
        return 2, {**report, "reason": "unsupported-context"}
    path = os.pathsep.join(p for p in os.environ.get("PATH", "").split(os.pathsep) if os.path.isabs(p))
    missing = [name for name in TOOLS if not path or not shutil.which(name, path=path)]
    if missing:
        return 2, {**report, "reason": "missing-tools", "missing": missing}
    try:
        code = run_worker(path)
    except subprocess.TimeoutExpired:
        return 2, {**report, "reason": "timeout"}
    except OSError:
        return 2, {**report, "reason": "worker-unavailable"}
    if code == 3:
        return 2, {**report, "reason": "incomplete-suite"}
    if code != 0:
        return 1, {**report, "status": "failed", "reason": "suite-failed"}
    return 0, {**report, "status": "passed", "suite": "local-hooks-with-native-overlays"}


if __name__ == "__main__":
    status, data = qualify(sys.argv[1:])
    print(json.dumps(data, sort_keys=True))
    sys.exit(status)
