# Framework adapters for static sites

## Proposed ADR for [#38](https://github.com/egohygiene/holon/issues/38)

Keep the existing React/Vite pack as the default for applications with a React
ecosystem or client-side state. Evaluate Astro for guides, landing pages and
content collections where every route should work without client JavaScript.
Evaluate SvelteKit for typed routes likely to acquire forms, sessions or
server data. Qualify each runtime separately before adopting it. Add islands
only for an identified interaction with a measured cost.

The experiment lives in [experiments/frameworks](../experiments/frameworks/).
Each adapter owns routing, native rendering, dependencies, build and preview.
The React control renders a two-page static site with the pack's React and Vite
versions. The installed pack, catalog, lockfiles and consumer workflow stay
unchanged. The tradeoff is maintaining a qualification run for each compiler.

| Need | React/Vite | Astro | SvelteKit |
| --- | --- | --- | --- |
| Static directories | Supported through adapter (React DOM + Vite) | Experimental (static build) | Experimental (adapter-static) |
| SPA | Supported in existing pack | Unsupported in pilot | Degraded (CSR disabled) |
| SSR | Unsupported | Unsupported in pilot | Experimental boundary only |
| API | Unsupported | Unsupported | Unsupported in static profile |
| Hybrid routes | Unsupported | Unsupported in pilot | Experimental boundary only |
| Repository subpath | Supported through adapter | Experimental | Experimental |
| HTTP content negotiation on Pages | Unsupported | Unsupported | Unsupported |

Experimental indicates a local qualification target. The static publisher
rejects service targets. A separate SvelteKit project uses adapter-node
with a health probe excluded from prerendering. It has a separate build
directory and never participates in the static review or Pages handoff.

## Contract

- [holon.framework-site/v1](../experiments/frameworks/fixture.json) fixes the
  public origin, mount, English metadata, ordered home and guide text, Identity
  fallback source and digest, external legal/trust/help destinations, budgets
  and publication policy. These reserved `.test` links represent owner inputs.
  No legal content or production claims are generated.
- [siteInput](../experiments/frameworks/contract.mjs) validates the fixture.
  Root-domain and repository mounts use the same directory-relative routes.
  Both pilots use strict TypeScript and typed route literals. Each consumes
  the same CSS tokens, synthetic icon, navigation and policy links.
- [generate](../experiments/frameworks/generate.mjs) returns a profile, source
  file map and build directory. The CLI generates isolated npm projects.
  Astro and React emit `dist/`, SvelteKit emits `build/`. Direct versions
  are pinned. Preserve the local npm locks for repeat installs.
- `inspectBuild` checks compiled HTML inventory, language, titles, descriptions,
  canonicals, skip link, main, footer, navigation and assets. The fixture allows
  32 KiB per page, 4 KiB of CSS and no client scripts. Markdown comes from
  typed content. The HTML checks are specific to these templates.
- `stageBuild` requires an external approval fingerprint per build and invokes
  the [shared publisher](../tools/publication/publish.mjs). Its
  `holon.framework-artifact/v1` result carries the verified candidate and a
  digest covering artifact metadata, hashes, headers and W01–W25 results.
  Each framework keeps its HTML and review fingerprint. Removing the inserted
  metadata must restore that exact HTML. The inserted tags, sitemap, feeds,
  alternate Markdown, manifest, headers and deferred mechanisms must agree.
  The staged HTML is subject to the same page budget. The synthetic PNG
  exercises [icon and preview verification](site-manifest.md) only. It is
  unsuitable for production branding. The fixture grants no origin authority.
  Follow [#7](https://github.com/egohygiene/holon/issues/7)
  for shared coverage and [#10](https://github.com/egohygiene/holon/issues/10)
  for hosting. WebMCP remains separate.

## Local qualification

From the repository root with Node 24.15+ and npm, run the dependency-free
contract tests first. These use controlled HTML samples. The separate native
qualification requires registry access and disk space in a fresh directory.

```sh
node --test tests/javascript/frameworks.test.mjs
tmp="$(mktemp -d)"
work="$tmp/projects"
pilot=experiments/frameworks/cli.mjs
node "$pilot" generate "$work"
for project in react-vite astro sveltekit; do
  (cd "$work/$project" && npm install && npm run check) || exit 1
done
node "$pilot" verify "$work" > "$tmp/first.json"
node "$pilot" generate "$tmp/rebuilt"
for project in react-vite astro sveltekit; do
  cp "$work/$project/package-lock.json" "$tmp/rebuilt/$project/"
  (cd "$tmp/rebuilt/$project" && npm ci && npm run check) || exit 1
done
node "$pilot" verify "$tmp/rebuilt" > "$tmp/second.json"
cmp "$tmp/first.json" "$tmp/second.json"
```

Generation refuses an existing destination. Verification checks every expected
source file and reports a digest over all built files, plus canonical routes
and a publication review fingerprint per framework. Investigate any difference
before staging. For each project in turn, run the following command with its
name and use the printed loopback origin.

```sh
npm --prefix "$work/astro" run preview
```

Open `/manual/` and `/manual/guide/` directly and by navigation. Confirm the
stylesheet and `/manual/marker.png` return 200. Check keyboard focus, skip link, headings,
zoom, contrast, light and dark modes, and the browser accessibility tree.
Verify content still works without JavaScript. Record versions, digests,
preview evidence and failures before promoting any pilot.

For optional local staging, review each generated route and its publication
policy. Supply a JSON object in `$tmp/approvals.json` keyed by `react-vite`,
`astro` and `sveltekit`, each value the reviewed fingerprint for that build.
Do not automate approval from the verification report.

```sh
node "$pilot" stage "$work" "$tmp/approvals.json" "$tmp/sidecar"
```

Staging writes one directory per framework under `sidecar/`. Inspect its
`public/manual/` overlay and sibling `manifest.json` and `_headers`. Keep
the review records outside the served site. For a local delivery rehearsal,
copy the matching native build to a temporary mount and then apply only its
own overlay. Verify that both pages link the icon and manifest, that the
Open Graph preview resolves and that the JSON-LD matches visible text.
To roll back, discard the temporary mount and use the untouched original.
Pages cannot apply arbitrary response headers. Validate MIME types and Link
behavior on the intended host before claiming support.

### Optional runtime qualification

Use a separate directory under the same temporary root. This variant keeps
the two pages and adds a SvelteKit Node handler for a read-only health probe.
It has no external service credentials. Run it on loopback only.

```sh
node "$pilot" generate-service "$tmp/service"
(cd "$tmp/service" && npm install && npm run check) || exit 1
HOST=127.0.0.1 PORT=4179 ORIGIN=http://127.0.0.1:4179 node "$tmp/service/server"
```

In another terminal use `curl -i http://127.0.0.1:4179/manual/health/`.
Check for a 204 response, an empty body and `Cache-Control: no-store`.
Stop the process after review. Never copy the server directory to Pages.
Deployment, authentication, incident response and rollback require a runtime
owner before adopting service-backed behavior.
