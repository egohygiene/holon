import assert from "node:assert/strict";
import test from "node:test";

import { inspect, publish, verify } from "../../tools/publication/publish.mjs";
import { registry, renderSurfaces } from "../../tools/publication/surfaces.mjs";

function manifest(base = "https://site.test/") {
  const mount = base.slice(base.indexOf("/", 8));
  const artifacts = [
    ["/humans.txt", "text/plain"],
    ["/.well-known/security.txt", "text/plain"],
    ["/.well-known/trust.txt", "text/plain"],
    [mount + "llms.txt", "text/markdown"],
    ["/llms-full.txt", "text/markdown"],
  ].map(([path, type]) => ({ path, type, href: "https://untrusted.test/", bytes: 1, sha256: "0".repeat(64) }));
  return {
    schema: "holon.public-artifacts/v1",
    base, fingerprint: "1".repeat(64), policy: { generatedAt: "2026-12-28T13:00:00Z" },
    routes: [{ canonical: base + "docs/" }], artifacts,
  };
}

function record(title, fields = {}) {
  return {
    title, version: "1.0", jurisdiction: "Synthetic region", source: "https://review.test/record/",
    effective: "2026-12-01", reviewed: "2026-11-25", status: "effective", review: "approved",
    owner: "Fixture owner", visibility: "public", locale: "en", translation: "reviewed",
    text: "Synthetic " + title + " preview.", ...fields,
  };
}

function organization() {
  return {
    routeProfile: "organization", locale: "en", termsAliases: true, fingerprint: "1".repeat(64),
    decisions: {
      legal: "required", terms: "required", privacy: "recommended", privacy_choices: "not_applicable",
      accessibility: "required", trust: "optional", glossary: "optional", ai_reference: "optional",
      aml: "not_applicable", dmca: "requires_legal_review", tdm: "blocked",
    },
    overrides: {
      legal: record("Policy library"), terms: record("Terms"), privacy: record("Privacy"),
      glossary: record("Glossary"), ai_reference: record("AI reference"),
      accessibility: record("Accessibility", {
        action: { url: "https://support.test/feedback/", label: "Give feedback" },
        target: "WCAG 2.2 AA", limitations: "Synthetic limitation",
      }),
      trust: record("Trust", {
        evidence: {
          state: "configured", observed: "2026-12-01", expires: "2027-01-01",
          url: "https://evidence.test/public/", visibility: "public", review: "approved",
        },
      }),
    },
  };
}

function product() {
  const org = organization();
  return {
    ...org, routeProfile: "repository", defaults: org.overrides,
    decisions: {
      ...org.decisions, billing: "required", privacy_choices: "required", do_not_sell: "required",
      kyc: "requires_operational_evidence",
    },
    overrides: {
      terms: record("Product agreement", { version: "2.0" }),
      billing: record("Billing"),
      privacy_choices: record("Choices", { action: { url: "https://product.test/choices/", label: "Privacy options" } }),
      do_not_sell: record("Sharing", { action: { url: "https://product.test/opt-out/", label: "Opt out" } }),
    },
  };
}

test("organization preview uses reviewed canonical metadata, distinct routes and one agreement", () => {
  const result = renderSurfaces(manifest(), organization());
  assert.equal(result.previewOnly, true);
  assert.equal(result.registry.version, "1.0.0-alpha.1");
  assert.equal(registry.revision, "ae804ceae733d8db58889ccdc7656e9f54308016");
  assert.equal(result.metadata.terms.source, "https://review.test/record/");
  assert.equal(result.metadata.terms.disposition, "owned");
  assert.equal(result.metadata.terms.reviewed, "2026-11-25");
  assert.equal(result.redirects["/site-terms/"], "/legal/terms/");
  assert.equal(result.redirects["/user-agreement/"], result.redirects["/terms-and-conditions/"]);
  assert.equal(result.files["/user-agreement/index.html"], undefined);
  assert.equal(result.sitemap.length, 7);
  assert.ok(result.omitted.includes("aml"));
  assert.equal(result.blocked.dmca, "requires_legal_review");
  assert.equal(result.blocked.dpa, "unknown");
  assert.ok(result.files["/legal/index.html"].includes('href="/humans.txt"'));
  assert.ok(result.files["/trust/index.html"].includes('href="/.well-known/security.txt"'));
  assert.ok(result.files["/trust/index.html"].includes('href="/.well-known/trust.txt"'));
  const accessibility = result.files["/accessibility/index.html"];
  for (const item of ["WCAG 2.2 AA", "Synthetic limitation", "Give feedback", "focus-visible",
    "<main", "Skip to content", "<footer>", "noindex"]) assert.ok(accessibility.includes(item));
  assert.ok(!JSON.stringify(result).includes("untrusted.test"));
  assert.equal(JSON.stringify(result), JSON.stringify(renderSurfaces(manifest(), organization())));
});

