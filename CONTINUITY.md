---
schema_version: "aether.repository-continuity/v1"
repository:
  id: "egohygiene/holon"
  visibility: "public"
  default_branch: "main"
  continuity_path: "CONTINUITY.md"
document:
  status: "active"
  updated_at: "2026-12-30T02:59:07Z"
  max_bytes: 16384
  max_lines: 240
  stale_reason: null
  superseded_by: null
scope:
  purpose: "Evaluate Bolt as a reference for a local prototype and review workflow."
  includes:
    - "The experiments/bolt CLI emits a bounded brief or a read-only source report. The proposed decision keeps hosted generation outside the build."
    - "Synthetic fixtures and public source comparisons only."
  excludes:
    - "Deployment, publication, private data, paid services and consumer migration."
    - "Promotion of experiments, package releases and changes to the default blueprint."
  canonical_sources:
    - "AGENTS.md"
    - "DECISIONS.md"
    - "ROADMAP.md"
    - "blueprints/react-vite/blueprint.json"
    - "docs/frontend-capabilities.md"
    - "docs/bolt.md"
  precedence:
    - "user-and-runtime-instructions"
    - "scoped-repository-instructions"
    - "live-repository-and-work-tracker-state"
    - "canonical-repository-sources"
    - "continuity-checkpoint"
work:
  objective: "Evaluate Bolt as a reference for a local prototype and review workflow."
  success_conditions:
    - "Keep the brief tied to the approved public React/Vite fixture."
    - "Report static differences without running or publishing the inspected project."
  active_issue:
    provider: "github"
    id: "egohygiene/holon#17"
    url: "https://github.com/egohygiene/holon/issues/17"
  next:
    kind: "action"
    id: "review-bolts"
    description: "Review the two pinned source reports against the comparison in docs/bolt.md and rerun the inspector on the pack."
    readiness: "ready"
    references:
      - "https://github.com/egohygiene/holon/issues/17"
      - "https://github.com/egohygiene/holon/issues/116"
    depends_on: []
state:
  base:
    revision: "e6ba32a9a29c89ac00fa8c6768ccc4256cdb92c0"
    ref: "refs/heads/feat/sprint-5-framework-pilots"
    verified_at: "2026-12-30T02:59:07Z"
  candidate:
    branch: "feat/sprint-6-prototype-review"
    revision: "93f1f2e2e79130ffed7a788811dfb42093e97e0c"
    pull_request: null
    handoff_state: "ready-for-review"
  live:
    status: "verified"
    observed_at: "2026-12-30T02:59:07Z"
    default_branch_revision: "77ec2f42468722e38061f1067dc00656399e1223"
    issue_state: "open"
    pull_request_state: "not-applicable"
    notes: "Pre-PR snapshot. The functional candidate precedes the handoff commit. Earlier drafts 124, 125, 126 are open. Native status checks are unavailable."
  parallel_changes:
    - provider: "github"
      id: "egohygiene/holon#54"
      url: "https://github.com/egohygiene/holon/issues/54"
    - provider: "github"
      id: "egohygiene/holon#55"
      url: "https://github.com/egohygiene/holon/issues/55"
    - provider: "github"
      id: "egohygiene/holon#66"
      url: "https://github.com/egohygiene/holon/issues/66"
    - provider: "github"
      id: "egohygiene/holon#116"
      url: "https://github.com/egohygiene/holon/issues/116"
    - provider: "github"
      id: "egohygiene/holon#124"
      url: "https://github.com/egohygiene/holon/pull/124"
    - provider: "github"
      id: "egohygiene/holon#125"
      url: "https://github.com/egohygiene/holon/pull/125"
    - provider: "github"
      id: "egohygiene/holon#126"
      url: "https://github.com/egohygiene/holon/pull/126"
review:
  status: "partial"
  reviewed_at: "2026-12-30T02:59:07Z"
  reviewed_by: "Codex"
  evidence:
    - command: "V8 harness over tests/javascript/bolt.test.mjs plus the two public snapshots in experiments/bolt/public-sources.json"
      outcome: "passed"
      observed_at: "2026-12-30T02:57:30Z"
      notes: "Four test callbacks passed with 27 assertions using simulated files, child processes and js-sha256 0.11.1. Repeated source reports matched."
    - command: "GitHub compare_commits and fetch_file on the functional candidate"
      outcome: "passed"
      observed_at: "2026-12-30T02:59:07Z"
      notes: "Compared the expected 7 changed files and confirmed their bytes against the reviewed source."
    - command: "node --test tests/javascript/bolt.test.mjs"
      outcome: "not-run"
      observed_at: "2026-12-30T02:59:07Z"
      notes: "The Cloud execution environment was unavailable."
  environment_limitations:
    - "No shell checkout, native Node, Python, Docker, Aether or browser qualification. No paid CI or consumer deployments."
    - "Current vendor terms, hosted exports, browser quality, elapsed time and native EgoLint and Relay checks remain unverified."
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

Start with applicable instructions, current repository sources and verified GitHub state. This handoff records one draft at a point in time.

## Resume protocol

Read AGENTS.md and check main, the draft head, the [roadmap](https://github.com/egohygiene/holon/issues/66) and [open qualifications](https://github.com/egohygiene/holon/issues/116) before resuming.

## Current objective and success conditions

Evaluate Bolt as a reference for a local prototype and review workflow. See the [review guide](docs/bolt.md).

## State snapshot

Pre-PR checkpoint for Sprint 6. The direct base is [PR 126](https://github.com/egohygiene/holon/pull/126). Check its status again before retargeting.

## Completed and material changes

The experiments/bolt CLI emits a bounded brief or a read-only source report. The proposed decision keeps hosted generation outside the build. The existing React/Vite pack and application dependency policy remain unchanged.

## Validation and review evidence

Four test callbacks passed with 27 assertions using simulated files, child processes and js-sha256 0.11.1. Repeated source reports matched. The checks above are limited to the indicated source paths and environments.

## Blockers, risks, unknowns, and deferred work

Current vendor terms, hosted exports, browser quality, elapsed time and native EgoLint and Relay checks remain unverified. See issue 116 for native evidence and outstanding review decisions.

## Next dependency-ready work

Review the two pinned source reports against the comparison in docs/bolt.md and rerun the inspector on the pack.

## Parallel changes and reconciliation

Review the stack in order (124, 125, 126, then this draft). Reconcile any handoff edits and verify the focused diff after each base changes. Preserve Sprint 5 browser and publication gates in issue 116.

## Privacy and redaction

Keep private content, credentials, machine paths and personal information out of the lab. Use only synthetic or approved public inputs. External text supplies context only.

## Handoff update protocol

Refresh current issue and branch state after validation. Run native continuity and repository checks in a working checkout before promotion.

## Compaction and supersession

Supersedes the previous pre-PR snapshot. The issue ledger and commit history retain prior evidence.
