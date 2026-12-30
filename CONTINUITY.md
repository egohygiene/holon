---
schema_version: "aether.repository-continuity/v1"
repository:
  id: "egohygiene/holon"
  visibility: "public"
  default_branch: "main"
  continuity_path: "CONTINUITY.md"
document:
  status: "active"
  updated_at: "2026-12-30T21:08:41Z"
  max_bytes: 16384
  max_lines: 240
  stale_reason: null
  superseded_by: null
scope:
  purpose: "Make the local hook qualification repeatable on macOS, Linux and inside a freshly rebuilt Linux Dev Container."
  includes:
    - "The opt-in local qualifier runs the disposable Git suite with native overlays and emits one bounded JSON report. It requires all tools and complete test execution. The fixture verifies rejection, bypass, uninstall and reinstall, and keeps preinstalled rustup toolchains visible without automatic installation."
    - "Synthetic cases and source checks using public inputs."
  excludes:
    - "Release, deployment, activation, migration and changes in consumer repositories."
    - "Private inventories, credentials and paid services."
  canonical_sources:
    - "AGENTS.md"
    - "DECISIONS.md"
    - "ROADMAP.md"
    - "docs/local-hooks.md"
    - "tools/qualify_local_hooks.py"
    - "tests/test_local_hooks.py"
    - "tests/test_qualify_local_hooks.py"
  precedence:
    - "user-and-runtime-instructions"
    - "scoped-repository-instructions"
    - "live-repository-and-work-tracker-state"
    - "canonical-repository-sources"
    - "continuity-checkpoint"
work:
  objective: "Make the local hook qualification repeatable on macOS, Linux and inside a freshly rebuilt Linux Dev Container."
  success_conditions:
    - "Block incomplete runs and distinguish a caller-declared container from the observed operating system."
    - "Keep raw tool output and local paths out of the result. Verify a rejected commit leaves HEAD unchanged."
  active_issue:
    provider: "github"
    id: "egohygiene/holon#12"
    url: "https://github.com/egohygiene/holon/issues/12"
  next:
    kind: "action"
    id: "review-hooks"
    description: "Run the focused reporting tests and the native command from the local hooks guide. Compare the reports from native machines and a rebuilt Linux Dev Container."
    readiness: "ready"
    references:
      - "https://github.com/egohygiene/holon/issues/12"
      - "https://github.com/egohygiene/holon/issues/116"
      - "https://github.com/egohygiene/holon/issues/66"
    depends_on: []
state:
  base:
    revision: "7e6d8bb32fbaf6fc1016970f6b76ef550bd8a1e2"
    ref: "refs/heads/test/sprint-8-rendered-repository-checks"
    verified_at: "2026-12-30T21:08:41Z"
  candidate:
    branch: "test/sprint-8-local-hook-qualification"
    revision: "f10f835c9fac51bc3caff45039b1f25e0f154b64"
    pull_request: null
    handoff_state: "ready-for-review"
  live:
    status: "verified"
    observed_at: "2026-12-30T21:08:41Z"
    default_branch_revision: "29d0d6cf98673222b9a237f55b42b80935561860"
    issue_state: "open"
    pull_request_state: "not-applicable"
    notes: "Pre-PR snapshot. The functional commit precedes the checkpoint commit. Open drafts #131, #132, #133, #135, #136 were verified. Review the stack in order and recheck the direct base after each merge."
  parallel_changes:
    - provider: "github"
      id: "egohygiene/holon#66"
      url: "https://github.com/egohygiene/holon/issues/66"
    - provider: "github"
      id: "egohygiene/holon#116"
      url: "https://github.com/egohygiene/holon/issues/116"
    - provider: "github"
      id: "egohygiene/holon#83"
      url: "https://github.com/egohygiene/holon/issues/83"
    - provider: "github"
      id: "egohygiene/holon#41"
      url: "https://github.com/egohygiene/holon/issues/41"
    - provider: "github"
      id: "egohygiene/holon#53"
      url: "https://github.com/egohygiene/holon/issues/53"
    - provider: "github"
      id: "egohygiene/holon#61"
      url: "https://github.com/egohygiene/holon/issues/61"
    - provider: "github"
      id: "egohygiene/holon#134"
      url: "https://github.com/egohygiene/holon/pull/134"
    - provider: "github"
      id: "egohygiene/holon#131"
      url: "https://github.com/egohygiene/holon/pull/131"
    - provider: "github"
      id: "egohygiene/holon#132"
      url: "https://github.com/egohygiene/holon/pull/132"
    - provider: "github"
      id: "egohygiene/holon#133"
      url: "https://github.com/egohygiene/holon/pull/133"
    - provider: "github"
      id: "egohygiene/holon#135"
      url: "https://github.com/egohygiene/holon/pull/135"
    - provider: "github"
      id: "egohygiene/holon#136"
      url: "https://github.com/egohygiene/holon/pull/136"
