import { apiCatalog, reservation, trustText } from "./authority.mjs";
import { entityMap } from "./entities.mjs";
import { blocked, catsText } from "./experiments.mjs";
import { fields, metadata } from "./facts.mjs";
import { indexNow } from "./indexnow.mjs";
import { pageHead } from "./page-head.mjs";
import { feeds } from "./feeds.mjs";
import { humans } from "./humans.mjs";
import { sellerText } from "./sellers.mjs";
import { requireValue, sha256 } from "./source.mjs";

const optional = ["sitemap", "crawl", "index", "updates", "humans", "security", "ads", "appAds",
  "trust", "entities", "tdm", "indexNow", "apiCatalog", "app", "pageMetadata", "cats", "aiCrawler"];

function sitemap(routes) {
  requireValue(routes.length && routes.length <= 50000 &&
    routes.every((url) => url.length < 2048), "Invalid sitemap size or URL");
  // All components were constrained to HTTPS and kebab-case directories.
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...routes.map((url) => "  <url><loc>" + url + "</loc></url>"),
    "</urlset>", "",
  ].join("\n");
  requireValue(Buffer.byteLength(body) <= 52428800, "Sitemap requires partitioning");
  return body;
}

function indexText(index, pages, base) {
  fields(index, ["version", "hub", "pages"]);
  const { title, summary } = metadata(pages, index.hub);
  requireValue(index.version === "2" && Array.isArray(index.pages) && index.pages.length > 0 &&
    new Set(index.pages).size === index.pages.length, "Expected a curated llms.txt v2 selection");
  const links = index.pages.map((path) => {
    const page = metadata(pages, path);
    return "- [" + page.title + "](" + base + path + "index.md): " + page.summary;
  });
  return ["# " + title, "", "> " + summary, "", "## Documentation", "", ...links, ""].join("\n");
}

function feedSet(updates, pages, base, generatedAt) {
  fields(updates, ["hub", "entries"]);
  const { title, summary } = metadata(pages, updates.hub);
  requireValue(Array.isArray(updates.entries), "Missing feed entries");
  const entries = updates.entries.map((record) => {
    fields(record, ["path", "updated", "author"]);
    requireValue(record.updated <= generatedAt, "Future feed entry");
    return { ...record, ...metadata(pages, record.path) };
  });
  return feeds({ base, title, description: summary, entries });
}

function robots(crawl, origin, mount, withMap) {
  requireValue(Array.isArray(crawl) && crawl.length > 0 && crawl.length <= 100,
    "Expected reviewed crawler groups");
  const seen = new Set();
  const groups = crawl.map((rule) => {
    fields(rule, ["agent", "access"]);
    requireValue(typeof rule.agent === "string" && /^(?:\*|[a-zA-Z_-]{1,100})$/.test(rule.agent) &&
      !seen.has(rule.agent.toLowerCase()) && ["allow", "disallow"].includes(rule.access),
      "Invalid or duplicate crawler group");
    seen.add(rule.agent.toLowerCase());
    const directive = rule.access === "allow" ? "Allow" : "Disallow";
    return "User-agent: " + rule.agent + "\n" + directive + ": " + mount;
  });
  if (withMap) groups.push("Sitemap: " + origin + mount + "sitemap.xml");
  return groups.join("\n\n") + "\n";
}

function security(record, generatedAt, origin) {
  fields(record, ["contact", "expires"]);
  const { contact, expires } = record;
  requireValue(typeof contact === "string" &&
    /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/?$/.test(contact),
    "Expected a public HTTPS reporting route");
  const ttl = Date.parse(expires) - Date.parse(generatedAt);
  requireValue(typeof expires === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(expires) &&
    ttl > 0 && ttl < 365 * 86400000 && new Date(expires).toISOString() === expires.replace("Z", ".000Z"),
    "Expected a current security expiry within one year");
  return "Contact: " + contact + "\nExpires: " + expires + "\nCanonical: " +
    origin + "/.well-known/security.txt\n";
}

// Absence and the reserved sentinel never imply a seller relationship.
function noSellers(value) {
  fields(value, ["state", "review"]);
  requireValue(["not_applicable", "no_authorized_sellers"].includes(value.state) &&
    typeof value.review === "string" && /^[a-f0-9]{64}$/.test(value.review), "Invalid advertising review");
  return value.state === "no_authorized_sellers";
}

