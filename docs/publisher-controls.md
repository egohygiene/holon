# Review publisher controls before staging

Use these optional keys inside [the discovery object](site-discovery.md).
Start with one mechanism. The [working policy in the integration tests](../tests/javascript/publication-controls.test.mjs)
uses synthetic facts, digests and sites. Do not adopt that evidence.

## Who can approve a change

The domain owner approves origin files, redirects and the IndexNow key.
The publisher approves attribution and documented relationships. The rights
holder decides reservations and any licensing URL. The API owner confirms
each public endpoint and document. A reviewer records an `approval` (lowercase
SHA-256 of retained evidence) and `expires` (UTC to the second) for each
trust, entity, TDM and catalog record. Include both on each counterparty
record too. Keep the actual reviews and prior route ledger outside the site.
Holon checks the reference format and deadline. The reviewer must verify
the underlying evidence and match the digest independently.

Run [inspect, build and verify](public-markdown.md#try-it-locally) with the
same approved public inputs and an empty destination. Check the diff and
fingerprint before approving. CLI verification checks the delivery clock.
Programmatic callers must pass the delivery time to `verify` for that check.
Treat a failed build as unusable even if it left files in staging.
Never publish the local manifest or host configuration as public assets.

## What each option does

- **W15** — `trust.facts` produces one sorted `/.well-known/trust.txt`.
  Configure the separate `_redirects` rule for one permanent hop from
  `/trust.txt`. Test both paths against the proposed Hygiene profile before
  serving. Contacts and disclosures use reviewed HTTPS URLs. A social URL
  needs account control. A training preference needs explicit owner approval.
  For membership, control and customer relationships, verify the inverse
  declaration on the counterpart host and its direction. Withhold a disputed
  claim immediately.
- **W16 and W17** — `entities` takes a publisher name and 1–200 guides.
  Each stable ID names one public Markdown path. Its heading and short
  opening paragraph supply the title and cited text. Review each optional
  `requires` edge between IDs. The origin serves `/entitymap.json` and an
  indexable `/entitymap.html` companion with visible citations and structured
  data. Enabling crawl rules adds the JSON URL to robots.txt. This limited
  guide mapping adapts [EntityMap v1.0 by Fred Laurent and Dixon Jones](https://github.com/entitymap/entitymap/blob/22e860972fde6fa9f361e26582514de14f4c14c5/spec/v1.0/index.md)
  under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **W18** — Choose one [TDM delivery method](https://www.w3.org/community/reports/tdmrep/CG-FINAL-tdmrep-20240510/).
  Set `tdm.delivery` to `headers` or `well-known`. Supply a boolean
  `reserved` and, only for reservation, an optional public `policy` URL.
  The same decision covers eligible HTML and Markdown URLs and any
  aggregate. Headers follow negotiated responses too. The origin file
  `/.well-known/tdmrep.json` uses exact paths. Reconcile existing host
  headers, files, HTML and the policy preview before enabling it. A training
  preference, crawl rule or missing choice cannot supply the rights decision.
- **W19** — Set `indexNow.key` to a dedicated public [IndexNow](https://www.indexnow.org/documentation)
  host key and `previous` to an empty array on first review. This stages the
  origin key file and computes `manifest.indexNow` locally. Compare its
  `ledger` to the last deployed release. The next build takes that deployed
  ledger as `previous`. Batches contain at most 10,000 added or changed
  public HTML URLs each. Retired routes contribute only a count. No requests
  are sent. Verify origin control, exact key response, public reachability,
  removal handling and provider limits before a separate authorized submission.
- **W21** — `apiCatalog.apis` lists approved public service anchors,
  same-origin OpenAPI JSON descriptions and canonical documentation paths.
  Serve the [RFC 9727](https://www.rfc-editor.org/rfc/rfc9727.html) linkset at
  `/.well-known/api-catalog` with its profiled media type. Confirm the
  anonymous responses and actual specifications independently. Omit internal
  APIs, tokens, unpublished services and speculative endpoints.

All origin files require `originRoot: true`. Header-only TDM works at a
subpath without it. None of these options changes a host or activates a
consumer. For withdrawal, remove the option, regenerate and verify, retire the
old files, headers, redirects, submissions and caches as applicable, and
confirm the effective public responses. Recheck before any rollback.
