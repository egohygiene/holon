import { createHash } from "node:crypto";
import { inventoryRow, matches, schema, validDate, validRevision } from "./profile.mjs";

const tasks = {
  "missing-declaration": "record-profile-or-decision",
  planned: "review-workload",
  blocked: "resolve-dependency",
  stale: "renew-review-or-rebuild",
  "partially-implemented": "repair-declaration-or-trial",
  conforming: "verify-consumer-evidence",
  "not-applicable": "revisit-on-corpus-change",
  exempt: "revisit-exception",
};

function check(condition, code) {
  if (!condition) throw new Error(code);
}

// Reject credential-shaped identifiers even inside known fields. Only use
// approved public aliases. A syntactic screen cannot establish provenance.
function suspicious(value) {
  return /(?:gh[pousr]_|github_pat_|(?:^|[\/._-])sk-|akia[0-9]|asia[0-9]|xox[baprs]-|bearer|password|secret|token|api[-_]?key|private[-_]?key)/i.test(value);
}

function exactKeys(value, keys) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k));
}

function inspect(profile) {
  const [inactive, active] = schema.oneOf;
  const skip = matches(inactive, profile);
  if (!skip && !matches(active, profile)) return ["invalid-shape"];
  const errors = [];
  const expect = (ok, reason) => { if (!ok) errors.push(reason); };
  expect(validDate(profile.reviewed) && validDate(profile.reviewDue)
    && profile.reviewed < profile.reviewDue, "review-window");
  const values = Object.values(profile).flatMap(v => typeof v === "object" ? Object.values(v) : [v]);
  expect(!values.some(suspicious), "unsafe-identifier");
  if (skip) {
    expect((profile.profile === "exempt") === (profile.reason === "approved-exception"), "exception");
    return errors;
  }

  const { visibility, enforcement, clientCredentials } = profile;
  const isPublic = visibility === "public";
  const local = visibility === "local-only";
  const isStatic = profile.profile === "static";
  expect(!isStatic || (isPublic && enforcement === "public-build"), "static-exposure");
  expect(isStatic || enforcement !== "public-build", "public-build");
  expect(local === (enforcement === "local-isolation"), "isolation");
  expect(!local || profile.profile === "embedded", "local-profile");
  expect(isPublic || local || enforcement === "server", "server-authorization");
  expect(clientCredentials === "none"
    || (isPublic && enforcement === "server" && profile.profile !== "embedded"), "credentials");
  expect(isPublic || (profile.stale === "unavailable"
    && profile.outage !== "label-public-snapshot"), "stale-access");
  expect(isPublic || local || (profile.offline === "unavailable"
    && profile.outage === "unavailable"), "offline-access");
  expect((profile.reason === "exception") === (profile.profile === "custom"), "custom-review");
  expect(!local || profile.offline === "local", "local-offline");
  expect(profile.outage !== "local" || profile.offline === "local", "local-outage");
  expect(profile.capability.query === "supported", "query");
  expect(profile.lagSeconds <= profile.freshnessSeconds, "lag-target");
  expect((profile.queryLogs === "disabled") === (profile.retentionDays === 0), "retention");
  return errors;
}

export function declarationDigest(profile) {
  // The shape allows records and primitives only. Sort every record so that
  // formatting and member order alone do not invalidate a trial.
  const bytes = JSON.stringify(profile, (_, item) =>
    item && typeof item === "object"
      ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
      : item);
  return createHash("sha256").update(bytes).digest("hex");
}

// Expected observations for a fixed synthetic corpus. The adapter reports
// exact result IDs, including snippet/highlight sources. An absent measurement
// differs from a measured empty set. Never accept arbitrary result content.
const profileProbe = {
  static: "public-index-only",
  embedded: "offline-reopen",
  service: "service-reconnect",
  distributed: "replica-recovery",
  external: "provider-export",
  custom: "equivalence-review",
};

