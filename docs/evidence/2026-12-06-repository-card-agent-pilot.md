# Actual bounded-agent orientation pilot

Two fresh coding-agent participants separately received the same bounded task
before execution: locate exact setup/full Python test declarations, canonical
architecture/ownership, conflict/failure boundaries and unsupported paths; then
validate the catalog and run only baseline `test_holon_contract.py` in a new
stdlib-only environment. Neither inherited this implementation conversation or
the other participant's observations. The baseline is Holon
`569262f64373e73a4caca766a244e0922d95fc0c`, exported from local immutable Git
objects. The after export overlays only the two generated card files.

The before participant initially reads the five canonical documents used by
the [separate deterministic pilot](2026-12-06-repository-card-pilot.md). The
after participant initially reads `ORIENTATION.md` and
`repository-card.v1.json`. Both may follow canonical local links as needed.
Neither may inspect the new implementation/guide, other participant results,
install dependencies, access the network, execute the full suite or perform
provider operations. These instructions were fixed before assigning each arm;
this report projects their actual observations afterward.

The [public receipt](2026-12-06-repository-card-agent-pilot.json) includes exact
source/card hashes, time bounds, read files, outcomes and raw-receipt digests.
Its independent `method_sha256` binds the receipt's `method` object serialized
as UTF-8 JSON with sorted keys, compact comma/colon separators and unescaped
Unicode. It does not replace or modify the deterministic method-v2 digest.
Raw tool traces, machine paths, runtime locations and private bookkeeping remain
outside the repository. No conversation transcript is published.

| Observed result | Before card | After card |
| --- | ---: | ---: |
| Questions needed / would ask | 0 / 0 | 0 / 0 |
| Catalog classes / capabilities | 4 / 15 | 4 / 15 |
| Focused tests run / passed / skipped / failed | 17 / 15 / 2 / 0 | 17 / 15 / 2 / 0 |
| Command/setup failures | 0 | 0 |
| Unique source-file bytes loaded | 62,714 | 84,044 |
| Bytes loaded including rereads | 79,914 | 132,226 |
| Selected suite success from first instrumented action | 37.32–38.32 s | 22.31 s |

Both participants discover the same exact canonical setup and full Python test
commands and successfully perform the narrowed task in independent
Python 3.12.14 environments without pip. The two optional schema checks skip
explicitly because `jsonschema` is absent. This is selected-task success,
not a complete clean installation or full-suite qualification.

The after participant follows more rich documentation and loads **more** total
source text. The card provides a compact starting map; this experiment does not
establish reduced context once an agent chooses to read the richer sources.
Some combined tool output truncates, causing rereads in both arms. File-byte
accounting measures text loaded by tools, not tokens actually received by the
model, tokenizer output or billing.

The elapsed values use first instrumented action as their origin. Before-arm
suite completion has one-second precision; after-arm completion is measured
more precisely. Different participants, batching, ordering and runtime caches
make the values descriptive. They do not establish a speedup or a causal
productivity effect. There is no human participant or independent correctness
score for every free-form architecture answer.

The separate deterministic pilot owns the frozen controlled maintenance and
existing-engine lifecycle measurements: one authored reference change, stale
detection, bounded update, no-op/conflict/drift and exact rollback. Together
these receipts evaluate a representative public Holon conversion while keeping
complete-foundation, released-owner, private-consumer and fleet claims separate.
