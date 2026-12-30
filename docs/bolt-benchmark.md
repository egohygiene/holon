# Inspect a prototype before running it

The [reference decision](bolt.md) keeps the experiment local. The CLI needs
Node 24 and the Holon checkout only. It never signs in, clones an export,
executes its source, installs packages or sends a prompt.

```sh
node --test tests/javascript/bolt.test.mjs
node experiments/bolt/cli.mjs brief
node experiments/bolt/cli.mjs inspect blueprints/react-vite/files
```

## Compare sources

[Two static reports](../experiments/bolt/public-sources.json) record the
revisions, directories and observed differences. We ran the inspector on
the pinned GitHub files in isolated V8 with an in-memory filesystem and
js-sha256 0.11.1. The comparison covers a public StackBlitz example and
Holon's unrendered pack. No hosted output, install, live timing, accessibility
result or cleanup estimate was observed. The template uses an npm lock and
ranges for ten direct dependencies. Holon declares twelve exact pins, a
pnpm lock, a test script and a combined check. Different products and design
requirements limit the comparison.

To reproduce the second report, use an existing read-only checkout at the
StackBlitz revision above. For any later authorized export, use a fresh,
isolated, unmodified directory with no credentials or running writers.
Review its provenance and extraction separately. From the Holon checkout
run the following with `EXPORT_DIR` set to that directory.

```sh
node experiments/bolt/cli.mjs inspect "$EXPORT_DIR"
```

The inspector reads selected root package, lock, HTML and quality files,
plus JS, TS, JSX, TSX and CSS beneath `src/`. Hidden entries, output,
coverage and installed modules are skipped. Limits are eight directory
levels, 1,500 entries, 1 MiB per file and 4 MiB total. Links and nonregular
files in the selected source are rejected. Use a stable local directory.
These bounds do not protect against concurrent changes. File contents stay
out of the report. Keep reports local until reviewed.

Compare the inspected SHA-256 for repeat runs of the same input. It covers
only the sorted relative paths and content hashes in the inspected subset.
Store the full archive digest separately. Check each of these observations
before considering any code for reuse.

- `pins` checks literal React, TypeScript and Vite pins against the pack.
  Ranges, transitive versions and other package managers need manual review.
- `commands` reports the presence of known script names. Look at each
  command, the full dependency graph, lifecycle hooks and any network access
  before a build. A false `lifecycleReview` only means no listed root hook
  was seen. Review transitive scripts and configuration separately.
- `markers` reports source text matches. Comments can match and generated
  markup can be missed. Confirm keyboard behavior, focus, screen-reader
  output and fallback rendering in a browser. An identical fallback CSS
  file alone cannot prove use or brand approval.
- `requiresReview` is always populated. The CLI grants no promotion or
  publication authority.

## Rehearse a matched trial

The brief includes the public title and description from the
[clean-room fixture](../examples/react-vite-site.manifest.json), the pack
versions and neutral CSS. Any change to these source files blocks the
brief until reviewed and repinned. Keep both the initial and follow-up tasks
fixed. Make the same manual About edit on both sides before the second task.

For each candidate retain the source revision or export digest, tool versions,
cold and warm time to preview, time to reviewed output, attempted repairs,
whether the manual edit survived, test and browser results, EgoLint and Relay
reports, dependencies removed and cleanup minutes. Use "unavailable" for
missing observations. Complete the [native checks and handoff](bolt.md#local-checks-for-an-approved-trial)
before comparing costs. Discard the isolated experiment on rollback.
