# Stage discovery files for a reviewed site

Start with [the Markdown workflow](public-markdown.md). Its existing policy,
review, CLI, verification and rollback steps still apply. Additional files are
opt-in. Omit `discovery` to retain the original artifact set and fingerprint.
This is a local experiment against [the proposed Hygiene profile](https://github.com/egohygiene/hygiene/blob/ae804ceae733d8db58889ccdc7656e9f54308016/catalog/agent-ready-web-profile.json).
[Hygiene #134](https://github.com/egohygiene/hygiene/issues/134) tracks the
full suite. Consumers still need their own activation and publication review.

## Smallest useful configuration

For the generic site-suite example, add this object to the reviewed policy
before `inspect`. Both paths must exist in the checked documentation build.

```json
{
  "discovery": {
    "schema": "holon.discovery/v1",
    "sitemap": true,
    "index": {
      "version": "2",
      "hub": "docs/",
      "pages": ["docs/materialization/", "docs/site-profiles/"]
    }
  }
}
```

The [basic synthetic fixture](../tests/fixtures/publication/discovery.json)
shows the shape of the inner object. Never use its example consent, host,
dates, advertising reviews or crawl preferences in production. Review the
source, route list, changes and declared facts before recording the new
`approvedPublic` digest. Review applies to the exact input, including field
order and all selected outputs. The manifest carries digests, dispositions
and file metadata. Keep the source, evidence and manifest out of the web root.

## Choose only files the site owns

| Option | Location | Input and constraints |
| --- | --- | --- |
| `sitemap` | Site `sitemap.xml` | Set to true for the reviewed documentation inventory. Omits redirects, unsupported pages and speculative modification dates. Stops before exceeding one sitemap's limits. |
| `crawl` | Origin `/robots.txt` | Reviewed groups of `agent` and `access` (allow or disallow). Applies only to this mount. Adds the sitemap URL if enabled. |
| `index` | Site `llms.txt` | Reviewed v2 proposal. The hub supplies the heading and introduction. Ordered public pages supply titles, Markdown URLs and summaries. |
| `updates` | Site `feed.xml`, `atom.xml`, `feed.json` | A hub and a nonempty list of unique public paths with true UTC modification times and approved display authors. |
| `humans` | Origin `/humans.txt` | [One reviewed attribution record](human-attribution.md) shared with the repository. Omit it when people or credits lack consent. |
| `security` | Origin `/.well-known/security.txt` | A monitored HTTPS reporting route and a UTC expiry after the build, less than a year away. Recheck at delivery. |
| `cats` | Origin `/.well-known/cats.txt` | Explicit experimental draft selection with reviewed cat facts or a record of missing facts. |
| `aiCrawler` | No public output | A reviewed record of the missing W25 contract. |
| `ads`, `appAds` | Origin `/ads.txt`, `/app-ads.txt` | Separate review for each. Require a SHA-256 reference to the reviewed decision. Only explicit absence or the IAB no-seller sentinel is supported. |

Use [staged page metadata](site-manifest.md) to link existing PNGs,
generate a manifest or add source-backed WebPage and Open Graph metadata.
For trust declarations, public guides, data mining preferences, a local
IndexNow change plan and public APIs, see [publisher controls](publisher-controls.md).

“Site” is relative to the canonical base, including any subdirectory.
“Origin” requires `originRoot: true` and reviewed control of the entire
origin. Preserve unrelated origin rules and any host-owned files. The CLI
refuses to overwrite selected paths in the build. On a shared domain,
coordinate root files separately with the domain owner. An existing
`robots.txt` may already cover other tenants. Never replace it with one
mount's rules. Robots preferences are public. They confer no access control
or machine-learning rights.

The [feed renderer](../tools/publication/feeds.mjs) uses the same entries
for RSS 2.0, Atom 1.0 and JSON Feed 1.1. It sorts by last update and then
URL. The selected paths supply the first heading and first plain summary
from the approved source. No second description store or invented publication
date is needed. HTML responses advertise all three formats alongside Markdown
using HTTP Link. When a client needs in-document autodiscovery, integrate
equivalent typed links in the site's template before rechecking the build.

A review of `not_applicable` produces no advertising file. Only an intentional
`no_authorized_sellers` declaration generates the reserved sentinel. Confirm
developer domain bindings independently for app stores. Seller records and
directives require separately reviewed relationships and are rejected here.
Compare [IAB guidance](https://iabtechlab.com/ads-txt/) and
[RFC 9116](https://www.rfc-editor.org/rfc/rfc9116.html) before adoption.

## Review the experimental options

The [synthetic example](../tests/fixtures/publication/experimental.json)
selects W24 and records a W25 blocker. Both decisions use a local
`approval` digest (64 lowercase hex characters) and a UTC `expires` instant.
The digest references the review held by the operator. It cannot establish
consent. Keep the decisions current through delivery and obtain fresh
approval when the source or selected claims change.

For [draft-catstxt-00](https://catstxt.org/docs/draft-catstxt-00/), choose
a `hub` whose reviewed title and first paragraph accurately describe the
site. This subset accepts plain prose up to 120 and 280 characters
respectively. Check the designated cat's full public `catName`, reviewed
resting `purrLevel` (integer 0–10), and consent to publish. Explicitly
select `ascii-cat-v1` as the approved illustration.

~~~text
 /\_/\
( o.o )
 > ^ <
~~~

The generator emits only the five required sections with CRLF endings and
a fenced drawing. Expect HTTPS and `text/markdown; charset=utf-8` at the
exact origin path, even on a subpath build. Check effective crawler rules
for that path separately. The generator never relaxes a crawl restriction.
This satirical experiment establishes no identity, trust, interoperability
or ranking.

If approval is missing, use only `state`, `approval` and `expires` to record
a reviewed blocker. W24 accepts `blocked_missing_facts`. W25 accepts only
`blocked_missing_contract` until a consumer publishes a versioned contract
that meets the [profile](https://github.com/egohygiene/hygiene/blob/ae804ceae733d8db58889ccdc7656e9f54308016/catalog/agent-ready-web-profile.json#L791-L859).
Each blocked result includes a reason and a condition for revisiting it.
Neither emits a file or HTML hint. The CLI flags a conflicting host file
even for a blocked selection. Omitting either option leaves that row deferred.

## Verify and remove

Run `node --test tests/javascript/publication*.test.mjs`. Then run the
[CLI](public-markdown.md#try-it-locally) on both site variants with their
own selected routes. Review `manifest.json`, `_headers`, any `_redirects` and the exact files
in `public/`. The W01–W25 inventory distinguishes generated, absent, explicitly
inapplicable, blocked and deferred work. A successful generation proves only that the
selected files were staged. The documentation sitemap excludes non-docs
surfaces. Inspect any native sitemap and resolve duplicate ownership.

Generation uses the fixed build clock. CLI verification additionally checks
the current security reporting and publisher review windows. A programmatic adopter should pass
its UTC delivery instant as the fourth argument to `verify`. An omitted
instant checks reproducibility only. For withdrawal, remove the option or
record, review again, rebuild into an empty directory and retire old files,
headers and cached responses together. Never roll back consent withdrawals.
Keep live deployment, provider settings and policy changes separate.
