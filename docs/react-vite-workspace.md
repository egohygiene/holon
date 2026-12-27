# React/Vite workspace pilot v1

Start with the [single-site blueprint](react-vite-blueprint.md) for one app.
Choose the workspace pilot only if two separately deployed sites need a shared
token package, explicit project graphs or per-PR selection. No repository class
requires Nx. There is no change to the ordinary LaunchKit or React install.

## Try a local projection

Use a Holon source checkout, Python 3.12, Git, Node 24.19.0 and pnpm 11.24.0.
This is a scoped source pilot. The example's foundation pins are placeholders.
The plan retains full intent and lists unqualified foundation capabilities.
Use a new directory. Never point this projection at an existing foundation,
a different ownership scope or a production workspace.

```sh
work=$(mktemp -d)
manifest=examples/react-vite-workspace.manifest.json
python3 tools/react_vite_workspace.py plan --manifest "$manifest" \
  --target "$work/web" --plan "$work/plan.json"
python3 -m json.tool "$work/plan.json"
```

Review every create, update and delete before applying. Resolve conflicts in
authored sources first. Substitute the full reviewed identifier from the plan.

```sh
python3 tools/react_vite_workspace.py apply --manifest "$manifest" \
  --target "$work/web" --plan "$work/plan.json" --reviewed-plan-id REVIEWED_ID
python3 tools/react_vite_workspace.py verify --target "$work/web"
(
  cd "$work/web" &&
  pnpm install --frozen-lockfile --ignore-scripts &&
  pnpm check &&
  pnpm graph
)
```

The [example](../examples/react-vite-workspace.manifest.json) selects
`site-react-vite` and supplies a second application's parameters under
`parameters.workspace_preview`. Use distinct package names. For LaunchKit,
copy that same object into a copy of the [Mantle example](../examples/launchkit-mantle.manifest.json).
Keep the original `landing-launchkit` capability and approved content.
The workspace command itself selects this mode. The standard single-app
commands remain independent.

- `apps/site` uses the ordinary site or LaunchKit overlay. `apps/preview` is
  a generic React app. Both depend on `packages/tokens`, which shares the
  existing Identity fallback CSS. Custom tokens need a reviewed profile update.
- The single frozen workspace lock covers both layouts. The production
  scripts still build the static fallback, render LaunchKit and enforce its
  byte budget. Run `pnpm --dir apps/site check` directly for diagnosis.
- Nx 24.2.1, `@nx/vite/plugin` and `@nx/vitest` are pinned together.
  `vite-build` exposes the raw plugin target for diagnosis. Only the normal
  `build` runs all publication checks. `unit` infers Vitest in run mode.
  Keep plugin isolation. An in-process plugin trial allowed development
  environment state to affect the production budget.
- The workspace root uses TypeScript 6.0.3 for Nx's supported peer range.
  Each app still uses 7.0.2 for `tsc` and its existing cycle check. Revisit
  the extra compiler when Nx explicitly supports the app pin. pnpm overrides
  minimatch 11.0.8 to 11.0.10 for [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w).
  The frozen graph had zero pnpm audit findings on 2026-12-27.
- Retain the existing React Vite plugin, package-local Biome, Oxlint,
  dependency-cruiser and EgoLint contract. Nx schedules jobs and reports
  workspace edges. EgoLint retains module policy. There is no second
  module-boundary rule set, no extra React generator, Storybook, E2E,
  publishing or remote-cache task. Add such tasks only with an owner and
  explicit inputs. Keep live service checks, releases and deployment uncached.

Run plan again with a fresh external plan path after an upgrade. An unchanged
workspace returns only no-ops. Keep unmanaged work separate. Use
`python3 tools/react_vite_workspace.py rollback --target "$work/web"` to
restore the previous managed generation. The guard refuses edited files.
Untracked dependencies, build output and tool caches remain disposable.
For a return to a single site, render a fresh single-site target and migrate
reviewed consumer edits outside the managed source. Avoid piecemeal deletion.

## PR and local checks

With a complete, clean Git checkout at the PR head, supply the exact trusted
base and head SHA values in Relay or local tooling. A branch name is never
guessed, so `main` and `master` work the same way.

```sh
pnpm affected "$BASE_SHA" "$HEAD_SHA"
pnpm exec nx show projects --affected --base="$BASE_SHA" --head="$HEAD_SHA" --json
pnpm exec nx run-many -t build --graph=tasks.json
```

The first command also accepts `NX_BASE` and `NX_HEAD` if positional values
are omitted. It uses the merge base. Missing, shallow, dirty, unrelated,
stale, non-commit or ambiguous ranges fall back to all projects. Root and
unknown paths do too. The second command is for inspecting a valid range.
Keep generated graph files outside the edit set. `pnpm graph` writes
ignored `graph.json`. The only cached task is the deterministic package
build. Inputs cover project files, dependency sources, root configuration,
lock, Node version, OS, architecture and `NODE_ENV`. Outputs are per-app
`dist` trees. The pilot has no environment-specific inputs. Disable caching
or add explicit hash inputs before injecting any other build settings.
Cloud connection, analytics and the daemon are disabled. Use separate local
caches for untrusted branches. No hosted job or remote cache is required.

## Evidence and migration

[Linux x86_64 results](evidence/react-vite-workspace-linux.json) record a
single local run, elapsed wall time including process launch. Cold means
the first task invocation after install. Package downloads can use warm
stores. Both app distribution directories were removed before each measured
workspace invocation. The three runners produced identical trees.

| Local operation | First | Repeat |
| --- | ---: | ---: |
| Single Mantle LaunchKit, pnpm | 2.58 s | 2.49 s |
| Two apps, parallel pnpm | 3.08 s | 3.52 s |
| Two apps, Nx | 12.66 s | 6.83 s |
| Two apps, temporary Turbo control | 5.81 s | 0.22 s |

Both orchestrators restored both outputs from local cache. The 945-byte
Nx config accompanied a lock increase from 53,644 to 160,189 bytes. A full
workspace check ran ten tasks in 26.62 s. Editing only the preview selected
its five checks in 21.52 s. Editing shared CSS selected the token package
and both apps and changed both outputs, proving cache invalidation. These
measurements do not estimate hosted CI costs or predict performance at scale.
Graph selection is useful here, but pnpm alone is simpler for small builds.

The [qualification runner](../tools/check_react_vite_workspace.py) reads only
tracked package manifests, workspace configuration, lock and Turbo pipeline
from two exact `egohygiene.io` revisions. It runs Turbo 2.10.8 dry plans on
those temporary graphs without running site code. The original `89fc704`
recorded 14 build tasks and 23 dependency edges. At `c7b06f5` the graph had
15 tasks and 26 edges. Both use upstream builds and typechecks, local output
globs, persistent uncached dev and lint/test tasks. The later version adds
an uncached static qualification. The site has a pinned Nx dependency but
no root Nx config, no Turbo package and no direct Nx/Turbo root script.
Its root build runs catalog validation and a filtered app build. The actual
site's build and deployment are unmeasured. Do not replace these commands
until graph parity, catalog checks, static qualification, artifact parity and
CI measurements all pass. Only the disposable trial copies the Turbo config.

To repeat, supply a local Git history containing both site commits and a
separate, verified Turbo 2.10.8 executable. Use a public registry, no credentials
and isolated caches. No script in the external checkout is executed.

```sh
python3 -m unittest discover -s tests -p test_react_vite_workspace.py
python3 tools/check_react_vite_workspace.py --website /path/to/egohygiene.io \
  --turbo /path/to/turbo --output /path/to/new-report.json
```
