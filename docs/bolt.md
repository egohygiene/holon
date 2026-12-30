# Bolt.new as a prototyping reference

**Proposed decision for [Holon #17](https://github.com/egohygiene/holon/issues/17) · 2026-12-30**

Keep Bolt as a product reference. Bring the short feedback loop to local
Holon projects. Defer a hosted adapter, private design-system import and
Sanctuary incubation until a controlled export demonstrates less total work
through review and an owner approves the data flow. No account, repository
connection, token purchase or hosted deployment is needed to use Holon.

## What the evidence supports

We inspected StackBlitz's public repositories at the revisions below. The
[2024 agent](https://github.com/stackblitz/bolt.new/blob/eda10b121221b30825a4c16eec5da1fd3eb1eb99/README.md)
documents stack selection in the prompt, refinement, staged changes, package
installation, Node servers, URL sharing and deployment. Its
[action runner](https://github.com/stackblitz/bolt.new/blob/eda10b121221b30825a4c16eec5da1fd3eb1eb99/app/lib/runtime/action-runner.ts)
handles file and shell actions. Its
[preview](https://github.com/stackblitz/bolt.new/blob/eda10b121221b30825a4c16eec5da1fd3eb1eb99/app/components/workbench/Preview.tsx)
uses an iframe with port selection. These examples explain how the workflow
can work. They cannot establish the current hosted implementation.

In July 2026, StackBlitz's [Bolt Slides example](https://github.com/stackblitz/bolt-slides/blob/53b55bcf365dc2864fac29e7a5594213611142be/README.md)
paired a public GitHub open-in-Bolt link with project-specific agent guidance
and local npm commands. This demonstrates a portable input pattern. There is
no evidence here that an arbitrary hosted project will round-trip intact.

The hosted feature links below come from a [July 2026 snapshot of Bolt's support index](https://github.com/reclear-io/llmref/blob/01a351dc406f8bd0bb343087461884dd56b039d5/registry/bolt/2026.07.02/llms.txt).
We reviewed the index and source examples. Recheck live availability, pricing,
permissions and terms before any trial. No hosted session or live export was
run.

| Workflow | Documented capability | Local design response |
| --- | --- | --- |
| Intent and edits | [Chat](https://support.bolt.new/building/using-bolt/interacting-ai) and [Code View](https://support.bolt.new/building/using-bolt/code-view) support conversational changes and direct file edits. [Figma](https://support.bolt.new/integrations/figma) offers design input. | **Adapt.** Have [Aether](https://github.com/egohygiene/aether/blob/c5937c8e2a78201e3c8833d3aa5c1803efdf6254/README.md) capture constraints, assumptions and unresolved choices. Show the resolved manifest and affected paths before rendering. Conflicting brand or ownership requests require explicit resolution. |
| Iteration | The agent can install dependencies and run code beside the preview. | **Adopt** a local preview beside the source diff. Keep failures visible. A repair gets its own diff and reruns the failing test, then the full check. Preserve unrelated edits. |
| Design system | [Import](https://support.bolt.new/building/design-system/add-design-system) and [sync](https://support.bolt.new/building/design-system/sync-design-system) target branded prototypes. GitHub, Storybook and private npm are candidate inputs described in #17 and this [secondary review](https://github.com/southleft/design-systems-mcp/blob/eca371b9fe898c621341d7f0a7179886fbe18b8f/scripts/build-staged-prototyping.ts). | **Adapt** the catalog idea using approved public examples. Check each import path, entitlement and license before sharing anything. Keep credentials and private sources out. |
| Runtime | StackBlitz describes a browser [WebContainer](https://github.com/stackblitz/bolt.new/blob/eda10b121221b30825a4c16eec5da1fd3eb1eb99/app/lib/webcontainer/index.ts). Hosted generation, registries and integrations need network access. | **Reject** the browser session as a build prerequisite. Pin the [Realm](https://github.com/egohygiene/realm/blob/aadecaf2f73b75b43d306e0f85ceb32e4c366745/README.md) environment. Rehearse native tools, lockfiles and a cached build with external access disabled. |
| History and review | [GitHub integration](https://support.bolt.new/integrations/git) automates commits and updates. [Version history](https://support.bolt.new/building/using-bolt/rollback-backup) offers restoration. | **Reject** automatic sync to a canonical branch. Test branch selection, conflict handling, deletion, export completeness and restoration separately before trusting sync. Preserve the original export hash and a reviewable PR. |
| Publishing | [Hosting](https://support.bolt.new/cloud/hosting/publish), [domains](https://support.bolt.new/cloud/domains/connect), [database services](https://support.bolt.new/cloud/database) and [Netlify](https://support.bolt.new/integrations/netlify) can shorten a demonstration. | **Reject** implicit provisioning. Rebuild the reviewed static artifact independently. A consumer owns DNS, data recovery, secrets, hosting and rollback. Treat database state, auth and functions as separate migration projects. |

## Measured comparison of public sources

We compared the [StackBlitz developer-tools template](https://github.com/stackblitz/tpl-lp-developer-tools/commit/ab3a699caf0c0f1c5d86b89df7847575bfa5e4fc)
from 2026-12-15 with [Holon's React/Vite pack](https://github.com/egohygiene/holon/tree/77ec2f42468722e38061f1067dc00656399e1223/blueprints/react-vite/files).
The former is a branded landing page. The latter is a generic shell. This
comparison measures specific source differences only. It cannot rank
generation speed, overall quality or hosted agent behavior.

| Static observation | StackBlitz template | Holon pack 1.0.1 |
| --- | --- | --- |
| Direct runtime / development packages | 5 / 5 | 2 / 10 |
| Exact direct version specifications | 0 of 10, with an npm lockfile | 12 of 12, with a pnpm lockfile |
| Strict TypeScript and production build | Yes, typecheck then Vite | Yes, Vite and static fallback writer, typecheck in the full check |
| Scripts for tests and combined checks | Neither declared | Vitest and `pnpm check` |
| Canonical, manifest, no-script fallback in source HTML | None of the three | All three |
| Accessibility indicators | Expanded navigation state, labeled dialog and reduced motion CSS | Skip link, current-page indicator, focus rules and server-rendered landmark tests |

Count keys in `dependencies` and `devDependencies` in each `package.json`.
Count only literal three-part numeric versions as exact. Compare `scripts`,
`tsconfig.json`, `index.html`, the application component and CSS. The template
adds two font packages and icons to React and React DOM. Check the rights
and actual need for those assets before importing any design. More direct
tooling in Holon pays for checks. Neither dependency counts nor a handful of
ARIA attributes establish bundle cost or accessibility.

## Ownership, security and portability

[Identity's contract](https://github.com/egohygiene/identity/blob/294c27bc398c0eb169d841de9406a7dd895b8588/docs/contracts/DESIGN_SYSTEM_V1.md)
keeps reviewed tokens, usage and voice in project-owned source. Aether can
consume the compact `identity.design-context/v1` projection. Holon owns
component APIs and the consumer owns layouts. A future export could include
approved public tokens, corresponding source digest, permitted examples
and explicitly unsupported capabilities. Match the release, handbook and
context digests. Any generated colors or substitutions need review before
they can inform a brand change. A Storybook is a view of components.

Browser execution does not establish data residency. Before any hosted
experiment, check the selected model providers, retention, training use,
deletion, project visibility, collaborator access, GitHub scopes, region,
export rights and costs. Treat unresolved terms as a blocker. Keep private
repositories, unpublished designs, customer data, environment files,
registry credentials and production accounts out of the trial. A private
project setting alone cannot establish confidentiality. Do not grant an
agent deployment or repository write access for this exercise.

## Matched trial and exit criteria

1. Start with the [canonical clean-room example](../examples/react-vite-site.manifest.json).
   Run `node experiments/bolt/cli.mjs brief` and follow the
   [benchmark instructions](bolt-benchmark.md). Use only the synthetic brief
   and approved fallback constraints. Keep the generic Home, About, missing
   route and render-error states. Exclude LaunchKit, analytics, backend
   services, external fonts and publishing.
2. Run the [local baseline](react-vite-blueprint.md#acceptance-proof) and
   record the toolchain, revision, environment and cold versus cached timings.
   If a hosted trial is separately authorized, repeat the bounded task there
   and record the date, agent and visible plan limits. Time first usable
   preview and final reviewed output separately. Record every correction
   and any inability to export or reproduce the result.
3. For both candidates, make a manual change to About. Request an isolated
   home-copy edit. Compare the planned and actual files and confirm the
   manual edit survived. Check direct route loads, keyboard navigation,
   contrast, narrow layouts, reduced motion and the no-script state. Repeat
   after a clean rebuild. Large repositories need their own test.
4. Preserve a read-only copy and digest of any authorized export. Inspect
   the unpacked, isolated directory with
   `node experiments/bolt/cli.mjs inspect EXPORT_DIR`. Review provenance,
   licenses, install hooks, external calls, generated workflows, scripts
   and package changes before executing anything. Reject unknown origins
   and hidden service dependencies. Keep the original separate from repairs.
5. Recreate selected ideas in a clean Holon render on a review branch.
   Verify ownership, no-op replanning, frozen installation, `pnpm check`,
   repeat-build hashes and local preview. Use a pinned local
   [EgoLint](https://github.com/egohygiene/egolint/blob/caab2b743a8d7b9fa4818c7fa4a52a3a7a296064/README.md)
   build and reviewed offline image. Compare both `dist/` trees with
   [Relay's filesystem adapter](https://github.com/egohygiene/relay/blob/51a1ab099d8d0432cd95a74b685c370667a3415b/actions/artifact-budget/README.md)
   using `static-site`, the exact revisions and the same subject. Preserve
   failures, missing baselines and skipped checks. Record cleanup minutes,
   dependencies removed, files rewritten, access or licensing blockers and
   accessibility findings. Never promote unverified output.

The decision stays **reference only** until the hosted trial earns a
separate architecture review. Rollback is disposal of the experiment and
reversion of any separately reviewed local change. There is no live
integration to disconnect.

## Local checks for an approved trial

These are reproduction commands. The source comparison above did not build
the vendor template. Start at the root of an isolated Holon checkout with
the [pack prerequisites](react-vite-blueprint.md#versioned-toolchain) and
Python available. The fixture uses a temporary directory and removes it on
exit. Record its printed validation results separately.

```sh
node experiments/bolt/cli.mjs brief
python3 tools/react_vite_blueprint.py
corepack_directory="$(mktemp -d)"
corepack enable --install-directory "$corepack_directory"
PATH="$corepack_directory:$PATH" python3 tools/check_react_vite_fixture.py
```

For a later matched build, work in a fresh comparison directory with
`baseline/` and `candidate/` as clean, reviewed Git checkouts. Use a retained
Holon render for the baseline and the independently normalized candidate
for comparison. Keep the original export elsewhere. Document any differences
from its raw source first. The two checkouts should have the same review
gates and no existing `dist/`. Use the linked EgoLint and Relay revisions.
Set `EGOLINT` to the absolute path of the locally built CLI and `RELAY` to
the Relay checkout. Prepare the approved full image and pnpm store locally.
Run inside a disposable environment without credentials. Dependency scripts
and build tools still execute during project checks.

```sh
(
set -eu
for tree in baseline candidate
do
  (
    cd "$tree"
    status="$(git status --porcelain)"
    test -z "$status"
    test ! -e dist
    "$EGOLINT" lint --workspace "." --image "egolint-full:local" \
      --profile fast --pull-policy never
    pnpm install --offline --frozen-lockfile --ignore-scripts
    pnpm check
    test -d dist
    git diff --exit-code HEAD
  )
done
GITHUB_WORKSPACE="$PWD" python3 "$RELAY/actions/artifact-budget/scripts/artifact_budget.py" \
  --adapter filesystem --artifact-kind static-site --subject prototype \
  --baseline-path baseline/dist --baseline-revision "$(git -C baseline rev-parse HEAD)" \
  --current-path candidate/dist --current-revision "$(git -C candidate rev-parse HEAD)" \
  --mode advisory --output artifact-budget.json
)
```

Inspect EgoLint's selected files and skipped checks. The fast profile may
cover only changes. Review the Relay report status and byte delta even on a
zero exit. An advisory result alone cannot authorize release. Record a missing
tool or offline dependency as a blocker in [#116](https://github.com/egohygiene/holon/issues/116).
Do not change the rollout decision from a successful local smoke test alone.

## Follow-up ownership

[Holon #3](https://github.com/egohygiene/holon/issues/3),
[#14](https://github.com/egohygiene/holon/issues/14),
[#15](https://github.com/egohygiene/holon/issues/15) and
[Identity #35](https://github.com/egohygiene/identity/issues/35) were closed
at review. Keep the [existing pack decisions](../DECISIONS.md) in force.
Track the local preview, Aether brief and benchmark evidence in #17 and
[reconciliation](https://github.com/egohygiene/holon/issues/116).
[Realm #13](https://github.com/egohygiene/realm/issues/13) remains open for
optional AI orchestration. It can proceed independently of the static
comparison. A production integration would need a separate decision and
scoped work in the owning repositories.
