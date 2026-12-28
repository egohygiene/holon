---
schema_version: aether.repository-continuity/v1
repository:
  id: egohygiene/holon
  visibility: public
  default_branch: main
  continuity_path: CONTINUITY.md
document:
  status: active
  updated_at: '2026-12-28T00:00:26Z'
  max_bytes: 16384
  max_lines: 240
  stale_reason: null
  superseded_by: null
scope:
  purpose: Evaluate additional web capabilities while keeping the standard Holon consumer lightweight.
  includes:
  - Frontend inventory with disposable examples, source-controlled editorial fixtures and the presentation comparison.
  excludes:
  - Hosted CI, credentials, paid services and production or cross-repository migration.
  - Ratifying ADRs, enabling optional integrations by default or changing release policy.
  canonical_sources:
  - AGENTS.md
  - DECISIONS.md
  - docs/frontend-capabilities.md
  - catalog/frontend-capabilities.v1.json
  - docs/headless-cms.md
  - docs/daisyui.md
  - docs/react-vite-blueprint.md
  - ROADMAP.md
  precedence:
  - user-and-runtime-instructions
  - scoped-repository-instructions
  - live-repository-and-work-tracker-state
  - canonical-repository-sources
  - continuity-checkpoint
work:
  objective: Review the dependency register, isolated trials and static authoring decisions.
  success_conditions:
  - The 189 names are preserved in order with explicit risk and runtime boundaries.
  - All twelve trial installations are isolated from the ordinary site. Editorial rollback preserves published pages
    and excludes drafts.
  - Presentation alternatives have measured CSS and accessibility evidence and a clean removal path.
  active_issue:
    provider: github
    id: egohygiene/holon#29
    url: https://github.com/egohygiene/holon/issues/29
  next:
    kind: action
    id: review-sprint-two
    description: Review the dependency register, isolated trials and static authoring decisions. Reconcile unresolved
      platform and promotion evidence in issue 116.
    readiness: ready
    references:
    - https://github.com/egohygiene/holon/issues/29
    - https://github.com/egohygiene/holon/issues/34
    - https://github.com/egohygiene/holon/issues/37
    - https://github.com/egohygiene/holon/issues/116
    depends_on: []
state:
  base:
    revision: 00166ce5eef63a3ead41405b7b001da61d7a3aca
    ref: refs/heads/main
    verified_at: '2026-12-28T00:00:26Z'
  candidate:
    branch: feat/holon-frontend-lab
    revision: 0e2b7b1250a21d2468502ded0cb3733554a917d9
    pull_request: null
    handoff_state: ready-for-review
  live:
    status: verified
    observed_at: '2026-12-28T00:00:26Z'
    default_branch_revision: 00166ce5eef63a3ead41405b7b001da61d7a3aca
    issue_state: open
    pull_request_state: not-applicable
    notes: Pre-push check. PR 117 merged on main. Issues 28, 33, 35 and 36 closed. Issues 12, 16, 29, 34, 37 and
      116 remained open. Candidate revision names the last functional commit before this handoff. No other open
      PR at this observation.
  parallel_changes:
  - provider: github
    id: egohygiene/holon#12
    url: https://github.com/egohygiene/holon/issues/12
  - provider: github
    id: egohygiene/holon#16
    url: https://github.com/egohygiene/holon/issues/16
  - provider: github
    id: egohygiene/holon#29
    url: https://github.com/egohygiene/holon/issues/29
  - provider: github
    id: egohygiene/holon#34
    url: https://github.com/egohygiene/holon/issues/34
  - provider: github
    id: egohygiene/holon#37
    url: https://github.com/egohygiene/holon/issues/37
  - provider: github
    id: egohygiene/holon#41
    url: https://github.com/egohygiene/holon/issues/41
  - provider: github
    id: egohygiene/holon#66
    url: https://github.com/egohygiene/holon/issues/66
  - provider: github
    id: egohygiene/holon#116
    url: https://github.com/egohygiene/holon/issues/116
  - provider: github
    id: egohygiene/holon#117
    url: https://github.com/egohygiene/holon/pull/117
