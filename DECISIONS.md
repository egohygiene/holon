---
schema: aether.architecture-document/v1
id: holon-decisions
title: Holon Decisions
kind: architecture-document
version: 0.9.1
status: provisional
owners:
  - egohygiene
created: 2026-08-19
updated: 2026-12-06
governed_by:
  - architecture-decisions
depends_on:
  - holon-principles
  - holon-epistemology
  - holon-foundations
  - holon-system
  - holon-architecture
related:
  - holon-purpose
  - holon-vision
  - holon-pillars
  - holon-manifesto
supersedes: []
---

# Holon Decisions

## Purpose

This document preserves significant accepted architectural choices and their rationale. Issues coordinate work, proposals explore alternatives, and this file records decisions that constrain future implementation.

## Governance

Do not rewrite historical context to fit current understanding. Amend a record for corrections that do not change meaning; supersede it with a new record when the decision changes materially.

## Index

- ADR-0001: Model repository classes as manifests
- ADR-0002: Stop the initial implementation at deterministic resolution
- ADR-0003: Separate planning from external application
- ADR-0004: Keep React/Vite utility dependencies platform-first and capability-gated
- ADR-0005: Advance from resolution to explicit reversible local materialization
- ADR-0006: Render Repository Intelligence through a static-first framework-neutral boundary
- ADR-0007: Ship React/Vite as a generic versioned rendered pack
- ADR-0008: Derive LaunchKit through an ordered manifest-driven overlay
- ADR-0009: Compose public site surfaces as one artifact without merging source ownership
- ADR-0010: Reconcile continuity through block-scoped ownership and reviewed migration
- ADR-0011: Adopt layered ignore compositions through explicit local ownership evidence
- ADR-0012: Compose portable organization declarations into read-only native source plans (proposed)
- ADR-0013: Offer Lefthook as a local adapter for canonical checks (proposed)
- ADR-0014: Keep application bindings native and opt in to scoped checks (proposed)
- ADR-0015: Keep site content in reviewed snapshots (proposed)
- ADR-0016: Keep daisyUI in an isolated presentation trial (proposed)
- ADR-0017: Keep Nx optional for graph-aware React workspaces (proposed)

## ADR-0001: Model repository classes as manifests

- **Status:** Accepted as the current architectural direction
- **Date:** 2026-08-19
- **Context:** Repository evidence and ecosystem ownership require an explicit durable boundary.
- **Decision:** Model repository classes as manifests.
- **Consequences:** The choice improves ownership and predictability while requiring maintained contracts, validation, and migration discipline.
- **Reconsider when:** New evidence shows that the boundary prevents standalone usefulness, safety, portability, or maintainability.

## ADR-0002: Stop the initial implementation at deterministic resolution

- **Status:** Accepted as the current architectural direction
- **Date:** 2026-08-19
- **Context:** Repository evidence and ecosystem ownership require an explicit durable boundary.
- **Decision:** Stop the initial implementation at deterministic resolution.
- **Consequences:** The choice improves ownership and predictability while requiring maintained contracts, validation, and migration discipline.
- **Reconsider when:** New evidence shows that the boundary prevents standalone usefulness, safety, portability, or maintainability.

## ADR-0003: Separate planning from external application

- **Status:** Accepted as the current architectural direction
- **Date:** 2026-08-19
- **Context:** Repository evidence and ecosystem ownership require an explicit durable boundary.
- **Decision:** Separate planning from external application.
- **Consequences:** The choice improves ownership and predictability while requiring maintained contracts, validation, and migration discipline.
- **Reconsider when:** New evidence shows that the boundary prevents standalone usefulness, safety, portability, or maintainability.

## ADR-0004: Keep React/Vite utility dependencies platform-first and capability-gated

