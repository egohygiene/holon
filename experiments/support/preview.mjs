// Source-only trial for Holon #52. No address, credential or live URL fields.
import { createHash } from "node:crypto";

const pick = (...values) => ({ enum: values });
const record = properties => ({
  type: "object", required: Object.keys(properties), additionalProperties: false, properties,
});
const date = { type: "string", pattern: "^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$" };
const manifest = record({
  revision: { type: "integer", minimum: 1, maximum: 999999 },
  verified: date,
  reviewDue: date,
  canonical: pick("https://support.example.invalid/optional"),
  fallback: pick("https://help.example.invalid/first", "https://help.example.invalid/next"),
  provider: pick("disabled", "unavailable", "simulated"),
  asset: pick("DEMO"),
  network: pick("Demo Sandbox"),
  disclosure: pick("Optional, with no benefits promised."),
  status: pick("current", "retired"),
});
const repository = record({
  id: { type: "string", pattern: "^fixture/[0-9]{3}$" },
  scope: pick("active-public", "private", "archived", "fork", "template", "mirror", "generated"),
  participation: pick("opt-in", "governance-opt-out", "funding-opt-out", "unreviewed"),
  readme: { anyOf: [{ type: "null" }, { type: "string", maxLength: 131072 }] },
});

// Export a copy so schema consumers cannot change the accepted values.
const contract = {
  title: "Holon synthetic README support preview v1",
  $schema: "https://json-schema.org/draft/2020-12/schema",
  ...record({
    schema: pick("holon.support-preview/experimental-v1"),
    asOf: date, manifest,
    previous: { anyOf: [{ type: "null" }, manifest] },
    repositories: { type: "array", minItems: 1, maxItems: 500, items: repository },
  }),
};

export const schema = structuredClone(contract);

// Keep the CLI dependency-free. Only the structural constructs above are supported.
function matches(rule, value) {
  if (rule.enum) return rule.enum.includes(value);
  if (rule.anyOf) return rule.anyOf.some(option => matches(option, value));
  switch (rule.type) {
    case "null": return value === null;
    case "integer": return Number.isInteger(value) && value >= rule.minimum && value <= rule.maximum;
    case "string": return typeof value === "string" && (!rule.pattern || new RegExp(rule.pattern).test(value))
      && (!rule.maxLength || [...value].length <= rule.maxLength);
    case "array": return Array.isArray(value) && value.length >= rule.minItems && value.length <= rule.maxItems
      && Array.from(value).every(item => matches(rule.items, item));
    case "object": return value !== null && typeof value === "object" && !Array.isArray(value)
      && Object.keys(value).length === rule.required.length
      && rule.required.every(key => Object.hasOwn(value, key) && matches(rule.properties[key], value[key]));
    default: throw new Error("Unsupported schema rule");
  }
}

function requireInput(condition) {
  if (!condition) throw new Error("Invalid support fixture");
}

const slot = "<!-- holon-support:slot -->";
const begin = "<!-- holon-support:begin -->";
const end = "<!-- holon-support:end -->";
const digest = text => createHash("sha256").update(text).digest("hex");

function render(source) {
  // Project in contract order so that reordering JSON members cannot change a block.
  const pin = digest(JSON.stringify(manifest.required.map(key => [key, source[key]])));
  const lines = [
    begin,
    "## Optional support",
    "",
    "**Synthetic preview. Do not send funds.**",
    "",
    source.disclosure + " Test asset " + source.asset + " on the " + source.network + " network.",
    "Verify the network and destination independently before sending anything.",
    "",
    "[Support page](" + source.canonical + ") · [Independent fallback](" + source.fallback + ")",
  ];
  if (source.provider === "simulated") lines.push("· [Example provider](https://provider.example.invalid/)");
  lines.push("", "Fixture revision " + source.revision + ", checked " + source.verified + ".",
    "<!-- fixture-sha256 " + pin + " -->", end);
  return lines.join("\n");
}

