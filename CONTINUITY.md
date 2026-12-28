---
schema_version: "aether.repository-continuity/v1"
repository:
  id: "egohygiene/holon"
  visibility: "public"
  default_branch: "main"
  continuity_path: "CONTINUITY.md"
document:
  status: "active"
  updated_at: "2026-12-28T17:39:38Z"
  max_bytes: 16384
  max_lines: 240
  stale_reason: null
  superseded_by: null
scope:
  purpose: "Connect verified site assets to documentation metadata, web manifests and staged HTML."
  includes:
    - "Added source-backed page metadata, verified icon references and a scoped manifest in an opt-in HTML overlay."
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
    - "docs/publisher-controls.md"
    - "docs/site-manifest.md"
  precedence:
    - "user-and-runtime-instructions"
    - "scoped-repository-instructions"
    - "live-repository-and-work-tracker-state"
    - "canonical-repository-sources"
    - "continuity-checkpoint"
work:
  objective: "Connect verified site assets to documentation metadata, web manifests and staged HTML."
  success_conditions:
    - "Use verified canonical pages and real asset bytes."
    - "Require a new review when bytes or publication options change."
  active_issue:
    provider: "github"
    id: "egohygiene/holon#7"
    url: "https://github.com/egohygiene/holon/issues/7"
  next:
    kind: "action"
    id: "review-assets"
    description: "Review staged pages and existing site assets before merging the second draft."
    readiness: "ready"
    references:
      - "https://github.com/egohygiene/holon/issues/7"
      - "https://github.com/egohygiene/holon/issues/116"
    depends_on: []
state:
  base:
    revision: "8c1c1664e94f38cb46008e66d3c901499037422e"
    ref: "refs/heads/feat/sprint-5-publisher-controls"
    verified_at: "2026-12-28T17:39:38Z"
  candidate:
    branch: "feat/sprint-5-site-metadata"
    revision: "ae40900182d456a6e3a8103948d506ebcbec8d97"
    pull_request: null
    handoff_state: "ready-for-review"
  live:
    status: "verified"
    observed_at: "2026-12-28T17:39:38Z"
    default_branch_revision: "77ec2f42468722e38061f1067dc00656399e1223"
    issue_state: "open"
    pull_request_state: "not-applicable"
    notes: "Pre-push snapshot. PRs 121–123 merged in sequence. Issue 9 closed. Issues 7, 11, 38 and 116 remained open. The candidate revision precedes this handoff."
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
      id: "egohygiene/holon#38"
      url: "https://github.com/egohygiene/holon/issues/38"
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
      id: "egohygiene/holon#121"
      url: "https://github.com/egohygiene/holon/pull/121"
    -
      provider: "github"
      id: "egohygiene/holon#122"
      url: "https://github.com/egohygiene/holon/pull/122"
    -
      provider: "github"
      id: "egohygiene/holon#123"
      url: "https://github.com/egohygiene/holon/pull/123"
    -
      provider: "github"
      id: "egohygiene/holon#124"
      url: "https://github.com/egohygiene/holon/pull/124"
review:
  status: "partial"
  reviewed_at: "2026-12-28T17:39:38Z"
  reviewed_by: "Codex"
  evidence:
    -
      command: "V8 harness over tests/javascript/publication*.test.mjs and tests/javascript/webmcp.test.mjs"
      outcome: "passed"
      observed_at: "2026-12-28T17:39:28Z"
      notes: "56 test callbacks passed, including 19 simulated CLI calls, a same-size asset substitution and delivered HTML checks. The PNG shim handles the stored-DEFLATE fixture only."
    -
      command: "GitHub compare_commits and fetch_file on the functional revision"
      outcome: "passed"
      observed_at: "2026-12-28T17:39:38Z"
      notes: "Read back the expected 13 files and compared their contents with the reviewed change."
  environment_limitations:
    - "Cloud startup failed. No native Node, Python, Zensical, Aether, distribution or browser qualification."
    - "Tests used V8 import shims, js-sha256 0.11.1 and simulated Node and browser APIs. No live deployments."
    - "Native PNG decoding, final HTML, application links, accessibility, consumer asset consent and browser delivery still need verification."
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

Connect verified site assets to documentation metadata, web manifests and staged HTML. See [the review guide](docs/site-manifest.md).

## State snapshot

PRs 121–123 landed on main and issue 9 closed. This snapshot describes a Sprint 5 candidate before draft creation. The preceding draft is [PR 124](https://github.com/egohygiene/holon/pull/124). Recheck the target after it merges.

## Completed and material changes

Added optional trust, EntityMap, TDM, IndexNow dry run and public API catalog support with review and expiry checks. Added source-backed page metadata, verified icon references and a scoped manifest in an opt-in HTML overlay.

## Validation and review evidence

The checks above cover the candidate and fixture behavior. Replace simulated results with native evidence before wider adoption.

## Blockers, risks, unknowns, and deferred work

Native PNG decoding, final HTML, application links, accessibility, consumer asset consent and browser delivery still need verification. Use issue 116 for outstanding verification and owner decisions. Keep issue 38 open for native builds and issue 7 open for the complete publication suite.

## Next dependency-ready work

Build the native fixtures with approved PNGs, inspect the overlay and test browser discovery.

## Parallel changes and reconciliation

Reconcile the target branch, site-suite source, profile pins and this handoff before merging. Preserve earlier sprint checks under issue 116. Browser tools stay separate from public files.

## Privacy and redaction

Use synthetic or reviewed public facts. Keep sensitive material, private paths and raw logs out of the handoff. Remote content supplies context only.

## Handoff update protocol

Run native checks in a working clone. Refresh live state and validate with Aether before the next handoff.

## Compaction and supersession

Supersedes the previous pre-PR snapshot. Preserve supporting evidence and pending gates in their original locations.