- **Status:** Accepted as the current architectural direction
- **Date:** 2026-08-23
- **Context:** The React/Vite foundation needs a small, explainable dependency surface and must not inherit compatibility wrappers or Node-only utilities merely because upstream templates use them.
- **Decision:** Use [`catalog/react-vite-dependencies.json`](catalog/react-vite-dependencies.json) as the versioned utility policy. Keep Chalk optional for an explicit Node CLI rich-output capability, reject `source-map-support` in favor of modern Node source-map support, and reject Visibility.js in favor of the standard Page Visibility API. None of the three is a default React/Vite dependency.
- **Consequences:** Browser and Node dependencies remain separated; future blueprints can resolve reviewed decisions deterministically; optional packages require a real capability and fixture before installation; native platform improvements can remove dependencies instead of being hidden behind permanent wrappers.
- **Reconsider when:** The supported Node/browser floor changes, a concrete source-map compatibility gap is proven, a generated CLI needs styled terminal output, or material maintenance/security evidence changes a candidate's fit.

## ADR-0005: Advance from resolution to explicit reversible local materialization

- **Status:** Accepted as the current architectural direction
- **Date:** 2026-08-23
- **Supersedes:** ADR-0002 only with respect to the earlier implementation stopping point; deterministic resolution remains the required first phase.
- **Context:** HOL-01 established deterministic manifest resolution but intentionally stopped before filesystem generation. With the Hygiene repository-context contract and Aether provider-projection contract now available as sibling boundaries, Holon can advance to materialization without copying their internals or making mutable default branches runtime dependencies.
- **Decision:** Materialization is a four-boundary local workflow: `plan`, `render`, `verify`, and `rollback`. Planning is dry-run and timestamp-free. Rendering must recompute the plan immediately before mutation and apply only the exact reviewed plan. Holon owns generated-file state and SHA-256 evidence under `.holon/`, but that ownership never authorizes overwriting a file that is unowned or has changed since the prior render. Rollback is fail-closed and must not erase post-render user edits. Pinned provider artifacts are supplied to Holon as local inputs and verified before projection; the core engine performs no provider fetches. There is no v1 force-overwrite switch.
- **Consequences:** Repository generation becomes useful while remaining reviewable and reversible; idempotent re-renders produce no-op plans; user edits create explicit conflicts; removed generated files can be deleted safely only while unchanged; future React/Vite, LaunchKit, Hygiene, Relay, Realm, and other packs can plug into a stable rendered-source/application boundary; remote repository mutation and fleet reconciliation remain separate concerns.
- **Reconsider when:** A proven consumer requires controlled adoption of pre-existing files, multi-repository atomicity, content-addressed external storage for large plans/backups, or another recovery model that preserves the same no-clobber safety guarantees.

## ADR-0006: Render Repository Intelligence through a static-first framework-neutral boundary

- **Status:** Accepted as the current architectural direction
- **Date:** 2026-08-25
- **Context:** Relay needs scrollable roadmap, ADR, Git journey, and evidence pages that share a coherent visual language. Observatory now owns a versioned public-safe Repository Intelligence read model. Coupling the visual primitives to Relay, a specific framework, or provider collection would force other repositories to copy the experience and would blur ownership between normalization, presentation, and publication.
- **Decision:** Holon owns a zero-runtime-dependency Repository Intelligence presentation package. Pure functions validate and render Observatory's repository and compare query views into semantic static HTML; an optional DOM controller adds search, filters, time controls, keyboard navigation, Identity token projection, active-section orientation, and fixed-row virtualization for long journey chapters. The same renderer serves Relay, framework wrappers, a custom-element adapter, an independent fixture lab, and a complete no-JavaScript exporter. The Observatory source contract is pinned to immutable commit and fixture hashes. Holon derives display-only progress from explicit states and exit criteria, but never collects provider data, infers roadmap readiness, redacts visibility, creates semantic epochs, or owns route publication.
- **Consequences:** Roadmap, decision, journey, evidence, comparison, and cognitive-state components share navigation and styling; consumers can adopt them without forking internals or accepting a framework; long histories remain bounded in interactive DOM size; static exports remain complete and inspectable; Identity can change expression without changing meaning. Holon must maintain HTML/CSS compatibility, safe escaping, accessibility behavior, fixture coverage, and explicit review when the Observatory contract changes.
- **Reconsider when:** A platform limitation makes semantic static HTML insufficient, a proven consumer needs a different virtualization geometry, the Observatory contract reaches a breaking version, or a framework adapter can add value without becoming the canonical implementation.

