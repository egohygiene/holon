import { createHash } from "node:crypto";

export function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function requireValue(ok, message) {
  if (!ok) throw new Error(message);
}

function fields(record, names) {
  const expected = names.split(" ");
  requireValue(record && typeof record === "object" && !Array.isArray(record) &&
    Object.keys(record).length === expected.length &&
    expected.every((name) => Object.hasOwn(record, name)), "Unexpected source fields");
}

export function checkText(text, limit = 500) {
  requireValue(typeof text === "string" && text.trim() && text.length <= limit &&
    !/[\u0000-\u0008\u000b-\u001f\u007f<>]|\{\{|\{%|^ *(?:---|\+\+\+|:::|!!!|[?]{3}|~~~|@@|\[\/\/\]:|\[comment\]:)/m.test(text),
    "Expected reviewed plain Markdown without hidden markup");
}

// Supported inline links are deliberately narrow. Do not guess how the renderer
// would handle reference definitions, includes, escaped links or nested markup.
function resolveLinks(text, root, targets) {
  requireValue(!/(?:^|\n) *\x60{3}|\x60[^\x60\n]*\[[^\x60\n]*\x60/.test(text),
    "Links inside code and fenced blocks need a dedicated adapter");
  const link = /(!?)\[([^\[\]\n]+)\]\(([^()\s]+)\)/g;
  const rest = text.replace(link, "");
  requireValue(!/[\[\]\\]|!\s*INCLUDE|--8<--/i.test(rest), "Unsupported link or directive");
  return text.replace(link, (whole, image, label, url) => {
    if (/^https:\/\/[a-z0-9.-]+\/[^\s\\<>"']*$/i.test(url)) return whole;
    const match = /^([a-z0-9-]+)\.md(#[a-z0-9_-]+)?$/.exec(url);
    requireValue(!image && match && targets.has(match[1]), "Unresolved link or relative asset");
    const route = match[1] === "index" ? "" : match[1] + "/";
    return "[" + label + "](" + root + route + "index.md" + (match[2] ?? "") + ")";
  });
}

// Only the authored documentation surface is projected. The generated hub has
// the same title, introduction, page order and summaries as site_docs.py.
export function zensicalPages(documentation, base, readGenerated) {
  fields(documentation, "title introduction pages");
  const { title, introduction, pages } = documentation;
  checkText(title);
  requireValue(!title.includes("\n"), "Expected single-line title");
  checkText(introduction, 12000);
  requireValue(Array.isArray(pages) && pages.length > 0 && pages.length <= 30, "Expected 1–30 pages");
  const targets = new Set(["index"]);
  for (const page of pages) {
    fields(page, "slug title summary body");
    const { slug } = page;
    requireValue(typeof slug === "string" && slug.length <= 80 &&
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && !targets.has(slug), "Invalid or duplicate slug");
    targets.add(slug);
    checkText(page.title);
    checkText(page.summary);
    checkText(page.body, 12000);
    requireValue(!page.summary.includes("\n"), "Expected single-line summary");
    requireValue(!/[\[\]\n\\]/.test(page.title), "Unsupported navigation title");
  }
  const links = pages.map((p) => "- [" + p.title + "](" + p.slug + ".md) — " + p.summary);
  const hub = { slug: "index", title, summary: introduction, body: links.join("\n") };
  return [hub, ...pages].map((page) => {
    const text = "# " + page.title + "\n\n" + page.summary + "\n\n" + page.body.trimEnd() + "\n";
    if (readGenerated) {
      requireValue(readGenerated(page.slug).replaceAll("\r\n", "\n") === text,
        "Zensical source and projection disagree");
    }
    return {
      path: page === hub ? "docs/" : "docs/" + page.slug + "/",
      kind: "markdown",
      markdown: resolveLinks(text, base + "docs/", targets),
    };
  });
}

// Read only the selected fields after checking the exact native build receipt.
// Never walk a repository, execution context or client state for publishable data.
export function siteSuite({ content, settings, profile, receipt, html, readGenerated }) {
  const source = JSON.parse(content);
  const base = JSON.parse(settings).canonical_url;
  const build = JSON.parse(receipt);
  requireValue(source.schema === "holon.site-suite-content/v1" &&
    JSON.parse(profile).schema === "holon.materialized-site-suite/v1" &&
    build.schema === "holon.site-suite-artifact/v1" && build.routes?.documentation === "/docs/" &&
    build.content_sha256 === sha256(content) && build.profile_sha256 === sha256(profile),
    "Missing or stale site-suite receipt");
  return { base, pages: zensicalPages(source.documentation, base, readGenerated), html };
}
