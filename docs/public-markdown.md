# Publish reviewed documentation as Markdown

Use the [site-suite build](site-suite-blueprint.md) as usual. If readers need
the same documentation without the HTML shell, stage a separate directory of
Markdown files and response headers. Nothing here deploys, modifies `dist`,
changes a blueprint pin, reads Git history or requires a paid runner.

## Try it locally

Use Node 24 from a Holon checkout and a trusted, freshly checked site-suite
directory. Keep the site, its source revision and its build inputs fixed.
For a local preview, start with `examples/site-suite-generic.manifest.json`
or `examples/site-suite-optiflow.manifest.json` using the
[site-only projection](site-suite-blueprint.md#project-a-disposable-site-without-adopting-a-complete-foundation).
Install its frozen dependencies and run `python3 site_suite.py check` there.
The CLI expects the native build and its generated sources to still be present.

From Holon, set `site` to that directory. Create `policy.json` outside the
public artifact. Replace the example revision and UTC build time with the
reviewed source commit and reproducible build timestamp.

```json
{
  "revision": "3cb0b555c50671b043f6192faf7b5576f4d77029",
  "generatedAt": "2026-12-28T15:00:00Z",
  "originRoot": false,
  "maxBytes": 65536
}
```

```sh
node tools/publication/cli.mjs inspect "$site" policy.json
```

Inspect the route list, public titles, summaries, text, links, assets, HTML
and effective access rules for **every** page. Confirm that the site owner
allows anonymous redistribution. Reject drafts, authenticated pages, Garden
content, private links, hidden instructions and nonpublic examples. The tool
cannot infer consent or detect confidential prose. Keep the review local.
Only after review, add the printed `fingerprint` to the policy as the
`approvedPublic` string. Do not pipe the inspection into an automatic approval.
Treat the reviewed policy as a trusted input, separate from untrusted builds.
A digest records the input set and carries no authority of its own.

```sh
stage="$(mktemp -d)/publication"
node tools/publication/cli.mjs build "$site" policy.json "$stage"
node tools/publication/cli.mjs verify "$site" policy.json "$stage"
node tools/publication/cli.mjs measure "$site" policy.json
node --test tests/javascript/publication*.test.mjs
```

Use a new output directory each time. Reuse the same policy for local and
CI runs of identical inputs. A changed page, HTML byte, route, budget, base,
revision or timestamp invalidates the review. Verification regenerates the
manifest, headers and each file. Discard incomplete staging directories.
Roll back by restoring the previous **matched** HTML, alternates and header
rules, including removal of files absent from that release. Never overlay a
new release on a stale directory.

## Adapter contract

The [site-suite adapter](../tools/publication/source.mjs) checks SHA-256 of
the materialized content and profile against `dist/site-suite.manifest.json`.
It reads only documentation fields for generation, compares hub and page text
with the exact expected `site-docs/.generated/docs/{slug}.md` files and
requires a one-to-one match with `dist/docs/**/index.html`. A UTF-8 HTML
page must have one matching canonical link in its head. The check assumes
the known template and only handles its link syntax. No DOM text becomes source.

Another adapter may call [inspect, publish and verify](../tools/publication/publish.mjs)
with a public `{base, pages, html}` and the same policy. Map only the reviewed
surface. The HTTPS base ends in a slash. Use lower-case DNS names and simple
kebab-case directory segments. Keys in `html` match the base-relative route
paths exactly. Each route has one of four shapes.

| Input page | Result |
| --- | --- |
| `{path: "", kind: "markdown", markdown: "# Home\n"}` | Root `index.md` |
| `{path: "docs/a/b/", kind: "markdown", markdown: "# Guide\n"}` | Nested `docs/a/b/index.md` |
| `{path: "old/", kind: "redirect", target: "docs/a/b/"}` | Single hop to the existing public page, no duplicate text |
| `{path: "chart/", kind: "generated"}` or `kind: "unsupported"` | Public HTML only, reason visible in the route inventory |

An adapter must resolve links and establish source parity before passing
Markdown to the core. Exclude private routes entirely. Never put private
paths in an exclusion list. An unsupported public format gets no alternate.
The generated Zensical hub qualifies because its title, introduction, links
and summaries come from the same ordered public record. Preserve heading,
summary and body. Source-relative `slug.md` links including simple fragments
become absolute alternate URLs, so they work inside the aggregate too.
Use reviewed absolute HTTPS asset URLs. Ambiguous link forms, relative
images, includes, front matter, HTML and fenced code require another adapter
or explicit review of a contract change. There is no fallback to scraping.

## Static delivery

For a site at `https://docs.test/product/`, serve the documentation hub at
`/product/docs/` and its representation at `/product/docs/index.md`.
The linked pages keep that prefix. A separately owned origin can enable
`originRoot` to emit **only** `/llms-full.txt` at the origin root. If the
full UTF-8 corpus exceeds `maxBytes`, keep the individually linked pages
and omit the entire aggregate. No truncation or partial sections.

- Mount only `public/` at the origin root, preserving its paths. Keep the
  review policy and `manifest.json` out of public hosting.
- Apply the generated `_headers` separately on a compatible static host.
  Merge existing Link values and retain stricter cache controls. Map files
  before Vite SPA fallback rules. Validate the effective MIME type for both
  extensions, the HTML alternate Link and canonical backlinks on the wire.
- On hosts without configurable headers, embed the typed alternate link in
  the HTML template during a separately reviewed integration. If the host
  cannot set the required media type and indexing policy, leave publication
  disabled. Plain GitHub Pages support is unverified.
- The manifest records source URI, revision, generator, build time, coverage,
  response rules, byte counts and digests. Its W01–W25 register follows
  [Hygiene #134](https://github.com/egohygiene/hygiene/issues/134).
  The default stages W12 and W13. The [discovery options](site-discovery.md)
  cover additional mechanisms for [Holon #7](https://github.com/egohygiene/holon/issues/7).
  Relay owns downstream conformance and deployment.

## Optional negotiation

A static URL works without a runtime and has an independent cache key.
Negotiation lets clients keep the canonical URL but needs a request handler,
a cache that honors `Vary`, and access to both resources. Query parameters
are less reliable when hosts normalize or ignore them. Bot classification
by User-Agent is ambiguous and cannot grant access.

On a trusted server or edge adapter, resolve authorization and redirects
first. For GET or HEAD on a verified, public canonical route, call
[`select(row, accept, vary)`](../tools/publication/negotiate.mjs). Use the
matching manifest route. Read the returned location from local artifacts,
never recursively fetch the currently negotiated URL. Apply the returned
status and headers. Omit the body on HEAD. Keep HTML and Markdown validators
distinct, revalidate before reuse and preserve other Vary fields.
If the Markdown file is unavailable, invalidate the affected representation
and its discovery link. Pass a row with `kind: "unsupported"` to select
only eligible HTML or return 406. Never bypass access control.

Missing Accept, wildcards and equal preferences favor HTML. Only explicit
`text/markdown` with a higher positive quality selects Markdown. An empty
or unacceptable list yields 406 when neither format qualifies. Negotiated
Markdown reports its explicit Content-Location. All negotiated responses
vary on Accept, including failures. Explicit paths need no such variation.

The [proposed Hygiene profile](https://github.com/egohygiene/hygiene/blob/ae804ceae733d8db58889ccdc7656e9f54308016/catalog/agent-ready-web-profile.json)
pins the representation rules at `1.0.0-alpha.5`. Its catalog and
[profile guide](https://github.com/egohygiene/hygiene/blob/ae804ceae733d8db58889ccdc7656e9f54308016/docs/ecosystem/AGENT_READY_WEB.md)
use Agent-Ready Web (ARW). Neither those sources nor
[the originating issue](https://github.com/egohygiene/hygiene/issues/16)
defines SDF. Use “source-equivalent Markdown” and “HTTP content negotiation.”
See [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#section-12.5.1),
[RFC 7763](https://www.rfc-editor.org/rfc/rfc7763.html) and
[RFC 8288](https://www.rfc-editor.org/rfc/rfc8288.html).

## Scope of the measurements

The [fixture renderer](../tests/javascript/publication.test.mjs) uses the two
checked-in example manifests and a minimal HTML template. The table shows
HTML → Markdown for each page, including Markdown provenance. Tokens are a
proxy counting Unicode words and punctuation. Time covers in-memory selection
and a full text scan in V8 with a millisecond clock, 100 warm-ups and 10,000
iterations per format. Do not extrapolate to model billing, transfer time,
a Zensical theme or network latency. Run `measure` on the actual build before
deciding whether the trade-off helps.

| Fixture route | UTF-8 bytes | Estimated tokens | Mean µs |
| --- | ---: | ---: | ---: |
| generic `docs/` | 693 → 616 | 219 → 136 | 52.8 → 39.4 |
| generic `docs/materialization/` | 588 → 460 | 175 → 88 | 18.8 → 12.8 |
| generic `docs/site-profiles/` | 589 → 473 | 176 → 89 | 23.6 → 16.3 |
| optiflow `docs/` | 627 → 553 | 209 → 126 | 50.4 → 36.1 |
| optiflow `docs/profiles/` | 502 → 378 | 160 → 73 | 17.6 → 11.2 |
| optiflow `docs/quickstart/` | 512 → 377 | 175 → 79 | 18.6 → 12 |

The six pages used 3,511 HTML bytes and 2,857 Markdown bytes. The two
aggregates occupied 1,561 and 1,320 bytes including separators. Timings
are observations only. Verification never depends on speed.