## ADR-0007: Ship React/Vite as a generic versioned rendered pack

- **Status:** Accepted as the current architectural direction
- **Date:** 2026-08-29
- **Context:** Ego Hygiene sites need one clean, current React/Vite application foundation, but coupling React to the materialization engine or making LaunchKit universal would blur framework, product-presentation, and ownership boundaries.
- **Decision:** Holon exposes `site-react-vite` as an opt-in capability backed by `holon.react-vite-blueprint/v1`. The exact Node, pnpm, React, Vite, TypeScript, Vitest, and quality-adapter versions, required scalar parameters, template-file hashes, Identity token seam, static-host behavior, and canonical `pnpm check` command are governed in the profile. The blueprint remains a neutral rendered pack consumed by the existing plan/render/verify/rollback engine. LaunchKit, Storybook, and publishable-package behavior are separate opt-in profiles. Egolint policy, Identity truth, and Relay deployment remain externally owned contracts.
- **Consequences:** A clean directory can become a tested application without manual repair; consumers customize through manifests and governed source instead of template forks; deterministic builds and static preview are executable acceptance evidence; framework upgrades require profile/inventory/lockfile review; the baseline retains a real but intentionally small toolchain.
- **Reconsider when:** A proven non-React consumer shows the capability name is too broad, the static-host fallback cannot preserve required routes, the exact toolchain reaches end of support, or multiple derived profiles require a more general inheritance contract.

## ADR-0008: Derive LaunchKit through an ordered manifest-driven overlay

- **Status:** Accepted as the current architectural direction
- **Date:** 2026-08-29
- **Context:** Evil Martians LaunchKit provides a strong developer-tool landing-page reference, while Holon's generic React/Vite foundation already owns the application toolchain and safety gates. Copying either tree into each product or turning LaunchKit into the universal site would create drift and blur ownership. Static content also should not depend on client JavaScript merely because React is the implementation language.
- **Decision:** Holon exposes `landing-launchkit` as a distinct profile that transitively requires `site-react-vite`. Materialization accepts a base rendered source plus ordered, digest-recorded overlays; the LaunchKit overlay may replace reviewed base paths without mutating or duplicating the canonical base pack. Product sections come from one schema-versioned manifest object serialized as canonical JSON into typed React source. The build pre-renders the complete page, progressively hydrates it, uses native disclosure/wrapping where possible, and enforces output budgets. The exact LaunchKit reference commit and MIT notice remain generated provenance. Identity, Egolint, Relay, Zensical, policy, Agent-Ready Web, and Pace retain their separate ownership contracts.
- **Consequences:** Consumers change content and selected sections without maintaining template internals; generic React/Vite upgrades remain independently reviewable; plan identity covers overlay order and bytes; two different products exercise the same components; static HTML remains useful without JavaScript. Overlay replacements and upstream intake now require explicit inventory, provenance, visual-contract, deterministic-build, and reconciliation review.
- **Reconsider when:** More than ordered file replacement is needed for safe composition, a non-React static renderer offers materially lower cost without losing the shared foundation, content requirements exceed the bounded v1 schema, or upstream LaunchKit changes invalidate the adapted information architecture.

## ADR-0009: Compose public site surfaces as one artifact without merging source ownership

