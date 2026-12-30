// Local preview projection. Only Hygiene's top-level routes are registry
// identities. Nested topics remain review proposals for Hygiene issue 17.
export const registry = Object.freeze({
  schema: "egohygiene.public-site-surface-registry/v1",
  version: "1.0.0-alpha.1",
  source_path: "catalog/public-site-surface-registry.json",
  revision: "ae804ceae733d8db58889ccdc7656e9f54308016",
  sha256: "ad4acd7ca35e5fc9352a718dd2e61c37a73d5b929dcbe47386e8ce16a7537a16",
});

const routes = {
  legal: "legal/", terms: "legal/terms/", acceptable_use: "legal/acceptable-use/",
  intellectual_property: "legal/intellectual-property/", dmca: "legal/dmca/",
  disclaimers: "legal/disclaimers/", external_links: "legal/external-links/",
  privacy: "privacy/", cookies: "privacy/cookies/", privacy_choices: "privacy/choices/",
  do_not_sell: "privacy/do-not-sell-or-share/", dpa: "privacy/dpa/",
  accessibility: "accessibility/", trust: "trust/", support: "support/",
  code_of_conduct: "community/code-of-conduct/", editorial: "legal/editorial/",
  corrections: "legal/corrections/", billing: "legal/billing/", aml: "legal/aml/",
  kyc: "legal/kyc/", help: "help/", glossary: "help/glossary/", faq: "help/faq/",
  ai_reference: "help/ai-reference/", tdm: "legal/text-and-data-mining/",
};

const agreements = ["terms-and-conditions/", "site-terms/", "user-agreement/"];
const actions = ["privacy_choices", "do_not_sell", "accessibility", "dmca", "dpa", "support", "tdm"];
const states = ["supported", "configured", "verified", "independently-attested"];
const gates = ["blocked", "requires_legal_review", "requires_operational_evidence"];
const validText = (s) => typeof s === "string" && !!s.trim() && !/[\x00-\x08\x0b-\x1f\x7f]/.test(s);
const https = (s) => typeof s === "string" &&
  /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}\/[a-zA-Z0-9._~/-]*$/.test(s) &&
  !/\/\.{1,2}(?:\/|$)/.test(s);

function date(s) {
  return typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
}

