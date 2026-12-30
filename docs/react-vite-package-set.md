# Preview a React/Vite package set

**Keep the existing pack for now.** This [#40](https://github.com/egohygiene/holon/issues/40)
experiment is read-only. It compares candidate evidence and produces a
preview manifest. It never extracts, executes, installs, publishes or
activates a package. It does not update the blueprint, an application or
a lockfile.

## What is available

The [pinned inventory](../experiments/package-set/producer.json) covers the
[producer workspace](https://github.com/egohygiene/egohygiene.io/tree/b9c3fdeccbdf1240025d774545191f63f3a2e238/packages)
on 2026-12-30. All 12 manifests are private, declare version 0.1.0 and
export TypeScript source. Five have workspace links. UI needs icons, themes
and utilities. Themes in turn needs design tokens and utilities. A workspace
build cannot demonstrate an external install.

The producer's [review draft](https://github.com/egohygiene/egohygiene.io/blob/8a794918f0f5e0ed78ffe027574e96d089d44524/docs/development/package-review-18.md)
describes a private, unlicensed `0.1.0-review.0` token rehearsal. Its React
pin agrees with Holon. Its TypeScript 5.9.3 and Vite 8.2.0 checks leave
Holon's TypeScript 7.0.2 and Vite 8.4.6 combination untested. Source flags
and a private rehearsal establish no registry status or rights.

| Selection | Preview behavior | Evidence still required |
| --- | --- | --- |
| Minimal static site | No package required. Keep the neutral fallback or the consumer's reviewed Identity stylesheet. | Standard pack checks |
| Design tokens | Optional, exact version only. A selected package becomes required for that preview. | Producer release, zero peers, reviewed stylesheet, approved Identity mapping and canary |
| Shared icons, themes, navigation and UI | Deferred. No transitive workspace installation. | Public exports, accessibility checks, peer and side-effect review for each |
| Schemas, configuration, content, translations and charts | Unselected. Keep product-specific source in the consumer. | Owner-approved public APIs and migration contracts |
| Policy, consent and presentation adapters | Unavailable in this profile. Extra fields are rejected. | [Holon #11](https://github.com/egohygiene/holon/issues/11) and [producer #19](https://github.com/egohygiene/egohygiene.io/issues/19) for any consent trial |
| Service | A separate release qualification is required. Preview covers the client stylesheet only. | Service owner supplies the API, server adapter, secrets and operations |

Choose the [React/Vite blueprint](react-vite-blueprint.md) for a new
application with the standard shell. Use the [framework pilots](framework-adapters.md)
to evaluate a different rendering model. A project with an existing shell
can assess released packages directly without adopting a new framework.
No selection enables analytics, consent, network access or hosting.

## Local source check

Use Node 24.15 or newer from the Holon root. For the second command set
`PRODUCER` to an unmodified local checkout at the revision in the inventory.
The reader expects only package directories within `packages/`. Compare
the result with the stored `review` object. An audit of source always
returns a blocked status, including when a private flag changes.

```sh
node --test tests/javascript/package-set.test.mjs
node experiments/package-set/cli.mjs audit "$PRODUCER"
```

The proposed [adapter](../experiments/package-set/tokens.mjs) maps the
producer's `--eh-*` variables onto the ten `--identity-*` roles consumed
by the shell. It reads a single flat generated root block. It emits variable
references in the Identity layer, without copying token values. The strong
accent supplies light-mode links. The default accent measured only 3.72
against the light canvas. The proposed dark mapping uses the focus color
as its accent. High contrast has its own override.

Against the observed 49-property stylesheet the minimum of seven text pairs
per mode was 5.022 for light, 7.380 for dark and 13.578 for increased
contrast. The test uses unrounded relative luminance ratios and a floor
of 4.5. Confirm semantic intent with Identity, then check computed styles,
keyboard focus, non-text contrast, forced colors and motion in a browser.
Source checks cannot establish accessibility.

## Local preview protocol

The [contract tests](../tests/javascript/package-set.test.mjs) construct
synthetic inputs. Their opaque test bytes are never installable evidence.
Keep actual inputs in a separate, stable review directory. All digest fields
use lowercase SHA-256 over the exact retained bytes. The producer owns the
release facts. The consumer owns the Identity review and the application.

1. In each directory provide `request.json` with schema
   `holon.package-request/v1`, `blueprint` set to the active version,
   `profile` set to `static` or `service`, a boolean `tokens`, and the
   reviewed `identity` and `consumer` digests. The latter binds the
   consumer's retained inventory of custom components and content. Use
   `-` in place of the approval digest when opting out.
2. For opt-in, supply a reviewed `package.tgz`, its independently extracted
   `styles.css` and the exact bytes of a `receipt.json` record. Independently
   verify registry ownership, license, provenance, archive contents, ESM,
   declarations, export map, CSS side effects, lockfile integrity and the
   correspondence between tarball and extracted stylesheet. The preview
   compares both hashes to the receipt. It cannot prove those external
   facts or detect a registry withdrawal.
3. Use schema `holon.token-release/v1`, owner `egohygiene/egohygiene.io`,
   name `@egohygiene/design-tokens`, an exact stable `version`, status
   `published`, a reviewed `license` identifier, a full producer commit
   `revision`, `profiles` for tested targets, `peers` as an empty object
   and the exact `toolchain` object from the inventory. Include digests
   for `tarball`, `stylesheet`, `identity`, `provenance`, `migration`
   and `canary`. Pass the receipt hash obtained from the independent review.
   A self-issued receipt provides no publisher assurance.
4. Compare both directions. Changes to the selected profile or consumer
   evidence require a fresh review. Repacked versions fail even with a new
   receipt. Retain the two complete preview manifests and matching artifacts.

```sh
tool=experiments/package-set/cli.mjs
node "$tool" preview "$BASELINE" -
node "$tool" preview "$CANDIDATE" "$APPROVAL"
node "$tool" diff "$BASELINE" - "$CANDIDATE" "$APPROVAL"
node "$tool" diff "$CANDIDATE" "$APPROVAL" "$BASELINE" -
```

Before activating a release, resolve [producer #18](https://github.com/egohygiene/egohygiene.io/issues/18)
and [licensing #59](https://github.com/egohygiene/egohygiene.io/issues/59).
Run the clean external install, frozen reinstall, type, build, preview,
accessibility and regeneration checks in disposable copies. Verify retained
consumer-owned bytes and a no-op second plan. If a release is withdrawn,
stop new adoption, review exposure and restore the previously verified
manifest, lock and retained artifact where appropriate. Never float a pin.
Package activation, migration and actual rollback remain under #40.