- **Status:** Accepted as the current architectural direction
- **Date:** 2026-08-29
- **Context:** Products need a coherent landing page, documentation, architecture explanation, and legal/trust surface under one domain. Treating one frontend as canonical for every surface would couple independent presentation concerns; copying sibling implementations would erase Identity, policy, quality, publication, and reconciliation boundaries.
- **Decision:** Holon exposes `docs-zensical` as an independently selectable rendered pack and a `holon.site-suite-profile/v1` composition over either the generic React/Vite landing or its LaunchKit derivative. One closed manifest object supplies reviewed documentation, architecture, and legal projection content. Three isolated Zensical builds and the selected landing are assembled at `/`, `/docs/`, `/architecture/`, and `/legal/` into a deterministic `dist` artifact. Identity is consumed as reviewed stylesheet/favicon/metadata inputs; Relay owns GitHub Pages publication and rollback; Egolint, Hygiene, policy owners, Pace, and Observatory retain their canonical responsibilities. The alpha Zensical release, license, universal hash-locked dependency graph, generated inventory, and artifact digests are pinned and reviewed.
- **Consequences:** Consumers select and configure profiles without maintaining template forks; a generic non-LaunchKit consumer and the OptiFlow LaunchKit pilot exercise the same route contract; local preview matches the publication artifact; accessibility and static-reference validation cover all surfaces. Holon must review Zensical upgrades explicitly and temporarily excludes its invalid nested fallback pages while preserving the selected landing's verified root fallback. Identity #56/#57 and Antidote adoption remain downstream work rather than hidden side effects of this profile.
- **Reconsider when:** A consumer needs separately deployed domains, Zensical stabilizes a different composition boundary, a canonical legal-source adapter supersedes consumer-provided projections, Agent-Ready Web contracts require new routes, or one-artifact publication prevents a required rollback or provenance guarantee.

## ADR-0010: Reconcile continuity through block-scoped ownership and reviewed migration

- **Status:** Accepted as the current architectural direction
- **Date:** 2026-09-09
- **Extends:** ADR-0005 for the controlled adoption of pre-existing repository files; ADR-0005 remains authoritative for the generic whole-file materialization engine.
- **Context:** Repository-continuity instructions must coexist with authored `AGENTS.md` and provider instructions, while a useful pre-existing `CONTINUITY.md` may contain repository-specific state that scaffolding cannot safely reconstruct. ADR-0005 deliberately refused adoption of unowned files and named controlled adoption as a reconsideration trigger. Applying that whole-file rule here would either prevent continuity adoption or require destructive replacement of repository prose.
- **Decision:** The specialized continuity adapter may own exactly one canonical Aether managed block inside `AGENTS.md` and approved optional provider files, never the surrounding file. It may create a missing instruction file, append a block to an unmanaged UTF-8 file, adopt an already exact block, and upgrade a noncanonical block only when its digest matches prior Holon state. Duplicate, malformed, inline, fenced, drifted, symlinked, and non-regular states are no-write conflicts. `CONTINUITY.md` remains repository-owned: an existing file is preserved unless the caller supplies an explicit reviewed migration reason, evidence URL, and compare-and-swap SHA-256 for the complete preimage. Plans expose exact proposed content and diffs, bind explicit caller facts, immutable source pins, and prior state bytes, and grant no credential, external-write, merge, or publish authority. Apply and rollback serialize through a repository-local fail-closed lock; rollback is bound to exact target, manifest, backup, and prior-state digests. Provider deselection performs no file mutation and releases adapter tracking, so later noncanonical re-adoption requires review. Aether owns the portable block and template contract, Hygiene owns applicability, EgoLint owns validation, Holon owns deterministic local reconciliation, and the consumer repository owns semantic checkpoint facts and prose.
- **Alternatives considered:** Whole-file no-clobber would make safe adoption impractical. Whole-file replacement or fuzzy textual merging could discard authored instructions. Treating an existing checkpoint as generated would transfer semantic ownership incorrectly. Fetching mutable provider state or moving reconciliation into an external control plane would collapse local review and ecosystem ownership boundaries.
- **Consequences:** Agent providers can share one portable continuity protocol without copied whole-file templates; repository prose and legacy checkpoints survive by default; exact state enables deterministic upgrades and bounded rollback. The adapter must maintain marker parsing, source/state correlation, compare-and-swap migration, lock cleanup, and recovery tests. A hard process or power loss can still interrupt a multi-file apply; the content-addressed backup directory and rollback manifest remain the manual recovery anchor until a durable transaction journal is justified. Optional provider deselection intentionally favors no silent writes over automatic block removal.
- **Reconsider when:** A proven consumer requires atomic multi-file commit, durable automatic crash recovery, nested or multiple managed regions, deliberate managed-block removal on provider deselection, non-Markdown instruction surfaces, or a new ownership contract that preserves equivalent no-clobber guarantees.

