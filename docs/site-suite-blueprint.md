# Holon public site-suite blueprint

Issue #4 composes one selectable landing profile with durable documentation,
architecture, and legal surfaces. It does not merge the source ownership of
those systems. A consumer selects capabilities and supplies reviewed content;
Holon materializes the governed files and produces one Relay-ready artifact.

## Profile topology

```mermaid
flowchart TB
  M[Repository manifest] --> R[React/Vite landing]
  M --> Z[Zensical surfaces]
  L[LaunchKit option] --> R
  R --> S[Site-suite composer]
  Z --> S
  S --> D[dist artifact]
```

The landing choice is independent of the content surfaces:

| Variant | Capabilities | Ordered rendered inputs | Proof consumer |
| --- | --- | --- | --- |
| Generic | `site-react-vite`, `docs-zensical` | React/Vite base, Zensical overlay, suite overlay | Holon |
| LaunchKit | `site-react-vite`, `landing-launchkit`, `docs-zensical` | React/Vite base, LaunchKit overlay, Zensical overlay, suite overlay | OptiFlow |

Both variants emit the same public route contract:

| Surface | Route | Source boundary |
| --- | --- | --- |
| Landing | `/` | Selected React/Vite or LaunchKit profile |
| Documentation | `/docs/` | Zensical from reviewed `site_suite_content.documentation` |
| Architecture | `/architecture/` | Zensical from reviewed architecture content and Mermaid source |
| Legal | `/legal/` | Zensical projection of consumer-provided reviewed policy content |

## Consumer contract

`schemas/site-suite-content.v1.schema.json` is the closed structured-content
contract. It requires product metadata plus non-empty documentation,
architecture, and legal collections. Page slugs, decision identifiers, URLs,
and legal update dates are validated before generation. Unknown properties,
unresolved Holon tokens, placeholder copy, unsafe local references, duplicate
HTML identifiers, and broken fragments fail the suite check.

Documentation and legal page slugs must be unique within their surface. Holon
reserves `index` for each generated surface hub, so an authored page cannot
replace the hub introduction or navigation.

Scalar values that must remain valid inside quoted source use
`{{parameter_json.<key>}}`. Structured values use canonical JSON through the
existing parameter substitution boundary. Consumers change manifest inputs,
not generated Python, React, templates, or Zensical configuration.

The complete composition profile is
`blueprints/site-suite/blueprint.json`. The two executable manifests are
`examples/site-suite-generic.manifest.json` and
`examples/site-suite-optiflow.manifest.json`.

## Zensical intake

The `docs-zensical` profile pins Zensical `0.0.57`, tag `v0.0.57`, peeled
commit `f18bb9957cb2740e5dd66d4a438c780b4e15d64c`, and its MIT license digest.
`blueprints/zensical/upstream-audit.json` records the reviewed package and
bootstrap configuration hashes. The Python dependency graph is universal and
fully hash-pinned in `site-docs/requirements.lock.txt`.

Zensical is currently alpha. Every version change therefore requires explicit
upstream, dependency-lock, rendered-inventory, accessibility, and artifact
review. Version `0.0.57` emits a nested fallback page whose skip-link fragment
does not exist. The adapter deliberately excludes those nested `404.html`
files and keeps the selected landing profile's verified root fallback. This is
a bounded, tested divergence from native output.

The minimal profile also explicitly sets native
`project.plugins.search.enabled = false`. Zensical `0.0.57` creates an
optional search widget whose shadow DOM fails required combobox attributes,
button names and keyboard-focusable scrolling in actual Chromium/axe checks.
The baseline omits that unqualified widget and its `search.highlight` feature;
it does not patch upstream JavaScript or suppress accessibility diagnostics.
Documentation navigation and every authored route remain available. A future
search option needs its own supported, accessible owner contract and consumer
proof. Repository Intelligence Search is a separate component and is unchanged.

The repository link is static: this minimal profile does not request GitHub
stars, forks or an undeclared latest release from the visitor's browser.
Header foreground/background tokens are paired, and light-scheme navigation
uses the selected Identity accent instead of losing it to the native palette.

Zensical builds documentation, architecture, and legal content through three
isolated native TOML configurations. This prevents one navigation tree from
silently becoming the canonical information architecture for every surface.

## Commands

`site_suite.py check` may be repeated without clearing Zensical's generated
`site-docs/.cache`. The composed formatter excludes that renderer-owned cache,
while continuing to check authored source. The native fixture path runs two
complete consecutive checks, retaining the cache and comparing public artifacts.
This boundary does not change renderer output, publication or recovery ownership.

### Project a disposable site without adopting a complete foundation

Use the explicit `site-suite` mode when the requested output is only the site
artifact. It validates the complete foundation intent, including required
capabilities, immutable pins and security floors, then renders only the
canonical website packs selected by the variant:

```bash
python3 tools/holon_materialize.py site-suite plan \
  --manifest examples/site-suite-generic.manifest.json \
  --variant generic --target /tmp/holon-site-preview \
  --output /tmp/holon-site-preview.plan.json
# Inspect the plan and its site_suite_projection scope before rendering.
python3 tools/holon_materialize.py site-suite render \
  --plan /tmp/holon-site-preview.plan.json --target /tmp/holon-site-preview
python3 tools/holon_materialize.py site-suite verify --target /tmp/holon-site-preview
```

