# Presentation trial for React/Vite

**Keep project-owned controls for this use case.** A disclosure for project
settings needs a native button, visibility state, a focus ring and theme
tokens. Switching its button and card to daisyUI more than quadrupled the
page's production CSS. [ADR-0016](../DECISIONS.md#adr-0016-keep-daisyui-in-an-isolated-presentation-trial)
defers a supported profile. The only opt-in today is the disposable experiment.

## Run it locally

Use a disposable checkout with Python 3.12.14, Python Playwright 1.62.0,
Chromium, Node 24.19.0 and pnpm 11.24.0. The browser trial needs public
package downloads, writable temporary storage and loopback access. Choose an
unused output path. Omit `--audit` to skip the registry advisory lookup.

```sh
python3 -m unittest discover -s tests -p 'test_presentation_lab.py'
python3 experiments/presentation/qualify.py --chromium "$(command -v chromium)" \
  --audit --output /tmp/holon-presentation.json
```

The [runner](../experiments/presentation/qualify.py) uses Holon's actual
React/Vite 1.0.1 example and a synthetic Aether projection. It renders explicit
overlays in a temporary directory. Each arm uses the same locked tools and
project markup. The first three styling approaches share one local React
component. The headless alternative supplies its own disclosure behavior.
The runner checks the TypeScript build and production output after every
switch and requires an immediate repeat plan to be empty of changes.

## Results

[Evidence from Linux x86_64](../experiments/presentation/results-linux-x64.json)
on 2026-12-27 includes lock and source digests. These sizes are raw bytes of
the full page's CSS and JavaScript assets, excluding maps. Gzip uses Python's
per-file compression. Build times are single local observations, including
pnpm startup and the fallback-page script.

| Arm | CSS | Gzip CSS | JS | Build ms |
| --- | ---: | ---: | ---: | ---: |
| Project-owned | 3,509 | 1,223 | 192,348 | 2,041 |
| Tailwind utilities | 4,683 | 1,596 | 192,650 | 1,940 |
| daisyUI button and card | 14,196 | 2,840 | 192,368 | 2,443 |
| Radix Collapsible | 3,509 | 1,223 | 210,041 | 2,024 |
| daisyUI with all themes, control only | 57,919 | 9,611 | 192,368 | 1,819 |

The daisyUI wrapper added only 20 JS bytes over the local control. The runner
checks source maps for accidental axe-core and daisyUI runtime imports. The
Tailwind Vite transform emitted `SOURCEMAP_BROKEN` during production builds,
including the utilities-only trial. Debugger mapping accuracy remains
unproven. Sensitive builds should keep maps private.

The combined lab install counted 232.92 decimal MB against 207.53 MB for the
original site. This includes all candidates and the test engine, counts
regular files and excludes symlinks. Shared hardlinks can affect physical
storage. The trial lock is 17,831 bytes larger than the canonical lock.
The audit found no known vulnerabilities in the measured lab graph. Recheck
on each pin change.

## Token and accessibility contract

The [CSS adapter](../experiments/presentation/daisy.css) loads utilities
without Tailwind preflight and scans just the disclosure source. Classes
`lab-card`, `lab-btn` and `lab-btn-primary` remain local to the wrapper.
The card scope maps the existing `--identity-color-*` roles `accent`,
`accent-ink`, `surface` and `ink` onto `--color-primary`,
`--color-primary-content`, `--color-base-100` and `--color-base-content`.
Radius field and box variables use Identity small and large radii.
The fixture reads Holon's [Identity fallback](../blueprints/react-vite/files/src/styles/identity-fallback.css).
Consumers select an approved Identity stylesheet through the existing
`identity_stylesheet` input. Product content and wrappers belong in reviewed
consumer source. No brand palette or theme choice is inferred here.

With `themes: false`, the production CSS contained zero `data-theme`
markers. A throwaway `themes: all` control emitted 37. No preset or
demonstration theme ships from the regular blueprint.

The [browser checks](../experiments/presentation/inspect_site.py) exercised
all four approaches in Chromium 151 under light, dark, increased contrast and
forced colors. They checked a named button, keyboard reachability, visible
focus, Enter to expand, a valid controlled region, Space to collapse, a
44-pixel minimum height and narrow-screen overflow. Three modes also tested
reduced motion. An explicit Identity override changed the rendered button
without modifying the component. All 16 cases passed with no axe violations
for the selected WCAG tags on the expanded page. In forced colors the OS
controls the palette. Manual screen-reader and visual review, other engines,
complex widgets and broader contrast coverage remain untested.

## Versions, portability and removal

| Package | License | Registry publication | Scope |
| --- | --- | --- | --- |
| [daisyui 5.8.3](https://daisyui.com/docs/install/) | MIT | 2026-11-26 | Tailwind 4 CSS plugin. No Node engine declared. |
| [tailwindcss and @tailwindcss/vite 4.3.5](https://tailwindcss.com/docs/installation/using-vite) | MIT | 2026-11-06 | Build only. The plugin declares Vite 5.2–8 support. The native Oxide dependency requires Node 20+. |
| [@radix-ui/react-collapsible 1.2.7](https://www.radix-ui.com/primitives/docs/components/collapsible) | MIT | 2026-12-25 | React 16.8 through 19 peer range. Runtime code in the alternative arm. |
| [axe-core 4.14.1](https://github.com/dequelabs/axe-core) | MPL-2.0 | 2026-11-16 | Injected into local browser tests only. |

The trial uses Holon's Node 24.15+ floor, React 19.2.8 and Vite 8.4.6.
Publication dates from npm metadata indicate recent activity, with no
maintenance guarantee. Keep the [trial lock](../experiments/presentation/trial-lock.yaml)
isolated and review integrity, platform-specific binaries and licenses. The
runner disables install scripts and uses a disposable home for dependencies
and browser checks. Registry proxy and certificate settings are passed only
to install and audit. Vite plugins still execute during the build. Use an
unprivileged account without access to sensitive files.
No remote agent, MCP installation, paid service or repository credential is
needed. Agents should use the consumer's wrapper API and approved tokens.

The daisyUI styling is CSS-based. An Astro or SvelteKit pilot would need
its own interaction logic, scanned source and accessibility proof. No
cross-framework support is claimed. Before adoption, require a real consumer
need, agreed budgets, clean source maps, design review, assistive technology
checks and a non-React comparison.

The runner removes the overlay by replanning with the original complete site
source and Aether inputs. It verifies ownership, discards trial modules,
reinstalls the original frozen lock and runs `pnpm check`. The final
distribution digest matched the pre-trial build. Offline tests prove that
consumer notes survive and modified managed files block removal. Upgrade
by refreshing only the trial pins and lock in isolation, then repeat every
arm and compare behavior, output and removal before proposing a change.
