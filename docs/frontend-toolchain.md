# React/Vite toolchain decisions

For a new site, use [Holon's React/Vite blueprint](react-vite-blueprint.md)
with Node and pnpm. Keep one frozen lockfile and run `pnpm check`. LaunchKit and
the two public site suites derive their JavaScript graph from that blueprint.
No downstream repository, release workflow or runtime provisioning changed.

For an optional library, [look up a candidate and preview a disposable trial](frontend-capabilities.md).
For site presentation and editing, see [daisyUI](daisyui.md) and
[headless CMS options](headless-cms.md).

## What changed in 1.0.1

[The first screen](../experiments/frontend/first-screen.json) compares the
1.0.0 site at `c78f4e5` with a preliminary update, before the cycle checker
upgrade. Both rendered the React sample, reloaded changes in place and built
with the same CSS size. Production JavaScript went from 193,474 to 191,999
bytes. A single first build took 1,018 versus 1,065 ms. Security and compatibility
drove the update. These are observations from one host.

| Component | Decision and rationale |
| --- | --- |
| Vite 8.2.2 → 8.4.6 and React plugin 6.1.1 → 6.4.0 | Adopt patched pins. Keep existing configuration, React 19.2.8 and native asset handling. |
| Rolldown 1.2.6 → 1.6.0 and Oxc transforms | Keep Vite's locked integration. No direct bundler or additional compiler configuration. |
| Oxlint 1.79.0 → 1.99.0 and oxlint-tsgolint 7.0.2001 → 7.1.2000 | Keep type-aware, React, JSX accessibility and Vitest rules. Keep TypeScript 7.0.2 as the independent type checker. |
| Vitest 4.1.11 → 5.1.2 | Adopt the tested graph. Watch mode, coverage providers and downstream custom pools require separate validation. |
| dependency-cruiser 18.2.0 → 18.9.0 | Adapt the cycle check to the declared `depcruise` executable. A deliberately cyclic fixture must still fail. |
| Biome 2.5.9 vs Oxfmt 0.84.0 | Retain Biome for formatting and import organization. Oxfmt reported drift in `src/app.tsx`. Defer until the diff and import handling are reviewed. |
| Unified Vite+ CLI, extra plugins and prereleases | Defer. The existing scripts already cover the tested tasks. Require stable interfaces, locked native binaries, plugin parity and a working independent fallback first. |

The npm bulk advisory endpoint returned findings against four names in the
original pnpm lock, including [critical Vite exposure](https://github.com/advisories/GHSA-p4f5-76q4-ffq7),
[high source-map-js exposure](https://github.com/advisories/GHSA-68fv-2mgg-jv7q),
`@vitest/mocker` and `semver`. The check returned no matching advisories for
the replacement graph on 2026-12-27. Recheck registry metadata at rollout.
Review changes to native optional packages and integrity hashes, use isolated
caches by OS, CPU, runtime, package manager and lock digest, and disable
install scripts. Registry metadata alone cannot establish package safety.

## Repeat the evaluation

Use a disposable Linux x86_64 checkout with Python 3.12.14, Playwright 1.62.0
and Chromium 151.0.7922.173 on PATH. Use Node 24.19.0, pnpm 11.24.0, Task
3.54.0 and, only for this comparison, Bun 1.5.0. Allow public package downloads,
loopback connections and a writable temporary directory. Use a fresh user
profile with no private registry credentials. The application is never published.

```sh
python3 experiments/frontend/compare.py --output /tmp/holon-comparison.json
python3 tools/check_react_vite_fixture.py
python3 tools/check_launchkit_fixtures.py
python3 tools/check_site_suite_fixtures.py
```

[Raw results](../experiments/frontend/results-linux-x64.json) include command
arguments, exit codes, asset hashes, lock digests and process memory peaks.
The [runner](../experiments/frontend/compare.py) materializes three clean sites.
The candidate adds Oxfmt to the updated graph. The Bun arm uses a separate
locked isolated install. Both alternative locks live only in the experiment.

| Milliseconds, one run | Node + pnpm | With Oxfmt installed | Bun arm |
| --- | ---: | ---: | ---: |
| Install from empty cache | 6021 | 5570 | 2446 |
| Local cache copy / reinstall | 225 / 833 | 232 / 815 | 212 / 17 |
| Warm install with dependencies present | 482 | 493 | 11 |
| Dev response, first / repeat | 426 / 471 | 511 / 412 | 407 / 240 |
| Visible hot update, first / repeat | 80 / 86 | 80 / 84 | 81 / 81 |
| Build, first / repeat | 1005 / 1019 | 840 / 1015 | 501 / 367 |
| Type-aware lint plus cycle guard | 1639 | 1353 | 707 |
| Type check / project tests | 836 / 1312 | 855 / 1136 | 298 / 625 |
| First build peak RSS, KiB | 169080 | 169100 | 173832 |
| Installed / cache, decimal MB | 208 / 248 | 227 / 269 | 206 / 206 |

Timings include executable startup and polling. Package scripts can still call
Node via shebangs. Explicit runtime probes are recorded separately. RSS uses
Linux `wait4` and cannot measure aggregate concurrent memory. Logical file
sizes may count shared storage twice. Cache copy excludes network transfer.
Only the pnpm restore enforces offline mode. These local CI-like trials give
no hosted timing guarantee.

Both runs in each arm reproduced their assets. Chromium checked the main and
navigation landmarks and preserved page state across hot updates. The runner
also checked a worker build, public assets, source maps and static fallback.
The three Vite outputs shared JS and CSS hashes. Bun's JS map differed by
six bytes. Inspect map paths before sharing caches. Both LaunchKit static
exports kept the same CSS and changed only the displayed blueprint version
in their HTML. [Site-suite checks](evidence/2026-12-27-site-suite-repeat-checks.json)
include two quality passes per layout. Custom SSR deployments, additional
browsers and assistive technologies need their own acceptance tests.

## Bun decisions

The [workspace fixture](../experiments/frontend/workspace.py) links a CommonJS
library and peer into an ESM CLI, exercises a loopback HTTP server and checks
a local dependency's suppressed lifecycle script. Both managers passed. Node
and Bun executed TypeScript and mapped an intentional failure to line 2.
The nonzero exit for that probe is expected.

| Component | Decision and conditions to revisit |
| --- | --- |
| Optional developer tool | Keep experiment-only. Remove the trial when no measured benefit remains. Require two real consumer proofs before any default change. |
| Package manager | Defer despite faster local installs. Prove catalogs, overrides, conflict handling, private registry authentication, publication and native addon policy on each target before considering a new lock. |
| Script runner | Defer. Task smoke passed with both runners. Keep one canonical Task interface until shell quoting, signals and environment inheritance agree across systems. |
| Test runner | Defer. Direct `bun test` passed the sample. Require parity for Vitest mocking, snapshots, coverage, watch and editor debugging before switching. |
| Runtime | Defer. Direct Vite, TypeScript, server and CLI probes passed. Require production Node API, native addon, debugger breakpoint and trace parity before service adoption. |
| Bundler | Reject as a direct replacement here. The entry build emitted JS, CSS and maps without Holon's HTML, public assets or fallback contract. Revisit with a complete export adapter. |

The platform evidence covers native Linux x86_64. Docker exhausted storage
before a full Dev Container build. macOS, Windows, arm64, hosted caches,
private registries, publishing and editor sessions remain unverified. Never
pass a registry token to a browser build. No Bun capability or Realm or Relay
provisioning is requested.

## Back out a trial

Drop an experiment on a changed lock, missing output, incompatible lifecycle
or permission requirement, or a regression in supported behavior. In an
isolated checkout remove the trial modules and build output, restore the
reviewed manifest, source and pnpm lock, then use
`pnpm install --frozen-lockfile --ignore-scripts` and `pnpm check`. The recorded
Bun rollback passed both steps. For a rendered blueprint use the reviewed
Holon rollback and recheck owned files. Keep vulnerable historical builds
offline. Before deployment select a patched graph, regenerate all three
inventories and review the derived snapshots and previews.
