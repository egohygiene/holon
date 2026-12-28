import { fixturePng } from "../../tests/fixtures/publication/marker.mjs";
import { inspect, publish, verify } from "../../tools/publication/publish.mjs";
import { requireValue, sha256 } from "../../tools/publication/source.mjs";

export const profiles = ["react-vite", "astro", "sveltekit"];

function exact(value, keys) {
  requireValue(value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every((k) => Object.hasOwn(value, k)),
  "Unexpected framework input");
}

// Only typed, public, synthetic source is used in this pilot. Do not accept
// executable markup or project arbitrary object fields into a client module.
export function siteInput(input, tokens) {
  exact(input, ["schema", "base", "target", "locale", "identity", "surfaces", "pages", "budget", "publication"]);
  const { schema, base, locale, identity, surfaces, pages, budget, target } = input;
  requireValue(schema === "holon.framework-site/v1" && locale === "en" &&
    typeof base === "string" && /^https:\/\/[a-z0-9-]+\.test\/(?:[a-z0-9-]+\/)*$/.test(base),
  "Expected a reserved HTTPS fixture base");
  requireValue(target === "static", "Service targets require separate runtime qualification");
  exact(input.publication, ["revision", "generatedAt", "originRoot", "maxBytes", "discovery"]);
  requireValue(input.publication.originRoot === false, "Fixture has no origin authority");
  exact(input.publication.discovery, ["schema", "sitemap", "index", "updates", "app", "pageMetadata"]);
  exact(identity, ["source", "sha256"]);
  requireValue(identity.source === "site-react-vite@1.0.1" && sha256(tokens) === identity.sha256,
    "Identity input drift");
  exact(budget, ["maxPageBytes", "maxStylesheetBytes", "clientScripts"]);
  requireValue(budget.clientScripts === false &&
    [budget.maxPageBytes, budget.maxStylesheetBytes].every((v) => Number.isSafeInteger(v) && v > 0),
  "Expected script-free static budget");
  exact(surfaces, ["legal", "trust", "help"]);
  const links = ["legal", "trust", "help"].map((id) => {
    const url = surfaces[id];
    requireValue(typeof url === "string" && /^https:\/\/[a-z0-9-]+\.test\/(?:[a-z0-9-]+\/)+$/.test(url),
      "Expected a reviewed external policy link");
    return { url, label: id[0].toUpperCase() + id.slice(1) };
  });
  requireValue(Array.isArray(pages) && pages.length === 2, "Expected home and guide");
  const slash = base.indexOf("/", 8);
  const mount = base.slice(slash);
  const routes = pages.map((page, i) => {
    exact(page, ["path", "title", "summary"]);
    requireValue(page.path === ["", "guide/"][i] &&
      [page.title, page.summary].every((s) => typeof s === "string" && /^[A-Za-z0-9][A-Za-z0-9 .,!?-]{0,159}$/.test(s)),
    "Expected plain public route content");
    return { ...page, canonical: base + page.path, href: mount + page.path };
  });
  const css = tokens + "\n" + [
    "body{background:var(--identity-color-canvas);color:var(--identity-color-ink);max-width:65ch;",
    "margin:auto;padding:1rem;font:1.125rem/1.6 var(--identity-font-body);overflow-wrap:anywhere}",
    "a{color:var(--identity-color-accent);display:inline-block;padding:.5rem}",
    "a:focus-visible{outline:3px solid currentColor;outline-offset:2px}",
  ].join("") + "\n";
  requireValue(Buffer.byteLength(css) <= budget.maxStylesheetBytes, "Stylesheet exceeds budget");
  return {
    origin: base.slice(0, slash), mount, routes, links,
    assets: {
      "tokens.css": css,
      "marker.png": fixturePng(),
    },
  };
}

// Inspect the compiled routes. The HTML guard is specific to the generated
// templates. Source equivalence still comes from the shared typed inputs.
export function inspectBuild(input, tokens, tree) {
  const { routes, mount, links, assets } = siteInput(input, tokens);
  for (const [path, content] of Object.entries(assets)) {
    requireValue(Object.hasOwn(tree, path) && sha256(tree[path]) === sha256(content), "Static Identity asset drift");
  }
  const html = {};
  const pages = [];
  const htmlFiles = Object.keys(tree).filter((path) => /\.html?$/i.test(path));
  requireValue(htmlFiles.length === routes.length, "Unexpected HTML inventory");
  for (const page of routes) {
    const source = tree[page.path + "index.html"];
    requireValue(typeof source === "string" && Buffer.byteLength(source) <= input.budget.maxPageBytes,
      "Missing page or page exceeds budget");
    const rendered = source.replace(/<!--[\s\S]*?-->/g, "");
    requireValue(/<html\b[^>]*\blang="en"/i.test(rendered) &&
      /<main\b[^>]*\bid="content"/i.test(rendered) && /<footer\b/i.test(rendered) &&
      rendered.includes('href="#content"') && rendered.includes("<title>" + page.title + "</title>") &&
      rendered.includes("<h1>" + page.title + "</h1>") && rendered.includes("<p>" + page.summary + "</p>") &&
      rendered.includes('content="' + page.summary + '"') && !/<script\b/i.test(rendered),
    "Missing accessible static content or unexpected client script");
    for (const href of [...routes.map((r) => r.href), ...links.map((l) => l.url),
      mount + "tokens.css"]) {
      requireValue(rendered.includes('href="' + href + '"'), "Missing mounted link or asset");
    }
    html[page.path] = source;
    pages.push({ path: page.path, kind: "markdown", markdown: "# " + page.title + "\n\n" + page.summary + "\n" });
  }
  const site = { base: input.base, pages, html, readAsset(path) {
    requireValue(path === "marker.png", "Only the reviewed fixture PNG can be linked");
    return tree[path];
  } };
  return { site, review: inspect(site, input.publication) };
}

// Authority remains external. Never persist or infer the review digest here.
export function stageBuild(input, tokens, tree, approvedPublic) {
  const { site } = inspectBuild(input, tokens, tree);
  const policy = { ...input.publication, approvedPublic };
  const candidate = publish(site, policy);
  verify(site, policy, candidate);
  const { mechanisms, artifacts, headers } = candidate.manifest;
  requireValue(mechanisms.length === 25 &&
    mechanisms.every(({ id }, i) => id === "W" + String(i + 1).padStart(2, "0")), "Incomplete publication inventory");
  // Compare the inserted head fragment independently of each compiler's
  // original markup. Removing that fragment must recover the exact source.
  const projections = artifacts.map((entry) => {
    if (entry.type !== "text/html") return entry;
    const row = candidate.manifest.routes.find((r) =>
      r.canonical.slice(r.canonical.indexOf("/", 8)) + "index.html" === entry.path);
    requireValue(row && entry.bytes <= input.budget.maxPageBytes, "Unexpected HTML or overlay exceeds budget");
    const before = site.html[row.path];
    const end = before.search(/<\/head\s*>/i);
    const after = candidate.files[entry.path];
    const head = after.slice(end, after.length - (before.length - end));
    requireValue(head && before.slice(0, end) + head + before.slice(end) === after &&
      head.includes('rel="manifest"') && head.includes('rel="icon"') && head.includes('property="og:url"') &&
      head.includes('type="application/ld+json"'), "Missing or inconsistent metadata overlay");
    return { path: entry.path, head: sha256(head) };
  });
  return {
    schema: "holon.framework-artifact/v1", candidate,
    parity: sha256(JSON.stringify({ mechanisms, projections, headers })),
  };
}
