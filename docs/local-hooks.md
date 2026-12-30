# Local Git hooks 1.0.0

Select `local-hooks` in `capabilities.include` using the
[developer profiles guide](developer-profiles.md) and
[example manifest](../examples/developer-profiles.manifest.json).
The [three source files](../blueprints/local-hooks/files) land in a consumer
checkout. Materializing them does not install a Git hook. Skip this capability
when a repository already owns its hooks or depends on Git LFS push handling.

## First run

Use a trusted, dedicated Linux checkout with Git, Python 3.10+ and standalone
Lefthook **2.3.3** on PATH. Task is optional. Review the generated files and
any existing project or developer overrides as executable code. Run at the
consumer root.

```sh
task --taskfile .config/holon/hooks/Taskfile.yml hooks:validate
task --taskfile .config/holon/hooks/Taskfile.yml hooks:run
task --taskfile .config/holon/hooks/Taskfile.yml hooks:install
```

Without Task use `python3 .config/holon/hooks/lifecycle.py` followed by
`validate`, `run pre-commit`, `install`, or `uninstall`. For a message check,
pass `run commit-msg "path to message"`. For the current tip use `run pre-push`.
Only `install` creates launchers. It requires an ordinary dedicated checkout
with default hooks and info directories. Existing foreign or modified hooks,
custom `core.hooksPath`, linked worktrees and alternate main configurations
require a manual decision. Run lifecycle changes with Git idle.

The installer appends developer-only ignore patterns to `.git/info/exclude`
without changing `.gitignore`. After installation verify
`git check-ignore -v lefthook-local.json` before writing an override.
Tracked overrides are rejected. A failed installation restores the previous
exclude bytes or absence if its write is still intact. Concurrent edits are
preserved for manual reconciliation. The ignores intentionally survive uninstall
to avoid accidentally staging personal files. Remove the marked four-line
pattern block manually only after checking for remaining overrides.

## Checks to reproduce

| Event | Independent local command | Boundary |
| --- | --- | --- |
| pre-commit | `git diff --cached --check` | Only additions in the index. Git handles path quoting, rename and partial staging. Hook output suppresses changed lines. |
| commit-msg | `test -s "$message_path"` | The pending file travels as a quoted argument and then as `HOLON_COMMIT_MSG`. Git still checks empty messages. |
| pre-push | `git diff-tree --root --check -r HEAD` | One current tip, including root commits. Merge commits, other pushed refs and earlier history need CI coverage. |

Keep full checks, security scans and release or deployment gates in canonical
repository tasks and Relay. Run the same underlying validators directly in CI,
including `git diff --check "$base" "$head" --` with the verified PR range for
whitespace. A local bypass must never change a required result. The base
profile carries no exclusive validation or organization-wide commit grammar.
Where an accepted Conventional Commit policy applies, route the consumer's
existing commitlint task through the message overlay and validate the full
commit range separately in CI. EgoLint's checked-out Husky example delegates
to its own commitlint task. Do not run two managers on one checkout.

## Extend a repository

The generated `lefthook.json` extends one optional repository-local
`.config/holon/hooks/project.json`. Commit and review that overlay separately.
For example, a JavaScript repository can reuse a bounded check with no install.

```json
{
  "pre-commit": {
    "jobs": [
      {
        "name": "syntax",
        "glob": "scripts/check.mjs",
        "run": "node --check scripts/check.mjs",
        "fail_text": "Reproduce with node --check scripts/check.mjs."
      }
    ]
  }
}
```

Use a root ignored `lefthook-local.json` with the same structure and unique
job names for personal conveniences. Only the three event groups are accepted
in overlays. The baseline rejects nested extension or remote declarations at
the overlay root. A job is still an arbitrary command, so review it and every
script it calls. Keep commands offline, read-only, non-interactive and fast.
Globs select staged paths. A program reading from disk sees worktree content
unless its own canonical interface reads Git's index. Avoid file fixers on
partially staged work.

Installers, package-runner fallbacks, auto-restaging, implicit LFS work and
automatic hook synchronization stay off the normal path. The launcher checks
the exact binary version and sets `GIT_NO_LAZY_FETCH=1`. Do not run
`lefthook install` directly here. The upstream generated shell launcher may
probe package managers and alternate installations if the binary disappears.

## Provision, recover and remove

