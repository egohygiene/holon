# Link a site manifest and existing icons

Use the [projection helper](../tools/publication/manifest.mjs) with a reviewed
Identity asset and a verified public route from the [documentation build](public-markdown.md).
The site owns its existing PNG files. Holon checks their bytes and describes
them in a [Web App Manifest](https://www.w3.org/TR/appmanifest/) for
[W06 and W20](https://github.com/egohygiene/hygiene/issues/134). No service
worker, offline support, standalone display or installability is implied.

## Stage HTML with the CLI

Add either or both of these keys to the [discovery object](site-discovery.md)
before inspecting a build. Use the site's approved display name, start page,
preview text and real assets under `dist/`.

```json
{
  "schema": "holon.discovery/v1",
  "app": {
    "name": "Guide",
    "start": "docs/",
    "icons": [{ "path": "icons/guide.png" }]
  },
  "pageMetadata": {
    "structured": true,
    "social": { "image": "preview.png", "alt": "The guide cover with a mountain drawing" }
  }
}
```

The CLI reads paths relative to the site build, checks file sizes and rejects
symlinked assets or directories. Keep the input tree stable during inspection.
It refuses an existing `site.webmanifest` for `app`. Existing icon, manifest,
social, base URL or structured tags can conflict with a selection. Reconcile
these in the site template before regenerating. The overlay is optional.
For example, choose only `pageMetadata.structured` to keep the site's icon
and skip social cards.

For every selected Markdown route, the publisher verifies the canonical
(W03). It stages a complete copy of the page with the selected tags inserted
before the closing head. W04 describes a Schema.org WebPage only. A Product
or Offer needs separate reviewed commercial facts. W05 supplies [Open Graph](https://ogp.me/)
tags, the canonical URL, alternative text and measured image dimensions.
Both use the source heading and summary. The template check looks for that
text in the body, excluding comments, styles, scripts and templates. Inspect
the actual visible text in a browser. If the guide pair is selected too,
the overlay includes an EntityMap link.

Inspect the staged `public/<mount>/<route>/index.html` against the original
build, and confirm the original body is unchanged. Preserve this file at
the directory URL with the generated response links. Existing images remain
in the native build. Their hashes, the source HTML and the overlay are bound
to the approval. A changed image requires another review even if its path
and dimensions stay the same. IndexNow uses the staged HTML digest when
available. Keep the original site intact until the host owner has approved
the exact replacements. Never deploy the overlay by itself.

## Adapter inputs

For `inspect` and `publish`, supply `site.readAsset(path)` returning the
approved bytes for each validated relative asset path. The CLI supplies
this function for site-suite builds.

Pass `webManifest({ name, start, icons }, { base, routes })` a public display
name, a start directory relative to the base and one to eight approved icons.
Use the exact verified canonical directory of a Markdown page. For a site
at `https://site.test/project/` and a start of `docs/`, the scope and ID are
`/project/` and the start URL is `/project/docs/`. Never substitute a redirect
or a page requiring authentication.

Each icon in memory has a base-relative `path` such as `icons/guide.png`
and a `data` Uint8Array or Node Buffer. Keep bytes in the local build.
Before reading, check paths with `iconPath` and reject symlinks and files
outside the trusted output. Use unique lowercase kebab-case path segments.

The initial format is a square PNG between 16 and 2048 pixels wide, up to
4 MiB. Export a normalized, non-interlaced 8-bit grayscale, RGB, grayscale
with alpha or RGBA image. Remove ancillary chunks, palettes and animation.
The validator checks signature, dimensions, chunk sequence and checksums,
bounded inflation, scanline lengths, row filters and end-of-file. The same
`pngInfo(data)` check allows rectangular assets for other uses. Review
appearance, brand identity, licensing and consent separately.

## Verify delivery

- Serve the returned UTF-8 `body` as `application/manifest+json` at
  `site.webmanifest` relative to the base. Verify each existing PNG against
  the returned `assets` path, byte count, MIME type and SHA-256.
- Preserve other response links when applying `links`. When integrating directly
  without the CLI overlay set `<link rel="manifest">` and
  `<link rel="icon">` with their matching mounted URLs and icon sizes.
  Response headers alone do not establish browser discovery.
- Inspect the served HTML and manifest in a browser, including subpath
  navigation. Recheck the canonical start page and image responses. Reject
  redirects to another origin, SPA fallbacks and changed or missing files.
- Roll back the reviewed HTML, links, manifest and asset revision together.
  Never delete consumer assets as part of removing the projection.

Run `node --test tests/javascript/publication-manifest.test.mjs` on Node 24.
The tests use a small synthetic image with no branding or external requests.
