# Choose a frontend experiment

**Start with the browser or Node API.** If a real use case needs more, look up
the candidate and preview one category. This lab is separate from the
[production dependency policy](react-vite-dependency-policy.md). The ordinary
site and LaunchKit keep their existing package graphs.

## Find or run one trial

From the Holon source checkout with Python 3.12 and the test requirements
installed, these commands work offline. The index includes blocked candidates.
The preview shows the isolated manifest, new lock size and registry unpacked
estimate for the reviewed example. Omit the category to list all groups.

```sh
python3 experiments/capabilities/lab.py --index --category storage
python3 experiments/capabilities/lab.py --category storage
python3 -m unittest discover -s tests -p test_capability_lab.py
```

Running a trial is an explicit choice. Use a clean Linux x86_64 environment
with Node 24.19.0, npm 11.9.0, Python Playwright 1.62.0 and Chromium
151.0.7922.173 on PATH. Use a writable temporary directory outside a repository,
a clean user profile and public npm access. No accounts or API keys are needed.

```sh
work=$(mktemp -d)
python3 experiments/capabilities/lab.py --category storage --run --output "$work/storage.json"
python3 experiments/capabilities/lab.py --run --output "$work/all.json"
```

The [runner](../experiments/capabilities/lab.py) stages each approved example
in its own temporary directory. The build tool has a separate pinned graph.
It checks the lock digest and package identity, uses `npm ci --ignore-scripts`,
requires a successful live npm audit and executes a minified smoke bundle.
A failed command stops the run. Rerun a different category independently.
Results go to stdout or a new file outside Holon. No production changes,
installer hooks, workspace membership or lock mutations are required. The
temporary trees are removed on exit. Delete any saved report to finish cleanup.

## Inventory and decisions

The [register](../catalog/frontend-capabilities.v1.json) records 189 names,
in order, from the **Requested inventory** in
[egohygiene.io #15](https://github.com/egohygiene/egohygiene.io/issues/15).
It was opened on August 30 alongside [Holon #29](https://github.com/egohygiene/holon/issues/29)
and explicitly delegates catalog ownership to Holon.
[The companion issue](https://github.com/egohygiene/egohygiene.io/issues/16)
confirms the split. The [original line](../experiments/capabilities/requested.txt)
includes one final LF. Its SHA-256, count, order and literal spellings are
checked. The August 22 utility decisions remain separate.

| State | Count | Next step |
| --- | ---: | --- |
| Blocked | 103 | Resolve the flagged review items before considering a trial. |
| Deferred | 74 | No install. Establish a need and check existing alternatives. |
| Trial | 12 | Explicitly run one representative fixture. No production approval. |

The [schema](../schemas/frontend-capabilities.v1.schema.json) binds each request
to a purpose, category, use boundary, framework, SSR posture and disposition.
A category is also the overlap group. `native` names an alternative for the
common case. A trial with a native option compares ergonomics only. The
framework and runtime fields describe where to evaluate a package. Shared
code still needs separate SSR validation. Keep browser-only code and Node
packages out of each other's entries. Service, binary, credential, React
and Vue candidates need their own approval and suitable runner.

Registry observations on 2026-12-27 used the public npm packument for each
literal name, its latest tag, release timestamp, license, deprecation marker,
install scripts and unpacked bytes. The npm bulk advisory endpoint checked
the observed direct versions. There were 185 matches and four missing names.
An empty advisory list covers that lookup only. Six matches across
`expr-eval`, `quill` and `xlsx` remain blocked. A null registry means no
observation, and null fields mean unknown. None of the uninstalled packages
have measured bundle impact.

- `resolved` is null for ambiguous, missing or renamed packages.
  `investigate` is a lead and never an install instruction. For example,
  the literal `orama` describes charts, while the requested category is search.
  `watermelondb` and `@nozbe/watermelondb` describe distinct projects.
  Video.js 10's compatibility stub directs users to framework-specific packages.
- The snapshot flags releases older than 730 days or less than seven days old
  for review. Age alone cannot establish abandonment or trust. Review any
  deprecation, lifecycle script, native binary, prerelease, missing or unusual
  license, advisory, account requirement and duplicate independently.
- For updates, compare the new owner source to the frozen inventory. Retain
  historical requests and explicitly review changes to the source hash.
  Repeat registry, provenance, transitive and license review at a named date.
  Check direct and compiler advisories, refresh the isolated lock and digest,
  and rerun the fixture. Never translate a name directly into a shell command.

## Measured examples

[Recorded Linux results](../experiments/capabilities/results-linux-x64.json)
bind each fixture and lock to the exact version, license, execution target,
audit outcome and measured bytes. Installed size includes regular files in
that example's node_modules. Lock cost is the entire new standalone file.
The probe size includes the minified fixture and its imports. These are
independent measurements. Measure an actual site again before adoption.

| Category | Trial | Exercised behavior | Probe bytes |
| --- | --- | --- | ---: |
| animation | canvas-confetti | Reduced-motion-aware canvas setup and reset | 10,919 |
| canvas | konva | Draw and verify a pixel | 195,924 |
| diagrams | uplot | Render a three-point chart and destroy it | 52,234 |
| content | prismjs | Highlight a JavaScript expression | 20,026 |
| documents | papaparse | Round-trip quoted CSV | 19,911 |
| validation | valibot | Accept and reject typed input | 2,784 |
| media | hls.js | Construct an idle player and release it | 590,293 |
| ai-search | fuse.js | Match a local spelling error | 26,700 |
| realtime | ws | Exchange a loopback WebSocket message in Node | 51,301 |
| state | nanostores | Subscribe, change and unsubscribe | 992 |
| storage | idb-keyval | Write, read and remove an IndexedDB value | 843 |
| network | ky | Verify a GET with an injected synthetic response | 31,233 |

Browser probes run on an intercepted local origin without provider traffic.
The player test fetches no stream. These fixtures demonstrate narrow behavior.
They do not grant permission to publish a lab, accept external content or
depend on an unreviewed service. Require comparative evidence, accessibility,
privacy, CSP, supply-chain checks, performance budgets and a removal plan
before proposing any blueprint change. See the separate [presentation
comparison](daisyui.md) and [editorial workflow](headless-cms.md).
