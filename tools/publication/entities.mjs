// Guide profile of the EntityMap v1.0 specification. See docs/publisher-controls.md.
import { fields, html, linkedData, metadata, reviewed } from "./facts.mjs";
import { requireValue } from "./source.mjs";

function companion(map, origin) {
  const json = origin + "/entitymap.json";
  const canonical = origin + "/entitymap.html";
  const brand = html(map.publisher.name);
  const sections = map.entities.map((entity) => {
    const [chunk] = entity.hasChunks;
    const data = linkedData({
      "@context": "https://schema.org", "@type": "TechArticle", "@id": chunk.sourceUrl + "#guide",
      url: chunk.sourceUrl, headline: entity.name, description: entity.description,
      publisher: { "@type": "Organization", ...map.publisher },
    });
    const references = (entity.relations ?? []).map((r) =>
      '<li>Requires <a href="#' + r.targetId + '">' + html(r.targetName) + "</a></li>");
    return '<section id="' + entity.entityId + '"><h2>' + html(entity.name) + "</h2>" +
      '<blockquote data-publisher="' + brand + '"><p>' + html(chunk.text) + "</p>" +
      '<cite><a href="' + chunk.sourceUrl + '">' + html(chunk.pageTitle) +
      "</a> — published by " + brand + "</cite></blockquote>" +
      (references.length ? "<ul>" + references.join("") + "</ul>" : "") + data + "</section>";
  });
  return '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<link rel="canonical" href="' + canonical + '">' +
    '<link rel="alternate" type="application/json" href="' + json + '">' +
    "<title>Guides · " + brand + "</title></head><body><main><h1>Guides</h1>" +
    '<p><a href="' + map.publisher.url + '">' + brand + '</a> · <a href="' + json +
    '">EntityMap JSON</a></p>' + sections.join("\n") + "</main></body></html>\n";
}

export function entityMap(config, { pages, base, generatedAt, origin }) {
  fields(config, ["publisher", "guides", "approval", "expires"]);
  reviewed(config, generatedAt);
  const { publisher, guides } = config;
  requireValue(typeof publisher === "string" && publisher.trim() === publisher &&
    publisher.length > 0 && publisher.length <= 120 && !/[\p{Cc}<>@]|:\/\/|\.[a-z]{2,}$/iu.test(publisher),
    "Expected an approved publisher name");
  requireValue(Array.isArray(guides) && guides.length > 0 && guides.length <= 200,
    "Expected 1–200 reviewed guides");
  const index = new Map();
  const seen = new Set();
  for (const guide of guides) {
    fields(guide, ["id", "path"], ["requires"]);
    const { id, path } = guide;
    requireValue(typeof id === "string" && /^[a-z][a-z0-9-]{0,63}$/.test(id) &&
      !index.has(id) && !seen.has(path), "Expected distinct stable guide IDs and paths");
    const { title, summary } = metadata(pages, path);
    requireValue(summary.length <= 600 && /[.?!]$/.test(summary) &&
      summary.split(/[.?!]+\s+/).length <= 3, "Use a short complete public guide summary");
    const chunk = {
      chunkId: "summary-" + id, text: summary, sourceUrl: base + path,
      pageTitle: title, publisher,
    };
    index.set(id, {
      entityId: id, "@type": "Guide", name: title, description: summary, hasChunks: [chunk],
    });
    seen.add(path);
  }
  for (const guide of guides) {
    if (!Object.hasOwn(guide, "requires")) continue;
    const targets = guide.requires;
    requireValue(Array.isArray(targets) && targets.length > 0 && new Set(targets).size === targets.length &&
      targets.every((id) => id !== guide.id && index.has(id)), "Invalid guide relationship");
    index.get(guide.id).relations = targets.map((id) => ({
      predicate: "REQUIRES", targetId: id, targetName: index.get(id).name,
    }));
  }
  const map = {
    version: "1.0", schema: "https://entitymap.org/spec/v1.0",
    publisher: { name: publisher, url: base }, generated: generatedAt, entities: [...index.values()],
  };
  return { json: JSON.stringify(map, null, 2) + "\n", html: companion(map, origin) };
}
