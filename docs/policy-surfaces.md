# Preview reviewed policy and help pages

[Holon #11](https://github.com/egohygiene/holon/issues/11) has a local, in-memory
renderer for reviewing policy routes against a verified publication build.
It never writes files, adds deployment routes or changes a live site.
All HTML includes a preview label and `noindex`. Generated previews provide
no legal advice, applicability determination or assurance certification.

## Run the fixtures

```sh
node --test tests/javascript/publication-surfaces.test.mjs
```

The [organization and product examples](../tests/javascript/publication-surfaces.test.mjs)
use synthetic records and reserved hosts. They cover all 26 topics, profile
overrides, explicit absence, missing reviews, aliases, evidence expiry,
accessibility, privacy controls and base-path discovery. For an existing
[public Markdown build](public-markdown.md), call the adapter from Holon
after source approval and verification.

```js
import { verify } from "./tools/publication/publish.mjs";
import { renderSurfaces } from "./tools/publication/surfaces.mjs";

verify(site, policy, candidate);
const preview = renderSurfaces(candidate.manifest, reviewedProjection);
console.log(Object.keys(preview.files), preview.blocked, preview.omitted);
```

The caller supplies a trusted, version-controlled projection from the policy
owner. Review it independently of the build. Its `fingerprint` must equal
the reviewed manifest fingerprint. That binding detects build changes, but
cannot approve the policy text or validate anyone's authority.

- `files` maps mounted paths to HTML. Inspect them in an isolated preview.
  Never overlay `dist`. Zensical already owns the site-suite legal tree.
- `navigation`, `metadata`, `redirects` and `sitemap` are candidate inputs
  for a future composition step. Only canonical, non-draft pages enter the
  sitemap inventory. Redirects never produce duplicate pages.
- Keep `blocked` diagnostics and `omitted` IDs outside public artifacts.
  A missing required page or privacy control blocks adoption. Unknown
  applicability needs a disposition, even when the preview otherwise renders.
- Restoration means discarding the preview. Rebuild from the last reviewed
  input pair to reproduce an earlier result.

## Inputs for one locale

Set `routeProfile` to `organization` or `repository`, and `locale` to the
reviewed language tag. Supply `decisions` by topic and full records in
`defaults` or `overrides`. A product override completely replaces the
organization record. A withheld override blocks that page. Review all
inherited content for this product, jurisdiction and language.

Decisions of `required`, `recommended` and `optional` select a record.
`not_applicable` explicitly omits it. `blocked`, `requires_legal_review`
and `requires_operational_evidence` keep their own reasons. Other decisions
and missing values stay unknown. No business model, law or permission is
inferred from the presence of a page.

Each record supplies public `title`, plain `text`, `owner`, `jurisdiction`,
`version`, an HTTPS `source`, ISO dates `effective` and `reviewed`, the
exact `locale`, `translation: "reviewed"`, `visibility: "public"`,
`review: "approved"` and a `reviewed` or `effective` status. Optional
`expires` is inclusive. Superseded records stay hidden. The build's UTC
date determines freshness. An explicitly approved `draft` requires
`previewDrafts: true`. No language fallback occurs. The generic interface
labels are English. Localize those separately before consumer adoption.
The renderer escapes prose and accepts only simple HTTPS source and action
URLs. The reviewer must verify public scope, actual destinations, factual
claims, provenance, consent, link safety and absence of sensitive material.

| Topic IDs | Additional review |
| --- | --- |
| `legal`, `terms`, `acceptable_use`, `intellectual_property`, `dmca`, `disclaimers`, `external_links` | Legal children require the hub. Set `termsAliases: true` only for a shared agreement. DMCA needs a notice action. |
| `privacy`, `cookies`, `privacy_choices`, `do_not_sell`, `dpa` | Privacy children require Privacy. Supply `action: {url, label}` for choices, opt-out and DPA. Reviewed controls appear directly in every header. |
| `accessibility`, `support` | Provide a feedback or support action. Accessibility also requires `target` and `limitations`. Test keyboard access, visible focus, zoom and assistive technology before adoption. |
| `trust` | A reviewed public `evidence` summary supplies HTTPS `url`, ISO `observed` and `expires`, `review`, `visibility` and `state`. Supported, configured, verified and independently attested remain distinct. The last requires a separate HTTPS `attestation`. |
| `billing`, `aml`, `kyc` | Require an explicit decision and a reviewed Store approval reference at `storeApprovals[id]`. |
| `code_of_conduct`, `editorial`, `corrections`, `help`, `glossary`, `faq` | Activate only the topics the site owner selected. |
| `ai_reference`, `tdm` | AI Reference requires existing documentation artifacts. Text and data mining requires an explicit `reserved` or `not-reserved` choice and rights action. A human-facing choice never sets machine policy automatically. |

## Dependencies and boundaries

[Hygiene's proposed route registry](https://github.com/egohygiene/hygiene/blob/ae804ceae733d8db58889ccdc7656e9f54308016/catalog/public-site-surface-registry.json)
pins seven shared routes including Privacy Choices and its dependency on Privacy.
Both route profiles use the same bindings for this subset. The exported
`registry` reference pins its canonical JSON digest. Other nested paths and
the three agreement aliases are local proposals. This projection cannot
substitute for the complete 36-surface declaration.

The adapter links only matching paths and media types in the verified
manifest. W10 credits, W14 security reporting, W15 relationships and W12
documentation corpus belong to the origin. The W11 documentation index
uses the site mount. It never copies third-party destinations from
artifact metadata. Review W18 licensing and commercial facts with their
actual owners.

[Hygiene #17](https://github.com/egohygiene/hygiene/issues/17) owns policy
and jurisdiction semantics. [Observatory #4](https://github.com/egohygiene/observatory/issues/4)
owns the eventual public evidence model. The current summary is a preview
adapter with synthetic examples. [Relay #21](https://github.com/egohygiene/relay/issues/21)
owns conformance. Reconcile those contracts, existing legal routes, real
contact and rights inputs, and the related [#7](https://github.com/egohygiene/holon/issues/7)
manifest before any publication. Do not use the preview as release evidence.
