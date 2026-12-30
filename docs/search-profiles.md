# Review a search profile offline

This is a read-only experiment for [Holon #53](https://github.com/egohygiene/holon/issues/53).
The organization architecture decision linked there is a prerequisite to
adoption. Every report sets `adoptionAllowed` to `false`, including a report
with all tests passing. The experiment never provisions an engine, runs a
consumer command, fetches an issue or writes a file.

## Try it

Use Node 24 from the source checkout. No dependency installation is needed.

```sh
node experiments/search/cli.mjs schema
node experiments/search/cli.mjs audit 2026-12-30 < experiments/search/examples.json
node --test tests/javascript/search.test.mjs
```

The [four examples](../experiments/search/examples.json) are synthetic.
All coordinates, issue numbers, artifact aliases and observations in them
are placeholders. At the date shown, expect three `conforming` rows and
one `not-applicable` row. Repeat the audit with `2027-06-01` to see four
expired reviews. No live repository classification is implied.

The first command exports JSON Schema Draft 2020-12 for the **declaration**
under test. [profile.mjs](../experiments/search/profile.mjs) owns the field
definitions. [audit.mjs](../experiments/search/audit.mjs) also checks
relationships, dates and observations. Run the audit even if the structural
schema passes.

## Build a review inventory

Supply a JSON array over stdin, up to 1,000 rows and 4 MiB of UTF-8. Use
unique JSON keys. The explicit as-of date is a UTC calendar date. Each
row represents one repository and application. A minimal observed row
with a missing declaration looks like this.

```json
[
  {
    "repository": "example/manual",
    "application": "manual",
    "stage": "observed",
    "followUp": 2,
    "currentRevision": null,
    "declaration": null,
    "trial": null
  }
]
```

Use only approved public coordinates. The report contains each application
identifier and the URL formed from its repository and `followUp` issue number.
Check these links before sharing a report. Use synthetic aliases in local
trials. Never provide raw content, queries, credentials or sensitive names.
Closed records, bounded aliases and a screen for credential-like identifiers
reduce accidental exposure. They cannot prove an alias is safe to publish.

- Use `planned` or `blocked` for outstanding work. A missing declaration at
  `observed` yields `missing-declaration`.
- For a tiny surface or absent corpus, declare `not-applicable`. For a
  reviewed exception, declare `exempt` with `approved-exception`. Keep the
  revision and trial null for both. Include a team owner, review window and
  a repository-local `decisionIssue` documenting the reason. The report
  links that rationale. Owners verify approvals outside this lab.
- For an active declaration, supply the independently observed 40-character
  Git revision in `currentRevision`. Record the canonical source alias and
  owner, versioned ID strategy and disposable projection version. Use
  repository task names for validation, rebuild, migration, rollback,
  backup, restore and teardown. Keep destructive work confined to owned
  generated data. Store evidence and commands with the consumer.
- Each tested capability is `supported`, `unsupported` or `unknown`. A
  working query is required. The lag target must fit within the freshness
  target. Query logging is either disabled with zero retention or limited
  to aggregates with explicit retention and policy evidence.

Invalid declarations, unsafe combinations and failed or absent evidence
produce `partially-implemented`. A source mismatch or expired review yields
`stale` when the declaration and supplied observations otherwise pass.
A valid observed active row with all trial checks passing yields
`conforming` **within the experiment only**. This is a consistency check
on reported evidence. It cannot independently attest to a working engine,
permissions, key scoping, policy, accessible UI or a complete inventory.

The only generated output is a sorted JSON report on stdout with a
`generatedBy` version marker and a task for each consumer. Identical inputs
and date produce identical bytes regardless of inventory order. Exit 0
covers conforming, not-applicable and exempt rows. Exit 1 flags remaining
work. Exit 2 rejects malformed input, duplicate consumers or bad arguments
with a fixed diagnostic. No adoption or apply subcommand exists.

## Exercise an adapter in isolation

These are candidate checks for a simulation. They establish no provider
preference. Select one visibility boundary per application row. Split mixed
workloads into separately reviewed projections with distinct application
aliases. The consumer owns ranking, domain fields, permissions, copy, design
and the task that collects its evidence.

| Profile | Example fit | Required local validation observation |
| --- | --- | --- |
| static | Public build, such as Pagefind | `public-index-only` |
| embedded | Local SQLite FTS or application database | `offline-reopen` |
| service | Replaceable service, such as Meilisearch or Typesense | `service-reconnect` |
| distributed | Replicated search | `replica-recovery` |
| external | Reviewed hosted integration | `provider-export` |
| custom | Documented exception with equivalent evidence | `equivalence-review` |

For a trial, use the following synthetic observations and keep the actual
evidence in the consumer. The examples show the exact keys and shapes.

1. Bind `trial.revision` to the input revision and `trial.declarationDigest`
   to `declarationDigest(declaration)` exported by the audit module. It hashes
   compact UTF-8 JSON with sorted object keys using SHA-256. Changing the
   adapter or policy requires new evidence. Measure indexing lag in seconds.
2. Index synthetic document `alpha`. Report its observed version as
   `alpha-v1` after creation and only `alpha-v2` after update, complete
   rebuild and restore. In independent cases revoke visibility or delete it.
   Expect empty results both immediately and after a rebuild. Include
   snippets and highlights in the checks. Test draft, sensitive, private and
   unreviewed documents independently. Report any unauthorized hits in the
   corresponding exposure arrays, including hits found through facets.
3. Inspect the entire browser index for the static case. Only the intended
   public version may appear. Other profiles in this experiment ship no
   browser index. Probe anonymous and other-tenant reads. Local-only data
   also requires isolation on another device. Private, authenticated and
   tenant reads require server enforcement and no offline fallback. No
   client may have administrative access. Only a public server boundary
   can declare a scoped search credential, with no key material in the file.
4. Observe the selected profile check and offline, stale and outage behavior.
   Include `passed` aliases only for reviewed passing evidence. Inspect
   lifecycle and destructive task scope, readiness, authorization, privacy
   and log retention, relevance and latency. Check keyboard access, visible
   focus, accessible labels and screen-reader announcements. A missing
   observation is distinct from a measured empty array.

## Consumer rollout checklist

- [ ] Link the architecture decision and a reviewed consumer issue. Record
  the workload, visibility, scale, latency budget and applicability.
- [ ] Map the profile to one adapter. Review existing experiments such as
  the [frontend lab](frontend-capabilities.md) and the separate
  [Mindgarden local baseline](https://github.com/egohygiene/mindgarden/issues/32).
- [ ] Prove the real adapter can rebuild, recover and remove only owned
  data. Verify privacy, accessibility and performance against actual evidence.
- [ ] Review the inventory diff with each consumer owner. Record exceptions,
  rollback and review dates before considering any opt-in change.

The upstream decision, reference adapters, real organization inventory,
consumer trials and any changes to the production blueprint remain open.