function checkTrial(profile, trial) {
  const publicIndex = profile.visibility === "public";
  const local = profile.visibility === "local-only";
  const steps = {
    localValidation: [profileProbe[profile.profile]],
    created: ["alpha-v1"],
    updated: ["alpha-v2"],
    rebuilt: ["alpha-v2"],
    restored: ["alpha-v2"],
    revoked: [],
    deleted: [],
    afterDeleteRebuild: [],
    afterRevocationRebuild: [],
    anonymous: publicIndex ? ["alpha-v2"] : [],
    otherTenant: publicIndex ? ["alpha-v2"] : [],
    browserIndex: publicIndex && profile.profile === "static" ? ["alpha-v2"] : [],
    clientAdminAccess: [],
    draftExposure: [],
    sensitiveExposure: [],
    privateExposure: [],
    unreviewedExposure: [],
    outage: [profile.outage],
    stale: [profile.stale],
    offline: [profile.offline],
  };
  if (local) steps.otherDevice = [];
  if (!exactKeys(trial, ["declarationDigest", "revision", "lagSeconds", "steps", "passed"])
    || !validRevision(trial.revision) || !Number.isSafeInteger(trial.lagSeconds)
    || trial.lagSeconds < 0 || !exactKeys(trial.steps, Object.keys(steps))
    || !exactKeys(trial.passed, Object.keys(profile.evidence))) return ["trial-shape"];
  const errors = [];
  if (trial.declarationDigest !== declarationDigest(profile)) errors.push("trial-drift");
  if (trial.lagSeconds > profile.lagSeconds) errors.push("lag-exceeded");
  for (const [name, expected] of Object.entries(steps)) {
    const actual = trial.steps[name];
    if (!Array.isArray(actual) || actual.length !== expected.length
      || !expected.every((id, index) => actual[index] === id)) errors.push("probe-" + name);
  }
  for (const [name, artifact] of Object.entries(profile.evidence)) {
    if (trial.passed[name] !== artifact) errors.push("evidence-" + name);
  }
  return errors;
}

function classify(row, asOf) {
  const { declaration, stage, trial, currentRevision } = row;
  if (declaration === null) {
    check(trial === null && currentRevision === null, "orphan trial");
    return [stage === "observed" ? "missing-declaration" : stage, []];
  }
  const partial = "partially-implemented";
  const errors = inspect(declaration);
  if (errors.length) return [partial, errors];
  if (declaration.repository !== row.repository || declaration.application !== row.application) {
    return [partial, ["wrong-consumer"]];
  }
  if (asOf < declaration.reviewed) return [partial, ["future-review"]];
  if (declaration.source) {
    if (!validRevision(currentRevision)) return [partial, ["missing-revision"]];
    if (trial !== null) errors.push(...checkTrial(declaration, trial));
    if (errors.length) return [partial, errors];
    if (currentRevision !== declaration.source.revision
      || (trial !== null && trial.revision !== currentRevision)) return ["stale", ["source-drift"]];
  } else if (trial !== null || currentRevision !== null) {
    return [partial, ["inactive-trial"]];
  }
  if (asOf >= declaration.reviewDue) return ["stale", ["review-due"]];
  if (stage !== "observed") return [stage, []];
  if (!declaration.source) return [declaration.profile, []];
  return trial === null ? [partial, ["missing-trial"]] : ["conforming", []];
}

export function audit(inventory, asOf) {
  check(validDate(asOf), "invalid date");
  check(Array.isArray(inventory) && inventory.length && inventory.length <= 1000, "invalid inventory");
  const seen = new Set();
  const rows = inventory.map(row => {
    check(exactKeys(row, [...inventoryRow.required, "currentRevision", "declaration", "trial"]),
      "invalid row");
    const { repository, application, stage, followUp } = row;
    check(matches(inventoryRow, { repository, application, stage, followUp })
      && !suspicious(repository) && !suspicious(application), "invalid consumer");
    const key = repository + "/" + application;
    check(!seen.has(key), "duplicate consumer");
    seen.add(key);
    const [status, findings] = classify(row, asOf);
    const issueRoot = "https://github.com/" + repository + "/issues/";
    const result = { consumer: key, status, findings, task: tasks[status], issue: issueRoot + followUp };
    if (status === "exempt" || status === "not-applicable") {
      result.reason = row.declaration.reason;
      result.rationale = issueRoot + row.declaration.decisionIssue;
    }
    return result;
  });
  rows.sort((a, b) => a.consumer < b.consumer ? -1 : a.consumer > b.consumer ? 1 : 0);
  return {
    generatedBy: "holon.search-audit/experimental-v1",
    asOf, adoptionAllowed: false,
    review: "https://github.com/egohygiene/holon/issues/53",
    rows,
  };
}
