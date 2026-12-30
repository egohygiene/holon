# Repository orientation card, v1 source preview

Start with the root [ORIENTATION.md](../ORIENTATION.md), then follow its canonical
references. [The typed input](../examples/holon-repository-card.v1.json) drives
both that concise human card and [the machine card](../repository-card.v1.json).
It represents the explicitly recorded source revision and individually pinned
reference bytes, rather than pretending to represent the commit that contains
it. A new commit does not require a circular self-identifier. Updating the
represented revision is an explicit later review.

[The versioned profile](../catalog/repository-card.v1.json) selects required
slots and command roles for library, CLI, site, publication, application and
private repositories. Every slot retains `known`, `unknown`, `not-applicable`,
`stale`, `inferred` or `blocked`. A required slot can be explicitly unknown;
that is useful evidence, rather than a fabricated command or capability.
Private is an internal-only profile; the visibility/publication axes also apply
to every other repository type. The human projection is bounded to 16 KiB.

## Ownership and dependency direction

This is a composition blueprint, not another facts corpus. Canonical repository
documents, manifests and command declarations own their semantics. Optional
short excerpts must occur verbatim in their exact pinned source. Rich
architecture, provenance, security and agent manifests remain references.
Commands declare exact argument arrays, working directories, canonical
declarations and tool names. The verifier checks their agreement and PATH
presence; it never runs a command or imports a repository's code.

Hygiene owns policy/applicability and documentation/presentation requirements;
Aether owns reusable agent/specification semantics; Empathy owns whole-repository
composition; Identity, EgoLint, Relay and Observatory retain their semantic,
validation, execution and read-model responsibilities. Holon owns this adapter
and its existing materialization engine. This optional source-preview pack does
not activate or impersonate the unreleased upstream discovery, documentation,
presentation, agent or architecture-publication profiles. Where available, a
consumer references their exact artifacts; unavailable capabilities remain
explicit. No registry, generation engine or provider adapter is added.

The new schema-dependent adapter uses the existing `jsonschema==4.26.0` test
dependency. Install `requirements-test.txt` in your own environment before
using it. Existing standard-library-only finite distribution interfaces retain
their declared dependencies; this adapter is not added to that qualified
archive or advertised as a published package.

## Read-only bootstrap checks

Run from a source checkout with independently reviewed revision and clock:

```sh
python3 tools/repository_card.py verify \
  --source examples/holon-repository-card.v1.json --repository . \
  --expected-revision 0c50154dfc638fe6e3d6c7ac2fe4435bcadbac4d \
  --now 2026-12-30T16:53:00Z --check-generated
python3 tools/repository_card.py verify-owned --target .
```

Supply the actual current evaluation time when checking freshness. The first
command validates the strict [input schema](../schemas/repository-card-source.v1.schema.json),
profile slots, repository binding, individual reference hashes, ordinary local
heading fragments, exact excerpt/command agreement, tool presence and bounded
evidence timestamps/revisions. `--check-generated` additionally checks both
whole-file generated outputs, ownership marker and exact provenance/parity.
The separate ownership check verifies the existing generic state/recovery scope.

Diagnostics identify exact JSON locations with stable `CARD-*` codes. Missing,
unsafe, stale, broken, contradictory, unknown-reference, tool and visibility
problems stay distinct. Diagnostics do not echo free-form input, private source
names or machine paths. External links must be credential-free HTTPS without
query data: their remote existence and access remain **unverified** warnings.
No network request, model invocation, shell, subprocess, tool version check,
package install or provider operation occurs in the bootstrap verifier.

Visibility classification is caller-declared, not content classification or
secret detection. A public projection refuses non-public references before
reading them. Private/internal repository cards require an internal destination;
no private export or automatic public publication path exists. Callers still
choose an appropriately protected source checkout, output directory and review
destination. Public tests use synthetic private data only.

## Preview, initialization, upgrades and recovery

First emit a **new external** ordinary rendered pack and inspect both files:

```sh
python3 tools/repository_card.py pack \
  --source examples/holon-repository-card.v1.json --repository . \
  --expected-revision 0c50154dfc638fe6e3d6c7ac2fe4435bcadbac4d \
  --now 2026-12-30T16:53:00Z --output /tmp/holon-card-reviewed-pack
```

For a full aggregate foundation, compose this pack with the other selected
packs and use ordinary `tools/holon_materialize.py plan`, `render`, `verify` and
`rollback`. Preserve the full desired set: a generic plan intentionally removes
previously managed outputs that are no longer selected. Do not run an isolated
pack over an existing complete foundation.

The card also exposes a finite orientation-only projection using that **same**
engine, following the existing site-only projection pattern:

```sh
python3 tools/repository_card.py plan \
  --source examples/holon-repository-card.v1.json \
  --manifest examples/holon-repository-card.manifest.json --target . \
  --expected-revision 0c50154dfc638fe6e3d6c7ac2fe4435bcadbac4d \
  --now 2026-12-30T16:53:00Z --output /tmp/holon-card-reviewed-plan.json
```

Review the plan operations/digests and the external pack. For upgrades compare
both candidate files with their current versions, for example using
`git diff --no-index -- ORIENTATION.md /tmp/holon-card-reviewed-pack/ORIENTATION.md`.
The machine diff includes exact source/profile/schema hashes. This preview does
not mutate the target. The finite projection resolves the full foundation
without weakening its requirements, records the unchanged full intent/hash,
then labels **every omitted capability unqualified**. It is not a complete
foundation or a substituted Aether release. It refuses any existing generic
state that is not the same explicit orientation scope.