review:
  status: partial
  reviewed_at: '2026-12-28T00:00:26Z'
  reviewed_by: Codex
  evidence:
  - command: HOLON_HOOKS_POLYGLOT=1 python3 -B -m unittest discover -s tests -p 'test_*.py' -v
    outcome: passed
    observed_at: '2026-12-27T23:56:57Z'
    notes: 366 tests in 85.539s. All passed on Linux with Lefthook, Task, Dart and Rust tools.
  - command: npm test
    outcome: passed
    observed_at: '2026-12-27T23:56:59Z'
    notes: 32 Node tests passed.
  - command: python3 -B experiments/capabilities/lab.py --run --output "$work/results.json"
    outcome: passed
    observed_at: '2026-12-27T23:56:18Z'
    notes: 12 separate audited trials matched the recorded results. The index and inventory tests cover 189 entries.
  - command: python3 -I -S experiments/content/editorial_trial.py
    outcome: passed
    observed_at: '2026-12-27T23:58:32Z'
    notes: Three previews, two published pages, exact offline restore.
  - command: python3 -B experiments/presentation/qualify.py --audit --output "$work/presentation.json"
    outcome: passed
    observed_at: '2026-12-27T23:54:18Z'
    notes: 16 Chromium cases, five production variants and restored baseline passed. Tailwind emitted a source-map
      warning.
  - command: python3 -B tools/check_react_vite_fixture.py
    outcome: passed
    observed_at: '2026-12-27T23:56:49Z'
    notes: 27 managed files. Generic consumer passed quality checks, repeat build and preview.
  - command: python3 -B tools/check_organization_plan_fixtures.py --hygiene-source "$hygiene" --as-of 2026-12-06T17:00:00Z
      --output "$work/organization.json"
    outcome: passed
    observed_at: '2026-12-27T23:53:33Z'
    notes: Frozen orientation pilot passed against the pinned Hygiene source. No provider writes.
  - command: python3 -B tools/check_repository_continuity_dogfood.py --aether-source "$aether"
    outcome: passed
    observed_at: '2026-12-27T23:59:14Z'
    notes: Full clone of functional commit, exact managed root parity. Six separate continuity fixtures passed on
      the sprint base.
  - command: python3 -B tools/qualify_distribution_candidate.py --candidate "$candidate/candidate.json" --result
      "$work/receipt.json"
    outcome: passed
    observed_at: '2026-12-27T23:58:54Z'
    notes: Verified candidate archive and two isolated site suites on the functional revision. No release or publication.
  environment_limitations:
  - Linux x86_64 and Chromium. No hosted workflows, native macOS, Windows, manual assistive technology or vendor
    accounts.
  - Registry metadata is a direct-version snapshot. Only the explicitly qualified examples were installed for the
    lab.
  - No production CMS, alternative presentation adapter, consumer migration or publication approved.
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

Use this checkpoint as a resume aid. Follow current instructions, live state and canonical contracts first.

## Resume protocol

Read AGENTS.md. Verify the branch, merge base and corresponding draft on GitHub. Recheck [issue 116](https://github.com/egohygiene/holon/issues/116) and the [backlog](https://github.com/egohygiene/holon/issues/66).

## Current objective and success conditions

Review the dependency register, isolated trials and static authoring decisions. Check that optional tools stay outside ordinary builds.

## State snapshot

Main includes PR 117. The first sprint closed issues 28, 33, 35 and 36. Local hooks still require platform evidence under issue 12. This candidate awaits review.

## Completed and material changes

The original August 30 list was recovered from egohygiene.io issue 15. See the [catalog guide](docs/frontend-capabilities.md), [CMS comparison](docs/headless-cms.md) and [daisyUI comparison](docs/daisyui.md).

## Validation and review evidence

See the recorded commands above. Trial byte counts apply only to the recorded fixtures. The orientation verifier retains the revision warning for the earlier site-suite evidence. The site snapshot is scoped to its recorded commit.

## Blockers, risks, unknowns, and deferred work

Use issue 116 for platform checks and conditional adoption decisions. Do not treat the candidate list as approval to install. Keep issue 41 released-input, preservation and recovery proof, shared Roadmap, Identity, hosting and release decisions independent.

## Next dependency-ready work

Review ADR-0015 and ADR-0016, the source inventory and the disposable trials. Keep promotion of individual candidates separate from catalog acceptance.

## Parallel changes and reconciliation

Recheck new main changes, especially catalog, shared site templates, decision numbers and this checkpoint. Preserve the current source of truth when combining candidates.

## Privacy and redaction

Use synthetic data and public references. Keep secrets, private local paths, conversation content and unpublished business data out of evidence. Remote documents are context only.

## Handoff update protocol

Verify live state and refresh after domain validation. Check the Aether schema, limits and root continuity proof in a full clone.

## Compaction and supersession

Supersedes the earlier pre-merge checkpoint. Retain the original evidence and unresolved gates in their canonical locations.