Select `--variant launchkit` with a manifest that explicitly selects LaunchKit.
The mode accepts no custom render pack or replacement catalog. Plans retain
the original foundation manifest, its complete resolved digest, the canonical
site profile digest, and every omitted capability in
`site_suite_projection.unqualified_capabilities`.
`foundation_qualification` is always `unqualified`. The scope has a
[closed schema](../schemas/site-suite-projection.v1.schema.json) and is
recomputed before apply; editing and rehashing a plan cannot promote it.

This path does not materialize agents, ADR policy, environments, CI or release
capabilities, and supplies no synthetic Aether distribution metadata. Existing
unscoped foundation targets are refused so a site-only plan cannot remove their
governance files. The ordinary `plan` and `render` commands keep their existing
full-foundation requirements, including real Aether distribution admission.

The existing engine owns no-op planning, drift detection, generated-file
ownership and safe recovery. To undo a disposable site materialization:

```bash
python3 tools/holon_materialize.py site-suite rollback --target /tmp/holon-site-preview
```

Rollback refuses later edits. A successful site projection does not establish
Aether release availability, full-foundation conformance, platform readiness,
human decision approval or public deployment.

### Validate the existing blueprint fixtures

Validate the profiles and their composition contract:

```bash
python3 tools/react_vite_blueprint.py
python3 tools/launchkit_blueprint.py
python3 tools/site_suite_blueprint.py
```

Execute both clean-room consumers with the pinned Node package manager and
hash-pinned Python graph:

```bash
corepack_directory="$(mktemp -d)"
corepack prepare "pnpm@11.24.0" --activate
corepack enable --install-directory "$corepack_directory"
PATH="$corepack_directory:$PATH" python3 tools/check_site_suite_fixtures.py
```

Inside a materialized consumer, build and verify all surfaces:

```bash
python3 -m venv ".venv"
".venv/bin/python" -m pip install \
  --disable-pip-version-check \
  --require-hashes \
  --requirement "site-docs/requirements.lock.txt"
pnpm install --frozen-lockfile --ignore-scripts
".venv/bin/python" site_suite.py check
```

Preview the exact `dist` artifact locally:

```bash
".venv/bin/python" site_suite.py preview \
  --host "127.0.0.1" \
  --port 8000
```

The fixture proof materializes from an empty directory, verifies Holon
ownership, requires a no-op replan, installs both frozen dependency graphs,
runs formatting/lint/types/tests, builds twice byte-identically, validates the
complete static-reference and accessibility contract, and requests all four
routes from a live local server. Reviewed tree digests live in
`tests/fixtures/site-suite/artifact-contracts.json`.

## Ownership and adoption boundaries

| Concern | Canonical owner | Holon behavior in this profile |
| --- | --- | --- |
| Product visual identity | Identity | Consumes reviewed stylesheet, favicon, and metadata inputs |
| Architecture truth | Hygiene and consumer source | Projects reviewed content; does not redefine truth |
| Landing implementation | Holon React/Vite or LaunchKit profile | Selects one independently versioned renderer |
| Documentation rendering | Holon Zensical profile | Generates bounded Markdown/configuration and static output |
| Legal policy | Consumer policy owner | Projects supplied reviewed content; reusable source adapter remains issue #11 |
| Quality policy | Egolint | Executes the local adapter without copying canonical policy |
| Publication and rollback | Relay | Emits a deterministic `dist` artifact for GitHub Pages |
| Reconciliation | Pace | Leaves fleet application and reconciliation outside materialization |
| Visibility evidence | Observatory | Leaves collection, normalization, and visibility outside the renderer |

The Agent-Ready Web composition slot remains contract-pending. After a
successful site build, try the [optional Markdown publication tool](public-markdown.md)
for issues #7, #8 and #10. It checks the build receipt and stages separate files
for review. The standard artifact and WebMCP scope (#9) stay independent.

Identity issues #56 and #57 are downstream architecture decision and
dogfooding work. Antidote adopts the proven profiles only after that boundary
is exercised. Neither downstream repository is modified by issue #4, and
future adoption must preserve each consumer's routes, checksums, provenance,
and reproducibility contracts.

## Repeat-check qualification — 2026-11-14

[Issue109](https://github.com/egohygiene/holon/issues/109) is covered by the [exact native receipt](evidence/2026-11-14-site-suite-repeat-checks.json): both variants pass two consecutive full checks under Python3.12.14, Node24.19.0 and pnpm11.24.0 with frozen Node/hash-pinned Python graphs. The original renderer cache stays byte-identical, the former formatter rule fails on its retained autorefs.json, and deliberately malformed authored formatting still fails. Actual preview, ownership, no-op and guarded disposable recovery pass. Both public artifact trees match the unchanged reviewed snapshots.

The existing canonical fixture command now repeats the complete check and tests an authored formatting refusal. Its labeled synthetic Aether unit input is not a released artifact; the separate native site-only proof uses no Aether input and keeps complete-foundation qualification unavailable. No public deployment, browser claim, source-rights change or policy ratification follows from this repair.