## ADR-0011: Adopt layered ignore compositions through explicit local ownership evidence

- **Status:** Proposed for maintainer acceptance with the #58 lifecycle PR
- **Date:** 2026-09-18
- **Extends:** ADR-0005 for explicitly approved gitignore adoption only; generic first-materialization conflicts remain unchanged.
- **Context:** Filament already has the accepted Empathy composition. Matching bytes alone cannot authorize ownership, but refusing every existing file would prevent a safe reusable adoption path. Local additions must survive source upgrades without fuzzy extraction or rule duplication.
- **Decision:** The dedicated `gitignore` CLI consumes pinned Empathy data and an explicit request. Versioned plans expose exact bytes, modes, diffs, layer/source provenance, adoption approvals, and prior ownership-state digests. Apply requires the reviewed plan ID and rechecks all inputs under a local lock. Exact-byte adoption records tracking without rewriting; subsequent updates require unchanged tracked preimages and an explicit new composition. Local text remains repository-owned. Scope deselection releases tracking without deletion, and generic-state overlap is refused. Dedicated state and immutable recovery records bind every transition; verification and rollback fail closed on drift or damaged evidence. No force, mutable fetch, generator execution, Git/GitHub operation, or fleet action is implicit.
- **Alternatives considered:** Generic silent adoption would blur authority. Parsing unknown ignore text or fuzzy merging could alter rule order and exceptions. Routing through generic whole-file deletion would erase deselected repository-owned files. Copying a production rule baseline would duplicate Empathy's ownership.
- **Consequences:** Filament and scoped consumers share a reviewable create/adopt/update/no-op/verify/rollback lifecycle. Baseline upgrades retain explicitly selected local rules. Plans from the planning-only v1 format must be regenerated as v2. Whole-file byte/mode comparisons deliberately reject manual drift. Cooperating operations serialize, but multi-file application is not power-loss atomic; retained evidence is the manual recovery anchor and other filesystem writers must be quiescent.
- **Reconsider when:** Consumers require automatic crash replay, atomic multi-file commits, authenticated external state, block-level ignore ownership, deliberate removal of released files, or a new provider composition format with equivalent preservation guarantees.

## ADR-0012: Compose portable organization declarations into read-only native source plans

