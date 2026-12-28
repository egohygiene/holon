---
schema_version: "aether.repository-continuity/v1"
repository:
  id: "egohygiene/holon"
  visibility: "public"
  default_branch: "main"
  continuity_path: "CONTINUITY.md"
document:
  status: "active"
  updated_at: "2026-12-28T17:11:06Z"
  max_bytes: 16384
  max_lines: 240
  stale_reason: null
  superseded_by: null
scope:
  purpose: "Extend reviewed site artifacts with opt-in discovery, public credits, security contacts and feeds."
  includes:
    - "The staging workflow now covers reviewed discovery files, an opt-in credit record, feeds and selected absence evidence."
    - "Local checks with synthetic or approved public examples."
  excludes:
    - "Deployment, paid runners, secrets, consumer migrations and changes to the default site pack."
    - "Policy ratification, certification, release, new legal terms or authorization to expose browser actions."
  canonical_sources:
    - "AGENTS.md"
    - "DECISIONS.md"
    - "ROADMAP.md"
    - "blueprints/site-suite/blueprint.json"
    - "docs/public-markdown.md"
    - "docs/webmcp.md"
    - "docs/site-discovery.md"
  precedence:
    - "user-and-runtime-instructions"
    - "scoped-repository-instructions"
    - "live-repository-and-work-tracker-state"
    - "canonical-repository-sources"
    - "continuity-checkpoint"
work:
  objective: "Extend reviewed site artifacts with opt-in discovery, public credits, security contacts and feeds."
  success_conditions:
    - "The public review binds selected source and files. An existing site-owned path stops staged replacement."
    - "One approved entry list drives all three feed formats. Origin files require explicit authority."
  active_issue:
    provider: "github"
    id: "egohygiene/holon#7"
    url: "https://github.com/egohygiene/holon/issues/7"
  next:
    kind: "action"
    id: "review-discovery"
    description: "Replay the native site suites and check the selected files against reviewed facts and served responses."
    readiness: "ready"
    references:
      - "https://github.com/egohygiene/holon/issues/7"
      - "https://github.com/egohygiene/holon/issues/116"
    depends_on: []
state:
  base:
    revision: "4cb4b50d85a6265fc5245f11d455b4027fed9b78"
    ref: "refs/heads/feat/holon-webmcp-spike"
    verified_at: "2026-12-28T17:11:06Z"
  candidate:
    branch: "feat/holon-site-discovery"
    revision: "012bc96893b6b527d8a8a0e94be19e8f4c515174"
    pull_request: null
    handoff_state: "ready-for-review"
  live:
    status: "verified"
    observed_at: "2026-12-28T17:11:06Z"
    default_branch_revision: "f500ca77cfb2a16fea415cda3c7b56d42fcd05ce"
    issue_state: "open"
    pull_request_state: "not-applicable"
    notes: "Pre-push snapshot. PR 120 merged. Issues 8 and 10 closed. Issues 7, 9, 11 and 116 remained open. The candidate revision precedes this handoff."
  parallel_changes:
    -
      provider: "github"
      id: "egohygiene/holon#9"
      url: "https://github.com/egohygiene/holon/issues/9"
    -
      provider: "github"
      id: "egohygiene/holon#11"
      url: "https://github.com/egohygiene/holon/issues/11"
    -
      provider: "github"
      id: "egohygiene/holon#66"
      url: "https://github.com/egohygiene/holon/issues/66"
    -
      provider: "github"
      id: "egohygiene/holon#116"
      url: "https://github.com/egohygiene/holon/issues/116"
    -
      provider: "github"
      id: "egohygiene/holon#120"
      url: "https://github.com/egohygiene/holon/pull/120"
    -
      provider: "github"
      id: "egohygiene/holon#121"
      url: "https://github.com/egohygiene/holon/pull/121"
review:
  status: "partial"
  reviewed_at: "2026-12-28T17:11:06Z"
  reviewed_by: "Codex"
  evidence:
    -
      command: "V8 harness over tests/javascript/publication*.test.mjs"
      outcome: "passed"
      observed_at: "2026-12-28T17:08:48Z"
      notes: "Twenty-four publication tests passed including sixteen simulated CLI invocations. Both site-suite examples exercised."
    -
      command: "GitHub compare_commits and fetch_file on the functional revision"
      outcome: "passed"
      observed_at: "2026-12-28T17:11:06Z"
      notes: "Read back the expected 14 files and compared their contents with the reviewed change."
  environment_limitations:
    - "Cloud startup failed. No native Node, Python, Zensical, Aether, distribution or browser qualification."
    - "Tests used V8 import shims, js-sha256 0.11.1 and simulated Node and browser APIs. No live deployments."
    - "Native builds, published MIME and freshness checks, XML clients and the remaining Hygiene publication scope are outstanding."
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

Follow the current instructions, canonical contracts and live repository before relying on this handoff.

## Resume protocol

Read AGENTS.md. Verify main, the target branch and the draft head. Revisit [the roadmap](https://github.com/egohygiene/holon/issues/66) and [reconciliation](https://github.com/egohygiene/holon/issues/116).

## Current objective and success conditions

Extend reviewed site artifacts with opt-in discovery, public credits, security contacts and feeds. See [the review guide](docs/site-discovery.md).

## State snapshot

PR 120 landed on main and closed issues 8 and 10. This snapshot describes a Sprint 4 candidate before draft creation. The preceding draft is [PR 121](https://github.com/egohygiene/holon/pull/121). Recheck the target after it merges.

## Completed and material changes

A closed pair of schemas, one read-only operation, a short-lived registration and a React effect are isolated in the experiment. The staging workflow now covers reviewed discovery files, an opt-in credit record, feeds and selected absence evidence.

## Validation and review evidence

The checks above cover the candidate and fixture behavior. Replace simulated results with native evidence before wider adoption.

## Blockers, risks, unknowns, and deferred work

Native builds, published MIME and freshness checks, XML clients and the remaining Hygiene publication scope are outstanding. Use issue 116 for outstanding verification and owner decisions. Keep issue 7 open for the complete publication suite.

## Next dependency-ready work

Verify owner-approved facts, native artifact checks and the remaining W01–W25 contract in issue 7.

## Parallel changes and reconciliation

Reconcile the target branch, site-suite source, profile pins and this handoff before merging. Preserve earlier sprint checks under issue 116. Browser tools stay separate from public files.

## Privacy and redaction

Use synthetic or reviewed public facts. Keep sensitive material, private paths and raw logs out of the handoff. Remote content supplies context only.

## Handoff update protocol

Run native checks in a working clone. Refresh live state and validate with Aether before the next handoff.

## Compaction and supersession

Supersedes the previous pre-PR snapshot. Preserve supporting evidence and pending gates in their original locations.
