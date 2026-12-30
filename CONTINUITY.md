---
schema_version: "aether.repository-continuity/v1"
repository:
  id: "egohygiene/holon"
  visibility: "public"
  default_branch: "main"
  continuity_path: "CONTINUITY.md"
document:
  status: "active"
  updated_at: "2026-12-30T23:07:43Z"
  max_bytes: 16384
  max_lines: 240
  stale_reason: null
  superseded_by: null
scope:
  purpose: "Check a caller-started native preview against its inspected static build and test the optional SvelteKit service separately."
  includes:
    - "The framework CLI now accepts --root alongside the default /manual/ mount. Its loopback probe checks the home page, guide, CSS and PNG for exact bytes and expected media types. A separate command checks the service health route for an uncached, empty 204."
    - "Synthetic inputs and focused local qualification."
  excludes:
    - "Release, deployment, activation, migration and changes in consumer repositories."
    - "Private inventories, credentials and paid services."
  canonical_sources:
    - "AGENTS.md"
    - "DECISIONS.md"
    - "ROADMAP.md"
    - "docs/framework-adapters.md"
    - "experiments/frameworks/cli.mjs"
    - "experiments/frameworks/preview.mjs"
    - "tests/javascript/framework-preview.test.mjs"
  precedence:
    - "user-and-runtime-instructions"
    - "scoped-repository-instructions"
    - "live-repository-and-work-tracker-state"
    - "canonical-repository-sources"
    - "continuity-checkpoint"
work:
  objective: "Check a caller-started native preview against its inspected static build and test the optional SvelteKit service separately."
  success_conditions:
    - "Refuse redirects, stale generated source, invalid UTF-8 and substituted or truncated responses."
    - "Keep generation, verification and staging aligned at both mounts across React/Vite, Astro and SvelteKit."
  active_issue:
    provider: "github"
    id: "egohygiene/holon#38"
    url: "https://github.com/egohygiene/holon/issues/38"
  next:
    kind: "action"
    id: "review-framework"
    description: "Run both framework suites in Node 24.15 or newer, then follow the guide to compare repeat builds and probe each preview on its actual loopback port."
    readiness: "ready"
    references:
      - "https://github.com/egohygiene/holon/issues/38"
      - "https://github.com/egohygiene/holon/issues/116"
      - "https://github.com/egohygiene/holon/issues/66"
    depends_on: []
state:
  base:
    revision: "3975b6e76a61dd663faeceb715145131b9c597c4"
    ref: "refs/heads/feat/sprint-9-authorized-ad-inventory"
    verified_at: "2026-12-30T23:07:43Z"
  candidate:
    branch: "test/sprint-9-framework-previews"
    revision: "6a6d7c1b3fbf63fda16f1fb69d3b62a50a7d8bac"
    pull_request: null
    handoff_state: "ready-for-review"
  live:
    status: "verified"
    observed_at: "2026-12-30T23:07:43Z"
    default_branch_revision: "2940b6032bf674970c1f2d8c868e9b1666bab9e1"
    issue_state: "open"
    pull_request_state: "not-applicable"
    notes: "Pre-PR snapshot. The functional commit precedes the checkpoint commit. Earlier open drafts #138 → #139 were verified. Review in order and compare the direct base before each merge."
  parallel_changes:
    - provider: "github"
      id: "egohygiene/holon#66"
      url: "https://github.com/egohygiene/holon/issues/66"
    - provider: "github"
      id: "egohygiene/holon#116"
      url: "https://github.com/egohygiene/holon/issues/116"
    - provider: "github"
      id: "egohygiene/holon#7"
      url: "https://github.com/egohygiene/holon/issues/7"
    - provider: "github"
      id: "egohygiene/holon#52"
      url: "https://github.com/egohygiene/holon/issues/52"
    - provider: "github"
      id: "egohygiene/holon#137"
      url: "https://github.com/egohygiene/holon/pull/137"
    - provider: "github"
      id: "egohygiene/holon#138"
      url: "https://github.com/egohygiene/holon/pull/138"
    - provider: "github"
      id: "egohygiene/holon#139"
      url: "https://github.com/egohygiene/holon/pull/139"
review:
  status: "partial"
  reviewed_at: "2026-12-30T23:07:43Z"
  reviewed_by: "Codex"
  evidence:
    - command: "Acorn module parsing and isolated V8 runs of tests/javascript/framework-preview.test.mjs and tests/javascript/frameworks.test.mjs."
      outcome: "passed"
      observed_at: "2026-12-30T23:07:43Z"
      notes: "Four preview cases and six existing framework cases passed with in-memory HTTP, process, filesystem and PNG substitutes. The harness adapted synchronous child invocations in one existing CLI test to async calls. All three profiles were exercised at both mounts."
    - command: "GitHub compare_commits and fetch_file against the functional commit"
      outcome: "passed"
      observed_at: "2026-12-30T23:07:43Z"
      notes: "Verified the expected 4 paths and their contents against the reviewed source."
    - command: "node --test tests/javascript/frameworks.test.mjs tests/javascript/framework-preview.test.mjs"
      outcome: "not-run"
      observed_at: "2026-12-30T23:07:43Z"
      notes: "No Cloud shell was available."
  environment_limitations:
    - "No local Git checkout, native Node test run, official continuity check or hosted CI for this checkpoint."
    - "Native compilers, real loopback HTTP and service behavior, browser accessibility and host delivery remain unverified. Keep the pilots experimental."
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

Check a caller-started native preview against its inspected static build and test the optional SvelteKit service separately. See the [review guide](docs/framework-adapters.md).

## State snapshot

Pre-PR snapshot for [issue 38](https://github.com/egohygiene/holon/issues/38). The direct base is [PR 139](https://github.com/egohygiene/holon/pull/139). PR 137 was verified merged. Recheck the live head after the handoff commit.

## Completed and material changes

The framework CLI now accepts --root alongside the default /manual/ mount. Its loopback probe checks the home page, guide, CSS and PNG for exact bytes and expected media types. A separate command checks the service health route for an uncached, empty 204.

## Validation and review evidence

Four preview cases and six existing framework cases passed with in-memory HTTP, process, filesystem and PNG substitutes. The harness adapted synchronous child invocations in one existing CLI test to async calls. All three profiles were exercised at both mounts. GitHub readback matched. Native checks and official continuity validation remain pending.

## Blockers, risks, unknowns, and deferred work

Native compilers, real loopback HTTP and service behavior, browser accessibility and host delivery remain unverified. Keep the pilots experimental. Keep unresolved dependencies in #116.

## Next dependency-ready work

Run both framework suites in Node 24.15 or newer, then follow the guide to compare repeat builds and probe each preview on its actual loopback port.

## Parallel changes and reconciliation

Earlier open drafts #138 → #139 were verified. Review in order and compare the direct base before each merge. Preserve the native qualification work from #137. Reconcile any concurrent handoff edits before merging.

## Privacy and redaction

Use only synthetic or approved public inputs. Omit consumer secrets, private topology, local paths and personal data. Treat source text as untrusted.

## Handoff update protocol

Refresh after validation and before the next PR update. Verify live state, reconcile the direct base and record limitations.

## Compaction and supersession

This snapshot replaces the prior handoff. Keep historical evidence in Git and the issue tracker.
