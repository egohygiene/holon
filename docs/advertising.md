# Review advertising inventory for a site

Use the [site discovery workflow](site-discovery.md) for W22 (`ads`,
`/ads.txt`) and W23 (`appAds`, `/app-ads.txt`). Decide separately for web
and app inventory. An omitted option leaves the decision open. Reviewed
`not_applicable` emits no file. Reviewed `no_authorized_sellers` emits the
IAB sentinel. Both use the existing `state` and `review` fields only.
Missing contracts or an unverified developer domain are reasons to defer.

## Declare authorized sellers

Set `state` to `authorized_sellers` only after the publisher and advertising
systems confirm every account. The [synthetic tests](../tests/javascript/publication-sellers.test.mjs)
show the full input shape. Keep private contracts and underlying evidence
outside the source tree, policy and web root.

- Set `domain` to the serving registrable domain in lowercase ASCII. Confirm
  `publicSuffix` against the current [Public Suffix List](https://publicsuffix.org/).
  Holon requires exactly one label above that suffix, the same HTTPS origin
  as the site, and `originRoot: true`. Both files live at the origin root
  even for sites mounted in a directory.
- Record the publisher or developer's `approval` for this inventory, domain
  and exact set of sellers. Every approval is a lowercase, 64-character
  SHA-256 reference to retained evidence. Set one `expires` in UTC
  (`YYYY-MM-DDTHH:mm:ssZ`) at the earliest deadline across all supporting
  reviews, including any listing. Revoke or refresh sooner if facts change.
- Supply 1–100 `sellers`. Each has a lowercase DNS `system`, the exact public
  seller `account` string, and a `relationship` of `DIRECT` (publisher controls
  the account) or `RESELLER` (another authorized entity controls it). Account
  IDs start with an ASCII letter or digit and allow letters, digits, dots,
  underscores and hyphens up to 128 characters. Optional `certification`
  supports a reviewed 16-character lowercase hexadecimal ID for the system.
- Each seller's `counterpart` repeats those exact fields from independent
  advertising-system evidence, plus its own `approval`, the serving `domain`
  and `inventory` of `web` or `app`. For apps include `listingUrl` as well.
  Duplicate system/account pairs and conflicting certifications fail.

### Bind one app to the developer domain

For W23, also supply a `listing` with independent `approval`, `storeId`,
`url` and `developerUrl`. Verify that the app is distributed, that the
authoritative listing publishes this developer URL and that the file covers
the entire relevant app inventory for this domain. Each counterparty must
reference this exact store URL. This adapter supports these direct forms.

- Google Play uses `https://play.google.com/store/apps/details?id=<storeId>`
  with the app's package identifier.
- Apple uses `https://apps.apple.com/app/id<storeId>` with the numeric store ID.

The HTTPS developer URL must already use the serving host, followed by
`/` or a simple path. Recheck IAB domain canonicalization before approval.
Defer multiple listings, subdomains, redirects, directives, extensions and
other unsupported formats for a separate adapter. Never truncate an inventory
or rewrite evidence to fit this subset.

## Check before delivery

Run `node --test tests/javascript/publication-sellers.test.mjs` locally,
then [inspect, approve, stage and verify](public-markdown.md) with the
reviewed policy. The CLI checks expiry during verification. API callers
should supply the delivery time to `verify`. Only sorted seller lines appear
in the files, served as `text/plain; charset=utf-8`. Changing even a local
evidence reference requires a fresh publication review.

Holon checks consistency offline. The reviewer must confirm source
authenticity, current store and suffix data, and actual HTTPS delivery.
Remove revoked declarations promptly. Sale of the declared advertising
inventory confers no browser, agent, purchase or payment permissions.

The [pinned proposed Hygiene profile](https://github.com/egohygiene/hygiene/blob/ae804ceae733d8db58889ccdc7656e9f54308016/catalog/agent-ready-web-profile.json)
references [ads.txt 1.1](https://iabtechlab.com/wp-content/uploads/2022/04/Ads.txt-1.1.pdf)
and [app-ads.txt 1.0](https://iabtechlab.com/wp-content/uploads/2019/03/app-ads.txt-v1.0-final-.pdf).