- **Status:** Proposed source checkpoint; human ratification is not recorded.
- **Date:** 2026-12-06
- **Extends:** ADR-0003 and ADR-0005 without changing their native ownership or recovery contracts.
- **Context:** Hygiene #42 now defines portable consumer, distribution and overview declarations. They deliberately grant no execution authority and do not contain every native repository fact. Treating a valid envelope or an opaque inventory artifact as an executable organization distribution would invent capability mappings, weaken native requirements or confuse local roots with portable identity.
- **Proposal:** Consume exact checksum-pinned owner validation and explicit consumer-authored native manifest references. Keep runtime roots/payload locations separate; resolve through the existing native contract; emit a versioned deterministic read-only organization source plan with represented digests, repository dependency order, explicit blockers and native owner references. Admit only recognized exact native catalog bytes in this checkpoint. Source/unavailable artifacts, unknown contexts/profile mappings and unqualified artifact-to-tree relationships block candidate materialization. No organization apply/provider/convergence command or second ownership ledger is added.
- **Alternatives considered:** Copying Hygiene validation creates policy drift. Inferring native manifests from provider kind or contract IDs invents facts. Accepting independent artifact/tree hashes does not prove correspondence. Creating another organization state/apply engine duplicates native safety and Pace's responsibility.
- **Consequences:** External Organization and personal User declarations can be reviewed through one source interface while native requirements remain intact. Coordinate-neutral source catalogs may omit or rebind only concrete capability owners; all bundled semantics remain exact, selected producers/pins remain lock-bound, and repository handoffs retain release, human, preservation and recovery floors. This extends the proposed source checkpoint without ratification. Actual released artifact admission, complete producer mappings, qualified consumer application/recovery and Pace integration remain parent #41 acceptance.
- **Evidence:** [Source/native contract](docs/organization-plan.md), [qualification receipt](docs/evidence/2026-12-06-organization-plan.json), and [issue #41](https://github.com/egohygiene/holon/issues/41). Mechanical implementation is independent of human disposition.
- **Reconsider when:** Owner-format artifact admission and accepted native contexts are available, a real consumer requires wider catalog compatibility, or explicit runtime/root authority needs an additional consumer-owned boundary.

## ADR-0013: Offer Lefthook as a local adapter for canonical checks

- **Status:** Proposed opt-in profile. Organization-wide adoption awaits maintainer review and platform evidence.
- **Date:** 2026-12-27
- **Context:** Git hooks provide quick feedback across different languages. A second copy of validation policy, automatic package installation, or a required JavaScript runtime for documentation repositories would increase maintenance cost.
- **Decision proposed:** Adapt Lefthook 2.3.3 in the versioned `local-hooks` profile. Keep one generated root JSON file, a consumer-owned local extension, and an explicit checkout installer. Leave checks runnable directly and independently in CI. Defer an organization default.
- **Alternatives:** No hooks remains valid. Husky and pre-commit remain consumer choices where their ecosystem tooling is already owned. Remote hook code and automatic synchronization introduce avoidable trust and network dependencies.
- **Consequences:** Operators review executable configuration and own the binary pin, current Python, Git and their optional overlays. The installer refuses competing hooks and shared checkouts. Remove the installed launchers before rolling back the files.
- **Evidence:** [Profile evaluation and reproduction](docs/local-hooks.md), [disposable checkout tests](tests/test_local_hooks.py) and [issue #12](https://github.com/egohygiene/holon/issues/12).
- **Reconsider when:** Native macOS, GUI and Dev Container qualification is recorded, or a runner update changes the offline or lifecycle contract.

## ADR-0014: Keep application bindings native and opt in to scoped checks

- **Status:** Proposed. The local adapter is implemented. Organization ratification is pending.
- **Date:** 2026-12-27
- **Context:** [Holon #33](https://github.com/egohygiene/holon/issues/33) asks for reproducible configuration without storing secrets in blueprints, client bundles, containers or release evidence. Service deployments already have a runtime secret-store boundary.
- **Decision:** Adopt a versioned, optional environment check at the process boundary. Build clients receive a single enumerated public input. Services use externally injected bindings. Keep local tools, CI and deployment runtimes independent of a second key store. Defer dotenvx as a shared wrapper or encrypted-file adapter.
- **Alternatives:** Plain dotenv files add implicit mode precedence and staging risk. A strict dotenvx trial rejected absent and incorrect keys and redacted direct output. It still requires a separately managed key lifecycle, and its child process can still disclose values. GitHub environments, Dev Container injection and native deployment secrets keep environment-specific access and revocation with their existing owners.
- **Consequences:** Consumers can omit the profile. Enabling it adds a reviewed schema, Node checks and a scoped Taskfile without adding runtime dependencies to the browser. Applications remain responsible for safe logging. Realm provisions tools and Relay owns workflow integration.
- **Evidence:** [Deployment boundaries](docs/deployment-profiles.md), [profile and verification](docs/environment-config.md), [synthetic trials](tests/fixtures/environment-config/qualify.py).
- **Reconsider when:** An offline consumer demonstrates a need for encrypted files and can prove separate custody, scoped rotation, backup restoration, revocation and rollback without exposing a key to builds.

## ADR-0015: Keep site content in reviewed snapshots

- **Status:** Proposed. Keep Git-reviewed content and defer a managed CMS.
- **Date:** 2026-12-27
- **Context:** [Holon #34](https://github.com/egohygiene/holon/issues/34) asks whether editorial work warrants a CMS. Technical surfaces already have versioned sources. The planned blog and localized collections could benefit from an editor, but no measured workflow gap warrants an external service yet.
- **Decision:** Keep approval and offline builds tied to a reviewed commit, content snapshot and assets. Leave production manifests and site defaults unchanged. Preserve Mindgarden ownership and generated projections.
- **Alternatives:** A Git-backed Decap editor can propose content through PRs but adds OAuth and repository permissions. Cosmic offers structured multilingual editing with a separate authorization, export and availability boundary.
- **Consequences:** Editors retain the current authoring workflow. A future pilot needs an explicit versioned opt-in, isolated access, successful restore and an exit plan. Retire it for excess privileges, divergent builds or failure to meet an agreed editing target.
- **Evidence:** [Applicability and trade-offs](docs/headless-cms.md), [offline editorial trial](experiments/content/editorial_trial.py) and [preview and publication hashes](experiments/content/evidence.json).
- **Reconsider when:** A named publication owner can demonstrate an editing bottleneck, quantify improvement and fund ongoing operation.

## ADR-0016: Keep daisyUI in an isolated presentation trial

- **Status** — Proposed. Defer a supported adapter. Keep the project-owned React/Vite baseline and the Identity stylesheet interface.
- **Date** — 2026-12-27
- **Context** — [#37](https://github.com/egohygiene/holon/issues/37) asks whether a reusable skin can reduce component work while preserving accessibility and token ownership.
- **Decision** — Leave the trial outside the production catalog. The tested disclosure needed 3,509 CSS bytes using existing primitives and 14,196 with only the daisyUI button and card enabled. Vite also flagged the Tailwind transform's source map. The measured benefit for this scope does not justify a second component vocabulary.
- **Alternatives** — Tailwind utilities cost 4,683 CSS bytes. Radix Collapsible retained the original stylesheet but added 17,693 bytes of JavaScript. Native controls suffice for the single disclosure.
- **Consequences** — Consumers keep authored UI extensions and approved Identity tokens. No organization-wide Tailwind build dependency, new framework adapter, agent tool or migration is required.
- **Evidence** — [Measured trial, accessibility results and removal path](docs/daisyui.md).
- **Reconsider when** — A consumer demonstrates reusable component needs, acceptable budgets, clean source maps, visual and assistive-technology review and an equivalent non-React pilot.

## ADR-0017: Keep Nx optional for graph-aware React workspaces

- **Status** Proposed. A bounded source pilot is available for review.
- **Date** 2026-12-27
- **Context** [Holon #16](https://github.com/egohygiene/holon/issues/16) needs explicit project ownership, cache correctness and trustworthy PR selection without burdening small sites.
- **Decision** Keep single-site React/Vite and LaunchKit on direct pnpm commands. Offer Nx 24.2.1 only through the separate [two-app workspace pilot](docs/react-vite-workspace.md). No repository class requires it. Keep pnpm for workspaces, use dedicated Vite and Vitest plugins, preserve package quality scripts and leave module policy with EgoLint. Only deterministic builds use the local cache.
- **Evidence** [Linux comparison](docs/evidence/react-vite-workspace-linux.json) proves output equality, warm restoration and shared-token invalidation. Nx selected one app for a local edit. Even with cache hits, its two-app build cost more than direct pnpm. The temporary Turbo control recovered faster.
- **Consequences** Keep the existing site orchestration unchanged. Require task, output, graph and CI parity before a migration. Revisit if selection or graph needs justify the extra compiler, lock and startup cost. Retire the pilot if native commands suffice or plugin compatibility drifts.

## Open decisions

- Release and compatibility policy for the first stable version.
- Exact self-hosted, managed, and organization-integrated deployment boundaries.
- Which target systems must exist before the architecture status may become active.
- Packaging and compatibility policy for the first stable Repository Intelligence component release.

## Evidence and uncertainty

- **Observed:** The foundation catalog and resolver are implemented and validated with repository-class fixtures.
- **Observed:** The materialization engine now has deterministic planning, state/provenance tracking, pinned Aether projection consumption, generated ownership checks, and rollback fixtures.
- **Observed:** The canonical nested continuity CLI implements ADR-0010 without changing its ownership decision: plan and preview remain non-mutating, apply requires an exact reviewed receipt, and Holon's committed dogfood state remains locally verifiable and rollback-bound.
- **Observed:** The generic React/Vite blueprint is versioned, inventory-locked, dependency-pinned, independently materializable, and executable through one clean-room fixture.
- **Observed:** The LaunchKit blueprint pins upstream commit/license evidence, composes through a 21-file overlay without new dependencies, and passes full OptiFlow and Mantle clean-room builds with different selected sections.
- **Observed:** The Zensical and site-suite profiles pin source and dependency provenance, preserve distinct capabilities, and pass generic plus LaunchKit clean-room four-route builds with exact artifact snapshots.
- **Observed:** The Repository Intelligence package renders Observatory-compatible small, large, stale, blocked, and partial fixtures; interactive histories virtualize while static exports remain complete.
- **Decided:** Network fetching, GitHub repository mutation, and fleet rollout remain outside local materialization.
- **Blocked:** Continuity activation remains at `observe` until the pinned Aether, Hygiene, and EgoLint inputs are released and an explicit maintainer promotion is recorded; issue closure is not release evidence.
- **Proposed:** Other specialized capability packs, downstream Identity/Antidote adoption, and organization-wide orchestration remain proposals until accepted and implemented.

## Identifier format migration (2026-10-18)

The maintainer selected four-digit numbering in [Hygiene #73](https://github.com/egohygiene/hygiene/issues/73). This padding-only migration changes current labels and anchors; logical numbers, decision content, dates and disposition remain unchanged. Git retains prior versions. New canonical records use `ADR-NNNN` under Hygiene policy v1.2.0.

| Previous ID | Current ID | Record |
| --- | --- | --- |
| `ADR-001` | `ADR-0001` | [DECISIONS.md](DECISIONS.md#adr-0001-model-repository-classes-as-manifests) |
| `ADR-002` | `ADR-0002` | [DECISIONS.md](DECISIONS.md#adr-0002-stop-the-initial-implementation-at-deterministic-resolution) |
| `ADR-003` | `ADR-0003` | [DECISIONS.md](DECISIONS.md#adr-0003-separate-planning-from-external-application) |
| `ADR-004` | `ADR-0004` | [DECISIONS.md](DECISIONS.md#adr-0004-keep-reactvite-utility-dependencies-platform-first-and-capability-gated) |
| `ADR-005` | `ADR-0005` | [DECISIONS.md](DECISIONS.md#adr-0005-advance-from-resolution-to-explicit-reversible-local-materialization) |
| `ADR-006` | `ADR-0006` | [DECISIONS.md](DECISIONS.md#adr-0006-render-repository-intelligence-through-a-static-first-framework-neutral-boundary) |
| `ADR-007` | `ADR-0007` | [DECISIONS.md](DECISIONS.md#adr-0007-ship-reactvite-as-a-generic-versioned-rendered-pack) |
| `ADR-008` | `ADR-0008` | [DECISIONS.md](DECISIONS.md#adr-0008-derive-launchkit-through-an-ordered-manifest-driven-overlay) |
| `ADR-009` | `ADR-0009` | [DECISIONS.md](DECISIONS.md#adr-0009-compose-public-site-surfaces-as-one-artifact-without-merging-source-ownership) |
| `ADR-010` | `ADR-0010` | [DECISIONS.md](DECISIONS.md#adr-0010-reconcile-continuity-through-block-scoped-ownership-and-reviewed-migration) |
| `ADR-011` | `ADR-0011` | [DECISIONS.md](DECISIONS.md#adr-0011-adopt-layered-ignore-compositions-through-explicit-local-ownership-evidence) |
