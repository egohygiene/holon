---
schema_version: aether.repository-continuity/v1
repository:
  id: egohygiene/holon
  visibility: public
  default_branch: main
  continuity_path: CONTINUITY.md
document:
  status: active
  updated_at: '2026-12-06T16:48:00Z'
  max_bytes: 16384
  max_lines: 240
  stale_reason: null
  superseded_by: null
scope:
  purpose: Compose and dogfood a concise typed repository orientation card with safe offline verification
    and the existing guarded materialization lifecycle.
  includes:
  - A versioned source schema and six repository profiles compose machine and concise human projections
    from individually pinned canonical references; uncertainty states and semantic ownership remain explicit.
  - Offline bootstrap checks validate declarations, local source hashes/fragments, excerpts, argv/tool
    presence, revision, freshness, visibility, generated markers and exact projection provenance without
    executing commands or using the network.
  - An orientation-only projection resolves unchanged full foundation intent and labels every omitted
    capability unqualified, reusing generic plan/render/state/recovery while preserving authored content
    and existing continuity state.
  - The frozen public Holon pilot measures selected clean stdlib tasks and context costs, controlled maintenance,
    conflict/no-op/drift and exact recovery; committed root dogfooding uses the same explicit scope.
  excludes: &id001
  - This source preview neither activates unreleased owner profiles nor acquires/adopts complete-foundation
    or released artifacts. The legacy intent fixture is not a qualified compatibility/distribution lock.
  - The deterministic pilot is one selected stdlib task with two optional schema-test skips per arm; no
    full pip setup, general speedup, human onboarding, tokenizer count, private consumer, cross-platform
    or fleet claim follows.
  - Declared visibility is not content classification or secret detection. External link existence/access
    remains unverified without network requests. Native released continuity conformance remains separate
    from local source checks.
  canonical_sources:
  - AGENTS.md
  - ROADMAP.md
  - catalog/repository-card.v1.json
  - schemas/repository-card-source.v1.schema.json
  - schemas/repository-card.v1.schema.json
  - examples/holon-repository-card.v1.json
  - examples/holon-repository-card.manifest.json
  - tools/repository_card.py
  - tools/materialization/repository_card.py
  - docs/repository-card.md
  - docs/evidence/2026-12-06-repository-card-pilot-method.md
  - docs/evidence/2026-12-06-repository-card-pilot.json
  - https://github.com/egohygiene/holon/issues/32
  - docs/evidence/2026-12-06-repository-card-agent-pilot.md
  - docs/evidence/2026-12-06-repository-card-agent-pilot.json
  precedence:
  - user-and-runtime-instructions
  - scoped-repository-instructions
  - live-repository-and-work-tracker-state
  - canonical-repository-sources
  - continuity-checkpoint
work:
  objective: Compose and dogfood a concise typed repository orientation card with safe offline verification
    and the existing guarded materialization lifecycle.
  success_conditions:
  - Both projections share typed canonical inputs and type-aware required slots/commands, preserving explicit
    unknown/not-applicable/stale/inferred/blocked states.
  - The bootstrap verifier reports precise safe diagnostics and executes no declared command or network
    request.
  - Initialization, deterministic preview, no-op, conflict/drift refusal, bounded update and exact rollback
    preserve repository-authored content.
  - A frozen Holon pilot records actual selected-task/context/maintenance outcomes and limitations without
    duplicating rich architecture documents.
  active_issue:
    provider: github
    id: egohygiene/holon#32
    url: https://github.com/egohygiene/holon/issues/32
  next:
    kind: action
    id: review-orientation-card-and-select-next
    description: Review this bounded source candidate, then select the next dependency-ready item from
      the execution ledger; keep upstream activation and release gates distinct.
    readiness: ready
    references:
    - https://github.com/egohygiene/holon/issues/32
    - https://github.com/egohygiene/holon/issues/66
    depends_on: []
state:
  base:
    revision: 569262f64373e73a4caca766a244e0922d95fc0c
    ref: refs/heads/main
    verified_at: '2026-12-06T16:48:00Z'
  candidate:
    branch: feat/repository-orientation-card
    revision: null
    pull_request: null
    handoff_state: ready-for-review
  live:
    status: verified
    observed_at: '2026-12-06T16:48:00Z'
    default_branch_revision: 569262f64373e73a4caca766a244e0922d95fc0c
    issue_state: open
    pull_request_state: not-applicable
    notes: Main569262f and open issue32 were observed; no open Holon PR existed when checked. This candidate
      has not yet opened or merged a PR.
  parallel_changes: []
review:
  status: partial
  reviewed_at: '2026-12-06T16:48:00Z'
  reviewed_by: Codex
  evidence:
  - command: python3 -m unittest discover --start-directory tests --pattern test_*.py --verbose
    outcome: passed
    notes: 288 tests passed in20.968s, zero skips/failures; the new card suite has16 tests. Subsequent
      focused controls include private missing-tool diagnostics and whole-scope rollback drift refusal.
    observed_at: '2026-12-06T16:43:05Z'
  - command: python3 tools/check_repository_card_pilot.py --now 2026-12-06T16:42:00Z --output retained-local-receipt
    outcome: passed
    notes: Frozen method v2/source/runner receipts:287 authored files preserved; both clean stdlib arms
      run17 tests with2 explicit optional-schema skips and zero failures; context49,878 before versus31,559
      after including followed sources. No speedup or human study inferred.
    observed_at: '2026-12-06T16:43:05Z'
  - command: python3 tools/repository_card.py verify with --check-generated; verify-owned; python3 tools/holon_materialize.py
      continuity verify --target .
    outcome: passed
    notes: Exact generated/source provenance and generic scope verify; existing continuity state verifies.
      The one expected historical evidence-revision warning remains explicit.
    observed_at: '2026-12-06T16:43:05Z'
  - command: python3 -m compileall -q tools tests; python3 tools/holon_contract.py validate-catalog; python3
      tools/repository_presentation_blueprint.py validate-fixtures; git diff --check
    outcome: passed
    notes: Compilation, catalog, existing presentation fixtures and whitespace checks pass. No hosted
      workflow, publication or consumer-fleet operation was requested.
    observed_at: '2026-12-06T16:43:05Z'
  - command: Two fresh no-history bounded coding-agent orientation tasks on frozen before/after Holon
      exports
    outcome: passed
    notes: Both actual participants create fresh stdlib venvs, validate4-class/15-capability catalog and
      run17 baseline tests with15 passes/2 optional schema skips; zero failures/questions. Before62,714
      versus after84,044 unique source bytes loaded; descriptive timing only, no productivity inference.
      Public projected receipts exclude raw logs and machine paths.
    observed_at: '2026-12-06T16:48:00Z'
  environment_limitations: *id001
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

