"""Holon local-hooks v1. Explicit installation in a dedicated Git checkout."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

VERSION = "2.3.3"
EVENTS = ("pre-commit", "commit-msg", "pre-push")
LOCAL = ("lefthook-local.*", ".lefthook-local.*", ".config/lefthook-local.*", ".config/.lefthook-local.*")
IGNORE = ("\n# Holon developer-only overrides\n/" + "\n/".join(LOCAL) + "\n").encode()
EXTENSIONS = (".yaml", ".yml", ".toml", ".json", ".jsonc")
ROOT = Path(__file__).resolve().parents[3]


def git(*args: str) -> str:
    return subprocess.check_output(["git", *args], text=True).rstrip("\n")


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Remove duplicate JSON keys from hook configuration.")
        result[key] = value
    return result


def check_config() -> None:
    if (ROOT / ".config").is_symlink() or (ROOT / ".config/holon").is_symlink():
        raise ValueError("Refusing an indirect configuration directory.")
    if git("ls-files", "--", *(":(top,glob)" + glob for glob in LOCAL)):
        raise ValueError("Untrack developer-only lefthook-local.* files before running.")
    for parent in (ROOT, ROOT / ".config"):
        for path in parent.iterdir():
            if path.suffix not in EXTENSIONS:
                continue
            if path.stem in {"lefthook", ".lefthook"} and path != ROOT / "lefthook.json":
                raise ValueError(f"Resolve conflicting configuration {path.name} first.")
            if (path.stem in {"lefthook-local", ".lefthook-local"}
                    and path != ROOT / "lefthook-local.json"):
                raise ValueError("Only a root lefthook-local.json override is supported.")
    for path in (ROOT / "lefthook.json", ROOT / ".config/holon/hooks/project.json",
                 ROOT / "lefthook-local.json"):
        if path.is_symlink():
            raise ValueError(f"Review the indirect hook configuration at {path}.")
        primary = path == ROOT / "lefthook.json"
        if not primary and not path.exists():
            continue
        config = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_keys)
        if not isinstance(config, dict):
            raise ValueError(f"Expected a JSON object in {path}.")
        if primary:
            if (config.pop("extends", None) != [".config/holon/hooks/project.json"]
                    or config.pop("min_version", None) != VERSION or set(config) != set(EVENTS)):
                raise ValueError("Restore the versioned lefthook.json baseline.")
        if set(config).difference(EVENTS):
            raise ValueError(f"Only local event groups are permitted in {path}.")


def prepare_runner() -> str:
    check_config()
    runner = shutil.which("lefthook")
    if not runner or subprocess.check_output([runner, "version"], text=True).strip() != VERSION:
        raise ValueError(f"Install the standalone Lefthook {VERSION} binary on PATH and retry.")
    os.environ["GIT_NO_LAZY_FETCH"] = "1"
    os.environ["LEFTHOOK_CONFIG"] = "lefthook.json"
    os.environ["LEFTHOOK_NO_AUTO_INSTALL"] = "1"
    return runner


def launcher(event: str) -> bytes:
    # Pass only the message path. Remote URLs stay out of the runner arguments.
    argument = ' "$1"' if event == "commit-msg" else ""
    return (
        "#!/bin/sh\n"
        "# Holon local-hooks v1\n"
        'if [ "$LEFTHOOK" = 0 ]; then exit 0; fi\n'
        f'exec python3 .config/holon/hooks/lifecycle.py run {event}{argument}\n'
    ).encode()


def checkout() -> Path:
    if subprocess.run(["git", "config", "--get", "core.hooksPath"], stdout=subprocess.DEVNULL).returncode != 1:
        raise ValueError("Resolve core.hooksPath manually before managing hooks.")
    root = ROOT / ".git"
    if (root.is_symlink() or not root.is_dir()
            or Path(git("rev-parse", "--absolute-git-dir")) != root
            or git("worktree", "list", "--porcelain", "-z").count("\0\0") != 1):
        raise ValueError("Use a dedicated, ordinary checkout without linked worktrees.")
    for folder in (root / "hooks", root / "info"):
        if folder.is_symlink() or not folder.is_dir():
            raise ValueError(f"Expected an ordinary directory at {folder}")
    return root


def verify_excludes() -> None:
    for path in (pattern.replace("*", "json") for pattern in LOCAL):
        if subprocess.run(["git", "check-ignore", "-q", "--", path]).returncode:
            raise ValueError(f"Check Git ignore precedence for {path} before installing.")


def exclude_overrides(gitdir: Path) -> None:
    exclude = gitdir / "info/exclude"
    if exclude.is_symlink() or (exclude.exists() and (
            not exclude.is_file() or exclude.stat().st_nlink != 1)):
        raise ValueError("Refusing to edit an indirect Git exclude file.")
    exists = exclude.exists()
    prior = exclude.read_bytes() if exists else b""
    if IGNORE in prior:
        verify_excludes()
        return
    # Keep the original descriptor for recovery. A replacement file or a
    # concurrent edit belongs to the caller, even if installation fails.
    with exclude.open("r+b" if exists else "x+b", buffering=0) as stream:
        if stream.read() != prior:
            raise ValueError("Git excludes changed before installation. Retry when idle.")
        written = 0
        try:
            written = stream.write(IGNORE)
            if written != len(IGNORE):
                raise OSError("Incomplete write to Git excludes.")
            verify_excludes()
        except (ValueError, OSError):
            stream.seek(0)
            stat = os.fstat(stream.fileno())
            if (stat.st_nlink == 1 and os.path.samestat(stat, exclude.lstat())
                    and stream.read() == prior + IGNORE[:written]):
                if exists:
                    stream.truncate(len(prior))
                else:
                    exclude.unlink()
            raise


def manage(install: bool) -> None:
    gitdir = checkout()
    hooks = {gitdir / "hooks" / name: launcher(name) for name in EVENTS}
    missing = []
    for path, content in hooks.items():
        if path.is_symlink() or (path.exists() and (
                not path.is_file() or path.stat().st_nlink != 1 or path.read_bytes() != content)):
            raise ValueError(f"Preserve and reconcile the existing hook at {path} first.")
        if not path.exists():
            missing.append(path)
        elif install and not os.access(path, os.X_OK):
            raise ValueError(f"Review the disabled hook at {path} before reinstalling.")
    if not install:
        for path in hooks:
            path.unlink(missing_ok=True)
        return
    created = []
    try:
        for path in missing:
            with path.open("xb") as target:
                created.append((path, os.fstat(target.fileno())))
                target.write(hooks[path])
            path.chmod(0o755)
        exclude_overrides(gitdir)
    except (OSError, ValueError):
        for path, original in created:
            if (path.is_file() and os.path.samestat(original, path.lstat())
                    and path.read_bytes() == hooks[path]):
                path.unlink()
        raise


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("validate", "install", "uninstall", "run"))
    parser.add_argument("event", choices=EVENTS, nargs="?")
    parser.add_argument("args", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if args.command != "run" and (args.event or args.args):
        parser.error("Only run accepts an event.")
    if ROOT != Path.cwd() or Path(git("rev-parse", "--show-toplevel")) != ROOT:
        raise ValueError("Run from the consumer repository root.")
    if args.command == "uninstall":
        manage(False)
        return 0
    runner = prepare_runner()
    if args.command == "run":
        event = args.event or "pre-commit"
        if event == "commit-msg":
            if len(args.args) != 1 or not Path(args.args[0]).is_file():
                raise ValueError("Supply the pending commit message path.")
            os.environ["HOLON_COMMIT_MSG"] = args.args[0]
        return subprocess.run([
            runner, "run", "--no-auto-install", "--no-stage-fixed", "--no-tty", "--skip-lfs", event,
        ]).returncode
    subprocess.run([runner, "validate"], check=True)
    if args.command == "install":
        manage(True)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        sys.exit(f"Holon hooks: {error}")
