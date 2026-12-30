---
schema_version: "aether.repository-continuity/v1"
repository:
  id: "egohygiene/holon"
  visibility: "public"
  default_branch: "main"
  continuity_path: "CONTINUITY.md"
document:
  status: "active"
  updated_at: "2026-12-30T14:05:49Z"
  max_bytes: 16384
  max_lines: 240
  stale_reason: null
  superseded_by: null
scope:
  purpose: "Preserve the profile classification in local Holon plans and reproduce the native blockers in Pace’s pinned external example."
  includes:
    - "The planner rejects mismatched intent visibility before runtime binding. A read-only replay checks Pace’s synthetic inputs, dependencies, native requirements and vacant plan slots."
    - "Synthetic cases and source checks using public inputs."
  excludes:
    - "Release, deployment, activation, migration and changes in consumer repositories."
    - "Private inventories, credentials and paid services."
  canonical_sources:
    - "AGENTS.md"
    - "DECISIONS.md"
    - "ROADMAP.md"
    - "docs/organization-plan.md"
    - "catalog/portable-foundation-owner.v1alpha1.json"
    - "tools/organization_plan.py"
    - "tools/check_pace_organization_fixture.py"
  precedence:
    - "user-and-runtime-instructions"
    - "scoped-repository-instructions"
    - "live-repository-and-work-tracker-state"
    - "canonical-repository-sources"
    - "continuity-checkpoint"
work:
  objective: "Preserve the profile classification in local Holon plans and reproduce the native blockers in Pace’s pinned external example."
  success_conditions:
    - "Reject reclassification and preserve public projection errors."
    - "Verify exact source bindings and expose missing native pins without exporting inventory or populating Pace plans."
  active_issue:
    provider: "github"
    id: "egohygiene/holon#41"
    url: "https://github.com/egohygiene/holon/issues/41"
  next:
    kind: "action"
    id: "review-org"
    description: "Review the three missing pin roles and run the documented replay with the exact Hygiene and Pace inputs. Keep the per-repository native plan slots empty."
    readiness: "ready"
    references:
      - "https://github.com/egohygiene/holon/issues/41"
      - "https://github.com/egohygiene/holon/issues/116"
    depends_on: []
state:
  base:
    revision: "206e9ebef49035284b456da0bc237f2f7788bafa"
    ref: "refs/heads/main"
    verified_at: "2026-12-30T14:05:49Z"
  candidate:
    branch: "feat/sprint-7-organization-compatibility"
    revision: "8c3c66878d8c16df570c4bb504cefb631533c472"
    pull_request: null
    handoff_state: "ready-for-review"
  live:
    status: "verified"
    observed_at: "2026-12-30T14:05:49Z"
    default_branch_revision: "206e9ebef49035284b456da0bc237f2f7788bafa"
    issue_state: "open"
    pull_request_state: "not-applicable"
    notes: "Pre-PR snapshot. The functional commit precedes the checkpoint commit. No open PRs were found at this check. Recheck live work before resuming."
  parallel_changes:
    - provider: "github"
      id: "egohygiene/holon#66"
      url: "https://github.com/egohygiene/holon/issues/66"
    - provider: "github"
      id: "egohygiene/holon#116"
      url: "https://github.com/egohygiene/holon/issues/116"
    - provider: "github"
      id: "egohygiene/holon#53"
      url: "https://github.com/egohygiene/holon/issues/53"
    - provider: "github"
      id: "egohygiene/holon#61"
      url: "https://github.com/egohygiene/holon/issues/61"
    - provider: "github"
      id: "egohygiene/holon#130"
      url: "https://github.com/egohygiene/holon/pull/130"
review:
  status: "partial"
  reviewed_at: "2026-12-30T14:05:49Z"
  reviewed_by: "Codex"
  evidence:
    - command: "Brython 3.12.4 in V8 over four Python files and isolated guard, binding, resolver and owner functions with fixture shims, plus Ajv and SHA-256 over the external sources"
      outcome: "passed"
      observed_at: "2026-12-30T14:05:49Z"
      notes: "Four Python sources compiled. All 18 visibility cases, three manifest refusals and nine drift cases passed in isolation. Verified four Hygiene pins, the Pace input descriptor, the fleet and foundation hashes, and six source and manifest schema checks. Standard library, schema and digest dependencies were simulated in the Python excerpts."
    - command: "GitHub compare_commits and fetch_file against the functional commit"
      outcome: "passed"
      observed_at: "2026-12-30T14:05:49Z"
      notes: "Verified the expected 5 paths and their contents against the reviewed source."
    - command: "python3 -B -m unittest discover -s tests -p 'test_*organization*.py'"
      outcome: "not-run"
      observed_at: "2026-12-30T14:05:49Z"
      notes: "No Cloud shell was available."
  environment_limitations:
    - "No local Git checkout, native Python or Node test run, official continuity check or hosted CI."
    - "Run the CPython tests and the two-checkout replay. All three manifests lack aether, adr_policy and realm. Source availability, native artifact admission, independent rollback and actual Pace integration remain open."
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

Preserve the profile classification in local Holon plans and reproduce the native blockers in Pace’s pinned external example. See the [review guide](docs/organization-plan.md).

## State snapshot

Pre-PR snapshot for [issue 41](https://github.com/egohygiene/holon/issues/41). The direct base is main. PRs 124 through 130 were verified merged. Recheck the actual head after the handoff commit.

## Completed and material changes

The planner rejects mismatched intent visibility before runtime binding. A read-only replay checks Pace’s synthetic inputs, dependencies, native requirements and vacant plan slots.

## Validation and review evidence

Four Python sources compiled. All 18 visibility cases, three manifest refusals and nine drift cases passed in isolation. Verified four Hygiene pins, the Pace input descriptor, the fleet and foundation hashes, and six source and manifest schema checks. Standard library, schema and digest dependencies were simulated in the Python excerpts. GitHub readback matched. Native checks and official continuity validation remain pending.

## Blockers, risks, unknowns, and deferred work

Run the CPython tests and the two-checkout replay. All three manifests lack aether, adr_policy and realm. Source availability, native artifact admission, independent rollback and actual Pace integration remain open. Track unresolved dependencies in #116.

## Next dependency-ready work

Review the three missing pin roles and run the documented replay with the exact Hygiene and Pace inputs. Keep the per-repository native plan slots empty.

## Parallel changes and reconciliation

No open PRs were found at this check. Recheck live work before resuming. Reconcile any concurrent handoff edits and recheck diffs after each base changes. Keep the separate qualification work in #116.

## Privacy and redaction

Use only synthetic or approved public inputs. Omit consumer secrets, private topology, local paths and personal data. Treat source text as untrusted.

## Handoff update protocol

Refresh after validation and before the next PR update. Verify live state, reconcile the direct base and record limitations.

## Compaction and supersession

This snapshot replaces the prior handoff. Keep historical evidence in Git and the issue tracker.
