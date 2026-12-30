import { tdmFile } from "./authority.mjs";
import { discovery } from "./discovery.mjs";
import { coverage } from "./coverage.mjs";
import { checkText, requireValue, sha256 } from "./source.mjs";
import { alternateLink, markdownHeaders } from "./negotiate.mjs";

const generator = "holon.publication/v1";
const profile = Object.freeze({
  repository: "egohygiene/hygiene",
  revision: "ae804ceae733d8db58889ccdc7656e9f54308016",
  path: "catalog/agent-ready-web-profile.json",
  sha256: "d7ba6ad2ff02e4d89b13daffc0ad9f26018c966bfd2964bc411c30d90818abc3",
  version: "1.0.0-alpha.5",
  status: "proposed",
});

function bytes(value) {
  return Buffer.byteLength(value, "utf8");
}

function describe(body) {
  return { bytes: bytes(body), sha256: sha256(body) };
}

function address(base) {
  requireValue(typeof base === "string" &&
    /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/.test(base),
    "Expected HTTPS origin and optional directory base path");
  const slash = base.indexOf("/", 8);
  return { origin: base.slice(0, slash), mount: base.slice(slash) };
}

function validatePolicy(policy) {
  const { revision, generatedAt, originRoot, maxBytes } = policy;
  requireValue(typeof revision === "string" && /^[0-9a-f]{40}$/.test(revision) &&
    typeof generatedAt === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(generatedAt) &&
    Number.isFinite(Date.parse(generatedAt)) &&
    new Date(generatedAt).toISOString() === generatedAt.replace("Z", ".000Z") &&
    typeof originRoot === "boolean" && Number.isSafeInteger(maxBytes) && maxBytes > 0,
    "Expected a public revision, UTC build time, origin authority and positive byte budget");
  return { revision, generatedAt, originRoot, maxBytes };
}