export function discovery(site, policy, routes, { origin, mount }) {
  const options = policy.discovery;
  const files = [];
  const outcomes = {};
  if (options === undefined) return { files, outcomes };
  fields(options, ["schema"], optional);
  requireValue(options.schema === "holon.discovery/v1", "Unknown discovery schema");
  const pages = new Map(site.pages.map((page) => [page.path, page]));
  const selected = routes.filter((row) => row.kind === "markdown");
  function add(id, path, type, body, scope = "site") {
    requireValue(scope !== "origin" || policy.originRoot, "Origin authority required for " + id);
    files.push({ id, path: (scope === "site" ? mount : "/") + path, type, body });
    outcomes[id] = { status: "generated", evidence: { path: files.at(-1).path } };
  }

  if (Object.hasOwn(options, "sitemap")) {
    requireValue(options.sitemap === true, "Omit sitemap to disable it");
    add("W02", "sitemap.xml", "application/xml", sitemap(selected.map((row) => row.canonical)));
    outcomes.W02.evidence.routes = selected.length;
  }
  if (Object.hasOwn(options, "crawl")) {
    add("W01", "robots.txt", "text/plain", robots(options.crawl, origin, mount, options.sitemap), "origin");
  }
  if (Object.hasOwn(options, "index")) {
    add("W11", "llms.txt", "text/markdown", indexText(options.index, pages, site.base));
    outcomes.W11.evidence.proposal = "2";
  }
  if (Object.hasOwn(options, "updates")) {
    const feed = feedSet(options.updates, pages, site.base, policy.generatedAt);
    for (const [id, path] of [["W07", "feed.xml"], ["W08", "atom.xml"], ["W09", "feed.json"]]) {
      add(id, path, feed.types[path], feed.files[path]);
    }
  }
  if (Object.hasOwn(options, "humans")) {
    add("W10", "humans.txt", "text/plain", humans(options.humans, policy.generatedAt), "origin");
  }
  if (Object.hasOwn(options, "security")) {
    add("W14", ".well-known/security.txt", "text/plain",
      security(options.security, policy.generatedAt, origin), "origin");
    outcomes.W14.evidence.expires = options.security.expires;
  }
  for (const [name, id, path] of [["ads", "W22", "ads.txt"], ["appAds", "W23", "app-ads.txt"]]) {
    if (!Object.hasOwn(options, name)) continue;
    const record = options[name];
    if (record?.state === "authorized_sellers") {
      const body = sellerText(record, { origin, generatedAt: policy.generatedAt, app: id === "W23" });
      add(id, path, "text/plain", body, "origin");
      Object.assign(outcomes[id].evidence, { sellers: record.sellers.length, expires: record.expires });
    } else if (noSellers(record)) {
      add(id, path, "text/plain", "placeholder.example.com, placeholder, DIRECT, placeholder\n", "origin");
    } else {
      outcomes[id] = { status: "not_applicable", evidence: { reviewed: true } };
    }
  }
  const context = { pages, selected, site, base: site.base, generatedAt: policy.generatedAt, origin, mount };
  const controls = {};
  if (Object.hasOwn(options, "cats")) {
    if (options.cats?.state === "blocked_missing_facts") {
      outcomes.W24 = blocked(options.cats, "W24", policy.generatedAt);
    } else {
      add("W24", ".well-known/cats.txt", "text/markdown", catsText(options.cats, context), "origin");
      Object.assign(outcomes.W24.evidence, {
        maturity: "experimental", draft: options.cats.draft, expires: options.cats.expires,
      });
    }
  }
  if (Object.hasOwn(options, "aiCrawler")) {
    outcomes.W25 = blocked(options.aiCrawler, "W25", policy.generatedAt);
  }
  if (Object.hasOwn(options, "trust")) {
    const text = trustText(options.trust, context);
    add("W15", ".well-known/trust.txt", "text/plain", text, "origin");
    controls.redirects = [{ from: "/trust.txt", to: "/.well-known/trust.txt", status: 301 }];
  }
  if (Object.hasOwn(options, "entities")) {
    const result = entityMap(options.entities, context);
    add("W16", "entitymap.json", "application/json", result.json, "origin");
    add("W17", "entitymap.html", "text/html", result.html, "origin");
    const robotsFile = files.find((file) => file.id === "W01");
    if (robotsFile) robotsFile.body += "\nEntityMap: " + origin + "/entitymap.json\n";
  }
  if (Object.hasOwn(options, "tdm")) {
    const { delivery } = options.tdm;
    requireValue(delivery !== "well-known" || policy.originRoot, "Origin authority required for W18");
    controls.tdm = { delivery, headers: reservation(options.tdm, context) };
    outcomes.W18 = { status: "generated", evidence: { delivery } };
  }
  if (Object.hasOwn(options, "app") || Object.hasOwn(options, "pageMetadata")) {
    const overlay = pageHead(options, context);
    for (const file of overlay.files) files.push(file);
    Object.assign(outcomes, overlay.outcomes);
  }
  if (Object.hasOwn(options, "indexNow")) {
    const { path, body, plan } = indexNow(options.indexNow, { base: site.base, routes });
    add("W19", path.slice(1), "text/plain", body, "origin");
    controls.indexNow = plan;
    outcomes.W19.status = "dry-run";
  }
  if (Object.hasOwn(options, "apiCatalog")) {
    add("W21", ".well-known/api-catalog", "application/linkset+json",
      apiCatalog(options.apiCatalog, context), "origin");
  }
  return {
    files, outcomes, controls,
    digest: sha256(JSON.stringify({
      options,
      contents: files.map(({ path, type, body }) => [path, type, sha256(body)]),
    })),
  };
}
