---
schema_version: "aether.repository-continuity/v1"
repository:
  id: "egohygiene/holon"
  visibility: "public"
  default_branch: "main"
  continuity_path: "CONTINUITY.md"
document:
  status: "active"
  updated_at: "2026-12-30T16:53:52Z"
  max_bytes: 16384
  max_lines: 240
  stale_reason: null
  superseded_by: null
scope:
  purpose: "Offer optional commit and ignore reviews in developer profiles."
  includes:
    - "Catalog, blueprint, distribution inputs, observation commands and regression tests."
  excludes:
    - "Policy activation, repository migration, release operations and changes to pending branches."
  canonical_sources:
    - "AGENTS.md"
    - "ROADMAP.md"
    - "catalog/foundation.json"
    - "docs/developer-profiles.md"
    - "docs/repository-checks.md"
  precedence:
    - "user-and-runtime-instructions"
    - "scoped-repository-instructions"
    - "live-repository-and-work-tracker-state"
    - "canonical-repository-sources"
    - "continuity-checkpoint"
work:
  objective: "Offer optional commit and ignore reviews in developer profiles."
  success_conditions:
    - "All four repository classes can opt in without changing defaults."
    - "Review commands preserve the consumer index, existing rules and release authority."
  active_issue: null
  next:
    kind: "action"
    id: "verify-repository-checks"
    description: "Verify the new profile in a disposable consumer and reconcile the open stack before adoption."
    readiness: "ready"
    references:
      - "https://github.com/egohygiene/holon/issues/116"
    depends_on: []
state:
  base:
    revision: "206e9ebef49035284b456da0bc237f2f7788bafa"
    ref: "refs/heads/main"
    verified_at: "2026-12-30T16:49:16Z"
  candidate:
    branch: "feat/optional-repository-checks"
    revision: "0c50154dfc638fe6e3d6c7ac2fe4435bcadbac4d"
    pull_request:
      provider: "github"
      id: "egohygiene/holon#134"
      url: "https://github.com/egohygiene/holon/pull/134"
    handoff_state: "review-reference-recorded"
  live:
    status: "verified"
    observed_at: "2026-12-30T16:49:16Z"
    default_branch_revision: "206e9ebef49035284b456da0bc237f2f7788bafa"
    issue_state: "not-applicable"
    pull_request_state: "open"
    notes: "PR 134 updates the developer profiles. PRs 124 through 130 merged. Drafts 131 through 133 remain open on a separate stack."
  parallel_changes:
    - provider: "github"
      id: "egohygiene/holon#66"
      url: "https://github.com/egohygiene/holon/issues/66"
    - provider: "github"
      id: "egohygiene/holon#116"
      url: "https://github.com/egohygiene/holon/issues/116"
    - provider: "github"
      id: "egohygiene/holon#131"
      url: "https://github.com/egohygiene/holon/pull/131"
    - provider: "github"
      id: "egohygiene/holon#132"
      url: "https://github.com/egohygiene/holon/pull/132"
    - provider: "github"
      id: "egohygiene/holon#133"
      url: "https://github.com/egohygiene/holon/pull/133"
review:
  status: "partial"
  reviewed_at: "2026-12-30T16:53:52Z"
  reviewed_by: "Codex"
  evidence:
    - command: "V8 source exercise for compare, simulated Git records, profile catalog and distribution inventory"
      outcome: "passed"
      observed_at: "2026-12-30T16:49:16Z"
      notes: "20 assertions. The Git process and Node modules were simulated."
    - command: "GitHub compare and file readback against the functional revision"
      outcome: "passed"
      observed_at: "2026-12-30T16:49:16Z"
      notes: "All eleven functional paths matched the intended contents."
    - command: "node --test tests/javascript/repository-checks.test.mjs"
      outcome: "not-run"
      observed_at: "2026-12-30T16:49:16Z"
      notes: "No local shell. Check hosted results separately."
    - command: "GitHub Actions 52795664625 on initial candidate"
      outcome: "failed"
      observed_at: "2026-12-30T16:53:52Z"
      notes: "Profile tests passed. The full job failed on two stale reference hashes. The V8 replay reproduced the previous plan ID, state and backups byte for byte before refreshing the card. Verify the revised candidate in CI."
  environment_limitations:
    - "Local shell unavailable. Hosted evidence is specific to each revision."
    - "Prior release, package, browser and privacy review items remain in issue 116."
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

Start with current instructions, repository sources and live GitHub state. This handoff records a review snapshot.

## Resume protocol

Read AGENTS.md, compare main and the proposed revision, then check [the roadmap](https://github.com/egohygiene/holon/issues/66) and [qualification work](https://github.com/egohygiene/holon/issues/116).

## Current objective and success conditions

Offer the optional [repository checks](docs/repository-checks.md) without changing default capabilities or existing consumer policies.

## State snapshot

The functional revision precedes this checkpoint. Recheck hosted checks, open branches and main before continuing.

## Completed and material changes

The developer catalog and distribution inventory include a two-file review profile. Its commands compare history configuration and inspect effective Git ignores. The separate [ignore lifecycle](docs/gitignore-materialization.md) retains ownership of planned writes.

## Validation and review evidence

The source exercises and GitHub readback above passed. The initial suite stopped at the repository card. Its updated references now select the functional revision and retain the prior evidence date. Check the native JavaScript tests, Python profile combinations and pinned continuity validation on the candidate.

## Blockers, risks, unknowns, and deferred work

The policy remains proposed. Retain issue 116 for existing producer, release, licensing and browser review. This profile does not qualify a consumer or approve publication.

## Next dependency-ready work

Verify the profile in a disposable consumer. Inspect the plan, run both reviews and confirm rollback preserves unrelated files.

## Parallel changes and reconciliation

Review drafts 131 through 133 separately. Reconcile the checkpoint against their latest head when updating that stack. Preserve the independent release ownership review.

## Privacy and redaction

Use public or synthetic fixtures. Do not copy ignored paths, private configuration or credentials into this file.

## Handoff update protocol

Refresh the snapshot after validation, reconciling parallel branches before the next review.

## Compaction and supersession

This supersedes the package-set pre-PR checkpoint. Git history and the qualification ledger preserve earlier evidence.