// The only permissible starting points are a dedicated authored slot or an
// exact prior rendering. Never adopt a block based on a self-reported digest.
function inspect(row, current, previous, gate, preview) {
  const { id, scope, participation, readme } = row;
  const result = status => ({ id, status });
  if (scope !== "active-public") return result(scope);
  if (participation === "unreviewed") return result("needs-decision");
  const participating = participation === "opt-in";
  if (readme === null) return result(participating ? "missing-readme" : "exempt");
  const lines = readme.split(/\r?\n/);
  const markers = [];
  lines.forEach((line, i) => {
    if (/holon-support/i.test(line)) markers.push(i);
  });
  if (markers.length === 0) return result(participating ? "needs-slot" : "exempt");
  if (markers.length > 2 || (markers.length === 2 && lines[markers[0]] === lines[markers[1]])) {
    return result("duplicate");
  }
  const first = markers[0];
  const last = markers.at(-1);
  const empty = first === last && lines[first] === slot;
  if (!empty && (lines[first] !== begin || lines[last] !== end)) return result("malformed");
  const newline = readme.includes("\r\n") ? "\r\n" : "\n";
  const surrounding = [...lines.slice(0, first), ...lines.slice(last + 1)];
  // Deliberately narrow Markdown subset. The presentation blueprint already
  // owns its own support slot. Leave generated or ambiguous documents alone.
  if (lines.join(newline) !== readme || readme.includes("\0") || /\r(?!\n)/.test(readme)
      || !/^# \S/.test(lines[0]) || lines[first - 1] !== "" || (lines[last + 1] ?? "") !== ""
      || surrounding.some(line => /<|\x60{3}|~{3}|^ {0,3}#{1,6}\s+Optional support\b/i.test(line))) {
    return result("manual");
  }
  const old = lines.slice(first, last + 1).join("\n");
  if (!empty && old !== current && old !== previous) return result("altered");
  if (!participating) return result(empty ? "exempt" : "removal-review");
  if (gate) return result(gate);
  if (old === current) return result("current");
  const status = empty ? "missing" : "stale";
  if (!preview) return result(status);
  const replacement = current.replaceAll("\n", newline);
  const start = lines.slice(0, first).join(newline).length + newline.length;
  const stop = start + lines.slice(first, last + 1).join(newline).length;
  const updated = readme.slice(0, start) + replacement + readme.slice(stop);
  // A successful preview must still fit the input contract on the next check.
  if (!matches(repository.properties.readme, updated)) return result("manual");
  // Only the generated fragment leaves this command. Never return source text.
  return { id, status, before: digest(readme), start, stop, replacement,
    after: digest(updated) };
}

function calendar(value) {
  const when = new Date(value + "T00:00:00Z");
  return Number.isFinite(when.valueOf()) && when.toISOString().slice(0, 10) === value;
}

export function review(input, mode = "audit") {
  requireInput(["audit", "check", "preview"].includes(mode) && matches(contract, input));
  const { asOf, manifest: source, previous, repositories } = input;
  requireInput(calendar(asOf) && (mode === "audit" || repositories.length === 1));
  for (const item of [source, previous].filter(Boolean)) {
    requireInput(calendar(item.verified) && calendar(item.reviewDue) && item.verified < item.reviewDue);
  }
  if (previous) requireInput(previous.revision < source.revision && previous.status === "current"
    && previous.verified <= source.verified);
  requireInput(new Set(repositories.map(row => row.id)).size === repositories.length);
  const current = render(source);
  const prior = previous && render(previous);
  const gate = source.status === "retired" ? "retired"
    : asOf < source.verified || asOf >= source.reviewDue ? "outside-review" : null;
  const sensitive = /private[-_ ]?key|seed[-_ ]?phrase|key[-_ ]?store|recovery[-_ ]?(?:phrase|code|credential)|mnemonic|wallet[-_ ]?export|xprv/i;
  const rows = repositories.map(row => {
    if (row.scope !== "active-public") requireInput(row.readme === null && row.participation === "unreviewed");
    if (row.readme !== null) requireInput(!/[\uD800-\uDFFF]/u.test(row.readme) && !sensitive.test(row.readme));
    const result = inspect(row, current, prior, gate, mode === "preview");
    if (mode === "audit") return { ...result, scope: row.scope, participation: row.participation };
    return result;
  });
  rows.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return { schema: "holon.support-report/experimental-v1", publicationAllowed: false, asOf, rows };
}