function escape(s) {
  return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function link(url, title) {
  return '<a href="' + escape(url) + '">' + escape(title) + "</a>";
}

// Fail closed on missing, private, stale or unreviewed facts. Never copy a
// diagnostic or unrecognized input property into a rendered page.
function reason(id, page, profile, today) {
  if (page?.visibility !== "public" || page.review !== "approved" || page.private || page.hidden ||
      page.blocked || page.draft) return "review-required";
  if (page.locale !== profile.locale || page.translation !== "reviewed") return "translation-required";
  if (page.supersededBy !== undefined) return "superseded";
  if (page.expires !== undefined && (!date(page.expires) || page.expires < today)) return "expired";
  if (!["reviewed", "effective"].includes(page.status) &&
      !(profile.previewDrafts === true && page.status === "draft")) return "status";
  if (![page.title, page.text, page.owner, page.version, page.jurisdiction].every(validText) ||
      !https(page.source) || !date(page.reviewed) || page.reviewed > today ||
      !date(page.effective) || (page.status === "effective" && page.effective > today)) return "metadata";
  if (["billing", "aml", "kyc"].includes(id) && !https(profile.storeApprovals?.[id])) {
    return "store-approval";
  }
  if (actions.includes(id) && (!https(page.action?.url) || !validText(page.action.label) ||
      Object.keys(page.action).some((key) => !["label", "url"].includes(key)))) {
    return "missing-action";
  }
  if (id === "accessibility" && ![page.target, page.limitations].every(validText)) return "accessibility-details";
  if (id === "tdm" && !["reserved", "not-reserved"].includes(page.reservation)) return "rights-choice";
  if (id === "trust") {
    const evidence = page.evidence;
    if (!evidence || evidence.visibility !== "public" || evidence.review !== "approved" ||
        evidence.private || evidence.hidden || evidence.blocked || evidence.draft ||
        !states.includes(evidence.state) || !https(evidence.url) || !date(evidence.observed) ||
        !date(evidence.expires) || evidence.observed > today || evidence.expires < today) {
      return "current-public-evidence";
    }
    if (evidence.state === "independently-attested" && (!https(evidence.attestation) ||
        evidence.attestation === evidence.url)) return "attestation";
  }
}

function artifactLinks(manifest, mount) {
  const links = { legal: [], trust: [], ai_reference: [] };
  for (const [id, path, type, label] of [
    ["legal", "/humans.txt", "text/plain", "Public credits"],
    ["trust", "/.well-known/security.txt", "text/plain", "Security reporting"],
    ["trust", "/.well-known/trust.txt", "text/plain", "Publisher relationships"],
    ["ai_reference", mount + "llms.txt", "text/markdown", "Documentation index"],
    ["ai_reference", "/llms-full.txt", "text/markdown", "Documentation corpus"],
  ]) {
    if (manifest.artifacts.some((file) => file.path === path && file.type === type)) {
      links[id].push(link(path, label));
    }
  }
  if (!manifest.artifacts.some((a) => a.path === "/.well-known/trust.txt") &&
      manifest.artifacts.some((a) => a.path === "/trust.txt" && a.type === "text/plain")) {
    links.trust.push(link("/trust.txt", "Publisher relationships"));
  }
  return links;
}

function article(id, page, links) {
  const details = [
    ["Status", page.status], ["Version", page.version], ["Effective date", page.effective],
    ["Last reviewed", page.reviewed], ["Owner", page.owner], ["Jurisdiction", page.jurisdiction],
  ];
  if (id === "accessibility") details.push(["Target", page.target], ["Known limitations", page.limitations]);
  if (id === "tdm") details.push(["Text and data mining", page.reservation]);
  if (id === "trust") {
    const e = page.evidence;
    details.push(["Evidence state", e.state], ["Observed", e.observed], ["Valid through", e.expires]);
    links.push(link(e.url, "Public evidence"));
    if (e.state === "independently-attested") links.push(link(e.attestation, "Independent attestation"));
  }
  if (actions.includes(id)) {
    links.unshift(link(page.action.url, page.action.label));
  }
  const fields = details.map(([k, v]) => "<dt>" + k + "</dt><dd>" + escape(v) + "</dd>").join("");
  return "<h1>" + escape(page.title) + "</h1><p>" + escape(page.text).replaceAll("\n", "<br>") +
    '</p><dl lang="en">' + fields + '</dl><span lang="en">' + link(page.source, "Reviewed source") + "</span>" +
    links.map((a) => "<p>" + a + "</p>").join("");
}

function document(locale, page, canonical, body, controls, footer) {
  return '<!doctype html><html lang="' + locale + '"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="robots" content="noindex"><link rel="canonical" href="' + canonical + '">' +
    '<title>' + escape(page.title) + '</title><style>body{max-width:65ch;margin:auto;padding:1rem;' +
    'color:#17202a;background:white;font:1.125rem/1.6 system-ui;overflow-wrap:anywhere}a{color:#003879}' +
    'a:focus-visible{outline:3px solid #8b2500;outline-offset:3px}dt{font-weight:bold}nav a{display:inline-block;' +
    'padding:.5rem}</style></head><body><a lang="en" href="#content">Skip to content</a>' +
    '<header><strong lang="en">Preview · ' + escape(page.status) + '</strong>' + controls + '</header>' +
    '<main id="content">' + body + '</main><footer>' + footer + '</footer></body></html>\n';
}

// Caller must verify the complete publication manifest before invoking this
// projection. Never use this preview as a deployment or authorization signal.
export function renderSurfaces(manifest, profile) {
  const { base, policy, fingerprint } = manifest;
  if (manifest.schema !== "holon.public-artifacts/v1" || !https(base) ||
      !/^https:\/\/[^/]+\/(?:[a-z0-9-]+\/)*$/.test(base) ||
      typeof fingerprint !== "string" || !/^[a-f0-9]{64}$/.test(fingerprint) || profile.fingerprint !== fingerprint ||
      !["organization", "repository"].includes(profile.routeProfile) ||
      typeof profile.locale !== "string" || !/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(profile.locale) ||
      !Array.isArray(manifest.artifacts) || !Array.isArray(manifest.routes) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(policy?.generatedAt) ||
      !Number.isFinite(Date.parse(policy.generatedAt)) ||
      new Date(policy.generatedAt).toISOString() !== policy.generatedAt.replace("Z", ".000Z")) {
    throw new Error("Expected a reviewed site snapshot and matching policy projection");
  }
  const mount = base.slice(base.indexOf("/", 8));
  const today = policy.generatedAt.slice(0, 10);
  const links = artifactLinks(manifest, mount);
  const active = new Map();
  const files = {};
  const redirects = {};
  const metadata = {};
  const blocked = {};
  const omitted = [];
  const decisions = profile.decisions ?? {};
  for (const group of [decisions, profile.defaults ?? {}, profile.overrides ?? {}]) {
    if (Object.keys(group).some((id) => !Object.hasOwn(routes, id))) throw new Error("Unknown surface");
  }
  for (const id of Object.keys(routes)) {
    const state = decisions[id];
    if (state === "not_applicable") {
      omitted.push(id);
      continue;
    }
    if (!["required", "recommended", "optional"].includes(state)) {
      blocked[id] = gates.includes(state) ? state : "unknown";
      continue;
    }
    // A withheld or incomplete product override must never revive a default.
    const own = Object.hasOwn(profile.overrides ?? {}, id);
    const page = own ? profile.overrides[id] : profile.defaults?.[id];
    const failure = reason(id, page, profile, today);
    if (!failure && id === "tdm" && manifest.tdm) {
      const value = page.reservation === "reserved" ? "1" : "0";
      if (manifest.tdm.headers?.["tdm-reservation"] !== value) {
        blocked[id] = "conflicting-rights";
        continue;
      }
    }
    if (failure) blocked[id] = failure;
    else if (id !== "legal" && routes[id].startsWith("legal/") && !active.has("legal")) {
      blocked[id] = "legal-index";
    } else if (routes[id].startsWith("privacy/") && id !== "privacy" && !active.has("privacy")) {
      blocked[id] = "privacy";
    } else if (id === "ai_reference" && !links.ai_reference.length) blocked[id] = "missing-artifacts";
    else active.set(id, page);
  }

  const navigation = [], sitemap = [], choices = [];
  for (const [id, page] of active) {
    const url = base + routes[id];
    if (manifest.routes.some((r) => r.canonical === url) ||
        manifest.artifacts.some((a) => a.path === mount + routes[id] + "index.html")) {
      throw new Error("Existing route collision");
    }
    navigation.push({ id, url, title: page.title });
    if (page.status !== "draft") sitemap.push(url);
    if (["privacy_choices", "do_not_sell"].includes(id) && page.status !== "draft") {
      choices.push(link(page.action.url, page.action.label));
    }
    metadata[id] = {
      url, title: page.title, locale: page.locale, version: page.version, owner: page.owner,
      status: page.status, jurisdiction: page.jurisdiction, source: page.source,
      effective: page.effective, reviewed: page.reviewed, requirement: decisions[id],
      disposition: Object.hasOwn(profile.overrides ?? {}, id) ? "owned" : "inherited",
    };
  }
  if (active.has("terms") && active.get("terms").status !== "draft" && profile.termsAliases === true) {
    for (const alias of agreements) {
      if (manifest.routes.some((r) => r.canonical === base + alias) ||
          manifest.artifacts.some((a) => a.path === mount + alias + "index.html")) {
        throw new Error("Existing alias collision");
      }
      redirects[mount + alias] = mount + routes.terms;
    }
  }
  const controls = choices.length ? '<nav aria-label="Privacy choices">' + choices.join(" ") + "</nav>" : "";
  const footer = '<nav aria-label="Policies">' + navigation.map((n) => link(n.url, n.title)).join(" ") + "</nav>";
  for (const [id, page] of active) {
    let body = article(id, page, links[id] ?? []);
    if (id === "legal") {
      body += '<h2 lang="en">Policy index</h2><ul>' + navigation.slice(1).map((n) =>
        "<li>" + link(n.url, n.title) + "</li>").join("") + "</ul>";
    }
    files[mount + routes[id] + "index.html"] =
      document(profile.locale, page, metadata[id].url, body, controls, footer);
  }
  return {
    previewOnly: true, registry, fingerprint, routeProfile: profile.routeProfile, generatedAt: policy.generatedAt,
    files, metadata, redirects, blocked, omitted, navigation, sitemap,
  };
}
