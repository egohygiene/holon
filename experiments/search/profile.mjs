// Candidate syntax for #53. Keep the small structural vocabulary shared by
// schema export and offline checks. Cross-field rules live in audit.mjs.
const pick = (...values) => ({ enum: values });
const token = { type: "string", pattern: "^[a-z][a-z0-9-]{0,29}$" };
const date = { type: "string", pattern: "^[1-9][0-9]{3}-[01][0-9]-[0-3][0-9]$" };
const seconds = { type: "integer", minimum: 0, maximum: 31536000 };
const revision = { type: "string", pattern: "^[a-f0-9]{40}$" };

function record(properties) {
  return {
    type: "object",
    additionalProperties: false,
    required: Object.keys(properties),
    properties,
  };
}

const fields = (names, rule) => record(Object.fromEntries(names.map(name => [name, rule])));
const identity = {
  contract: pick("holon.search-profile/experimental-v1"),
  repository: { type: "string", pattern: "^[a-z0-9][a-z0-9-]{0,38}/[a-z0-9][a-z0-9._-]{0,99}$" },
  application: token,
  owner: token,
  reviewed: date,
  reviewDue: date,
};

const inactive = record({
  ...identity,
  profile: pick("not-applicable", "exempt"),
  reason: pick("no-corpus", "tiny-surface", "approved-exception"),
  decisionIssue: { type: "integer", minimum: 1, maximum: 2147483647 },
});

const active = record({
  ...identity,
  profile: pick("static", "embedded", "service", "distributed", "external", "custom"),
  reason: pick("content", "local-first", "dynamic", "large-corpus", "hosted", "exception"),
  decisionIssue: { type: "integer", minimum: 1, maximum: 2147483647 },
  adapter: token,
  source: record({ owner: token, canonical: token, revision }),
  projection: record({
    disposable: pick(true),
    version: { type: "integer", minimum: 1, maximum: 9999 },
    idStrategy: token,
    idVersion: { type: "integer", minimum: 1, maximum: 9999 },
    scope: pick("owned-generated-only"),
  }),
  visibility: pick("public", "local-only", "private", "authenticated", "tenant"),
  enforcement: pick("public-build", "local-isolation", "server"),
  clientCredentials: pick("none", "scoped-search-only"),
  capability: fields(
    ["query", "filter", "facet", "sort", "highlight", "locale", "pagination"],
    pick("supported", "unsupported", "unknown"),
  ),
  freshnessSeconds: seconds,
  lagSeconds: seconds,
  offline: pick("local", "unavailable"),
  stale: pick("unavailable", "label-public-snapshot"),
  outage: pick("unavailable", "local", "label-public-snapshot"),
  // References to consumer tasks and test artifacts. No command lines.
  tasks: fields(["validate", "rebuild", "migrate", "rollback", "backup", "restore", "teardown"], token),
  evidence: fields([
    "health", "readiness", "authorization", "scope", "credentials", "deletion",
    "permissionChange", "rebuild", "lifecycle", "privacyPolicy", "queryLogPolicy",
    "keyboard", "focus", "label", "announcement", "relevance", "performance",
  ], token),
  queryLogs: pick("disabled", "aggregate-only"),
  retentionDays: { type: "integer", minimum: 0, maximum: 36500 },
});

export const schema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  title: "Holon search declaration experiment",
  oneOf: [inactive, active],
};

// Closed structural checks only. This is deliberately limited to the rule
// constructors above. Reject new syntax until the checker supports it.
export function matches(rule, value) {
  if (Object.hasOwn(rule, "enum")) return rule.enum.includes(value);
  switch (rule.type) {
    case "object":
      return value !== null && typeof value === "object" && !Array.isArray(value)
        && Object.keys(value).length === rule.required.length
        && rule.required.every(key =>
          Object.hasOwn(value, key) && matches(rule.properties[key], value[key]));
    case "integer":
      return Number.isSafeInteger(value) && value >= rule.minimum && value <= rule.maximum;
    case "string":
      return typeof value === "string" && new RegExp(rule.pattern).test(value);
    default:
      throw new Error("unsupported rule type");
  }
}

export const inventoryRow = record({
  repository: identity.repository,
  application: token,
  stage: pick("planned", "blocked", "observed"),
  followUp: { type: "integer", minimum: 1, maximum: 2147483647 },
});

export function validDate(value) {
  if (!matches(date, value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function validRevision(value) {
  return matches(revision, value);
}
