# Portable organization source plans

This first checkpoint for [Holon #41](https://github.com/egohygiene/holon/issues/41)
connects Hygiene's portable declarations to explicit native Holon intents. It
produces a deterministic, reviewable **read-only source plan**. It does not
complete the broader organization bootstrap, artifact admission or adoption
outcome. The parent remains open.

```text
Hygiene consumer profile + distribution lock + generated overview
                           +
consumer-authored native manifest/catalog references and repository edges
                           +
separate local root/payload bindings
                           ↓
exact pinned Hygiene validation → existing Holon native resolution
                           ↓
organization source plan: represented inputs, native scope, blockers and refs
```

## Canonical ownership

Hygiene owns the three portable declarations and their compatibility checks.
The [owner pin](../catalog/portable-foundation-owner.v1alpha1.json) selects
Hygiene commit `567ec67757feb259a932a8967af75efc7c6ac681` and four exact file
digests: its validator and three standalone schemas. Supply that owner source
separately; this repository does not copy the validator or policy engine.
The adapter retains the verified bytes and executes the pinned source against
an isolated exact-byte schema tree. It never executes a caller's unverified
`__pycache__`, reopens changed source for execution or writes bytecode to the
owner checkout.

Holon owns native manifests, resolution and existing per-repository generated
ownership/recovery. Realm owns local clone/discovery/workspace operations and
its native intents. Pace owns later reviewed convergence, Observatory owns
privacy-safe observations, and the consumer owns identity, catalog, policy
choices, native facts, private state, runtime roots and authority. This adapter
adds no alternative state ledger, approval service, downloader, provider or
materialization engine.

The exchange schemas are proposed `v1alpha1` source interfaces. Existing native
manifest version `1.0.0`, class requirements/security floors, generic ownership
and recovery contracts remain unchanged. Implementation and a draft PR do not
ratify the proposed Hygiene contracts or authorize adoption.

## Inputs and binding

The [intent schema](../schemas/organization-intents.v1alpha1.schema.json) binds
the profile and distribution by their exact ID/version/canonical-JSON SHA-256.
The output also binds the exact generated overview digest and caller-supplied
`assessment_as_of` clock, so time-sensitive exception assessment remains part
of durable plan identity. The adapter never chooses a wall clock. Canonical exchange
hashing uses UTF-8 JSON with sorted keys, compact separators and unescaped
Unicode; artifact/manifest/catalog hashes cover actual file bytes.

Each repository names its exact provider/repository identity, native manifest
and native catalog references with byte hashes, declared repository dependencies,
and explicit semantic-to-native context bindings. The repository set must match
Hygiene's overview and selections. Profile defaults, includes/excludes, allowed
profiles/overrides, exceptions and owner subject bindings are checked by Hygiene;
Holon does not reconstruct that policy. Class, security level, preserve paths,
parameters and native pins come from the caller's complete native manifest.
Provider `Organization`/`User` kind does not infer those facts.

`profile.repository_catalog` is an opaque consumer inventory artifact. It is
never treated as a universal native Holon catalog or executable payload. Native
source catalogs must match **every bundled `catalog/foundation.json` semantic**
after removing only capability `owner` coordinates. Classes, floors, capability
versions, outputs, dependencies, conflicts and every other field remain exact.
Unknown or altered semantics are rejected before resolution. No second catalog
or policy authority is created; the bundled catalog stays the reference.

A consumer may omit concrete `owner` fields or replace them with the producers
selected by its exact validated distribution. Every selected native capability
is still explicitly bound to one distribution capability. A declared owner must
match that selected producer; it cannot be null or a foreign coordinate. Native
pin roles must match the same producer and immutable revision. Existing reference
catalogs retain their behavior. This is coordinate-neutral **source admission**,
not admission of a producer implementation, executable artifact or new semantic
capability. Other native adapters keep their existing reference contracts.

Distribution `native_id` values are owner contract identities, not necessarily
Holon capability keys. Explicit context bindings must match them exactly.
Native capability ownership must match the producer selected by the lock, native
pins must match its exact producer/revision for each declared pin role, and
the full native capability/pin closure must be covered. Unknown, external or
unmapped profile/override contexts remain blockers. Required native choices are
never dropped because a portable declaration omitted them.

The [runtime schema](../schemas/organization-runtime.v1alpha1.schema.json)
contains absolute local repository roots and optional payload locations. It is
consumer-local data, separate from portable identity and intent. There are no
credential, shell command, arbitrary environment or provider settings fields.
Roots must match declared repository subjects, remain distinct/non-overlapping,
and satisfy the existing filesystem boundary. Their values never enter the
portable plan or diagnostics.

`greenfield` requires absent repository roots. `adopt` requires existing roots;
it does not adopt ownership or reconcile authored files. Neither journey clones
or creates repositories, changes settings, pushes, grants credentials or applies
materializations. The output directory is the only requested durable write.

## Artifact and candidate gates

Local artifact byte checks establish only correspondence to a declared SHA-256.
They do not prove a release, authenticity, compatibility, provenance, signature,
native conformance or authority. A caller-declared rendered-tree digest is also
not proof that the tree came from those artifact bytes.

This checkpoint deliberately retains
`ORG-RENDER-ARTIFACT-TREE-UNQUALIFIED` and
`ORG-AETHER-ARTIFACT-TREE-UNQUALIFIED` for rendered/Aether native contexts. There
is no artifact-to-tree owner admission adapter here. Unqualified runtime trees
are not read/rendered into a candidate, even when a public profile claims a
released/available artifact and its separate checksum matches. This prevents
unrelated private runtime content from entering a public native-plan projection.
No new archive/extraction/admission engine is introduced to remove that gate.

Source previews, unavailable/retired producers, missing verified bytes, external
native contexts, unbound closure/pins and unknown native profiles/overrides
likewise block candidates. The current real public source lock therefore yields
a **valid blocked plan**, with `native_plan: null`. A source-contract artifact
or successful declaration check cannot become an admitted executable artifact.

The existing `build_plan` seam stays behind those gates and retains native
conflict/drift handling; this checkpoint does not open an eligible production
native-candidate path. Separate fixture/native engine and orientation-only
lifecycle checks exercise its established ownership/recovery behavior without
claiming organization artifact admission. Future owner-format admission must
verify selected bytes → declared members/tree and native context before enabling
that seam; a matching arbitrary file and caller tree digest are insufficient.

## Generate and review a source plan

The adapter uses the existing `jsonschema==4.26.0` source/test dependency. It is
not added to the finite standard-library-only released/candidate interface set.
Use a separately prepared environment and exact local Hygiene source.

The [external intent example](../examples/organization-external.intents.json)
and [native manifest](../examples/organization-external.manifest.json) select a
synthetic organization. The native example's legacy pins are syntax fixtures,
not acquired artifacts. Copy/edit the
[local runtime example](../examples/organization-runtime.example.json) with an
explicit reviewed **new absent absolute root**; retain it outside shared source.
It contains only a conspicuous sample path, never an actual machine binding.

```sh
python3 -B tools/organization_plan.py plan \
  --hygiene-source /path/to/exact/hygiene \
  --profile /path/to/exact/hygiene/fixtures/portable-foundation/consumer.external.json \
  --distribution /path/to/exact/hygiene/fixtures/portable-foundation/distribution.synthetic.json \
  --state /path/to/exact/hygiene/fixtures/portable-foundation/state.external.json \
  --intents examples/organization-external.intents.json \
  --runtime /path/to/reviewed-local-runtime.json --context . \
  --as-of 2026-12-06T17:00:00Z --public-output \
  --output /path/to/new-external-review/organization-plan.json
```

Supply an actual explicit evaluation clock. Exit `0` means a valid review
artifact was generated; inspect `status`, `readiness` and diagnostics. A blocked
source plan is an expected useful result. Exit `2` rejects malformed, unsafe,
stale, mismatched or unsupported input. Diagnostics carry codes and structural
locations, not rejected names, paths, values or private source text. Every
output reports apply/adoption/provider/publication authority `false` and native
conformance `not-verified`.

The output is a new mode-`0600` file outside source and target roots, refuses
overwrite/symlinks, and uses the
[organization-plan schema](../schemas/organization-plan.v1alpha1.schema.json).
It records exact represented bindings, topologically ordered repository entries,
explicit blockers, native resolved source hashes and owner-ledger references.
Ledger presence is an observation, not a successful native verify/recovery
result. Different runtime root names do not change a portable plan's identity.
Blocked plans do not attest uninspected authored target contents.

Each repository also carries a closed
`holon.repository-candidate-handoff/v1alpha1` review unit. It binds the exact
manifest/catalog, normalized semantic hash and resolved manifest; lists selected
producers, artifact digests, native contexts and pin roles; and retains the
selected profile and override count/digest without exposing override values.
Its release gate preserves every unresolved native/artifact prerequisite,
including dependency blockers. Its independent human gate records
`required`/`not-recorded` and false application authority. It names the current
class floor, selected security level, preserve paths, unowned-file conflict
rule, existing native commands and the existing state/backup contracts.
Recovery remains `not-qualified` until that repository's actual native proof.
This handoff is a set of exact prerequisites, not another ledger or an executable
candidate. See the [candidate review sequence](organization-candidate-handoff.md).

No organization apply command exists. Repositories remain independent review
units. A later qualified native candidate must revalidate exact inputs, target
state and existing owner contracts before any separately authorized native
application. There is no organization transaction or fleet convergence loop.

## Privacy and qualification

Every plan, including a local one, requires the exact profile visibility on
its intents. Mismatches fail with `ORG-INTENT-VISIBILITY` before binding
repository roots or opening runtime artifacts. Public output separately
rejects private/internal profiles and intent classifications. Classification is declared, not secret
detection; operators must still review their own manifests and source facts.
Private plans stay consumer-local, with restrictive permissions. No private
namespace inventory or raw log is collected, and no publication is performed.

The [source qualification](evidence/2026-12-06-organization-plan.json) checks
seven shapes using the real exact-pinned Hygiene validator: reference,
external Organization, personal User, authored adoption, partial unavailable,
synthetic private and actual public source declarations. All unresolved source
cases remain blocked without candidates, preserve target bytes, validate the
output schema and reject overwrite. Repeated plans and renamed local roots
produce identical portable results. Synthetic private data stays synthetic.

The receipt separately labels the existing orientation-only actual Holon golden
proof: 287 authored files preserved; deterministic preview/create/no-op,
unmanaged conflict, generated drift, controlled reference update and exact
rollback. It is neither full organization materialization nor released-input
qualification. Focused unit fixtures may stub owner declarations to isolate
adapter guards; they do not substitute for the seven actual owner-bound checks.

The [December 13 qualification](evidence/2026-12-13-organization-catalog.json)
adds owner-neutral Organization and User catalogs and two complete selected
native source fixtures with different producer coordinates. Both use the actual
external fingerprint-pinned Hygiene validator and validate their handoff schema.
Their source-preview plans stay blocked with `native_plan: null`. A separate
native fixture exercise uses those same resolved manifests to prove local create,
verify, no-op, drift refusal, update and exact prior-file/state rollback while
preserving authored bytes. Those fixture trees are not admitted organization
artifacts. The original actual Holon orientation-only proof is retained separately.

Run the same owner-bound qualification locally:

```sh
python3 -B tools/check_organization_plan_fixtures.py \
  --hygiene-source /path/to/exact/hygiene --as-of 2026-12-06T17:00:00Z \
  --output /path/to/new-external-review/qualification.json
```

## Reproduce the Pace compatibility gap

Use the [synthetic external example](https://github.com/egohygiene/pace/tree/fe3cc92808090d9151f2d248f0c170c3c27cc362/examples/organization-convergence/external)
from Pace at `fe3cc92808090d9151f2d248f0c170c3c27cc362` and the exact Hygiene source
above. Run from the Holon root with the source dependencies installed.

```sh
python3 -B -m unittest discover -s tests -p 'test_*organization*.py'
python3 -B tools/check_pace_organization_fixture.py \
  --pace-source /path/to/pace --hygiene-source /path/to/hygiene
```

The second command is a regression check for this one public synthetic fixture.
It pins the bytes of Pace's input descriptor and uses its hashes for the fleet
manifest and native manifests. It checks canonical profile, distribution and
state bindings, the shared assessment clock, private classification, all 24
capability bindings and repository dependencies. The owner validator still
decides portable compatibility. No Pace source code runs and no path, inventory
or raw error is printed. Only the referenced subset is checked. The revision
identifies the example source, without attesting a complete checkout.

Exit 0 with `expected-blockers` means the same blockers were reproduced.
All three tool manifests have the two base pins but lack `aether`, `adr_policy`
and `realm`. They fail native resolution. The distribution also remains a
source preview with unavailable inputs. Exit 2 means a mismatch or invalid
input. Review the changed source and owner requirements before updating the
pin or expected outcome, even when a manifest has become valid.

Leave each Pace `holon_plan` empty. Pace can take a repository-level
`holon.materialization-plan/v1` there. A `holon.organization-plan/v1alpha1`
cannot fill that slot. To progress, obtain the missing producer pins and
qualified inputs, review independent native candidates in dependency order,
then verify those exact per-repository plans through Pace's own planner.
This check does not evaluate the Pace locks, health or convergence policy.

## Remaining parent #41 acceptance

This checkpoint delivers owner validation, exact caller-native intent binding,
coordinate-neutral source-catalog admission, distinct read-only journeys, source
resolution, dependency-ordered repository handoffs and explicit failure/privacy
boundaries. It leaves the concrete reference catalog and existing native behavior
intact.

Still required: complete generic producer/context admission; actual immutable
released artifact → verified native tree qualification; complete per-repository
candidates and qualified application/recovery; native profile/override mapping;
clean-checkout complete external foundation and passing real reference consumer;
public Pace integration sufficiency; and separately authorized real consumer
pilots. A source-only merged PR cannot close these criteria or ratify upstream
contracts. Keep Hygiene policy, Holon materialization, Realm workspace operations,
Pace convergence and consumer authority distinct.

| Parent acceptance | This checkpoint / remaining gate |
| --- | --- |
| Validate Hygiene profile and lock | Delivered through exact owner validation, including its generated overview. |
| Coordinate-neutral generic semantics | Exact source semantics admit independently distribution-bound producers; executable producer/context admission remains open. |
| Immutable released producer artifacts | Exact declarations and local byte checks are separate; actual released artifact → native tree admission remains open. |
| Deterministic dependency-ordered machine plan | Delivered for read-only source plans with exact represented inputs and blockers. |
| Distinct greenfield/adoption modes | Delivered as separate read-only preconditions; qualified adoption/application remains open. |
| Preserve unowned/consumer files | Source plans make no target writes; existing native/golden refusal and preservation proven independently. |
| Independent rollback-safe repository outputs | Exact candidate handoffs with release/human/preservation/recovery floors delivered; qualified organization-produced candidates remain open. |
| Defaults and bounded native overrides | Owner declarations checked; native profile/override mapping remains gated. |
| Complete synthetic external foundation | Valid blocked external source plan delivered; complete admitted candidate/build remains open. |
| Passing Ego reference after portability | Source declarations/native resolution and separate existing golden pass; complete reference distribution/adoption remains open. |
| Pace integration without internals | Versioned output seam exists; downstream sufficiency/qualification remains open. |
| Document ownership boundaries | Delivered here and in proposed ADR-0012; no human ratification claimed. |