`examples/holon-repository-card.manifest.json` is a **source-only intent
fixture**, derived from the existing foundation example. Its legacy owner tags
and zero Realm digest are not acquired, admitted or asserted compatible. The
projection records them only as unresolved/unqualified complete-foundation
intent. Use a separately qualified portable consumer/distribution lock for real
artifact acquisition; this fixture does not substitute for Hygiene's contract.

Apply only after reviewing the exact plan ID returned by `plan`:

```sh
python3 tools/repository_card.py apply \
  --source examples/holon-repository-card.v1.json \
  --manifest examples/holon-repository-card.manifest.json --target . \
  --expected-revision 0c50154dfc638fe6e3d6c7ac2fe4435bcadbac4d \
  --now 2026-12-30T16:53:00Z --plan /tmp/holon-card-reviewed-plan.json \
  --reviewed-plan-id REVIEWED_FULL_PLAN_SHA256
```

The façade revalidates current source facts, recomputes the exact plan and
delegates to generic render. Input/target drift invalidates review. Both output
files are newly generated whole files; repository-authored input documents are
never owned or modified. Existing unmanaged outputs conflict even when their
bytes match. There is no adoption exception, force path or fallback overwrite.
Preserve boundaries cannot silently suppress a selected output. A no-op
orientation apply preserves the exact useful recovery point and all bytes.

Upgrade by reviewing canonical changes, updating only the appropriate source
references/revision, and repeating pack → plan → reviewed apply → both verifies.
An old digest, stale evidence or contradictory excerpt blocks regeneration;
updating a timestamp without new evidence does not refresh its meaning.

For recovery, independently hash and review the current
`.holon/materialization-state.v1.json`, then invoke:

```sh
python3 tools/repository_card.py rollback --target . \
  --expected-state-sha256 REVIEWED_FULL_STATE_SHA256
```

The card façade verifies the complete current owned scope before calling generic
recovery, which prevalidates its affected output paths and backups. Post-render
edits block this scoped rollback. It restores the exact prior generated files/state while retaining later
repository-authored changes and durable recovery records. It does not require
old canonical source hashes to remain current in order to recover. Recovery is
bounded local compensation, not a concurrent-writer or persistent-device-failure
guarantee. An initial rollback removes only owned generated output/state.

Opt out by not selecting this optional pack. For an already managed aggregate,
review its ordinary deselection/delete plan or explicitly place its outputs in
preserve boundaries to relinquish ownership without deleting them. The isolated
card façade refuses ambiguous partial-preserve requests; use the documented
generic aggregate lifecycle or guarded initial rollback deliberately.

## Frozen pilot and acceptance limits

The [frozen before/after method](evidence/2026-12-06-repository-card-pilot-method.md)
and [measured receipt](evidence/2026-12-06-repository-card-pilot.json) evaluate an
actual Holon baseline export in disposable local consumers. They measure a
specific bounded deterministic task, context bytes/approximation, missing fixed
context items, actual command outcomes and one controlled maintenance change,
alongside initialization, no-op, unmanaged conflict, drift and exact rollback.
The receipt preserves skips and every unsupported conclusion. It makes no
general productivity, human study, tokenizer/billing, full setup, full-foundation,
released-artifact, cross-platform or fleet-adoption claim.

The committed root bundle is ordinary local Holon dogfooding of the same
finite projection. It preserves the existing continuity adapter/state and all
canonical reference bytes. The active card tracks the reviewed catalog and
December 27 site-suite run. The [pilot input](../tests/fixtures/repository-card/frozen-2026-12-06.json)
retains the December 6 references for exact historical replay. Broader upstream profile activation and actual human
onboarding remain separate work.

Two [fresh bounded coding-agent participants](evidence/2026-12-06-repository-card-agent-pilot.md)
also complete the actual narrowed setup/catalog/test task before and after the
card. Their privacy-projected receipt records real questions, read-byte costs,
timing precision and optional skips. The after participant reads more canonical
content overall; no general context reduction or speedup is claimed.

| Issue #32 acceptance | Evidence |
| --- | --- |
| Versioned schema/profile and concise human projection | Source/output schemas, six-profile catalog and 4,456-byte root card. |
| Type-aware required slots/applicability | Profile roles and exact states, including explicit unknown/not-applicable; all six profiles tested. |
| Shared canonical inputs | Both projections use one typed source with individual pinned reference bytes and exact excerpts/declarations. |
| Commands, boundaries, capability/evidence, safety and limits | Typed slots, exact argv/cwd/tools, owner references, historical freshness and explicit unsupported/blocked states. |
| Safe precise bootstrap verification | Offline `CARD-*` source/schema/link/tool/revision/freshness/contradiction/visibility/generated-provenance checks and hostile/nonexecution controls. |
| Authored preservation, preview and upgrades/recovery | Existing-engine façade, actual root conversion/no-op, unmanaged conflicts, whole-scope drift precheck, controlled update and exact rollback. |
| Representative converted and evaluated pilot | Frozen actual Holon exports plus two fresh bounded-agent tasks and measured controlled maintenance; exact receipts and narrow limits retained. |
| Concise maintenance without duplicate architecture | Small generated navigation card; canonical architecture and rich lifecycle documentation remain linked and authored. |