test("product overrides replace full pages, preserve the base path and surface controls directly", () => {
  const site = manifest("https://product.test/store/v2/");
  const profile = product();
  const result = renderSurfaces(site, profile);
  assert.equal(result.metadata.privacy.disposition, "inherited");
  assert.equal(result.metadata.terms.version, "2.0");
  assert.equal(result.metadata.privacy_choices.url, "https://product.test/store/v2/privacy/choices/");
  assert.equal(result.redirects["/store/v2/user-agreement/"], "/store/v2/legal/terms/");
  assert.ok(result.sitemap.every((url) => url.startsWith(site.base)));
  assert.equal(result.blocked.billing, "store-approval");
  assert.equal(result.blocked.kyc, "requires_operational_evidence");
  for (const page of Object.values(result.files)) {
    assert.ok(page.indexOf("Privacy options") >= 0 && page.indexOf("Privacy options") < page.indexOf("<main"));
    assert.ok(page.includes('href="https://product.test/opt-out/"'));
  }
  const ai = result.files["/store/v2/help/ai-reference/index.html"];
  assert.ok(ai.includes('href="/store/v2/llms.txt"'));
  assert.ok(ai.includes('href="/llms-full.txt"'));
  assert.ok(!ai.includes("/store/v2/llms-full.txt"));
  profile.overrides.privacy_choices.action.visibility = "private";
  const hidden = renderSurfaces(site, profile);
  assert.ok(!JSON.stringify(hidden).includes("product.test/choices"));
  delete profile.overrides.privacy_choices.action.visibility;
  profile.overrides.privacy = null;
  const withheld = renderSurfaces(site, profile);
  assert.equal(withheld.blocked.privacy, "review-required");
  assert.equal(withheld.blocked.privacy_choices, "privacy");
  assert.ok(!JSON.stringify(withheld).includes("product.test/opt-out"));
});

test("a missing review, translation, approval or current effective date never revives inherited terms", () => {
  for (const update of [
    { visibility: "private" }, { review: "missing" }, { status: "superseded" }, { supersededBy: "v3" },
    { private: true }, { blocked: true }, { expires: "2026-12-01" },
    { locale: "de" }, { translation: "missing" }, { status: "draft" }, { effective: "2027-01-01" },
    { reviewed: "2026-02-30" }, { source: "https://private@site.test/" },
  ]) {
    const input = product();
    input.overrides.terms = record("private-canary", update);
    const result = renderSurfaces(manifest(), input);
    assert.ok(result.blocked.terms);
    assert.equal(result.metadata.terms, undefined);
    assert.deepEqual(result.redirects, {});
    assert.ok(!JSON.stringify(result).includes("private-canary"));
  }
  const input = product();
  input.overrides.terms.status = "draft";
  input.previewDrafts = true;
  const result = renderSurfaces(manifest(), input);
  assert.ok(result.files["/legal/terms/index.html"].includes("Preview · draft"));
  assert.ok(!result.sitemap.includes("https://site.test/legal/terms/"));
});

test("regulated records and rights choices require their own evidence", () => {
  const input = product();
  input.storeApprovals = { billing: "https://store.test/public/billing/", aml: "https://store.test/public/aml/" };
  input.overrides.aml = record("AML");
  input.decisions.tdm = "required";
  input.overrides.tdm = record("Rights", { action: { url: "https://rights.test/request/", label: "Request" } });
  const result = renderSurfaces(manifest(), input);
  assert.equal(result.metadata.billing.requirement, "required");
  assert.equal(result.metadata.aml, undefined);
  assert.equal(result.blocked.tdm, "rights-choice");
  input.overrides.tdm.reservation = "reserved";
  assert.ok(renderSurfaces(manifest(), input).files["/legal/text-and-data-mining/index.html"].includes("reserved"));
  const source = { ...manifest(), tdm: { delivery: "headers", headers: { "tdm-reservation": "0" } } };
  assert.equal(renderSurfaces(source, input).blocked.tdm, "conflicting-rights");
  assert.equal(renderSurfaces(source, input).metadata.tdm, undefined);
});

