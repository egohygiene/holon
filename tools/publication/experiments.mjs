import { fields, metadata, reviewed } from "./facts.mjs";
import { requireValue } from "./source.mjs";

// A draft-specific subset. The publisher must explicitly select this drawing.
// No image URL, arbitrary Markdown or external lookup enters the projection.
const drawing = ["```", " /\\_/\\", "( o.o )", " > ^ <", "```"].join("\r\n");

function plain(value, limit) {
  return typeof value === "string" && value.length <= limit && value === value.trim() &&
    /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .,!'’()?–—-]*$/u.test(value);
}

export function catsText(record, { pages, generatedAt }) {
  fields(record, ["draft", "hub", "reference", "catName", "purrLevel", "consent", "approval", "expires"]);
  reviewed(record, generatedAt);
  requireValue(record.draft === "draft-catstxt-00" && record.reference === "ascii-cat-v1" &&
    record.consent === true && plain(record.catName, 80) &&
    /^[\p{L}][\p{L}\p{M} '’-]*$/u.test(record.catName) &&
    Number.isInteger(record.purrLevel) && record.purrLevel >= 0 && record.purrLevel <= 10,
    "Expected a reviewed public cat, drawing and resting intensity");
  const { title, summary } = metadata(pages, record.hub);
  requireValue(plain(title, 120) && plain(summary, 280), "Expected a plain public site name and purpose");
  return [
    ["Website-Name", title],
    ["Website-Purpose", summary],
    ["Validation-Image", drawing],
    ["Cat-Name", record.catName],
    ["PurrLevel", record.purrLevel],
  ].map(([name, value]) => "## " + name + "\r\n" + value).join("\r\n\r\n") + "\r\n";
}

// Keep an explicit, expiring decision separate from a deferred selection.
// Neither the review record nor unstructured explanations belong on the web.
export function blocked(record, id, generatedAt) {
  fields(record, ["state", "approval", "expires"]);
  reviewed(record, generatedAt);
  const cat = id === "W24";
  requireValue(record.state === (cat ? "blocked_missing_facts" : "blocked_missing_contract"),
    "Unsupported discovery disposition");
  return {
    status: record.state,
    evidence: {
      expires: record.expires,
      reason: cat ? "missing-approved-cat-reference" : "missing-consumer-specification",
      revisit: cat ? "publisher-approves-public-cat-facts" : "versioned-consumer-contract-available",
    },
  };
}