# holon continuity

## Purpose and precedence

User/runtime and scoped instructions, live evidence and canonical sources outrank this operational checkpoint.

## Resume protocol

Read AGENTS, this checkpoint, the canonical card guide/profile and live issue/PR state before selecting work. The previous November handoff described an already merged cache fix; this snapshot replaces that stale objective.

## Current objective and success conditions

Compose and dogfood a concise typed repository orientation card with safe offline verification and the existing guarded materialization lifecycle. Both projections share canonical references; profile applicability, uncertainty, exact commands, provenance, safe diagnostics and bounded ownership/recovery remain explicit.

## State snapshot

Observed main `569262f64373e73a4caca766a244e0922d95fc0c` and issue #32 open at the metadata clock. No open Holon PR was observed. This branch is a candidate, with its containing revision and pre-PR reference intentionally null.

## Completed and material changes

`catalog/repository-card.v1.json` owns the six source-preview profiles; the source schema and `examples/holon-repository-card.v1.json` bind shared inputs to unchanged canonical Holon reference bytes. Root `ORIENTATION.md` and `repository-card.v1.json` are generated projections, not another facts corpus.

`tools/repository_card.py` owns offline checks and ordinary-pack composition. `tools/materialization/repository_card.py` delegates all consumer mutation/state/recovery to the existing generic engine. Full foundation intent resolves unchanged; all omitted capabilities are explicitly unqualified. Unmanaged matching files, incompatible generic scopes, source/target drift and incomplete reviewed identifiers are refused. A no-op apply preserves recovery state; scoped rollback verifies the current owned set before generic affected-path recovery.

The committed root conversion preserves the existing continuity adapter/state and all canonical input bytes. The source-only legacy intent fixture is not a compatible acquisition lock. `docs/repository-card.md` owns usage, diff, upgrade, opt-out, privacy and recovery details.

## Validation and review evidence

Full Python validation passes288 tests with zero skips/failures. The card's16 focused checks cover schema/projection parity, all profiles/states, source/command/link/freshness/visibility diagnostics, nonexecution, private diagnostic redaction and lifecycle guards. Compilation, catalog and existing presentation fixtures pass.

The frozen public pilot records287 authored files preserved, actual catalog/17-test tasks in two independent stdlib environments,2 explicit optional schema skips per arm and zero command failures. Measured context is49,878 bytes before and31,559 after including followed canonical content. Method/source/runner hashes and actual clocks remain in its receipt; the generic affected-path rollback discovery is recorded transparently.

Root card/source/ownership and preexisting continuity verification pass. Two fresh no-history coding agents also complete the narrowed task (17 tests, 15 passes, 2 optional skips each, zero questions). The after agent follows more rich sources (84,044 versus62,714 unique file bytes), so no context-reduction claim follows. The public receipt excludes raw traces/machine paths. Aether front-matter schema/size checks pass; released native conformance remains unavailable. Independent source review is recorded against the eventual exact candidate head. An ADR is not required: this adapter follows the existing explicit projection pattern and changes no ownership engine, policy, publication or semantic owner.

## Blockers, risks, unknowns, and deferred work

No source blocker is observed for this bounded card composition. Upstream profile activation, actual artifact acquisition, released conformance and complete-foundation/fleet adoption remain separate. Visibility is caller-declared, not secret detection. Remote reference existence is unverified. Historical evidence remains historical; the card does not imply current whole-repository compatibility.

The deterministic pilot is not a human onboarding study, tokenizer measurement, full dependency installation, full-suite clean-room proof, cross-platform qualification or general productivity claim. It preserves exact optional-dependency skips and distinguishes generic affected-path recovery from the stronger scoped precheck.

## Next dependency-ready work

Review this bounded source candidate, then select the next dependency-ready item from issue #66. Preserve released-input and maintainer-promotion gates for continuity #42 and other held capabilities.

## Parallel changes and reconciliation

No other open Holon PR was observed at the metadata clock. Hygiene #42's portable profile/distribution boundary and #64's documentation profile remain separately owned work; this card references their ownership without inventing unmerged pins or activation.

## Privacy and redaction

Public-safe source facts and synthetic private fixtures only. No credentials, private conversation, personal data or private filesystem topology are retained. Diagnostics avoid free-form source/tool values and private reference names.

## Handoff update protocol

Refresh after domain validation and before PR presentation; verify live state and semantically reconcile any concurrent checkpoint. Source integration does not establish artifact publication or policy acceptance.

## Compaction and supersession

Git and linked work records retain history. Replace current operational prose rather than append chronology; retain exact proof clocks and limitations.
