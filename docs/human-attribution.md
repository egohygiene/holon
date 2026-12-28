# Review public attribution once

The [Holon generator](../tools/publication/humans.mjs) derives repository
`humans.txt` and site `/humans.txt` from the same opt-in public record.
It reads no Git history, user profiles, secrets or browser state. Never infer
a legal name, location, endorsement, relationship or employer. The example
below uses synthetic facts. Consent evidence belongs outside the public build.

## Input and projection

Use the following closed record as the shape of `policy.discovery.humans`
for an origin owner. Omit it until all facts are approved. A repository
without a site can keep the same object independently.

```json
{
  "schema": "holon.humans/v1",
  "public": true,
  "reviewed": true,
  "reviewedAt": "2026-01-01T00:00:00Z",
  "project": "Guide",
  "organization": "Example Team",
  "source": "https://site.test/source",
  "license": "https://site.test/license",
  "corrections": "https://site.test/contact",
  "people": [
    { "name": "Guide Team", "role": "Maintainer", "area": "Docs", "consent": true }
  ]
}
```

All shown record fields are required. Choose a real monitored corrections
route and public HTTPS links without credentials, query strings or fragments.
Set `public` and `reviewed` only after reviewing the whole record. Use
trimmed single-line labels up to 250 characters. Supply a UTC review instant
to the second. Optional fields include `imprint`, `tools` (a list of
technology names) and HTTPS links `attribution`, `contact`, `contribute`
and `inspiration`.

An empty `people` list is valid. Include each creator, contributor,
maintainer, collaborator or acknowledgment only with specific affirmative
consent to their chosen label, role and contribution area. A public
`profile` link is optional. Include `location` or `timezone` only when
the contributor separately approved that public detail, it is relevant
and `publicAndRelevant` is true. Do not include emails or personal notes.

Call `humans(record, generatedAt)` with the reviewed object and the UTC
build instant to the second. The function rejects future reviews and
returns UTF-8-ready text with an ownership marker and a final newline.
Review the proposed diff before adding the file at the repository root.
Protect manual content and reconcile existing files before replacement.
When a site controls the origin, serve those exact bytes as UTF-8 plain
text at `/humans.txt`. Compare repository, staged and actual response
bytes after deployment. A subpath alone grants no control of the origin.

## Corrections and exceptions

Use the corrections route to request inclusion, a preferred-name change,
another correction or removal. Verify privately with the contributor.
For withdrawal, remove the full entry immediately. Recheck all references,
refresh review and approval, regenerate both copies and clear old caches.
Avoid repeating withdrawn details in public discussions or reports.
Check third-party copies and source history separately.

Keep private repositories restricted. Use a minimal non-sensitive internal
record or a documented exemption. Leave archives unchanged. Assess forks,
mirrors, templates and generated repositories independently for provenance
and republication permission. Never inherit consent from an upstream example.
Keep the reason, approver, evidence and revisit trigger for an exemption
in the owning repository.

## Classify local observations

`auditHumans(rows)` makes no network requests. Provide boolean facts for
each repository. Use `public`, `archived`, `exempt`, `reviewed`, `site`
(public site expected), `repository` (root file present), `published`
(site file present) and `current` (all applicable bytes match a current
review). Leave unknown evidence unset. A failed fetch cannot establish
absence. Mark `reviewed` only after validating the approval or exemption.

The returned `results` preserve input order with only `status` and
`conforming`. Match rows to owners privately. Share only aggregate
`counts`. Restricted and archived rows take precedence. Reviewed
exemptions are separate. Resolve missing files, stale bytes, unpublished
copies or incomplete review evidence before counting a repository-only
or repository-and-site result as conforming.

Run `node --test tests/javascript/publication-humans.test.mjs` locally.