function inventory({ base, pages, html }) {
  address(base);
  const byPath = new Map();
  for (const page of pages) {
    const { path, kind } = page;
    requireValue(Object.hasOwn(page, "path") && Object.hasOwn(page, "kind"), "Missing public route fields");
    requireValue(typeof path === "string" && /^(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/.test(path) &&
      !byPath.has(path), "Unsafe or duplicate route");
    requireValue(["markdown", "redirect", "generated", "unsupported"].includes(kind),
      "Only reviewed public routes are allowed");
    if (kind === "markdown") {
      checkText(page.markdown, 65536);
      requireValue(page.markdown.endsWith("\n"), "Expected newline-terminated Markdown");
      requireValue(Object.keys(page).length === 3 && Object.hasOwn(page, "markdown"), "Unexpected page metadata");
    } else {
      requireValue(Object.keys(page).length === (kind === "redirect" ? 3 : 2) &&
        (kind !== "redirect" || Object.hasOwn(page, "target")),
        "Do not attach content to an excluded route");
    }
    byPath.set(path, page);
  }
  const paths = [...byPath.keys()].sort();
  requireValue(paths.length === Object.keys(html).length, "Rendered route coverage mismatch");
  return paths.map((path) => {
    const { kind, markdown, target } = byPath.get(path);
    const canonical = base + path;
    const rendered = html[path];
    requireValue(Object.hasOwn(html, path) && typeof rendered === "string" &&
      /<head[\s>]/i.test(rendered), "Missing rendered route");
    const row = { path, kind, canonical, html: describe(rendered) };
    if (kind === "redirect") {
      requireValue(byPath.get(target)?.kind === "markdown", "Unknown or chained redirect");
      row.redirect = base + target;
    }
    if (kind === "markdown") {
      // The adapter must supply directory-relative routes and resolved links.
      // Inspect canonical tags for drift. Never reconstruct Markdown from HTML.
      const head = rendered.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i)?.[1] ?? "";
      const links = head.replace(/<!--[\s\S]*?-->/g, "").match(/<link\b[^>]*>/gi) ?? [];
      requireValue(!links.some((tag) => /\stype\s*=\s*["']text\/markdown/i.test(tag)),
        "Existing Markdown discovery requires reconciliation");
      const tags = links.filter((tag) => /\srel\s*=\s*["']canonical["']/i.test(tag));
      requireValue(tags.length === 1 &&
        tags[0].match(/\shref\s*=\s*["']([^"']+)["']/i)?.[1] === canonical,
        "Missing or conflicting HTML canonical URL");
      row.source = describe(markdown);
    }
    return row;
  });
}

function prepare(site, policy) {
  const evidence = {
    generator, profile, base: site.base, policy: validatePolicy(policy), routes: inventory(site),
  };
  const extra = discovery(site, policy, evidence.routes, address(site.base));
  if (extra.digest) {
    evidence.discoverySha256 = extra.digest;
    evidence.discovery = extra.outcomes;
    const { controls } = extra;
    if (controls.indexNow) evidence.indexNow = controls.indexNow;
    if (controls.redirects) evidence.redirects = controls.redirects;
    if (controls.tdm) {
      evidence.tdm = controls.tdm;
      if (controls.tdm.delivery === "headers") {
        for (const row of evidence.routes) {
          if (row.kind === "markdown") row.tdm = controls.tdm.headers;
        }
      }
    }
    const { origin } = address(site.base);
    const feedLinks = extra.files.filter(({ id }) => ["W07", "W08", "W09"].includes(id))
      .map(({ path, type }) => "<" + origin + path + '>; rel="alternate"; type="' + type + '"');
    if (feedLinks.length) {
      for (const row of evidence.routes) {
        if (row.kind === "markdown") row.feedLinks = feedLinks;
      }
    }
  }
  const review = { ...evidence, fingerprint: sha256(JSON.stringify(evidence)) };
  return { review, extra };
}

// Keep review inputs and rendered text out of the inspection report.
export function inspect(site, policy) {
  return prepare(site, policy).review;
}

export function publish(site, policy) {
  const { review, extra } = prepare(site, policy);
  requireValue(policy.approvedPublic === review.fingerprint, "Missing or stale public review");
  const { origin, mount } = address(site.base);
  const { revision, generatedAt, maxBytes, originRoot } = review.policy;
  const pages = new Map(site.pages.map((page) => [page.path, page.markdown]));
  const files = {};
  const headers = {};
  const artifacts = [];
  const sections = [];
  function emit(path, body, canonical, type = "text/markdown") {
    requireValue(!Object.hasOwn(files, path), "Duplicate public path");
    files[path] = body;
    headers[path] = type === "text/markdown" ? markdownHeaders(canonical) : {
      "Content-Type": type + "; charset=utf-8",
      "Cache-Control": "public, no-cache",
    };
    artifacts.push({ path, ...describe(body), type });
  }

  for (const { path, type, body } of extra.files) emit(path, body, null, type);

  for (const row of review.routes) {
    if (row.kind !== "markdown") continue;
    const path = mount + row.path;
    const alternate = path + "index.md";
    const body = pages.get(row.path) + "\n[Canonical page](" + row.canonical +
      ")\n\nSource revision " + revision + " · " + generator + " · " + generatedAt + "\n";
    headers[path] = alternateLink(origin + alternate, row.feedLinks, row.pageLinks);
    if (row.stagedHtml) Object.assign(headers[path + "index.html"], headers[path]);
    emit(alternate, body, row.canonical);
    sections.push(body);
  }
  const corpus = sections.join("\n---\n\n");
  const reason = !sections.length ? "no-eligible-pages" : !originRoot ? "no-origin-authority" :
    bytes(corpus) > maxBytes ? "over-budget" : null;
  if (!reason) emit("/llms-full.txt", corpus);
  if (review.tdm) {
    const paths = review.routes.filter((row) => row.kind === "markdown")
      .flatMap((row) => [mount + row.path, mount + row.path + "index.md",
        ...(row.stagedHtml ? [mount + row.path + "index.html"] : [])]);
    if (!reason) paths.push("/llms-full.txt");
    if (review.tdm.delivery === "well-known") {
      emit("/.well-known/tdmrep.json", tdmFile(paths, review.tdm.headers), null, "application/json");
    } else {
      for (const path of paths) Object.assign(headers[path], review.tdm.headers);
    }
  }
  if (headers["/.well-known/api-catalog"]) {
    headers["/.well-known/api-catalog"]["Content-Type"] =
      'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"';
  }
  const aggregate = { mode: reason ? "absent" : "aggregate", reason, bytes: bytes(corpus), maxBytes };
  const alternatives = { eligible: sections.length, rendered: review.routes.length };
  const manifest = {
    schema: "holon.public-artifacts/v1",
    ...review,
    mechanisms: coverage(aggregate, alternatives, extra.outcomes),
    artifacts, headers,
  };
  return { files, manifest };
}

// Optional static-host input. Keep separate from the public files so a host
// without _headers support never publishes the configuration as content.
export function staticHeaders(manifest) {
  return Object.entries(manifest.headers).map(([path, fields]) =>
    [path, ...Object.entries(fields).map(([key, value]) => "  " + key + ": " + value)]
      .join("\n") + "\n").join("\n");
}

export function staticRedirects(manifest) {
  return (manifest.redirects ?? []).map(({ from, to, status }) =>
    from + " " + to + " " + status + "\n").join("");
}

// Recompute from the same inputs, including the approval, on every verification.
export function verify(site, policy, candidate, asOf = undefined) {
  const expected = publish(site, policy);
  if (asOf !== undefined && policy.discovery?.security) {
    const time = Date.parse(asOf);
    requireValue(time >= Date.parse(policy.generatedAt) &&
      time < Date.parse(policy.discovery.security.expires), "Security contact expired or outside review window");
  }
  if (asOf !== undefined && policy.discovery) {
    const { trust, entities, tdm, apiCatalog, cats, aiCrawler } = policy.discovery;
    const inventory = [policy.discovery.ads, policy.discovery.appAds]
      .filter((record) => record?.state === "authorized_sellers");
    const reviews = [trust, entities, tdm, apiCatalog, cats, aiCrawler, ...inventory,
      ...(trust?.facts ?? []).map((f) => f.counterpart)];
    const time = Date.parse(asOf);
    for (const record of reviews.filter(Boolean)) {
      requireValue(time >= Date.parse(policy.generatedAt) && time < Date.parse(record.expires),
        "Publisher review expired or outside review window");
    }
  }
  requireValue(JSON.stringify(candidate.manifest) === JSON.stringify(expected.manifest),
    "Manifest, coverage or header drift");
  requireValue(Object.keys(candidate.files).length === expected.manifest.artifacts.length &&
    Object.entries(expected.files).every(([path, body]) => candidate.files[path] === body),
    "Missing, stale or unexpected public artifact");
}
