import { fields, publicUrl, reviewed } from "./facts.mjs";
import { requireValue } from "./source.mjs";

const inverse = new Map([
  ["member", "belongto"], ["belongto", "member"], ["control", "controlledby"],
  ["controlledby", "control"], ["customer", "vendor"], ["vendor", "customer"],
]);
const domain = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

// A reciprocal declaration binds both hosts and the direction of the fact.
// Counterparty review material must never be serialized into the public file.
export function trustText(config, { origin, generatedAt }) {
  fields(config, ["facts", "approval", "expires"]);
  reviewed(config, generatedAt);
  const { facts } = config;
  requireValue(Array.isArray(facts) && facts.length > 0 && facts.length <= 100,
    "Expected 1–100 public trust declarations");
  const host = origin.slice(8);
  const lines = new Set();
  const unique = new Set();
  for (const fact of facts) {
    const { key, value } = fact;
    const required = ["key", "value"];
    if (inverse.has(key)) {
      fields(fact, [...required, "counterpart"]);
      const other = fact.counterpart;
      fields(other, ["host", "key", "value", "approval", "expires"]);
      reviewed(other, generatedAt);
      requireValue(typeof value === "string" && domain.test(value) && value !== host &&
        other.host === value && other.key === inverse.get(key) && other.value === host,
        "Missing reciprocal evidence");
    } else if (key === "datatrainingallowed") {
      fields(fact, [...required, "ownerApproved"]);
      requireValue(fact.ownerApproved === true && ["yes", "no"].includes(value),
        "Expected the owner's training choice");
    } else if (key === "social") {
      fields(fact, [...required, "controlVerified"]);
      requireValue(fact.controlVerified === true && publicUrl(value), "Unverified social account");
    } else {
      fields(fact, required);
      requireValue(["contact", "disclosure"].includes(key) && publicUrl(value),
        "Unsupported trust declaration");
    }
    if (key === "controlledby" || key === "datatrainingallowed") {
      requireValue(!unique.has(key), "Conflicting trust declarations");
      unique.add(key);
    }
    const line = key + "=" + value;
    requireValue(!lines.has(line), "Duplicate trust declaration");
    lines.add(line);
  }
  return [...lines].sort().join("\n") + "\n";
}

export function apiCatalog(config, { selected, origin, generatedAt }) {
  fields(config, ["apis", "approval", "expires"]);
  reviewed(config, generatedAt);
  requireValue(Array.isArray(config.apis) && config.apis.length > 0, "Missing public API");
  const seen = new Set();
  const linkset = config.apis.map((api) => {
    fields(api, ["anchor", "description", "docs", "visibility", "specification"]);
    const { anchor, description, docs } = api;
    const page = selected.find((row) => row.path === docs);
    requireValue(page && api.visibility === "public" && api.specification === "OpenAPI" &&
      [anchor, description].every((url) => publicUrl(url) && url.startsWith(origin + "/")) &&
      !seen.has(anchor) && description.endsWith(".json") && anchor !== description,
      "Expected distinct reviewed public API and OpenAPI URLs on this origin");
    seen.add(anchor);
    return {
      anchor,
      "service-desc": [{ href: description, type: "application/json" }],
      "service-doc": [{ href: page.canonical, type: "text/html" }],
    };
  });
  return JSON.stringify({ linkset }, null, 2) + "\n";
}

// A single explicit owner decision covers this build's reviewed HTML,
// standalone Markdown and the aggregate, if present. Never assume a default.
export function reservation(config, { selected, site, generatedAt }) {
  fields(config, ["delivery", "reserved", "approval", "expires"], ["policy"]);
  reviewed(config, generatedAt);
  requireValue(["headers", "well-known"].includes(config.delivery) &&
    typeof config.reserved === "boolean" && selected.length > 0, "Expected an explicit TDM decision");
  if (Object.hasOwn(config, "policy")) {
    requireValue(config.reserved && publicUrl(config.policy), "Invalid TDM licensing policy");
  }
  for (const { path } of selected) {
    requireValue(!/<meta\b[^>]*\btdm-(?:reservation|policy)\b/i.test(site.html[path]),
      "Existing HTML TDM policy requires reconciliation");
  }
  return {
    "tdm-reservation": config.reserved ? "1" : "0",
    ...(config.policy ? { "tdm-policy": config.policy } : {}),
  };
}

export function tdmFile(paths, headers) {
  const rules = paths.map((path) => ({
    location: path + "$", ...headers, "tdm-reservation": Number(headers["tdm-reservation"]),
  }));
  return JSON.stringify(rules, null, 2) + "\n";
}
