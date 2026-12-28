// Hygiene #134 is the implementation backlog. These names track its rows.
// Only the scoped results below describe this build. No deployment is inferred.
const pending = {
  W01: ["robots.txt", "reviewed-crawl-preferences"],
  W02: ["sitemap.xml", "complete-site-route-inventory"],
  W03: ["canonical metadata", "site-wide-canonical-audit"],
  W04: ["JSON-LD", "approved-entities-and-offers"],
  W05: ["social metadata", "approved-social-facts"],
  W06: ["icons", "approved-public-assets"],
  W07: ["RSS", "publication-entries"],
  W08: ["Atom", "publication-entries"],
  W09: ["JSON Feed", "publication-entries"],
  W10: ["humans.txt", "opt-in-credits-and-correction-route"],
  W11: ["llms.txt", "proposal-version-review-and-curation"],
  W14: ["security.txt", "contact-and-expiry"],
  W15: ["trust.txt", "reviewed-relationships"],
  W16: ["entitymap.json", "public-entity-evidence"],
  W17: ["entitymap.html", "public-entity-evidence"],
  W18: ["TDM reservation", "owner-rights-policy"],
  W19: ["IndexNow", "origin-verification-and-change-ledger"],
  W20: ["web app manifest", "site-scope-and-icons"],
  W21: ["API catalog", "reviewed-public-api-inventory"],
  W22: ["ads.txt", "authorized-sellers-or-reviewed-absence"],
  W23: ["app-ads.txt", "app-inventory-or-reviewed-absence"],
  W24: ["cats.txt", "experimental-profile-and-cat-reference"],
  W25: ["ai-crawler.txt", "blocked_missing_contract"],
};

export function coverage(aggregate, pages, generated = {}) {
  const results = Object.entries(pending).map(([id, [name, needs]]) =>
    ({ id, name, ...(generated[id] ?? { status: "deferred", needs }) }));
  results.push({
    id: "W12", name: "llms-full.txt",
    status: aggregate.reason ? "absent" : "generated", evidence: aggregate,
  }, {
    id: "W13", name: "Markdown alternates",
    status: pages.eligible ? "generated" : "absent", evidence: pages,
  });
  return results.sort((a, b) => a.id === b.id ? 0 : a.id < b.id ? -1 : 1);
}