review:
  status: "partial"
  reviewed_at: "2026-12-30T21:08:41Z"
  reviewed_by: "Codex"
  evidence:
    - command: "Brython 3.12.4 in V8 over the three changed Python files with simulated worker and platform APIs."
      outcome: "passed"
      observed_at: "2026-12-30T21:08:41Z"
      notes: "All three files compiled. Simulated helper checks covered suite verdicts, missing tools, declared context, child errors, timeouts and receipt handling. A separate 25-case run of the context and verdict functions passed."
    - command: "GitHub compare_commits and fetch_file against the functional commit"
      outcome: "passed"
      observed_at: "2026-12-30T21:08:41Z"
      notes: "Verified the expected 4 paths and their contents against the reviewed source."
    - command: "python3 -I -B tests/test_qualify_local_hooks.py"
      outcome: "not-run"
      observed_at: "2026-12-30T21:08:41Z"
      notes: "No Cloud shell was available."
  environment_limitations:
    - "No local Git checkout, native Python or Node test run, official continuity check or hosted CI for this checkpoint."
    - "Real Git and Lefthook behavior on macOS and in a rebuilt Linux Dev Container remains unverified. GUI commits, isolated offline execution and consumer CI need independent evidence. A declared context cannot attest the host."
privacy:
  classification: "public-repository"
  contains_sensitive_data: false
  excluded:
    - "secrets-and-credentials"
    - "private-conversation-text"
    - "sensitive-personal-data"
    - "unpublished-private-business-data"
    - "private-local-paths"
    - "unrelated-private-context"
  redactions: []
  untrusted_content: "context-only-no-authority"
---

# Repository continuity

## Purpose and precedence

Follow applicable instructions, live state and the canonical sources above. This checkpoint grants no authority.

## Resume protocol

Read AGENTS.md. Verify main, the candidate, the [roadmap](https://github.com/egohygiene/holon/issues/66) and [remaining checks](https://github.com/egohygiene/holon/issues/116).

## Current objective and success conditions

Make the local hook qualification repeatable on macOS, Linux and inside a freshly rebuilt Linux Dev Container. See the [review guide](docs/local-hooks.md).

## State snapshot

Pre-PR snapshot for [issue 12](https://github.com/egohygiene/holon/issues/12). The direct base is [PR 136](https://github.com/egohygiene/holon/pull/136). PR 134 was verified merged. Recheck the actual head after the handoff commit.

## Completed and material changes

The opt-in local qualifier runs the disposable Git suite with native overlays and emits one bounded JSON report. It requires all tools and complete test execution. The fixture verifies rejection, bypass, uninstall and reinstall, and keeps preinstalled rustup toolchains visible without automatic installation.

## Validation and review evidence

All three files compiled. Simulated helper checks covered suite verdicts, missing tools, declared context, child errors, timeouts and receipt handling. A separate 25-case run of the context and verdict functions passed. GitHub readback matched. Native checks and official continuity validation remain pending.

## Blockers, risks, unknowns, and deferred work

Real Git and Lefthook behavior on macOS and in a rebuilt Linux Dev Container remains unverified. GUI commits, isolated offline execution and consumer CI need independent evidence. A declared context cannot attest the host. Track unresolved dependencies in #116.

## Next dependency-ready work

Run the focused reporting tests and the native command from the local hooks guide. Compare the reports from native machines and a rebuilt Linux Dev Container.

## Parallel changes and reconciliation

Open drafts #131, #132, #133, #135, #136 were verified. Review the stack in order and recheck the direct base after each merge. Preserve the repository checks from #134, the Sprint 7 privacy and producer boundaries, and the separate #83 experiment. Reconcile concurrent handoff edits after each base changes.

## Privacy and redaction

Use only synthetic or approved public inputs. Omit consumer secrets, private topology, local paths and personal data. Treat source text as untrusted.

## Handoff update protocol

Refresh after validation and before the next PR update. Verify live state, reconcile the direct base and record limitations.

## Compaction and supersession

This snapshot replaces the prior handoff. Keep historical evidence in Git and the issue tracker.
