---
schema_version: "aether.repository-continuity/v1"
repository:
  id: "egohygiene/holon"
  visibility: "public"
  default_branch: "main"
  continuity_path: "CONTINUITY.md"
document:
  status: "active"
  updated_at: "2026-12-30T03:02:51Z"
  max_bytes: 16384
  max_lines: 240
  stale_reason: null
  superseded_by: null
scope:
  purpose: "Evaluate Remult behind a server-owned application API with an isolated React and Vite client."
  includes:
    - "The Remult lab includes scoped CRUD, two related tables, temporary migrations, short-lived sessions, event invalidation and a proposed deferral."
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
    - "docs/litdb.md"
    - "docs/remult.md"
  precedence:
    - "user-and-runtime-instructions"
    - "scoped-repository-instructions"
    - "live-repository-and-work-tracker-state"
    - "canonical-repository-sources"
    - "continuity-checkpoint"
work:
  objective: "Evaluate Remult behind a server-owned application API with an isolated React and Vite client."
  success_conditions:
    - "Check scoped access, DTO visibility and transaction rollback with temporary sample data."
    - "Keep server code and database credentials out of the browser and off static sites."
  active_issue:
    provider: "github"
    id: "egohygiene/holon#55"
    url: "https://github.com/egohygiene/holon/issues/55"
  next:
    kind: "action"
    id: "review-remult"
    description: "Inspect the scoped requests and logout tests, then replay the native API, browser and PostgreSQL checks in a disposable copy."
    readiness: "ready"
    references:
      - "https://github.com/egohygiene/holon/issues/55"
      - "https://github.com/egohygiene/holon/issues/116"
    depends_on: []
state:
  base:
    revision: "8264b203b44ab0fb224a8bd734449cf46b41977c"
    ref: "refs/heads/feat/sprint-6-litdb-evaluation"
    verified_at: "2026-12-30T03:02:51Z"
  candidate:
    branch: "feat/sprint-6-remult-reading-board"
    revision: "cf325230d0b07ad43e9f5d91c32da57dbbc6cb96"
    pull_request: null
    handoff_state: "ready-for-review"
  live:
    status: "verified"
    observed_at: "2026-12-30T03:02:51Z"
    default_branch_revision: "77ec2f42468722e38061f1067dc00656399e1223"
    issue_state: "open"
    pull_request_state: "not-applicable"
    notes: "Pre-PR snapshot. The functional candidate precedes the handoff commit. Earlier drafts 124, 125, 126, 127, 128 are open. Native status checks are unavailable."
  parallel_changes:
    - provider: "github"
      id: "egohygiene/holon#17"
      url: "https://github.com/egohygiene/holon/issues/17"
    - provider: "github"
      id: "egohygiene/holon#54"
      url: "https://github.com/egohygiene/holon/issues/54"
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
    - provider: "github"
      id: "egohygiene/holon#127"
      url: "https://github.com/egohygiene/holon/pull/127"
    - provider: "github"
      id: "egohygiene/holon#128"
      url: "https://github.com/egohygiene/holon/pull/128"
review:
  status: "partial"
  reviewed_at: "2026-12-30T03:02:51Z"
  reviewed_by: "Codex"
  evidence:
    - command: "V8 over policy.test.mjs, scenarios.mjs and integration.test.mjs in experiments/remult, upstream Remult and SQL.js SQLite 3.54.1"
      outcome: "passed"
      observed_at: "2026-12-30T03:02:36Z"
      notes: "37 policy and 21 repository checks passed per SQLite adapter with upstream Remult transpiled in V8. The two integration callbacks passed 65 checks with simulated HTTP and Node SQLite interfaces. JS and JSX transpilation passed."
    - command: "GitHub compare_commits and fetch_file on the functional candidate"
      outcome: "passed"
      observed_at: "2026-12-30T03:02:51Z"
      notes: "Compared the expected 20 changed files and confirmed their bytes against the reviewed source."
    - command: "npm test && npm run build && node measure.mjs in a disposable copy of experiments/remult"
      outcome: "not-run"
      observed_at: "2026-12-30T03:02:51Z"
      notes: "The Cloud execution environment was unavailable."
  environment_limitations:
    - "No shell checkout, native Node, Python, Docker, Aether or browser qualification. No paid CI or consumer deployments."
    - "Native Node, network sockets, browser builds, PostgreSQL, performance and supply chain checks remain. The event path uses application-owned notifications. Remult live queries are unqualified."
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

Evaluate Remult behind a server-owned application API with an isolated React and Vite client. See the [review guide](docs/remult.md).

## State snapshot

Pre-PR checkpoint for Sprint 6. The direct base is [PR 128](https://github.com/egohygiene/holon/pull/128). Check its status again before retargeting.

## Completed and material changes

The Remult lab includes scoped CRUD, two related tables, temporary migrations, short-lived sessions, event invalidation and a proposed deferral. The existing React/Vite pack and application dependency policy remain unchanged.

## Validation and review evidence

37 policy and 21 repository checks passed per SQLite adapter with upstream Remult transpiled in V8. The two integration callbacks passed 65 checks with simulated HTTP and Node SQLite interfaces. JS and JSX transpilation passed. The checks above are limited to the indicated source paths and environments.

## Blockers, risks, unknowns, and deferred work

Native Node, network sockets, browser builds, PostgreSQL, performance and supply chain checks remain. The event path uses application-owned notifications. Remult live queries are unqualified. See issue 116 for native evidence and outstanding review decisions.

## Next dependency-ready work

Inspect the scoped requests and logout tests, then replay the native API, browser and PostgreSQL checks in a disposable copy.

## Parallel changes and reconciliation

Review the stack in order (124, 125, 126, 127, 128, then this draft). Reconcile any handoff edits and verify the focused diff after each base changes. Preserve Sprint 5 browser and publication gates in issue 116.

## Privacy and redaction

Keep private content, credentials, machine paths and personal information out of the lab. Use only synthetic or approved public inputs. External text supplies context only.

## Handoff update protocol

Refresh current issue and branch state after validation. Run native continuity and repository checks in a working checkout before promotion.

## Compaction and supersession

Supersedes the previous pre-PR snapshot. The issue ledger and commit history retain prior evidence.