Use a verified [upstream release](https://github.com/evilmartians/lefthook/releases/tag/v2.3.3)
or a reviewed platform archive. The Linux qualification used
`npm pack --ignore-scripts lefthook-linux-x64@2.3.3` outside the repository.
Only `package/bin/lefthook` is needed on PATH. Verify the archive's provenance
and compare the extracted binary's SHA-256 before installing it in a trusted
directory. The following digests identify the npm platform artifacts inspected
for this evaluation. Realm or the consumer provisions the tool separately
from Git operations.

| npm platform package at 2.3.3 | Binary SHA-256 | Observation |
| --- | --- | --- |
| lefthook-linux-x64 | `ffb40e5f44680b2ba8c83ab9a76cddbb5da4b171f407a0d2e1cb7efc79e512d0` | Executed |
| lefthook-linux-arm64 | `2df0e7a0cddb45793ae4f8308d7ac19a3fcaa208bfebcbc06d13531862b6175a` | Inspected ELF only |
| lefthook-darwin-arm64 | `57171d3552137181dd8259f00928b6ce4928016680c72a262e1c0fa0f2c09722` | Inspected Mach-O only |
| lefthook-darwin-x64 | `5bd41843363768576f876f9485b42e76907752ad783a44c52a160d634551dc09` | Inspected Mach-O only |

For a missing binary, fix PATH in the process starting Git. Reopen GUI clients
after updating their environment. Use `LEFTHOOK=0 git commit …` only for
an emergency, record the reason, and rerun the underlying commands. For a
broken pin or a changed hook, inspect and preserve local changes first.

Before upgrading, rolling back, switching to a branch without the profile,
or removing the capability, run
`task --taskfile .config/holon/hooks/Taskfile.yml hooks:uninstall`. It works
without Lefthook and only removes exact managed launcher bytes. Retain or
retire repository extension files deliberately. Review the new Holon preview
and runner pin together and repeat validation before installing again.
Restore the prior reviewed profile and binary together to undo an upgrade.
The installer uses exclusive creation and preflights conflicts. It cannot
serialize concurrent edits or sandbox a repository.

## Assessment and qualification

[ADR-0013](../DECISIONS.md#adr-0013-offer-lefthook-as-a-local-adapter-for-canonical-checks)
proposes an **opt-in adapter**. The no-hook path has the fewest dependencies.
The inspected EgoLint checkout at `f14f7fd` includes Husky and pre-commit,
and Reflector at `4cf36a9` includes pre-commit. Retaining their established
commands avoids competing ownership. Husky fits a JavaScript bootstrap.
Pre-commit can provision language environments. Lefthook instead provides a
single executable across languages with [local extends](https://lefthook.dev/configuration/extends/).
A generated local config keeps the reviewed version available offline.
[Remotes](https://lefthook.dev/configuration/remotes/) would require a pinned
review and an additional fetch/cache lifecycle, so v1 excludes them.

Reproduce from the Holon root. The standard suite uses a small runner double
for lifecycle guards. Install the pinned binary and Task for real hook tests.
The native suite additionally expects Node, rustfmt and Dart.

```sh
python3 -B tests/test_local_hooks.py -v
HOLON_HOOKS_POLYGLOT=1 python3 -B tests/test_local_hooks.py -v
```

On 2026-12-27 all twelve tests passed on Linux x86-64 with Git 2.52.0,
Python 3.12.14, Task 3.54.0 and Lefthook 2.3.3. A disposable mixed repository
ran real Node 24.19.0 syntax checks, rustfmt 1.9.0, Dart 3.12.2 formatting
from Flutter 3.44.2, Python AST and JSON checks, and shell syntax checks.
A documentation and configuration case exercised whitespace and partial
staging without a language project. A bad overlay input failed. A bare local
remote accepted a clean push and rejected an intentionally bypassed bad tip.

A network-isolated Linux Bubblewrap run with a read-only source, disposable
temporary root, Git 2.47.3 and Python 3.13.5 passed eleven tests. It omitted the
optional native toolchains. Native macOS, VS Code or GUI commits, and the
full Dev Container lifecycle remain unverified. Docker could not create a
container due to storage pressure. Before a default rollout, repeat the suite
in a fresh Dev Container and on macOS, verify staged and rejected commits
through the GUI, then uninstall, rebuild the environment and repeat offline.

## Collect a local qualification result

From the **Holon source root**, use a trusted checkout and pre-provision
Git, Python 3.10+ as `python3`, `sh`, standalone Lefthook 2.3.3, Task v3,
Node, rustfmt and the Dart SDK. Put their directories on PATH using absolute
paths. The Rust overlay supports an existing rustup toolchain through
`RUSTUP_HOME` and `RUSTUP_TOOLCHAIN`. It disables rustup auto-install.
Provide the SDK executables directly if a wrapper would download dependencies.
No tool installer or hosted runner is invoked by the qualification script.

Run the command matching the environment you have prepared. The script
observes the kernel family. Your argument declares the context. It cannot
detect a rebuilt container, prove network isolation or verify a GUI session.

```sh
# On a native macOS or Linux machine
python3 -I -B tools/qualify_local_hooks.py native

# Inside the rebuilt Linux Dev Container
python3 -I -B tools/qualify_local_hooks.py devcontainer
```

The [command](../tools/qualify_local_hooks.py) runs the existing
[Git suite](../tests/test_local_hooks.py) with native overlays enabled.
It uses disposable repositories and a local bare Git remote. The integration
cases require a real runner with the exact version, Task entry points, staged
checks, a rejected commit with unchanged HEAD, bypassed commits, rejected
pushes, uninstall, reinstall and language-specific commands. Mocked runner
cases still cover installer failures. The worker has a five-minute limit
and the individual fixture commands have a 30-second limit. Only one JSON
summary goes to stdout. It excludes absolute paths and raw child output.

| Exit | Status | Interpretation |
| --- | --- | --- |
| 0 | `passed` | The complete CLI suite passed here. |
| 1 | `failed` | A test or its worker failed. Check the runner pin and reproduce with the verbose commands above in a private terminal. |
| 2 | `blocked` | Invalid context, unavailable tools, timeout, skipped checks or incomplete execution. Inspect the reason and retry. |

Run once per native platform and again inside a freshly rebuilt container.
Repeat with network access disabled externally. Record each result with the
reviewed Holon commit, sanitized tool versions and isolation method in the
[qualification issue](https://github.com/egohygiene/holon/issues/116).
Review reports before sharing and omit machine details and raw test logs.

Keep GUI verification separate. In a disposable consumer, install the
profile explicitly, stage a file with trailing spaces in the GUI, disable
automatic whitespace fixes, and verify the commit fails with the canonical
command and unchanged HEAD. Stage a clean correction and confirm a successful
commit. Uninstall, reinstall and repeat after restarting the client or
rebuilding the container. Check the same canonical validators in consumer CI
separately. Neither manual check changes the scope of a CLI pass.