test("trust states are distinct, dated and never silently upgraded", () => {
  const input = organization();
  const evidence = input.overrides.trust.evidence;
  for (const state of ["supported", "configured", "verified", "independently-attested"]) {
    evidence.state = state;
    if (state === "independently-attested") {
      assert.equal(renderSurfaces(manifest(), input).blocked.trust, "attestation");
      evidence.attestation = "https://assessor.test/report/";
    }
    const html = renderSurfaces(manifest(), input).files["/trust/index.html"];
    assert.ok(html.includes("<dd>" + state + "</dd>"));
    assert.ok(html.includes("2027-01-01"));
  }
  for (const change of [
    { visibility: "private" }, { private: true }, { blocked: true }, { state: "unknown" }, { expires: "2026-11-30" }, { observed: "2027-01-01" },
  ]) {
    const candidate = organization();
    Object.assign(candidate.overrides.trust.evidence, change);
    const result = renderSurfaces(manifest(), candidate);
    assert.equal(result.blocked.trust, "current-public-evidence");
    assert.ok(!JSON.stringify(result).includes("evidence.test"));
  }
});

test("input cannot create new route keys, inject markup or substitute external discovery links", () => {
  const input = organization();
  input.overrides.terms.text = '<script src="internal"></script>';
  input.overrides.terms.title = '<img onerror="alert(1)">';
  const site = manifest();
  site.artifacts = [{ path: "//other.test/llms.txt", type: "text/markdown" },
    { path: "/llms-full.txt", type: "text/html" }];
  const result = renderSurfaces(site, input);
  assert.ok(!JSON.stringify(result.files).includes("<script"));
  assert.ok(!JSON.stringify(result.files).includes("<img"));
  assert.ok(result.files["/legal/terms/index.html"].includes("&lt;script"));
  assert.equal(result.blocked.ai_reference, "missing-artifacts");
  assert.throws(() => renderSurfaces({ ...site, fingerprint: "0".repeat(64) }, input), /matching/);
  assert.throws(() => renderSurfaces(manifest("https://site.test/../"), input), /matching/);
  site.routes.push({ canonical: "https://site.test/legal/" });
  assert.throws(() => renderSurfaces(site, input), /collision/);
  input.decisions["../admin"] = "required";
  assert.throws(() => renderSurfaces(site, input), /Unknown surface/);
});

test("all 26 preview topics resolve independently using explicitly reviewed fixture inputs", () => {
  const input = organization();
  const initial = renderSurfaces(manifest(), input);
  const all = [...Object.keys(initial.metadata), ...Object.keys(initial.blocked), ...initial.omitted];
  assert.equal(new Set(all).size, 26);
  input.storeApprovals = {};
  for (const id of all) {
    input.decisions[id] = "required";
    input.overrides[id] ??= record(id, {
      action: { url: "https://support.test/request/", label: "Request" }, reservation: "reserved",
    });
    if (["billing", "aml", "kyc"].includes(id)) input.storeApprovals[id] = "https://store.test/approval/";
  }
  const result = renderSurfaces(manifest(), input);
  assert.deepEqual(result.blocked, {});
  assert.equal(result.sitemap.length, 26);
  assert.equal(Object.keys(result.files).length, 26);
  input.decisions.legal = "not_applicable";
  const limited = renderSurfaces(manifest(), input);
  assert.equal(limited.blocked.terms, "legal-index");
  assert.equal(limited.metadata.privacy_choices.requirement, "required");
});

test("a verified subpath build supplies only its actual public artifacts to the preview", () => {
  const base = "https://site.test/product/";
  const site = {
    base,
    pages: [{ path: "docs/", kind: "markdown", markdown: "# Guide\n\nReviewed introduction.\n" }],
    html: { "docs/": '<head><link rel="canonical" href="' + base + 'docs/"></head>' },
  };
  const policy = {
    generatedAt: "2026-12-28T13:00:00Z", revision: "1".repeat(40), maxBytes: 1024,
    originRoot: false,
    discovery: {
      schema: "holon.discovery/v1", index: { version: "2", hub: "docs/", pages: ["docs/"] },
    },
  };
  policy.approvedPublic = inspect(site, policy).fingerprint;
  const candidate = publish(site, policy);
  verify(site, policy, candidate);
  const profile = { ...product(), fingerprint: candidate.manifest.fingerprint };
  const preview = renderSurfaces(candidate.manifest, profile);
  const ai = preview.files["/product/help/ai-reference/index.html"];
  assert.ok(ai.includes('href="/product/llms.txt"'));
  assert.ok(!ai.includes("/llms-full.txt"));
  assert.ok(!JSON.stringify(preview.files).includes("security.txt"));
  assert.ok(!JSON.stringify(preview.files).includes("humans.txt"));
  assert.equal(candidate.files["/product/legal/index.html"], undefined);
  candidate.files["/product/llms.txt"] = "drift";
  assert.throws(() => verify(site, policy, candidate), /stale/);
});
