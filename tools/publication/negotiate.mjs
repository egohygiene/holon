// Both representations are UTF-8. Never turn quoted parameter text into a range.
function* ranges(header) {
  let quoted = false;
  let start = 0;
  for (let i = 0; i < header.length; i++) {
    const ch = header[i];
    if (quoted && ch === "\\") {
      i++;
    } else if (ch === '"') {
      quoted = !quoted;
    } else if (!quoted && ch === ",") {
      yield header.slice(start, i);
      start = i + 1;
    }
  }
  if (!quoted) yield header.slice(start);
}

function parseRange(range) {
  const [media, ...params] = range.toLowerCase().split(";").map((part) => part.trim());
  if (!["*/*", "text/*", "text/html", "text/markdown"].includes(media)) return null;

  let quality;
  let charset = false;
  for (const param of params) {
    if (!charset && /^charset=(?:utf-8|"utf-8")$/.test(param)) {
      charset = true;
    } else if (quality === undefined && /^q=(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(param)) {
      quality = Number(param.slice(2));
    } else {
      return null;
    }
  }
  // A more specific range sets the quality, including an explicit rejection.
  const rank = media === "*/*" ? 0 : media === "text/*" ? 2 : 4;
  return { media, quality: quality ?? 1, rank: rank + Number(charset) };
}

function mergeVary(vary) {
  const fields = new Map();
  for (const name of [...(vary ?? "").split(","), "Accept"]) {
    const field = name.trim();
    if (!field) continue;
    if (field === "*" || !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(field)) return "*";
    const key = field.toLowerCase();
    if (!fields.has(key)) fields.set(key, field);
  }
  return [...fields.values()].join(", ");
}

/**
 * For authorized GET/HEAD requests on a public HTML route. Set available
 * to false for routes without a reviewed Markdown variant.
 * Apply the returned Vary even on 406. Use a distinct validator per body.
 */
export function negotiate(accept, vary = "", available = true) {
  const candidates = [
    { type: "text/html", rank: -1, quality: 0 },
    { type: "text/markdown", rank: -1, quality: 0 },
  ];
  for (const range of ranges(accept ?? "*/*")) {
    const match = parseRange(range);
    if (!match) continue;
    for (const item of candidates) {
      // A wildcard accepts HTML but cannot opt into a source representation.
      const wildcard = item.type === "text/html" && match.media.endsWith("/*");
      if (!wildcard && match.media !== item.type) continue;
      if (
        match.rank > item.rank ||
        (match.rank === item.rank && match.quality > item.quality)
      ) {
        item.rank = match.rank;
        item.quality = match.quality;
      }
    }
  }
  const [html, markdown] = candidates;
  const best = available && markdown.quality > html.quality ? markdown : html;
  return {
    status: best.quality ? 200 : 406,
    type: best.quality ? best.type : null,
    vary: mergeVary(vary),
  };
}

export function alternateLink(url, feeds = [], pageLinks = []) {
  const markdown = "<" + url + '>; rel="alternate"; type="text/markdown"';
  return { Link: [markdown, ...feeds, ...pageLinks].join(", ") };
}

export function markdownHeaders(canonical) {
  return {
    "Content-Type": "text/markdown; charset=utf-8",
    "Cache-Control": "public, no-cache",
    "X-Robots-Tag": "noindex",
    ...(canonical ? { Link: "<" + canonical + '>; rel="canonical"' } : {}),
  };
}

// The caller authenticates, resolves the route and checks freshness first.
// Use the same headers for HEAD and omit its body at the transport boundary.
export function select(row, accept, vary) {
  if (row.kind === "redirect") {
    // Preserve the consumer's existing redirect status, location and caching.
    throw new Error("Resolve redirects before representation selection");
  }
  const { type, status, vary: fields } = negotiate(accept, vary, row.kind === "markdown");
  if (!type) return { status, headers: { Vary: fields, "Cache-Control": "no-store" } };
  const location = row.canonical + "index.md";
  const markdown = type === "text/markdown";
  return {
    status,
    location: markdown ? location : row.canonical,
    headers: {
      Vary: fields,
      ...(row.kind === "markdown" ? row.tdm : {}),
      ...(markdown ? { ...markdownHeaders(row.canonical), "Content-Location": location } : {
        ...(row.kind === "markdown" ? alternateLink(location, row.feedLinks, row.pageLinks) : {}),
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, no-cache",
      }),
    },
  };
}
