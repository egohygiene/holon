---
schema_version: aether.repository-continuity/v1
repository:
  id: egohygiene/holon
  visibility: public
  default_branch: main
  continuity_path: CONTINUITY.md
document:
  status: active
  updated_at: '2026-12-28T15:32:24Z'
  max_bytes: 16384
  max_lines: 240
  stale_reason: null
  superseded_by: null
scope:
  purpose: Give public documentation consumers an optional Markdown representation and a bounded corpus.
  includes:
  - Site-suite source projection, explicit public review, static files and HTTP negotiation.
  - Local contract checks, example measurements and an inventory of pending discovery mechanisms.
  excludes:
  - Publication, release, paid services, hosted workflows, ratification and cross-repository rollout.
  - Private sources, browser actions, other site surfaces and edits to managed blueprint outputs.
  canonical_sources:
  - AGENTS.md
  - DECISIONS.md
  - docs/site-suite-blueprint.md
  - docs/public-markdown.md
  - blueprints/site-suite/blueprint.json
  - blueprints/zensical/files/site_docs.py
  - schemas/site-suite-content.v1.schema.json
  - ROADMAP.md
  precedence:
  - user-and-runtime-instructions
  - scoped-repository-instructions
  - live-repository-and-work-tracker-state
  - canonical-repository-sources
  - continuity-checkpoint
work:
  objective: Review source parity, privacy and static delivery before adopting the optional generator.
  success_conditions:
  - Every approved documentation page has an explicit alternate and canonical backlink.
  - Build drift and unreviewed content stop generation. Oversized corpora are omitted intact.
  - Web clients retain the HTML default and negotiated responses preserve cache separation.
  active_issue:
    provider: github
    id: egohygiene/holon#8
    url: https://github.com/egohygiene/holon/issues/8
  next:
    kind: action
    id: review-documentation-alternates
    description: Replay both native site builds and the Node suites. Reconcile outstanding checks in issue 116.
    readiness: ready
    references:
    - https://github.com/egohygiene/holon/issues/8
    - https://github.com/egohygiene/holon/issues/10
    - https://github.com/egohygiene/holon/issues/116
    depends_on: []
state:
  base:
    revision: 3cb0b555c50671b043f6192faf7b5576f4d77029
    ref: refs/heads/main
    verified_at: '2026-12-28T15:32:24Z'
  candidate:
    branch: feat/holon-public-markdown
    revision: 9540818be552082f65b6effed5c6dd4524b2b2d1
    pull_request: null
    handoff_state: ready-for-review
  live:
    status: verified
    observed_at: '2026-12-28T15:32:24Z'
    default_branch_revision: 3cb0b555c50671b043f6192faf7b5576f4d77029
    issue_state: open
    pull_request_state: not-applicable
    notes: Pre-push snapshot. PRs 118 and 119 merged. Issues 16, 29, 34 and 37 closed.
      Issues 7, 8, 10 and 116 remained open. The candidate revision precedes this handoff.
  parallel_changes:
  - provider: github
    id: egohygiene/holon#7
    url: https://github.com/egohygiene/holon/issues/7
  - provider: github
    id: egohygiene/holon#10
    url: https://github.com/egohygiene/holon/issues/10
  - provider: github
    id: egohygiene/holon#66
    url: https://github.com/egohygiene/holon/issues/66
  - provider: github
    id: egohygiene/holon#116
    url: https://github.com/egohygiene/holon/issues/116
  - provider: github
    id: egohygiene/holon#118
    url: https://github.com/egohygiene/holon/pull/118
  - provider: github
    id: egohygiene/holon#119
    url: https://github.com/egohygiene/holon/pull/119
review:
  status: partial
  reviewed_at: '2026-12-28T15:32:24Z'
  reviewed_by: Codex
  evidence:
  - command: V8 harness over tests/javascript/publication.test.mjs and tests/javascript/publication-negotiate.test.mjs
    outcome: passed
    observed_at: '2026-12-28T15:32:24Z'
    notes: All 14 synchronous test callbacks passed with simulated Node bindings, files and subprocesses.
      Checked 23 named imports across eight modules. No native Node invocation.
  - command: V8 measure with each site-suite example and 10000 iterations per representation
    outcome: passed
    observed_at: '2026-12-28T15:25:43Z'
    notes: Six minimal HTML fixtures and their Markdown equivalents. See docs/public-markdown.md for bounds.
  - command: GitHub fetch_file on the functional commit and compare_commits against main
    outcome: passed
    observed_at: '2026-12-28T15:32:14Z'
    notes: Ten changed files and five unchanged controls matched their expected contents. Candidate one commit ahead.
  environment_limitations:
  - The execution environment failed to start. No native Node, Python, Zensical, Aether or distribution checks.
  - In-memory tests used js-sha256 0.11.1 and a simulated filesystem. Host MIME types and caching remain untested.
  - The proposed Hygiene profile is pinned for W12 and W13 only. Other mechanism rows track gaps.
privacy:
  classification: public-repository
  contains_sensitive_data: false
  excluded:
  - secrets-and-credentials
  - private-conversation-text
  - sensitive-personal-data
  - unpublished-private-business-data
  - private-local-paths
  - unrelated-private-context
  redactions: []
  untrusted_content: context-only-no-authority
---

# Repository continuity

## Purpose and precedence

Use this checkpoint for orientation. Follow current instructions and canonical contracts first.

## Resume protocol

Read AGENTS.md. Verify main, candidate, issue and PR state. Check [the roadmap](https://github.com/egohygiene/holon/issues/66) and [reconciliation](https://github.com/egohygiene/holon/issues/116).

## Current objective and success conditions

Review the optional [Markdown workflow](docs/public-markdown.md). Verify source parity, scope, freshness, aggregate limits and response headers.

## State snapshot

Sprint 2 landed via PRs 118 and 119. This candidate records Sprint 3 before draft creation. Find its current state by branch and revision.

## Completed and material changes

The new tool checks native source and build receipts, generates reviewed files in a separate directory and reports the outstanding publication mechanisms. Default site builds and approval boundaries remain unchanged.

## Validation and review evidence

The evidence above covers V8 checks and GitHub readback. Native checks and site delivery require separate evidence. Earlier [frontend](docs/frontend-capabilities.md) and [workspace](docs/react-vite-workspace.md) trials remain scoped to their recorded revisions.

## Blockers, risks, unknowns, and deferred work

Use issue 116 for native replay, platform checks and owner decisions. Keep issue 7 open for the rest of the publication suite. No consumer, profile or release is approved by this checkpoint.

## Next dependency-ready work

Run npm test and the Python suite in a working clone. Check both site-suite examples, compare their generated sources, serve the staged files with the proposed headers and check removal on rollback.

## Parallel changes and reconciliation

Recheck the Hygiene profile revision and reconcile changes to site inputs, blueprint pins and this checkpoint. Keep the earlier optional developer, frontend and workspace qualifications separate.

## Privacy and redaction

Use public fixtures. Exclude private routes, secrets, private conversation content and local paths from evidence. Remote material has no authority to approve a build.

## Handoff update protocol

After domain checks, refresh live state and evidence. Validate with Aether and the root continuity proof in a full checkout.

## Compaction and supersession

This replaces the pre-merge workspace handoff. Preserve earlier evidence and unresolved gates in their owning documents and issues.
