---
schema: aether.architecture-document/v1
id: holon-architecture
title: Holon Architecture
kind: architecture-document
version: 0.9.2
status: provisional
owners:
  - egohygiene
created: 2026-08-19
updated: 2026-12-30
governed_by:
  - architecture-architecture
depends_on:
  - holon-foundations
  - holon-system
related:
  - holon-purpose
  - holon-vision
  - holon-principles
  - holon-pillars
supersedes: []
---

# Holon Architecture

## Purpose and scope

Holon uses a layered, contract-driven architecture. This document owns structural boundaries, dependency direction, integration rules, and current-to-target evolution. Logical responsibilities remain canonical in [SYSTEM.md](SYSTEM.md).

## Layer model

1. **Intent and contracts** — identity, policy, specifications, schemas, and accepted decisions.
2. **Domain** — canonical concepts and pure domain behavior.
3. **Application** — planning, orchestration, use cases, and state transitions.
4. **Adapters** — filesystems, providers, frameworks, renderers, and external tools.
5. **Interfaces** — CLI, library, site, reports, generated artifacts, and automation contracts.
6. **Evidence** — tests, diagnostics, provenance, manifests, and health projections.

Dependencies point inward toward stable contracts and domain behavior. External details do not become canonical domain truth.

## Structural view

```mermaid
flowchart TB
  subgraph Materialization
  S1[Foundation catalog]
  S2[Manifest schema]
  S3[Resolver]
  S4[Template adapter]
  S5[Generation planner]
  S6[Renderer]
  S7[State and provenance]
  S1 --> S2
  S2 --> S3
  S3 --> S4
  S4 --> S5
  S5 --> S6
  S6 --> S7
  end
  subgraph ADR foundations
  D1[Hygiene policy pin]
  D2[Holon scaffold pack]
  D3[Repository ADRs]
  D4[Generated review pack]
  D1 --> D2
  D3 --> D2
  D2 --> D4
  D4 --> S4
  end
  subgraph Repository continuity
  C1[Evidence request]
  C2[Plan and preview receipt]
  C3[Reviewed apply]
  C4[State and recovery]
  C1 --> C2
  C2 --> C3
  C3 --> C4
  end
  subgraph Public site composition
  W1[Selected landing]
  W2[Zensical surfaces]
  W3[Suite composer]
  W4[Relay artifact]
  W1 --> W3
  W2 --> W3
  W3 --> W4
  end
  subgraph Repository Intelligence presentation
  O1[Observatory read model]
  O2[Pure semantic renderers]
  O3[DOM enhancement controller]
  O4[Static HTML exporter]
  O5[Relay or independent host]
  O1 --> O2
  O2 --> O3
  O2 --> O4
  O3 --> O5
  O4 --> O5
  end
```

The diagram is conceptual. [SYSTEM.md](SYSTEM.md) remains authoritative for responsibilities and implementation evidence determines current availability.

## Dependency rules

- Sibling domain capabilities integrate through versioned public contracts, not direct access to internals.
- Generated artifacts never become the canonical source unless an accepted decision explicitly changes ownership.
- Provider and platform adapters depend on application ports; core behavior does not depend on a provider implementation.
- Read, plan, apply, verify, publish, and recover remain separate authority boundaries when consequential.
- Cross-repository references use releases, immutable commits, schemas, packages, or documented APIs rather than mutable default-branch assumptions.
- Layered ignore materialization consumes pinned Empathy composition data through a dedicated local lifecycle. Empathy owns rules, repositories own explicit local additions, and Holon tracks only reviewed exact-byte compositions and recovery. Initial adoption requires explicit digest-bound approval; unknown edits and generic ownership collisions are conflicts. Scope deselection releases tracking without deleting files (ADR-0011).
- The `architecture-decisions` capability pins Hygiene's accepted organization policy and renders only the local policy reference, standard template, and deterministic index. Repository-authored ADR records remain outside generated ownership, while local extension and exception data is bounded by the inherited reference shape.
- ADR pack generation scans repository-owned records without changing the target. Existing generated-path candidates remain ordinary whole-file conflicts, so migrations require explicit review and have no force-overwrite or silent-adoption path.
- Repository Intelligence rendering consumes Observatory query views through a pinned versioned contract. Renderers may derive display-only progress from those views, but they do not collect provider data, infer readiness, redact visibility, or become a second query engine.
- Pure semantic rendering precedes optional DOM enhancement so static exports, framework adapters, and interactive hosts share one HTML contract.
- The generic React/Vite pack enters through the neutral rendered-pack adapter; framework imports and package-manager behavior do not become materialization-engine dependencies.
- LaunchKit extends the versioned React/Vite profile through its own capability and may not turn marketing-page structure into the universal site foundation.
- Zensical remains an independent capability that renders reviewed documentation, architecture, and legal content; it does not become a dependency of the generic landing profile.
- Public site composition selects exactly one landing implementation, builds each Zensical surface in isolation, and assembles `/`, `/docs/`, `/architecture/`, and `/legal/` into one artifact without transferring canonical source ownership.
- The selected landing owns the single root `404.html`. Nested Zensical fallback pages are excluded until their emitted skip-link target is valid and verified.
- Ordered overlays are explicit reviewed inputs: the plan records every source-tree digest, later overlays may replace base-owned desired files, and render must receive the same ordered inputs or fail plan verification.
- Structured manifest parameters enter generated typed source as canonical JSON; React owns contextual escaping of visible landing content instead of accepting raw copied HTML.
- Identity supplies reviewed semantic tokens, Egolint supplies policy, and Relay supplies publication automation; the generated application consumes those boundaries without copying their canonical truth.
- Repository-continuity materialization consumes an explicit caller-fact request, the pinned cross-repository profile, and verified local Aether bytes; it preserves repository-owned prose and cannot fetch facts, submit changes, merge, publish, or reconcile the fleet.
- The canonical `holon_materialize.py continuity` interface keeps `plan`, `preview`, `apply`, `verify`, and `rollback` distinct. Apply requires the exact preview receipt and reviewed plan identifier, recomputes the candidate, and exposes no force, credential, Git, GitHub, hook-installation, or provider-fetch path.
- Repository-continuity fixture validation consumes exact caller-supplied Aether, Hygiene, EgoLint, and Antidote checkouts plus a contract-fingerprinted EgoLint binary; canonical CI builds that binary from the exact pinned validator source. Source acquisition remains outside the checker and does not add a network, credential, or mutable-provider dependency to materialization.

