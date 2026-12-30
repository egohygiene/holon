"""Disposable Git lifecycle tests, plus a real offline run when Lefthook is available."""

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

PROFILE = Path(__file__).resolve().parents[1] / "blueprints/local-hooks/files"
MANAGER = ".config/holon/hooks/lifecycle.py"
TASKS = ".config/holon/hooks/Taskfile.yml"
EVENTS = ("pre-commit", "commit-msg", "pre-push")


class LocalHooksTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory(prefix="holon hooks ")
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name).resolve()
        self.repo = self.root / "demo"
        shutil.copytree(PROFILE, self.repo)
        self.hooks = self.repo / ".git/hooks"
        self.env = {
            "PATH": os.environ["PATH"],
            "HOME": str(self.root),
            "TMPDIR": str(self.root),
            "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_CONFIG_GLOBAL": os.devnull,
            "GIT_TERMINAL_PROMPT": "0",
            "GIT_ALLOW_PROTOCOL": "file",
            "GIT_AUTHOR_NAME": "Fixture",
            "GIT_COMMITTER_NAME": "Fixture",
            "GIT_AUTHOR_EMAIL": "fixture@example.invalid",
            "GIT_COMMITTER_EMAIL": "fixture@example.invalid",
            "DART_SUPPRESS_ANALYTICS": "true",
        }
        self.command("git", "init", "--quiet")
        self.bin = self.root / "bin"
        self.bin.mkdir()
        os.symlink(shutil.which("git"), self.bin / "git")
        self.env["PATH"] = str(self.bin)
        self.runner = self.bin / "lefthook"
        self.runner.write_text(
            '#!/bin/sh\ncase "$1" in\n'
            'version) printf "%s\\n" "${PIN:-2.3.3}" ;;\n'
            'validate) exit "${FAIL_VALIDATE:-0}" ;;\n'
            '*) exit 99 ;;\nesac\n'
        )
        self.runner.chmod(0o755)

    def command(self, *args, ok=True):
        result = subprocess.run(
            args, env=self.env, cwd=self.repo, capture_output=True, text=True,
            stdin=subprocess.DEVNULL, timeout=30,
        )
        output = result.stdout + result.stderr
        self.assertEqual(result.returncode == 0, ok, f"{args}\n{output}")
        return output

    def manage(self, *args, ok=True):
        return self.command(sys.executable, MANAGER, *args, ok=ok)

    def test_commands_are_local_and_staged_check_is_canonical(self):
        config = json.loads((self.repo / "lefthook.json").read_text())
        self.assertEqual(config["extends"], [".config/holon/hooks/project.json"])
        self.assertEqual(config["min_version"], "2.3.3")
        self.assertEqual(set(config), {"extends", "min_version", *EVENTS})
        for event in EVENTS:
            jobs = config[event]["jobs"]
            self.assertEqual(len(jobs), 1)
            self.assertTrue(jobs[0]["fail_text"])
            self.assertNotIn("://", jobs[0]["run"])
        self.assertIn("git diff --cached --check", config["pre-commit"]["jobs"][0]["run"])
        self.assertIn("git diff-tree --root --check", config["pre-push"]["jobs"][0]["run"])

    def test_explicit_idempotent_install_and_removal_preserve_consumer_inputs(self):
        (self.repo / ".gitignore").write_text("user.tmp\n")
        exclude = self.repo / ".git/info/exclude"
        exclude.write_text("mine.tmp")
        self.manage("validate")
        self.assertFalse((self.hooks / "pre-commit").exists())
        self.manage("install")
        self.manage("install")
        for event in EVENTS:
            self.assertTrue(os.access(self.hooks / event, os.X_OK))
        self.assertEqual(exclude.read_text().count("Holon developer-only"), 1)
        for path in ("lefthook-local.json", ".lefthook-local.yml", ".config/lefthook-local.toml"):
            self.command("git", "check-ignore", "-q", path)
        self.runner.unlink()
        self.manage("uninstall")
        self.manage("uninstall")
        self.assertEqual((self.repo / ".gitignore").read_text(), "user.tmp\n")
        self.assertTrue(exclude.read_text().startswith("mine.tmp\n"))
        for event in EVENTS:
            self.assertFalse((self.hooks / event).exists())

    def test_failed_install_restores_prior_exclude_bytes_or_absence(self):
        (self.repo / ".gitignore").write_text("!lefthook-local.json\n")
        exclude = self.repo / ".git/info/exclude"
        for prior in (b"mine.tmp\r\nlast.line", b"", None):
            with self.subTest(prior=prior):
                exclude.unlink(missing_ok=True)
                if prior is not None:
                    exclude.write_bytes(prior)
                self.assertIn("ignore precedence", self.manage("install", ok=False))
                self.assertEqual(exclude.read_bytes() if exclude.exists() else None, prior)
                for event in EVENTS:
                    self.assertFalse((self.hooks / event).exists())

    def test_failed_install_preserves_concurrent_edits(self):
        wrapper = self.bin / "git"
        wrapper.unlink()
        self.env["REAL_GIT"] = shutil.which("git")
        wrapper.write_text(
            '#!/bin/sh\n'
            'if [ "$1" = check-ignore ]; then\n'
            '  printf "another edit\\n" >> .git/info/exclude\n'
            '  printf "another edit\\n" > .git/hooks/pre-commit\n'
            '  exit 1\n'
            'fi\n'
            'exec "$REAL_GIT" "$@"\n'
        )
        wrapper.chmod(0o755)
        self.manage("install", ok=False)
        self.assertTrue((self.repo / ".git/info/exclude").read_text().endswith("another edit\n"))
        self.assertEqual((self.hooks / "pre-commit").read_text(), "another edit\n")
        self.assertFalse((self.hooks / "commit-msg").exists())

    def test_runner_absence_wrong_pin_and_invalid_config_leave_hooks_untouched(self):
        self.env["PIN"] = "2.3.4"
        self.assertIn("2.3.3", self.manage("install", ok=False))
        self.env.pop("PIN")
        self.env["FAIL_VALIDATE"] = "1"
        self.manage("install", ok=False)
        self.runner.unlink()
        self.assertIn("2.3.3", self.manage("install", ok=False))
        self.assertFalse((self.hooks / "pre-commit").exists())

    def test_preflight_protects_foreign_hooks_and_alternate_path(self):
        conflict = self.hooks / "pre-push"
        conflict.write_text("foreign")
        self.manage("install", ok=False)
        self.assertEqual(conflict.read_text(), "foreign")
        self.assertFalse((self.hooks / "pre-commit").exists())
        conflict.unlink()
        self.command("git", "config", "core.hooksPath", "somewhere")
        self.assertIn("core.hooksPath", self.manage("install", ok=False))
        self.command("git", "config", "--unset", "core.hooksPath")
        self.manage("install")
        conflict.write_text("local edits")
        self.manage("uninstall", ok=False)
        self.assertTrue((self.hooks / "pre-commit").exists())
        self.assertEqual(conflict.read_text(), "local edits")

    def test_exclude_symlink_and_ambiguous_or_tracked_overrides_rejected(self):
        exclude = self.repo / ".git/info/exclude"
        exclude.unlink()
        other = self.root / "foreign"
        other.write_text("unchanged")
        exclude.symlink_to(other)
        self.manage("install", ok=False)
        self.assertEqual(other.read_text(), "unchanged")
        exclude.unlink()
        for path, content in (
            (".config/lefthook.yml", "{}"),
            (".config/holon/hooks/project.json", '{"remotes":[]}'),
            ("lefthook-local.json", '{"extends":["foreign.yml"]}'),
            ("lefthook-local.json", '{"pre-push":{},"pre-push":{}}'),
        ):
            (self.repo / path).write_text(content)
            self.manage("install", ok=False)
            (self.repo / path).unlink()
        (self.repo / "lefthook-local.json").write_text("{}")
        self.command("git", "add", "--force", "lefthook-local.json")
        self.assertIn("Untrack", self.manage("install", ok=False))
        self.assertFalse((self.hooks / "pre-commit").exists())

    def use_real_runner(self):
        self.env["PATH"] = os.environ["PATH"]
        if not shutil.which("lefthook"):
            self.skipTest("install the standalone Lefthook 2.3.3 binary for integration tests")
        self.assertEqual(self.command("lefthook", "version").strip(), "2.3.3")
        self.manage("install")

    def test_multiple_worktrees_and_foreign_hook_symlinks_are_preserved(self):
        hook = self.hooks / "pre-commit"
        foreign = self.root / "foreign"
        foreign.write_text("other hooks")
        hook.symlink_to(foreign)
        self.manage("install", ok=False)
        self.assertEqual(foreign.read_text(), "other hooks")
        hook.unlink()
        self.env["PATH"] = os.environ["PATH"]
        self.command("git", "add", ".")
        self.command("git", "commit", "-m", "test: initial")
        self.command("git", "worktree", "add", "--detach", str(self.root / "linked"))
        self.env["PATH"] = str(self.bin)
        self.assertIn("dedicated", self.manage("install", ok=False))
        self.assertFalse(hook.exists())

    def test_real_commit_message_path_overlays_and_offline_push(self):
        self.use_real_runner()
        msg = self.root / "a 'message' with spaces"
        msg.write_text("test: valid")
        self.manage("run", "commit-msg", str(msg))
        msg.write_text("")
        self.assertIn("Supply a message", self.manage("run", "commit-msg", str(msg), ok=False))
        overlay = self.repo / ".config/holon/hooks/project.json"
        overlay.write_text(json.dumps({"pre-commit": {"jobs": [
            {"name": "reviewed", "run": "git diff --cached --check >/dev/null"}
        ]}}))
        local = self.repo / "lefthook-local.json"
        local.write_text(json.dumps({"pre-commit": {"jobs": [
            {"name": "local-job", "run": "git status --short >/dev/null"}
        ]}}))
        self.command("git", "add", ".")
        output = self.command("git", "commit", "-m", "test: initial")
        for job in ("reviewed", "local-job", "message-file", "staged-whitespace"):
            self.assertIn(job, output)
        self.assertNotIn("lefthook-local.json", self.command("git", "ls-files"))
        repo = str(self.root / "local-bare")
        self.command("git", "init", "--bare", repo)
        self.assertIn("tip-whitespace", self.command("git", "push", repo, "HEAD:main"))
        # Check the baseline alone so the redundant overlay cannot mask its failure.
        overlay.unlink()
        (self.repo / "bad.md").write_text("bad  \n")
        self.command("git", "add", "bad.md")
        tip = self.command("git", "rev-parse", "HEAD")
        refused = self.command("git", "commit", "-m", "test: rejected", ok=False)
        self.assertIn("git diff --cached --check", refused)
        self.assertEqual(self.command("git", "rev-parse", "HEAD"), tip)
        self.command("git", "commit", "--no-verify", "-m", "test: bypass fixture")
        self.assertIn("git diff-tree", self.command("git", "push", repo, "HEAD:main", ok=False))
        self.manage("uninstall")
        self.manage("install")
        (self.repo / "bad.md").write_text("still bad  \n")
        self.command("git", "add", "bad.md")
        refused = self.command("git", "commit", "-m", "test: rejected after reinstall", ok=False)
        self.assertIn("git diff --cached --check", refused)
        self.env["LEFTHOOK"] = "0"
        self.command("git", "commit", "-m", "test: emergency bypass fixture")
        del self.env["LEFTHOOK"]
        self.assertIn("git diff-tree", self.command("git", "push", repo, "HEAD:main", ok=False))
        self.manage("uninstall")

    def test_real_polyglot_staged_files_and_unchanged_worktree(self):
        self.use_real_runner()
        for path, source in (
            ("index.js", "export const name = 'demo'"),
            ("src/lib.rs", "pub fn main() {}"),
            ("lib/main.dart", "void main() {}"),
            ("docs/a b.md", "# Guide"),
            ("config.json", "{}"),
            ("script.py", "print('demo')"),
            ("script.sh", "printf demo"),
        ):
            with self.subTest(path=path):
                file = self.repo / path
                file.parent.mkdir(exist_ok=True)
                file.write_text(source + "  \n")
                self.command("git", "add", "--", path)
                file.write_text(source + "\n")
                self.command("git", "diff", "--cached", "--check", ok=False)
                result = self.manage("run", "pre-commit", ok=False)
                self.assertIn("git diff --cached --check", result)
                self.assertNotIn(source, result)
                self.command("git", "add", "--", path)
                file.write_text(source + "  \n")
                self.manage("run", "pre-commit")
                self.assertEqual(file.read_text(), source + "  \n")
        self.command("git", "commit", "-m", "test: mixed languages")
        self.manage("uninstall")

    @unittest.skipUnless(os.environ.get("HOLON_HOOKS_POLYGLOT") == "1", "optional native toolchain suite")
    def test_native_project_overlays(self):
        self.use_real_runner()
        # HOME is disposable, but a rustup shim needs the preinstalled toolchain.
        self.env["RUSTUP_HOME"] = os.environ.get("RUSTUP_HOME") or str(Path.home() / ".rustup")
        self.env["RUSTUP_AUTO_INSTALL"] = "0"
        if os.environ.get("RUSTUP_TOOLCHAIN"):
            self.env["RUSTUP_TOOLCHAIN"] = os.environ["RUSTUP_TOOLCHAIN"]
        cases = (
            ("js", "index.mjs", "export const demo = true;", "node --check index.mjs"),
            ("rs", "lib.rs", "pub fn demo() {}", "rustfmt --check lib.rs"),
            ("dart", "main.dart", "void main() {}", "dart format --output=none --set-exit-if-changed main.dart"),
            ("json", "docs.json", '{"title":"Demo"}', "python3 -m json.tool docs.json >/dev/null"),
            ("py", "main.py", "pass", "python3 -m ast main.py >/dev/null"),
            ("sh", "demo.sh", "true", "sh -n demo.sh"),
        )
        overlay = self.repo / ".config/holon/hooks/project.json"
        jobs = []
        for extension, path, source, command in cases:
            (self.repo / path).write_text(source + "\n")
            jobs.append({"name": "overlay-" + extension, "glob": path, "run": command})
        overlay.write_text(json.dumps({"pre-commit": {"jobs": jobs}}))
        self.command("git", "add", ".")
        output = self.command("git", "commit", "-m", "test: native checks")
        for extension, *_ in cases:
            self.assertIn("overlay-" + extension, output)
        (self.repo / "index.mjs").write_text("const = ;\n")
        self.command("git", "add", "index.mjs")
        self.assertIn("overlay-js", self.manage("run", ok=False))
        self.manage("uninstall")

    def test_real_task_entrypoints(self):
        if not shutil.which("task") or not shutil.which("lefthook"):
            self.skipTest("install Task and standalone Lefthook for task integration")
        self.env["PATH"] = os.environ["PATH"]
        self.command("git", "add", ".")
        for action in ("validate", "run", "install", "uninstall"):
            self.command("task", "--taskfile", TASKS, "hooks:" + action)
            self.assertEqual((self.hooks / "pre-push").exists(), action == "install")


if __name__ == "__main__":
    unittest.main()
