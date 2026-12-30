# Optional README support preview

[Holon #52](https://github.com/egohygiene/holon/issues/52) permits contract design
while the upstream support decision is pending. This experiment only accepts
synthetic manifests. All links use the reserved `.invalid` domain. Every report
has `publicationAllowed: false`. The tool reads stdin and writes a report to
stdout. It cannot fetch destinations, handle payments, discover live repositories
or write files.

## Try the fixture

Run from the repository root with Node.js 22 or later. No package install, token,
GitHub Actions or network access is needed.

```sh
node --test tests/javascript/support.test.mjs
node experiments/support/cli.mjs schema
node experiments/support/cli.mjs audit < experiments/support/fixtures.json
```

The sample audit intentionally exits 1. The five rows report a missing block,
a governance exemption, an archive, a private placeholder and a missing README.
For a single repository, preview the replacement for the first row.

```sh
node --input-type=module <<'JS' | node experiments/support/cli.mjs preview
import { readFileSync } from "node:fs";
const input = JSON.parse(readFileSync("experiments/support/fixtures.json", "utf8"));
input.repositories = input.repositories.slice(0, 1);
console.log(JSON.stringify(input));
JS
```

Replace `preview` with `check` to detect the same gap without rendering a patch.
`check` exits 1 for that row. Exit 0 covers clean checks, scoped exclusions and
successful previews. Exit 1 also covers manual review and unavailable sources.
Invalid input or arguments give exit 2 with a fixed diagnostic and no report.
No command applies a change.

## Ownership and input

`schema` emits the Draft 2020-12 structural schema used by the
[planner](../experiments/support/preview.mjs). Start with a copy of the
[fixture](../experiments/support/fixtures.json). Supply one UTF-8 JSON object
of at most 2 MiB using `holon.support-preview/experimental-v1`. Use unique
JSON member names. The CLI uses standard JSON parsing. The reviewer also enforces
calendar, revision, inventory and scope constraints.

- A single `manifest` fixes the revision, canonical page, independent fallback,
  provider state, test asset, named network, disclosure and status. The review
  interval starts on `verified` and ends **before** `reviewDue`, compared with
  the supplied UTC date `asOf`. A future, expired or retired source cannot
  produce a patch. The digest covers the ordered schema field/value pairs
  serialized as compact UTF-8 JSON. Approval requires separate evidence.
- Supply `previous` only for rotation. It must have a lower revision, no later
  verification date and its original `current` status. Only its exact rendered
  bytes qualify for migration. A digest comment alone cannot authorize an edit.
- Use 1–500 unique aliases such as `fixture/001`. The inventory models explicit
  scope declarations. The sorted audit lists each alias, scope, participation
  decision and finding. It cannot attest to inventory completeness.
- Keep names, actual project text, sensitive material and credentials out of
  fixtures. Unknown fields are rejected at every level. Link and label values
  are enumerated. A conservative check rejects common credential labels in
  synthetic Markdown, with no guarantee of detecting arbitrary secrets. Reports
  omit the original README and invalid input values.

| Declared scope or decision | Action |
| --- | --- |
| Active public, explicit opt-in | Inspect a root README of up to 131,072 code points. A missing file or slot requires an owner decision. |
| Active public, unreviewed | Request a participation decision. |
| Governance or funding opt-out | Record the reason. Existing recognized sections need a separate removal review. |
| Private, archived, fork, template or mirror | Require `unreviewed` and a null README. Exclude from preview. |
| Generated | Require the same empty input and flag for source-owner review. |

## Placement and rotation

1. In a synthetic, authored README with an opening H1, place a single standalone
   `<!-- holon-support:slot -->` after the introduction and before the license,
   separated from surrounding prose by blank lines. The author chooses the
   position. Fences, HTML, mixed line endings and conflicting headings near or
   outside the slot can require manual review. This is a conservative line check.
   If the replacement would exceed the README size limit, the result is
   `manual` and no patch is returned.
   For [repository presentation](repository-presentation-blueprint.md), preserve
   the existing checksum-bound `support_boundary` and consult its source owner.
2. Preview the `## Optional support` section between the dedicated begin and end
   comments. Read the warning, disclosure, asset and network, verification reminder,
   canonical page and independent fallback. Only `simulated` adds a dummy provider
   link. The final lines identify the reviewed fixture revision and source digest.
3. To rehearse, verify the UTF-8 SHA-256 `before` against the exact fixture, then
   concatenate `readme.slice(0, start) + replacement + readme.slice(stop)` in
   memory. Offsets count JavaScript UTF-16 units. Verify `after` and rerun
   `check`. Expect `current` and no further patch. The tests exercise both LF
   and CRLF. Discard the simulation if the input changes.
4. For rotation, retain the prior fixture, increment the manifest revision and
   select the other fallback or disable the simulated provider. Review a
   `stale` patch. Resolve altered, malformed or duplicate blocks by hand.

## Before any rollout

Keep the [upstream approval gate](https://github.com/egohygiene/egohygiene/issues/477)
open. A separate reviewed implementation would
need the verified organization-owned public manifest, a scoped repository
inventory, repository-owner decisions, integration with generated source
contracts, recovery testing and maintainer review of each consumer diff. Keep
credentials, custody and transfer operations outside Holon.
