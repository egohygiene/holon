"""Exercise the reporting boundary without installing any hooks or toolchains."""

import json
import os
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch


sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import qualify_local_hooks as qualification


class QualificationTests(unittest.TestCase):
    def test_only_complete_success_can_pass(self):
        names = qualification.REQUIRED.copy()
        result = unittest.TestResult()
        result.testsRun = len(names)
        self.assertEqual(qualification.verdict(result, names), 0)
        incomplete = names - {"test_native_project_overlays"}
        result.testsRun = len(incomplete)
        self.assertEqual(qualification.verdict(result, incomplete), 3)
        result.testsRun = len(names) - 1
        self.assertEqual(qualification.verdict(result, names), 3)
        result.testsRun = len(names)
        for category in ("skipped", "expectedFailures", "unexpectedSuccesses", "failures", "errors"):
            with self.subTest(category=category), patch.object(result, category, ["sensitive details"]):
                self.assertNotEqual(qualification.verdict(result, names), 0)

    def check_report(self, args, system="linux", missing=(), status=0, failure=None):
        def locate(tool, *, path):
            self.assertEqual(path, "/trusted")
            return None if tool in missing else "/sensitive/" + tool

        with patch.object(sys, "platform", system), patch.dict(os.environ, {"PATH": ".:/trusted:"}), \
                patch.object(qualification.shutil, "which", side_effect=locate), \
                patch.object(qualification, "run_worker", return_value=status, side_effect=failure) as run:
            code, report = qualification.qualify(args)
        self.assertNotIn("sensitive", json.dumps(report))
        self.assertEqual(report["gui"], "unverified")
        self.assertEqual(report["ci"], "unverified")
        self.assertEqual(code == 0, report["status"] == "passed")
        return code, report, run

    def test_context_is_declared_and_os_is_observed(self):
        for args, system in [(["native"], "darwin"), (["native"], "linux"), (["devcontainer"], "linux")]:
            code, report, run = self.check_report(args, system)
            self.assertEqual(code, 0)
            self.assertEqual(report["declared_context"], args[0])
            self.assertEqual(report["observed_os"], "macos" if system == "darwin" else "linux")
            run.assert_called_once_with("/trusted")
        for args, system in [([], "linux"), (["native"], "win32"), (["devcontainer"], "darwin"),
                             (["gui"], "linux"), (["native", "sensitive"], "linux")]:
            code, report, run = self.check_report(args, system)
            self.assertEqual((code, report["reason"]), (2, "unsupported-context"))
            run.assert_not_called()

    def test_missing_tools_block_before_install(self):
        for tool in ("git", "python3", "sh", "task", "lefthook", "node", "dart", "rustfmt"):
            code, report, run = self.check_report(["native"], missing=[tool])
            self.assertEqual((code, report["missing"]), (2, [tool]))
            run.assert_not_called()

    def test_child_failures_are_bounded_and_redacted(self):
        for status, error, code, reason in [
            (1, None, 1, "suite-failed"), (-9, None, 1, "suite-failed"),
            (3, None, 2, "incomplete-suite"), (0, OSError("sensitive"), 2, "worker-unavailable"),
            (0, subprocess.TimeoutExpired("sensitive", 300), 2, "timeout"),
        ]:
            actual, report, _ = self.check_report(["native"], status=status, failure=error)
            self.assertEqual((actual, report["reason"]), (code, reason))

    @unittest.skipUnless(os.name == "posix", "requires process groups")
    def test_receipt_and_worker_timeout(self):
        with patch("subprocess.Popen") as popen, patch("os.killpg") as kill:
            worker = popen.return_value.__enter__.return_value
            worker.returncode = 0
            worker.communicate.return_value = (b"", None)
            self.assertEqual(qualification.run_worker("/trusted"), 3)
            worker.communicate.return_value = (qualification.RECEIPT + b"untrusted", None)
            self.assertEqual(qualification.run_worker("/trusted"), 3)
            worker.communicate.return_value = (qualification.RECEIPT, None)
            self.assertEqual(qualification.run_worker("/trusted"), 0)
            self.assertTrue(popen.call_args.kwargs["start_new_session"])
            worker.returncode = None
            worker.communicate.side_effect = subprocess.TimeoutExpired("sensitive", 300)
            with self.assertRaises(subprocess.TimeoutExpired):
                qualification.run_worker("/trusted")
            worker.communicate.assert_called_with(timeout=qualification.TIMEOUT)
            kill.assert_called_once_with(worker.pid, qualification.signal.SIGKILL)


if __name__ == "__main__":
    unittest.main()
