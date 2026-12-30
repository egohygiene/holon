"""Resolve explicit, literal-file profiles shipped with this Holon checkout."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from .common import (
    MaterializationError,
    add_desired,
    is_preserved,
    read_regular_file,
    target_path,
    validate_path_components,
)

ROOT = Path(__file__).resolve().parents[2]
PROFILES = ("environment-config", "local-hooks", "repository-checks", "structured-logging")


def bundled_profiles() -> dict[str, Any]:
    """Only the bundled catalog may name files to read. Never traverse consumer trees."""
    try:
        catalog = json.loads(read_regular_file(ROOT / "catalog/foundation.json"))
        return {name: catalog["capabilities"][name] for name in PROFILES}
    except (ValueError, KeyError, TypeError) as error:
        raise MaterializationError("invalid bundled developer profile catalog") from error


def add_profiles(resolved: dict[str, Any], desired: dict[str, dict[str, Any]]) -> None:
    """Read exact outputs as data, including Task templates and package locks.

    The existing plan hashes every operation's source, destination and bytes.
    Replanning therefore also checks the version and bytes of each profile.
    """
    selected = [name for name in PROFILES if name in resolved.get("capabilities", [])]
    if not selected:
        return
    profiles = bundled_profiles()
    for name in selected:
        profile = profiles[name]
        outputs = profile.get("outputs")
        if not outputs or not isinstance(outputs, list) or len(set(outputs)) != len(outputs):
            raise MaterializationError(f"invalid bundled file inventory for {name}")
        for relative in outputs:
            if relative in desired or is_preserved(relative, resolved.get("preserve_paths", [])):
                raise MaterializationError(f"{name} needs exclusive ownership of {relative}")
            path = target_path(ROOT / "blueprints" / name / "files", relative, kind="file")
            content = read_regular_file(path)
            add_desired(
                desired, relative, content,
                owner="egohygiene/holon",
                source=f"holon:{name}@{profile['version']}:{relative}",
            )


def check_hook_removal(target: Path, operations: list[dict[str, Any]], *, rollback: bool = False) -> None:
    """Avoid breaking Git when uninstalling an active profile in a dedicated checkout."""
    removal = "create" if rollback else "delete"
    if not any(item["action"] == removal and item["path"] == ".config/holon/hooks/lifecycle.py"
               for item in operations):
        return
    # The installer only supports ordinary, single-worktree .git directories.
    # Never run Git, follow alternate Git directories or change a hook here.
    git = target / ".git"
    if git.is_symlink() or not git.is_dir():
        return
    validate_path_components(git / "hooks", kind="directory")
    for event in ("pre-commit", "commit-msg", "pre-push"):
        path = git / "hooks" / event
        if path.is_symlink():
            continue  # Foreign hooks cannot have been installed by this profile.
        validate_path_components(path, kind="file")
        if not path.exists() or path.stat().st_size > 4096:
            continue
        if read_regular_file(path).startswith(b"#!/bin/sh\n# Holon local-hooks v1\n"):
            raise MaterializationError(
                "uninstall local hooks before removal with "
                "python3 .config/holon/hooks/lifecycle.py uninstall"
            )
