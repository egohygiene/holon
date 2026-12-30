import { fields, html, linkedData, metadata } from "./facts.mjs";
import { iconPath, pngInfo, webManifest } from "./manifest.mjs";
import { requireValue, sha256 } from "./source.mjs";

function readPng(site, path) {
  iconPath(path);
  requireValue(typeof site.readAsset === "function", "Missing public asset reader");
  return site.readAsset(path);
}

function appAssets(app, { site, selected, base }) {
  fields(app, ["name", "start", "icons"]);
  requireValue(Array.isArray(app.icons) && app.icons.length > 0 && app.icons.length <= 8,
    "Expected public site icons");
  const icons = app.icons.map((icon) => {
    fields(icon, ["path"]);
    return { path: icon.path, data: readPng(site, icon.path) };
  });
  return webManifest({ ...app, icons }, { base, routes: selected });
}

function preview(social, { site, mount }) {
  fields(social, ["image", "alt"]);
  const { image, alt } = social;
  requireValue(typeof alt === "string" && alt.trim() === alt && alt.length && alt.length <= 420 &&
    !/[\p{Cc}\p{Cf}<>]/u.test(alt), "Expected public alternative text");
  const data = readPng(site, image);
  return {
    path: mount + image, type: "image/png", bytes: data.length, sha256: sha256(data), ...pngInfo(data),
  };
}

// This projection is deliberately limited to the reviewed static templates.
// Require plain source text in the page body before adding descriptive claims.
function visible(source, { title, summary }) {
  const body = source.replace(/<!--[\s\S]*?-->/g, "")
    .match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1] ?? "";
  const text = body.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<[^>]*>/g, " ").replace(/&(?:quot|#34);/g, '"').replace(/&(?:apos|#39|#x27);/gi, "'")
    .replaceAll("&amp;", "&").replace(/\s+/g, " ");
  requireValue([title, summary].every((s) => text.includes(s.replace(/\s+/g, " "))),
    "Page text and reviewed discovery source disagree");
}

function tags({ title, summary }, canonical, asset, alt) {
  const values = {
    "og:type": "website", "og:title": title, "og:description": summary,
    "og:url": canonical, "og:image": asset.url, "og:image:type": asset.type,
    "og:image:width": String(asset.width), "og:image:height": String(asset.height),
    "og:image:alt": alt,
  };
  return Object.entries(values).map(([name, value]) =>
    '<meta property="' + name + '" content="' + html(value) + '">');
}

function headBoundary(source) {
  const open = [...source.matchAll(/<head\b[^>]*>/gi)];
  const close = [...source.matchAll(/<\/head\s*>/gi)];
  requireValue(open.length === 1 && close.length === 1 && open[0].index < close[0].index &&
    !/<body\b/i.test(source.slice(0, close[0].index)), "Ambiguous HTML head");
  return close[0].index;
}

// Render an overlay. The original build, canonical links and body stay intact.
export function pageHead(options, context) {
  const { site, pages, selected, origin, mount } = context;
  requireValue(selected.length, "Missing public documentation for page metadata");
  const count = selected.length;
  const outcomes = { W03: { status: "verified", evidence: { pages: count, scope: "documentation" } } };
  const common = [];
  const links = [];
  const files = [];
  const config = options.pageMetadata;
  let image;
  if (Object.hasOwn(options, "pageMetadata")) {
    fields(config, [], ["structured", "social"]);
    requireValue(Object.keys(config).length &&
      (!Object.hasOwn(config, "structured") || config.structured === true), "Empty or disabled metadata");
    if (config.structured) {
      outcomes.W04 = { status: "generated", evidence: { pages: count, type: "WebPage" } };
    }
    if (Object.hasOwn(config, "social")) {
      image = preview(config.social, context);
      outcomes.W05 = { status: "generated", evidence: { pages: count, image } };
    }
  }
  if (Object.hasOwn(options, "app")) {
    const result = appAssets(options.app, context);
    const path = mount + "site.webmanifest";
    files.push({ path, type: "application/manifest+json", body: result.body });
    outcomes.W06 = { status: "verified", evidence: { assets: result.assets } };
    outcomes.W20 = { status: "generated", evidence: { path } };
    common.push('<link rel="manifest" type="application/manifest+json" href="' + path + '">');
    for (const icon of JSON.parse(result.body).icons) {
      common.push('<link rel="icon" type="image/png" href="' + icon.src + '" sizes="' + icon.sizes + '">');
    }
    links.push(...result.links);
  }
  if (options.entities) {
    common.push('<link rel="entitymap" type="application/json" href="' + origin + '/entitymap.json">');
    links.push("<" + origin + '/entitymap.json>; rel="entitymap"; type="application/json"');
  }
  for (const row of selected) {
    const source = site.html[row.path];
    const end = headBoundary(source);
    const additions = [...common];
    requireValue(!/<base\b/i.test(source) &&
      !(options.app && /<link\b[^>]*\brel\s*=\s*[^>]*\b(?:manifest|icon)\b/i.test(source)) &&
      !(options.entities && /<link\b[^>]*\bentitymap\b/i.test(source)) &&
      !(image && /<meta\b[^>]*(?:og:|twitter:)/i.test(source)) &&
      !(config?.structured && /<script\b[^>]*application\/ld\+json/i.test(source)),
      "Existing page metadata requires reconciliation");
    if (config) {
      const fact = metadata(pages, row.path);
      visible(source, fact);
      if (config.structured) {
        additions.push(linkedData({
          "@context": "https://schema.org", "@type": "WebPage", url: row.canonical,
          name: fact.title, description: fact.summary,
        }));
      }
      if (image) {
        additions.push(...tags(fact, row.canonical, { ...image, url: origin + image.path }, config.social.alt));
      }
    }
    const body = source.slice(0, end) + additions.join("\n") + "\n" + source.slice(end);
    files.push({ path: mount + row.path + "index.html", body, type: "text/html" });
    row.stagedHtml = { sha256: sha256(body), bytes: Buffer.byteLength(body) };
    if (links.length) row.pageLinks = links;
  }
  return { files, outcomes };
}
