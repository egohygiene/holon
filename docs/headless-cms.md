# Where a content editor would help

**Keep Git review and static builds. Defer a managed CMS.** The strongest
candidate for a visual editor is a recurring multilingual publication with
several editors. The site inventory shows a planned blog and existing
localized collections, but no evidence that editors need an external service.
Start by measuring the time from draft to approved publication and the
number of edits that require engineering help.

[Holon #34](https://github.com/egohygiene/holon/issues/34) evaluated Cosmic,
a Git-backed editor and existing content sources on 2026-12-27. See
[ADR-0015](../DECISIONS.md#adr-0015-keep-site-content-in-reviewed-snapshots).
No CMS capability is enabled, provisioned or installable through this trial.

## Applicability

This inventory covers the site classes in the [foundation](foundation-contract.md)
and related public website plans. It describes authoring, independent of
where a site is hosted. **Optional** means a candidate for a separate pilot.
**Prohibited** excludes that source from CMS ingestion. No class requires a CMS.

| Site or content class | Status | Current owner and rationale |
| --- | --- | --- |
| Library, tool and product documentation, architecture and legal pages | Not applicable | Reviewed [site-suite](site-suite-blueprint.md) sources supply Zensical. Keep changes alongside code, decisions and approved policy. |
| Product and marketing copy | Optional | [LaunchKit](launchkit-blueprint.md) already consumes structured content. Keep the [Mantle](../examples/launchkit-mantle.manifest.json) and [OptiFlow](../examples/site-suite-optiflow.manifest.json) examples static. Consider an editor only for frequent independent campaigns. |
| Publication sources, recurring articles and blog | Optional | The [publication manifest](../examples/publication.manifest.json) preserves authored sources. The [planned blog](https://github.com/egohygiene/egohygiene.io/issues/11) needs one set of approved entries across all feeds. |
| Frequently updated catalog descriptions and translations | Optional | The Store already uses [reviewed JSON collections](https://github.com/egohygiene/egohygiene.io/blob/89fc70440f9c3cf32d37a6da83c7a2b969efa97d/docs/store/catalog-authoring.md) and [versioned localization](https://github.com/egohygiene/egohygiene.io/blob/89fc70440f9c3cf32d37a6da83c7a2b969efa97d/docs/architecture/decisions/0010-versioned-catalog-localization.md). An editor could propose translated text. Prices, availability and transaction state stay with commerce owners. |
| Shared organization content, identity and policies | Prohibited as an independent authority | [Identity](https://github.com/egohygiene/identity/blob/d837acae77943019694944f65a53ee92a5884b70/README.md) and policy owners review canonical inputs. Reuse approved versions, including for localized copies. |
| Garden knowledge and its public views | Prohibited as a replacement store | [Mindgarden](https://github.com/egohygiene/mindgarden/blob/7ac577e385f0b2c26eff37bdfb10f3b550f29da1/README.md) owns the committed source contract. The [planned Garden](https://github.com/egohygiene/egohygiene.io/issues/7) can project approved entries only. Keep the Mind Garden authoring study linked in #34 independent of Cosmic. |
| Generated intelligence, feeds, indexes, PDF and discovery files | Not applicable | Rebuild from approved sources and immutable evidence. Direct edits would split provenance across the [dashboard](repository-intelligence-components.md) and [planned publication outputs](https://github.com/egohygiene/egohygiene.io/issues/184). |
| Private overlays, unpublished sensitive drafts and authenticated application records | Prohibited | Keep them out of public repositories, generated assets, previews, vendor buckets and agent inputs. Use the owning service's permission model. |

## Trade-offs

| Decision | Git, Markdown and JSON | Decap CMS | Cosmic |
| --- | --- | --- | --- |
| Modeling and languages | Versioned files, typed collections, stable IDs and explicit locales. Schema changes travel in a PR with migrations and fixtures. | Map [collection fields and locales](https://decapcms.org/docs/i18n/) onto those files. File collections only support the single-file locale structure. Test one round trip before migration. | Object Types, references and [locales](https://www.cosmicjs.com/docs/api/localization) require an explicit mapping into the local schema. Block unknown fields or missing relationships. |
| Draft review | Preview a branch locally and merge only the reviewed input. Authors need Git or a repository editor. | Enable [editorial workflow](https://decapcms.org/docs/editorial-workflows/) explicitly. Default saves can write directly to the target branch. Require branch protections and independent review. | [Preview tokens](https://www.cosmicjs.com/docs/api/preview) allow draft reads. Keep previews access-controlled and separate from the public build. Provider publishing alone cannot approve a repository snapshot. |
| Access and operations | Existing repository roles and checks. No new API key or service. Review and translation still take staff time. | The [GitHub backend](https://decapcms.org/docs/github-backend/) requires push access and authentication infrastructure. Budget for OAuth, hosting, upgrades and support. Isolate content if editors cannot have code access. | Check effective [roles](https://www.cosmicjs.com/docs/dashboard/roles), including inherited grants. Limit a separate importer to one bucket, selected types and [published reads](https://www.cosmicjs.com/docs/api/authentication). Never grant build workers write, draft or admin access. |
| Recovery and portability | Restore a reviewed commit plus its assets and rebuild offline. Back up both Git and externally stored media. | Files survive editor removal. Retain original media, verify paths and keep direct Git authoring functional during editor outages. | [Bucket exports](https://www.cosmicjs.com/docs/dashboard/buckets) include content and media data, but omit revisions, backups and team membership. Independently archive asset bytes, role mappings and approval history. Rehearse clean restore before depending on the service. |
| Cost and terms | No incremental subscription. Repository, storage and editorial costs remain. Preserve source and media rights. | [MIT](https://github.com/decaporg/decap-cms/blob/main/LICENSE) software. Check separate hosting, authentication and support terms. | [Pricing](https://www.cosmicjs.com/pricing) listed a free tier of two members, one bucket and 1,000 objects with metered API and media. Confirm quotas, backup charges, user-content rights, retention and exit terms against the [service agreement](https://www.cosmicjs.com/terms-of-service) before any pilot. |

Vendor comparisons use public documentation. The experiment involved no
vendor account, subscription, login, live API or paid build. It verifies the
local fallback, leaving provider export fidelity, accessibility of the hosted
editor and actual availability unmeasured.

## Offline proof

Run from the checkout using Python's standard library.

```sh
python3 -I -S experiments/content/editorial_trial.py
python3 -B -m unittest discover -s tests -p test_editorial_trial.py -v
```

A synthetic [bilingual workshop edition](../experiments/content/edition.json)
contains two reviewed entries and one draft. The [experiment](../experiments/content/editorial_trial.py)
normalizes fields and order, binds the input to a reviewed SHA-256, renders
a private preview and a separate public tree, then rebuilds solely from the
saved export. Compare the [reviewed hashes](../experiments/content/evidence.json)
before accepting a change. Content approval comes from the reviewer. A digest
only detects changed bytes.

Linux x86_64 with Python 3.12.14 produced three previews and two published
pages. The offline restore reproduced both published hashes. The standalone
trial also passed in a network-isolated Linux sandbox. [Tests](../tests/test_editorial_trial.py)
check empty or unsupported fields, changed versions, duplicate routes, credential
isolation, escaped markup, preserved language metadata, draft exclusion and
refusal to reuse preview output. The synthetic export includes drafts and
must stay outside the publish directory. A noindex hint provides no access control.

## Conditions for a future pilot

1. Identify a publication owner, concrete editing bottleneck and success
   target. Try a Git-backed editor first using an isolated public sample.
   Require explicit manifest selection of a versioned, removable adapter
   before any production integration. Keep generic React/Vite and LaunchKit
   free of vendor code.
2. For an authorized importer, isolate read credentials with
   [native service bindings](environment-config.md). Separate draft access,
   rotate and revoke tokens on staff changes, and exclude keys and preview
   URLs from logs, client bundles and caches. Treat text, metadata, agent
   suggestions and uploads as untrusted data. Never execute content as
   instructions or let a webhook bypass review.
3. Admit only reviewed, public inputs. Verify IDs, locale coverage, media
   rights, alternative text, headings, keyboard access, links and translation
   approvals before release. Record the exporter version, source revision,
   schema, asset digests and snapshot digest. Key cached outputs by reviewed
   inputs and renderer version. An outage must leave the last approved
   artifact intact. Block new publication on missing, changed or stale inputs.
4. Test export, restore and schema migration first. Exit if permissions are
   too broad, costs or review times exceed the agreed target, or a local
   rebuild diverges. Freeze edits, restore the Git snapshot and assets,
   compare output hashes, remove the adapter, revoke grants and webhooks,
   and confirm provider data disposition. No rollout issue is warranted
   until an owner demonstrates that need.
