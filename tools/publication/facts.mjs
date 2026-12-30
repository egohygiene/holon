import { requireValue } from "./source.mjs";

export function fields(value, required, allowed = []) {
  const names = [...required, ...allowed];
  requireValue(value && typeof value === "object" && !Array.isArray(value) &&
    required.every((name) => Object.hasOwn(value, name)) &&
    Object.keys(value).every((name) => names.includes(name)), "Unexpected discovery fields");
}

// Restrict v1 to prose already visible at the start of the reviewed source.
// No alternative descriptions, publication dates inferred from Git, or page scraping.
export function metadata(pages, path) {
  const page = pages.get(path);
  requireValue(page?.kind === "markdown", "Expected an eligible public documentation path");
  const [heading, summary] = page.markdown.slice(0, -1).split("\n\n", 2);
  requireValue(/^# [^#\n]/.test(heading) && summary &&
    !/[\p{Cc}<>\[\]\\*_\x60]/u.test(heading + summary) && !summary.startsWith("#"),
    "Expected plain title and summary for discovery");
  return { title: heading.slice(2), summary };
}

export function publicUrl(url) {
  return typeof url === "string" && url.length <= 2048 &&
    /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\/(?:[a-zA-Z0-9_-][a-zA-Z0-9._-]*\/)*[a-zA-Z0-9_-][a-zA-Z0-9._-]*\/?$/.test(url);
}

// The reviewer retains the underlying approval. Only the digest enters
// the local input. Wall time is checked separately during delivery.
export function reviewed(record, generatedAt) {
  const { approval, expires } = record;
  requireValue(typeof approval === "string" && /^[a-f0-9]{64}$/.test(approval) &&
    typeof expires === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(expires) &&
    expires > generatedAt && Number.isFinite(Date.parse(expires)) &&
    new Date(expires).toISOString() === expires.replace("Z", ".000Z"),
    "Expected an approved current record");
}

export function html(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export function linkedData(data) {
  return '<script type="application/ld+json">' +
    JSON.stringify(data).replaceAll("<", "\\u003c") + "</script>";
}
