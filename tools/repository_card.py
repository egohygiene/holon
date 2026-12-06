#!/usr/bin/env python3
"""Compose a small orientation pack; verify declarations without executing them.

This adapter has no materialization, network, Git, provider or command execution
authority. Its output is an ordinary pack for the existing Holon engine.
"""

from __future__ import annotations

import argparse
from datetime import datetime
import html
import hashlib
import json
from pathlib import Path
import re
import shlex
import shutil
import sys
from urllib.parse import unquote, urlsplit

from jsonschema import Draft202012Validator, FormatChecker

from materialization.common import (
    MaterializationError, pretty_json_bytes, read_regular_file, safe_relative_path,
    target_path, validate_path_components,
)

ROOT = Path(__file__).resolve().parents[1]
PROFILE_PATH = ROOT / "catalog/repository-card.v1.json"
SCHEMA_PATH = ROOT / "schemas/repository-card-source.v1.schema.json"
MAX_INPUT_BYTES = 128 * 1024
MAX_REFERENCE_BYTES = 2 * 1024 * 1024
MAX_PROJECTION_BYTES = 16 * 1024
GENERATED_PATHS = {"ORIENTATION.md", "repository-card.v1.json"}


def load_json(path: Path) -> dict:
    """Reject duplicate fields and non-finite numbers before schema validation."""
    def unique(pairs):
        value = {}
        for key, item in pairs:
            if key in value:
                raise ValueError("duplicate JSON field")
            value[key] = item
        return value
    checked = validate_path_components(path, kind="file")
    if checked.stat().st_size > MAX_INPUT_BYTES:
        raise ValueError("card JSON exceeds 128 KiB")
    data = read_regular_file(checked)
    if len(data) > MAX_INPUT_BYTES:
        raise ValueError("card JSON exceeds 128 KiB")
    value = json.loads(data, object_pairs_hook=unique,
                       parse_constant=lambda _: (_ for _ in ()).throw(ValueError("non-finite JSON")))
    if not isinstance(value, dict):
        raise ValueError("card JSON must be an object")
    return value


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def timestamp(value: str) -> datetime:
    if not isinstance(value, str) or not re.fullmatch(
            r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z", value):
        raise ValueError("time must be an explicit UTC RFC 3339 timestamp")
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _diagnostic(code: str, location: str, message: str, severity: str = "error") -> dict:
    # Never echo source contents, URLs, private reference names or machine paths.
    return {"code": code, "severity": severity, "location": location, "message": message}


def _safe_url(value: str) -> bool:
    try:
        url = urlsplit(value)
        return (url.scheme == "https" and bool(url.hostname) and url.username is None
                and url.password is None and not url.query
                and not re.search(r"[\x00-\x20\x7f<>\"\\]", value)
                and url.port in (None, 443))
    except ValueError:
        return False


def _markdown_anchor(text: str) -> str:
    # Explicitly support ordinary GitHub heading fragments; other markup is
    # unknown rather than silently assumed valid.
    return re.sub(r"[^\w\- ]", "", text.strip().lower()).replace(" ", "-")


def validate_source(source: dict, repository: Path, *, now: str,
                    expected_revision: str, which=shutil.which) -> list[dict]:
    """Check local facts and tool presence only. Never run a declared command.

    The caller independently supplies the represented revision: this is not a
    HEAD-attestation and does not require a source file to know its own commit.
    Every referenced local byte is separately pinned and checked.
    """
    diagnostics = []
    schema = load_json(SCHEMA_PATH)
    errors = sorted(Draft202012Validator(schema, format_checker=FormatChecker()).iter_errors(source),
                    key=lambda item: str(list(item.absolute_path)))
    for error in errors:
        location = "/" + "/".join(map(str, error.absolute_path))
        diagnostics.append(_diagnostic("CARD-SCHEMA", location, "invalid field: " + str(error.validator)))
    if errors:
        return diagnostics
    try:
        clock = timestamp(now)
    except ValueError:
        return [_diagnostic("CARD-CLOCK", "/now", "supply a valid explicit verification clock")]
    if (not isinstance(expected_revision, str) or not re.fullmatch(r"[0-9a-f]{40}", expected_revision)
            or source["repository"]["represented_revision"] != expected_revision):
        diagnostics.append(_diagnostic("CARD-REVISION", "/repository/represented_revision",
                                       "represented revision differs from the independently supplied revision"))
    profile = load_json(PROFILE_PATH)
    kind = source["repository"]["kind"]
    required = set(profile["profiles"][kind]["required_slots"])
    for slot in sorted(required - source["slots"].keys()):
        diagnostics.append(_diagnostic("CARD-SLOT-MISSING", "/slots/" + slot, "required profile slot is missing"))
    if (source["repository"]["visibility"] != "public"
            and source["repository"]["publication"] != "internal"):
        diagnostics.append(_diagnostic("CARD-VISIBILITY", "/repository/publication",
                                       "private or internal cards require an internal-only destination"))
    if kind == "private" and source["repository"]["visibility"] == "public":
        diagnostics.append(_diagnostic("CARD-VISIBILITY", "/repository/kind",
                                       "private profile requires private or internal visibility"))
    references, contents = {}, {}
    for index, reference in enumerate(source["references"]):
        location = f"/references/{index}"
        identifier = reference["id"]
        if identifier in references:
            diagnostics.append(_diagnostic("CARD-REFERENCE-DUPLICATE", location, "reference identifier is repeated"))
            continue
        references[identifier] = reference
        if (source["repository"]["publication"] == "public" and reference["visibility"] != "public"):
            diagnostics.append(_diagnostic("CARD-VISIBILITY", location, "public projection references a non-public source"))
            continue  # Do not read or quote a source that cannot be emitted.
        if "url" in reference:
            if not _safe_url(reference["url"]):
                diagnostics.append(_diagnostic("CARD-LINK-UNSAFE", location, "external reference must be credential-free HTTPS without query data"))
            else:
                diagnostics.append(_diagnostic("CARD-LINK-UNVERIFIED", location,
                                               "remote existence/access is unknown; no request was sent", "warning"))
            continue
        try:
            path = safe_relative_path(reference["path"])
            if path in GENERATED_PATHS:
                raise ValueError("generated output cannot be a canonical input")
            candidate = target_path(repository, path, kind="file")
            if candidate.stat().st_size > MAX_REFERENCE_BYTES:
                raise ValueError("reference exceeds bounds")
            data = read_regular_file(candidate)
            text = data.decode("utf-8")
            contents[identifier] = text
            if digest(data) != reference["sha256"]:
                diagnostics.append(_diagnostic("CARD-REFERENCE-STALE", location,
                                               "canonical bytes differ from the reviewed reference digest"))
            fragment = reference.get("fragment")
            if fragment:
                headings = [_markdown_anchor(match.group(1)) for match in
                            re.finditer(r"^#{1,6}\s+(.+?)\s*#*\s*$", text, re.MULTILINE)]
                if unquote(fragment) not in headings:
                    diagnostics.append(_diagnostic("CARD-LINK-BROKEN", location, "local heading fragment is missing or unsupported"))
        except (MaterializationError, OSError, UnicodeError, ValueError):
            diagnostics.append(_diagnostic("CARD-REFERENCE-MISSING", location,
                                           "local reference is missing, unsafe, non-text or exceeds bounds"))
    def check_ref(identifier, location):
        if identifier not in references:
            diagnostics.append(_diagnostic("CARD-REFERENCE-UNKNOWN", location, "reference identifier is undeclared"))
            return False
        return True
    for name, slot in sorted(source["slots"].items()):
        location = "/slots/" + name
        for identifier in slot["references"]:
            check_ref(identifier, location)
        if slot["state"] == "known" and not slot["references"]:
            diagnostics.append(_diagnostic("CARD-SLOT-UNSUPPORTED", location, "known slot requires canonical references"))
        excerpt = slot.get("excerpt")
        if excerpt:
            identifier = excerpt["reference"]
            if identifier not in slot["references"]:
                diagnostics.append(_diagnostic("CARD-CONTRADICTION", location, "excerpt source is outside the slot references"))
            if check_ref(identifier, location) and excerpt["text"] not in contents.get(identifier, ""):
                diagnostics.append(_diagnostic("CARD-CONTRADICTION", location, "compact excerpt is absent from canonical source bytes"))
    roles = {command["role"] for command in source["commands"]}
    for role in sorted(set(profile["profiles"][kind]["required_commands"]) - roles):
        diagnostics.append(_diagnostic("CARD-COMMAND-MISSING", "/commands", "required command role is missing: " + role))
    seen = set()
    for index, command in enumerate(source["commands"]):
        location = f"/commands/{index}"
        if command["id"] in seen:
            diagnostics.append(_diagnostic("CARD-COMMAND-DUPLICATE", location, "command identifier is repeated"))
        seen.add(command["id"])
        if command["state"] != "known":
            continue
        identifier = command["source"]
        check_ref(identifier, location)
        declaration = command["declaration"]
        try:
            same_argv = shlex.split(declaration) == command["argv"]
        except ValueError:
            same_argv = False
        if not same_argv or declaration not in contents.get(identifier, ""):
            diagnostics.append(_diagnostic("CARD-COMMAND-CONTRADICTION", location,
                                           "exact argv declaration differs from the canonical source"))
        try:
            if command["cwd"] != ".":
                safe_relative_path(command["cwd"])
                if not target_path(repository, command["cwd"], kind="directory").is_dir():
                    raise MaterializationError("working directory is missing")
        except (MaterializationError, OSError):
            diagnostics.append(_diagnostic("CARD-COMMAND-CWD", location, "command working directory is unavailable or unsafe"))
        tools = set(command["tools"])
        if command["argv"][0] not in tools:
            diagnostics.append(_diagnostic("CARD-COMMAND-TOOL", location, "argv executable must be a declared tool"))
        for tool_index, tool in enumerate(command["tools"]):
            if which(tool) is None:
                diagnostics.append(_diagnostic("CARD-TOOL-MISSING", location + f"/tools/{tool_index}",
                                               "a required declared tool is absent"))
    for index, evidence in enumerate(source["evidence"]):
        location = f"/evidence/{index}"
        check_ref(evidence["reference"], location)
        try:
            observed = timestamp(evidence["observed_at"])
            age = (clock - observed).total_seconds()
            if age < 0:
                diagnostics.append(_diagnostic("CARD-EVIDENCE-FUTURE", location, "evidence observation is after the verification clock"))
            elif age > evidence["max_age_seconds"]:
                diagnostics.append(_diagnostic("CARD-EVIDENCE-STALE", location, "evidence exceeds its declared freshness window"))
        except ValueError:
            diagnostics.append(_diagnostic("CARD-EVIDENCE-TIME", location, "evidence timestamp is invalid"))
        if evidence["revision"] != expected_revision:
            diagnostics.append(_diagnostic("CARD-EVIDENCE-REVISION", location,
                                           "historical evidence does not evaluate the represented revision", "warning"))
    if len(render_bundle(source)["ORIENTATION.md"]) > MAX_PROJECTION_BYTES:
        diagnostics.append(_diagnostic("CARD-SIZE", "/slots", "human card exceeds the 16 KiB concise projection budget"))
    return diagnostics


def render_bundle(source: dict) -> dict[str, bytes]:
    """Project already validated shared inputs; no separate manually authored card."""
    profile_bytes = read_regular_file(PROFILE_PATH)
    schema_bytes = read_regular_file(SCHEMA_PATH)
    provenance = {"generator": "egohygiene/holon/repository-card", "generator_version": "1.0.0",
                  "profile_version": "1.0.0", "profile_sha256": digest(profile_bytes),
                  "source_schema_sha256": digest(schema_bytes), "source_sha256": digest(pretty_json_bytes(source)),
                  "ownership": {"generated": sorted(GENERATED_PATHS), "authored": "all canonical reference inputs"}}
    machine = {"schema_version": "holon.repository-card/v1", "source": source, "provenance": provenance}
    repository = source["repository"]
    refs = {item["id"]: item for item in source["references"]}
    def link(identifier):
        item = refs.get(identifier)
        if item is None:
            return "undeclared reference"
        destination = item.get("url", item.get("path", ""))
        if item.get("fragment"):
            destination += "#" + item["fragment"]
        # Escape display text and link delimiters without adding HTML semantics.
        return "[" + identifier + "](<" + destination.replace(">", "%3E").replace("<", "%3C") + ">)"
    lines = ["<!-- Generated by holon.repository-card/v1; edit the typed source and canonical references. -->",
             "# " + repository["id"] + " orientation", "",
             "Profile: `" + repository["kind"] + "` · Visibility: `" + repository["visibility"]
             + "` · Destination: `" + repository["publication"] + "`", "",
             "Represented revision: `" + repository["represented_revision"] + "`.", "",
             "This is a navigation card. Canonical references own the facts; unknown, stale, inferred and blocked remain explicit.", ""]
    for name, slot in sorted(source["slots"].items()):
        title = name.replace("_", " ").capitalize()
        lines.extend(["## " + title + " — " + slot["state"], ""])
        if "excerpt" in slot:
            literal = html.escape(slot["excerpt"]["text"], quote=False).replace("[", "&#91;").replace("`", "&#96;")
            lines.extend(["> " + literal.replace("\n", "\n> "), ""])
        if slot.get("reason"):
            # Free-form reasons are emitted as literal code, not active markup.
            lines.extend(["Reason: " + slot["reason"].replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                          .replace("[", "&#91;").replace("`", "&#96;"), ""])
        if slot["references"]:
            lines.extend(["Sources: " + ", ".join(link(identifier) for identifier in slot["references"]) + ".", ""])
    lines.extend(["## Declared commands", "", "The verifier checks declarations and PATH availability only. Review effects before running a command.", ""])
    for command in source["commands"]:
        lines.append("- **" + command["role"] + " / " + command["id"] + "**: " + command["state"] + ".")
        if command["state"] == "known":
            # argv JSON is exact; no ambiguous shell interpolation is implied.
            lines.extend(["", "  Working directory: `" + command["cwd"] + "`; argv:", "",
                          "  ```json", "  " + json.dumps(command["argv"], ensure_ascii=False), "  ```", "",
                          "  Source: " + link(command["source"]) + "."])
        else:
            lines.append("  " + command["reason"].replace("<", "&lt;").replace("[", "&#91;"))
        lines.append("")
    lines.extend(["## Freshness and ownership", ""])
    if not source["evidence"]:
        lines.extend(["No current evaluation evidence is declared. See the explicit evidence slot.", ""])
    for evidence in source["evidence"]:
        lines.extend(["- " + link(evidence["reference"]) + ": observed `" + evidence["observed_at"]
                      + "`, maximum age `" + str(evidence["max_age_seconds"]) + "` seconds, revision `"
                      + evidence["revision"] + "`."])
    lines.extend(["", "Generator/profile: `1.0.0` / `1.0.0`. Machine provenance and exact source digests: [repository-card.v1.json](repository-card.v1.json).",
                  "Both card files are generated whole files. Canonical documents remain repository-authored; the card grants no authority.", ""])
    return {"ORIENTATION.md": "\n".join(lines).replace("{{", "&#123;&#123;").encode("utf-8"),
            "repository-card.v1.json": pretty_json_bytes(machine).replace(b"{{", b"\\u007b\\u007b")}


def verify_bundle(source: dict, repository: Path) -> list[dict]:
    """Check whole-file ownership marker, machine provenance and exact parity."""
    diagnostics = []
    expected = render_bundle(source)
    for name, data in expected.items():
        try:
            current = read_regular_file(target_path(repository, name, kind="file"))
        except (MaterializationError, OSError):
            diagnostics.append(_diagnostic("CARD-GENERATED-MISSING", "/generated/" + name,
                                           "generated file is unavailable or unsafe"))
            continue
        if name == "ORIENTATION.md" and not current.startswith(b"<!-- Generated by holon.repository-card/v1;"):
            diagnostics.append(_diagnostic("CARD-GENERATED-OWNERSHIP", "/generated/" + name,
                                           "generated ownership marker is missing"))
        if current != data:
            diagnostics.append(_diagnostic("CARD-GENERATED-DRIFT", "/generated/" + name,
                                           "generated projection differs from canonical inputs or provenance"))
    return diagnostics


def write_pack(bundle: dict[str, bytes], output: Path, repository: Path) -> None:
    """Create a new external review pack, never write consumer-owned content."""
    output = validate_path_components(output, kind="directory")
    repository = validate_path_components(repository, kind="directory")
    if output == repository or repository in output.parents or output in repository.parents:
        raise ValueError("pack must be outside the repository and may not contain it")
    if output.exists():
        raise ValueError("pack output must be a new directory")
    output.mkdir(parents=True)
    for name, data in sorted(bundle.items()):
        with (output / name).open("xb") as stream:
            stream.write(data)


def lifecycle_main(argv) -> int:
    """Expose existing generic ownership/recovery with an explicit finite scope."""
    from materialization.repository_card import (
        apply_card_plan, build_card_plan, rollback_card_target, verify_card_target,
    )
    parser = argparse.ArgumentParser(description="Orientation-only Holon plan/apply/verify/rollback; foundation remains unqualified.")
    parser.add_argument("command", choices=["plan", "apply", "verify-owned", "rollback"])
    parser.add_argument("--target", type=Path, required=True)
    parser.add_argument("--source", type=Path)
    parser.add_argument("--manifest", type=Path)
    parser.add_argument("--now")
    parser.add_argument("--expected-revision")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--plan", type=Path)
    parser.add_argument("--reviewed-plan-id")
    parser.add_argument("--expected-state-sha256")
    args = parser.parse_args(argv)
    try:
        if args.command in {"plan", "apply"}:
            if any(getattr(args, key) is None for key in ["source", "manifest", "now", "expected_revision"]):
                raise ValueError("source, manifest, clock and revision are required")
            source, manifest = load_json(args.source), load_json(args.manifest)
        if args.command == "plan":
            if args.output is None:
                raise ValueError("plan output is required")
            output = validate_path_components(args.output, kind="file")
            target = validate_path_components(args.target, kind="directory")
            if output == target or target in output.parents or output.exists():
                raise ValueError("plan requires a new external output")
            if output in {args.source.absolute(), args.manifest.absolute()}:
                raise ValueError("plan cannot alias an input")
            plan = build_card_plan(manifest, source, args.target, project=ROOT,
                                   now=args.now, expected_revision=args.expected_revision)
            output.parent.mkdir(parents=True, exist_ok=True)
            with output.open("xb") as stream:
                stream.write(pretty_json_bytes(plan))
            conflict = bool(plan["summary"].get("conflict"))
            print(json.dumps({"status": "conflict" if conflict else "preview", "plan_id": plan["plan_id"],
                              "summary": plan["summary"], "qualification": "orientation-only",
                              "foundation_qualification": "unqualified"}, sort_keys=True))
            return 1 if conflict else 0
        if args.command == "apply":
            if args.plan is None or args.reviewed_plan_id is None:
                raise ValueError("apply requires exact reviewed plan")
            state = apply_card_plan(load_json(args.plan), manifest, source, args.target, project=ROOT,
                                    now=args.now, expected_revision=args.expected_revision,
                                    reviewed_plan_id=args.reviewed_plan_id)
            print(json.dumps({"status": "applied-or-noop", "plan_id": state["plan_id"],
                              "qualification": "orientation-only", "foundation_qualification": "unqualified"}, sort_keys=True))
            return 0
        if args.command == "verify-owned":
            if verify_card_target(args.target, project=ROOT):
                raise MaterializationError("owned target differs from recorded state")
            print(json.dumps({"status": "verified", "qualification": "orientation-only",
                              "foundation_qualification": "unqualified"}, sort_keys=True))
            return 0
        if args.expected_state_sha256 is None or not re.fullmatch(r"[0-9a-f]{64}", args.expected_state_sha256):
            raise ValueError("rollback requires the reviewed exact state digest")
        rollback_card_target(args.target, project=ROOT, expected_state_sha256=args.expected_state_sha256)
        print(json.dumps({"status": "rolled-back", "qualification": "orientation-only"}, sort_keys=True))
        return 0
    except (MaterializationError, OSError, ValueError, KeyError, TypeError):
        print(json.dumps({"status": "blocked", "diagnostics": [_diagnostic("CARD-LIFECYCLE", "/",
                          "plan, scope, source, target or recovery guard failed; reverify exact inputs before retrying")]}, sort_keys=True))
        return 1


def main(argv=None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if argv and argv[0] in {"plan", "apply", "verify-owned", "rollback"}:
        return lifecycle_main(argv)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["verify", "pack"])
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--repository", type=Path, required=True)
    parser.add_argument("--now", required=True, help="explicit UTC RFC3339 verification clock")
    parser.add_argument("--expected-revision", required=True, help="independently selected immutable source revision")
    parser.add_argument("--output", type=Path, help="new external rendered-pack directory (pack only)")
    parser.add_argument("--check-generated", action="store_true", help="also verify exact generated files and ownership markers")
    args = parser.parse_args(argv)
    try:
        if (args.command == "pack") != (args.output is not None):
            raise ValueError("only pack requires --output")
        source = load_json(args.source)
        diagnostics = validate_source(source, args.repository, now=args.now, expected_revision=args.expected_revision)
        if args.check_generated and not any(item["severity"] == "error" for item in diagnostics):
            diagnostics.extend(verify_bundle(source, args.repository))
        valid = not any(item["severity"] == "error" for item in diagnostics)
        if valid and args.command == "pack":
            write_pack(render_bundle(source), args.output, args.repository)
        print(json.dumps({"schema_version": "holon.repository-card-verification/v1",
                          "status": "verified" if valid else "blocked", "diagnostics": diagnostics,
                          "commands_executed": False, "network_used": False}, sort_keys=True, indent=2))
        return 0 if valid else 1
    except (MaterializationError, OSError, ValueError) as error:
        # Keep malformed/private input contents out of terminal diagnostics.
        print(json.dumps({"schema_version": "holon.repository-card-verification/v1", "status": "blocked",
                          "diagnostics": [_diagnostic("CARD-INPUT", "/", "input or output is unavailable, unsafe or malformed")],
                          "commands_executed": False, "network_used": False}, sort_keys=True, indent=2))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