### Optional README support

The [support preview](docs/support-preview.md) consumes a synthetic manifest
and an explicit fixture inventory. A pure planner checks participation and
ownership before proposing a fragment. The CLI exposes reports and previews
only. The [repository presentation blueprint](docs/repository-presentation-blueprint.md)
retains ownership of generated README content. The organization owns any
future approved public manifest. Provider integration, custody and transfers
stay outside the planner.

## Ecosystem interfaces

- Hygiene ontology
- Empathy templates
- Aether bundles
- Realm profiles
- Relay actions
- Pace reconciliation
- future web frontend
- Observatory Repository Intelligence read model
- Relay Repository Intelligence routes

## Deployment and portability

The architecture favors independently usable local and self-hosted operation. Optional managed services may add availability, collaboration, support, and hosted infrastructure without becoming the canonical holder of portable state.

## Evidence and uncertainty

- **Observed:** Foundation resolution, reversible local materialization, and the static-first Repository Intelligence component package are implemented with contract fixtures and tests.
- **Observed:** The `site-react-vite` profile materializes a clean, accessible, deterministic React/Vite application through the existing rendered-pack boundary.
- **Observed:** The `landing-launchkit` profile derives from `site-react-vite` without new dependencies, pre-renders complete semantic HTML, omits unselected sections, and preserves base/overlay provenance across two clean-room consumers.
- **Observed:** [Real literal-consumer qualification](docs/evidence/2026-11-13-literal-consumers.md) pairs the existing `hydrateRoot` client with server `renderToString`, preserving literal metadata and static text through production builds, reload and no-JavaScript output. Its exact local source/browser/output evidence and limits remain distinct from released availability and public deployment.
- **Observed:** The `docs-zensical` profile and site-suite overlay compose generic and LaunchKit landings with three isolated content surfaces into deterministic four-route artifacts, each proven by clean materialization and live preview.
- **Observed:** The repository-continuity adapter produces content-addressed previews, reconciles only its managed instruction blocks, preserves existing checkpoints without an explicit digest-bound migration, records complete pinned provenance, verifies local state, and prevalidates reversible rollback.
- **Observed:** Cross-profile continuity fixtures prove deterministic create, preserve, provisional, conflict/reconciliation, prior-profile and trusted managed-block upgrade, semantic EgoLint validation, no-op, and exact rollback behavior; the Antidote prototype fixture performs a reviewed digest-bound migration without discarding useful legacy state.
- **Observed:** Holon dogfoods the adapter through its canonical nested CLI, repository-owned root checkpoint, managed agent block, durable continuity state, and an offline create/verify/no-op/rollback proof.
- **Observed:** The architecture-decision scaffold resolves as a required capability for every repository class, enforces the approved Hygiene v1.2.0 commit pin, and emits a deterministic review pack while preserving repository-owned ADR bytes.
- **Observed:** The gitignore lifecycle from completed #58 is merged through [PR #60](https://github.com/egohygiene/holon/pull/60). It supports reviewed creation/adoption, no-op reruns, scoped local-rule-preserving upgrades, drift refusal, and guarded rollback using disposable Filament and Rust consumers. [Current path and manifest qualification](docs/evidence/2026-11-13-materialization-contract.md) covers generic and specialized guards with 111 tests and independent schema/CLI parity. State and recovery remain local; EgoLint conformance, Relay execution, and Pace fleet adoption retain their downstream ownership.
- **Observed:** [ADR provenance and native consumer evidence](docs/evidence/2026-11-13-adr-native.json) records the completed #63 repair against its exact source, policy and executable. Its ordinary-consumer validity is separate from release-declaration availability and human ADR disposition. [Current work](ROADMAP.md#current-work--2026-11-13) and the [execution ledger](https://github.com/egohygiene/holon/issues/66) own navigation; #56 retains historical backfill and #42 retains continuity activation.
- **Blocked:** Promotion beyond `observe` and closure of issue #42 require released Aether, Hygiene, and EgoLint inputs plus explicit maintainer promotion; merged implementations alone do not satisfy those lifecycle gates.
- **Decided:** Repository Intelligence visuals remain framework-neutral projections over Observatory's versioned public-safe view model; publication stays with Relay or another host.
- **Proposed:** Downstream Identity dogfooding, Antidote adoption, and later roadmap phases remain proposals until accepted and implemented.
- **Open question:** Which parts of this draft should become active in the first independently versioned release?
