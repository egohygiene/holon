# Inspect a consumer before release adoption

[Holon #61](https://github.com/egohygiene/holon/issues/61) is waiting on
[Empathy #101](https://github.com/egohygiene/empathy/issues/101).
Use this offline experiment to find existing owners and compare snapshots
before planning a consumer PR. Every report stays **blocked**. The CLI reads
JSON from standard input and never opens a consumer path, executes a command,
writes a file, prepares a version or changes a workflow.

## Try the two synthetic repositories

From the Holon root with a current Node.js LTS, run

```sh
lab=experiments/release-baseline
node "$lab/inspect.mjs" review < "$lab/fixtures/new.json"
node "$lab/inspect.mjs" review < "$lab/fixtures/existing.json"
node --test tests/javascript/release-baseline.test.mjs
```

- The [new internal repository](../experiments/release-baseline/fixtures/new.json)
  has no publisher. The three absent reference paths stay deferred.
- The [existing workspace](../experiments/release-baseline/fixtures/existing.json)
  in a second organization has separate Rust and npm authorities, local
  notes, a changelog and a legacy workflow. The inert example mentions
  semantic-release to exercise publisher detection. Both the existing
  workflow and its engine configuration need review. No replacement appears.

To compare snapshots for one repository and profile, send
`{"before": <snapshot>, "after": <snapshot>}` to `inspect.mjs compare`.
For example, model a local edit without touching the fixture.

```sh
node --input-type=module <<'JS' | node experiments/release-baseline/inspect.mjs compare
import { readFileSync } from "node:fs";
const before = JSON.parse(readFileSync("experiments/release-baseline/fixtures/existing.json", "utf8"));
const after = structuredClone(before);
after.files["CHANGELOG.md"] += "Local note\n";
console.log(JSON.stringify({ before, after }));
JS
```

Expect `preserved: false` and `changed: ["CHANGELOG.md"]`. Comparing the same
snapshot twice should report no changes. A zero exit means the requested
report was produced. Inspect the JSON for drift and conflicts. Invalid input
or an unsupported command exits with an error.

## What the report covers

Supply one `repository` as `owner/name`, its declared Hygiene `profile` and
a `files` object mapping repository-relative paths to exact UTF-8 text.
Use synthetic or approved public material only. Omit secrets, personal
data and binaries. Include all workflows, local release tooling, the
declaration, version sources and any local text to protect. Use simple
ASCII path segments with letters, digits, dots, underscores and hyphens.
The reader refuses traversal, ambiguous case and file/directory overlaps.
For a declaration it checks the pinned schema identity, repository,
profile, component IDs, version authority kinds and the paths it needs to inspect.

Each row carries a path, consumer ownership, roles, evidence references and
a SHA-256 digest of supplied text. `preserve` means the path was supplied.
`defer` means it was absent from the input. Reported paths include the root
changelog and any separate local overrides. Shared authorities, missing
files and external authorities need consumer review. The report omits file
bodies but includes names, IDs and digests. Keep the report local when those
are sensitive.

Every supplied workflow is flagged for trigger review, even a read-only
manual workflow. Publisher strings are hints that can also match comments
or miss indirect calls. A heading match cannot establish changelog quality.
This partial inventory cannot certify schema conformance, publisher safety,
completeness of the supplied snapshot or a site's release status. It never
reads Git history, permissions, secrets, branch settings or delivery receipts.

## Reproduce the evidence

The [source pins and projection](../experiments/release-baseline/sources.mjs)
record exact paths, commits and UTF-8 SHA-256 values checked on 2026-12-30.

| Source | Evidence used |
| --- | --- |
| [Empathy 3.0.0](https://github.com/egohygiene/empathy/blob/45eb366cd3914d71a7e037dcd63ec9ef6b523771/foundation/catalog.json) | Taskfile and two repository-owned release-please paths in the conditional `release-automated` profile. Their presence flags an ownership collision. They are never selected or generated. |
| [Hygiene 1.0.0-alpha.1](https://github.com/egohygiene/hygiene/blob/ae804ceae733d8db58889ccdc7656e9f54308016/catalog/repository-release-policy.json) | Proposed profile names, repository facts path and Aether reference. Applicability and exceptions remain upstream. |
| [Aether draft 1.0.0](https://github.com/egohygiene/aether/blob/8a2a3d08f3aa9da3847bd5277843506ab855192e/library/organization/specs/release/repository-release.spec.md) and [schema](https://github.com/egohygiene/aether/blob/8a2a3d08f3aa9da3847bd5277843506ab855192e/catalog/schemas/aether.repository-release.v1.schema.json) | Hygiene's exact pin. These documents identify the declaration shape, version authorities, file paths and authored history. |

A normal review uses the saved inventory. To independently check the
projection, supply the four exact files as JSON string values keyed by
`empathy`, `policy`, `contract` and `schema` to
`node experiments/release-baseline/inspect.mjs verify-sources`. The check
recomputes all four digests, follows the Hygiene pointer to the Aether schema
and reprojects the consumed catalog facts. Success reports
`releaseVerified: false`. Preserve line endings when extracting the blobs.
For example, with sibling Git clones containing the pinned commits, run

```sh
node --input-type=module <<'JS' | node experiments/release-baseline/inspect.mjs verify-sources
import { execFileSync } from "node:child_process";
import { sourcePins } from "./experiments/release-baseline/sources.mjs";
const sources = {};
for (const [key, { owner, commit, path }] of Object.entries(sourcePins())) {
  const root = "../" + owner.split("/")[1];
  sources[key] = execFileSync("git", ["-C", root, "show", commit + ":" + path], { encoding: "utf8" });
}
console.log(JSON.stringify(sources));
JS
```

A read-only spot check of [Holon at 6068553](https://github.com/egohygiene/holon/tree/606855380373c2765f4de1731a5d067eedf5c02f)
supplied the declaration, changelog, Taskfile, distribution candidate catalog
and release-candidate workflow. The report preserved all five paths, pointed
to `catalog/distribution-candidate.json` for `holon-site-candidate` and
flagged the manual workflow for review. The workflow prepares and qualifies
a local candidate with read permissions. This illustrates why a trigger
warning needs human interpretation.

## Later handoff and recovery

1. Revisit [the release roadmap](https://github.com/egohygiene/.github/issues/20)
   and [Aether #95](https://github.com/egohygiene/aether/issues/95) when
   resumed. Require accepted Empathy ownership and lifecycle examples,
   released producer evidence, [Relay preparation](https://github.com/egohygiene/relay/issues/122)
   and [publication handoffs](https://github.com/egohygiene/relay/issues/123),
   and [EgoLint checks](https://github.com/egohygiene/egolint/issues/76).
2. Have Pace and the consumer owner review one repository at a time. Keep
   package names, declared authorities, local Taskfile extensions and all
   authored changelog history intact. Prove the exact trigger transition
   cannot leave two publishers active before deactivating any legacy job.
   Leave it unchanged while evidence is incomplete.
3. A later approved adapter must use Holon's existing materialization plan,
   verification and guarded rollback. Require a reviewed diff, repeat no-op
   and preimage checks before any write. Recheck local edits before restoring
   a managed preimage. Stop on drift and reconcile the change with its owner.
   Restore a prior workflow only after proving the replacement cannot publish.
   Preserve immutable tags and artifacts. Route published corrections to the
   release owner for a successor release.

This experiment leaves nothing to roll back. Discard its local report.
[Holon #82](https://github.com/egohygiene/holon/issues/82) separately owns
Holon's own distribution qualification.
