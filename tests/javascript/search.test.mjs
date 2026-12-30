import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { audit, declarationDigest } from "../../experiments/search/audit.mjs";
import { matches, schema } from "../../experiments/search/profile.mjs";

const fixture = new URL("../../experiments/search/examples.json", import.meta.url);
const cli = fileURLToPath(new URL("./cli.mjs", fixture));
const examples = () => JSON.parse(readFileSync(fixture, "utf8"));
const date = "2026-12-30";
const result = (row, when = date) => audit([row], when).rows[0];

test("report is deterministic, isolated and always gates adoption", () => {
  const rows = examples();
  const before = JSON.stringify(rows);
  const report = audit(rows, date);
  assert.equal(JSON.stringify(rows), before);
  assert.deepEqual(audit(rows.reverse(), date), report);
  assert.equal(report.adoptionAllowed, false);
  assert.deepEqual(report.rows.map(item => item.status),
    ["conforming", "not-applicable", "conforming", "conforming"]);
  assert.equal(report.rows[0].issue, "https://github.com/example/accounts/issues/4");
  assert.equal(report.rows[1].reason, "no-corpus");
  assert.ok(!JSON.stringify(report).includes("alpha-v2"));
});

test("closed declaration schema and runtime checks share the same field rules", () => {
  for (const { declaration } of examples()) {
    const choices = schema.oneOf.filter(rule => matches(rule, declaration));
    assert.equal(choices.length, 1);
    for (const key of Object.keys(declaration)) {
      const change = { ...declaration };
      delete change[key];
      assert.equal(matches(choices[0], change), false);
    }
  }
  const [row] = examples();
  row.declaration.source.apiKey = "never-log";
  assert.deepEqual(result(row).findings, ["invalid-shape"]);
  delete row.declaration.source.apiKey;
  row.declaration.tasks.teardown = "rm -rf directory";
  assert.deepEqual(result(row).findings, ["invalid-shape"]);
  row.declaration.tasks.teardown = "remove-owned-state";
  row.declaration.owner = "secret-value";
  assert.deepEqual(result(row).findings, ["unsafe-identifier"]);
  assert.ok(!JSON.stringify(result(row)).includes("secret-value"));
});

test("separate planning, missing declarations, exemptions and expired decisions", () => {
  const row = examples()[3];
  const decision = row.declaration;
  row.declaration = null;
  assert.equal(result(row).status, "missing-declaration");
  row.stage = "planned";
  assert.equal(result(row).status, "planned");
  row.stage = "blocked";
  assert.equal(result(row).status, "blocked");
  row.stage = "observed";
  row.declaration = decision;
  decision.profile = "exempt";
  assert.deepEqual(result(row).findings, ["exception"]);
  decision.reason = "approved-exception";
  assert.equal(result(row).status, "exempt");
  assert.equal(result(row).rationale, "https://github.com/example/landing/issues/1");
  assert.equal(result(row, decision.reviewDue).status, "stale");
  assert.deepEqual(result(row, "2026-12-28").findings, ["future-review"]);
  decision.reviewed = "2026-02-29";
  assert.deepEqual(result(row).findings, ["review-window"]);
});

test("observations bind to the consumer, exact declaration, revision and lag", () => {
  const [row] = examples();
  const d = row.declaration;
  row.currentRevision = "b".repeat(40);
  assert.equal(result(row).status, "stale");
  row.currentRevision = d.source.revision;
  row.trial.revision = "b".repeat(40);
  assert.equal(result(row).status, "stale");
  row.trial.revision = row.currentRevision;
  d.adapter = "alternate";
  assert.deepEqual(result(row).findings, ["trial-drift"]);
  row.trial.declarationDigest = declarationDigest(Object.fromEntries(Object.entries(d).reverse()));
  assert.equal(result(row).status, "conforming");
  row.trial.lagSeconds = d.lagSeconds + 1;
  assert.deepEqual(result(row).findings, ["lag-exceeded"]);
  row.trial = null;
  assert.equal(result(row).status, "partially-implemented");
  row.application = "other";
  assert.deepEqual(result(row).findings, ["wrong-consumer"]);
});

test("require explicit safe visibility and credential boundaries", () => {
  const [site, local, tenant] = examples();
  site.declaration.visibility = "private";
  assert.ok(result(site).findings.includes("static-exposure"));
  local.declaration.clientCredentials = "scoped-search-only";
  assert.ok(result(local).findings.includes("credentials"));
  for (const visibility of ["tenant", "private", "authenticated"]) {
    tenant.declaration.visibility = visibility;
    tenant.declaration.enforcement = "public-build";
    tenant.declaration.outage = "local";
    tenant.declaration.stale = "label-public-snapshot";
    for (const code of ["server-authorization", "offline-access", "stale-access"]) {
      assert.ok(result(tenant).findings.includes(code));
    }
  }
});

test("check every observed probe and evidence alias, including revocation and deletion", () => {
  for (const row of examples().slice(0, 3)) {
    const { steps, passed } = row.trial;
    for (const [key, actual] of Object.entries(steps)) {
      steps[key] = [...actual, "restricted"];
      assert.deepEqual(result(row).findings, ["probe-" + key]);
      steps[key] = actual;
    }
    for (const [key, value] of Object.entries(passed)) {
      passed[key] = "unrelated";
      assert.deepEqual(result(row).findings, ["evidence-" + key]);
      passed[key] = value;
    }
    delete steps.deleted;
    assert.deepEqual(result(row).findings, ["trial-shape"]);
  }
});

test("additional profiles share one schema and need their own probe", () => {
  for (const [profile, reason, probe] of [
    ["distributed", "large-corpus", "replica-recovery"],
    ["external", "hosted", "provider-export"],
    ["custom", "exception", "equivalence-review"],
  ]) {
    const row = examples()[2];
    Object.assign(row.declaration, { profile, reason });
    row.trial.declarationDigest = declarationDigest(row.declaration);
    assert.deepEqual(result(row).findings, ["probe-localValidation"]);
    row.trial.steps.localValidation = [probe];
    assert.equal(result(row).status, "conforming");
  }
});

test("unsafe projections, stale targets and inconsistent logging fail closed", () => {
  const [row] = examples();
  const d = row.declaration;
  d.projection.disposable = false;
  assert.deepEqual(result(row).findings, ["invalid-shape"]);
  d.projection.disposable = true;
  d.lagSeconds = d.freshnessSeconds + 1;
  d.capability.query = "unknown";
  d.retentionDays = 5;
  assert.deepEqual(result(row).findings, ["query", "lag-target", "retention"]);
});

test("invalid envelope or duplicate aliases cannot manufacture a clean report", () => {
  const [row] = examples();
  assert.throws(() => audit([row], "2026-13-31"), /invalid date/);
  assert.throws(() => audit([], date), /invalid inventory/);
  assert.throws(() => audit([row, row], date), /duplicate consumer/);
  assert.throws(() => result({ ...row, adoptionAllowed: true }), /invalid row/);
  assert.throws(() => result({ ...row, repository: "fake/../other" }), /invalid consumer/);
  assert.throws(() => result({ ...row, declaration: null }), /orphan trial/);
});

test("reject unknown evidence and capability fields even inside planned declarations", () => {
  const [row] = examples();
  row.stage = "planned";
  row.declaration.capability.newFeature = "supported";
  assert.deepEqual(result(row).findings, ["invalid-shape"]);
  delete row.declaration.capability.newFeature;
  row.trial.payload = "do-not-report";
  assert.deepEqual(result(row).findings, ["trial-shape"]);
  assert.ok(!JSON.stringify(result(row)).includes(row.trial.payload));
  delete row.trial.payload;
  row.declaration.evidence = null;
  assert.deepEqual(result(row).findings, ["invalid-shape"]);
});

test("public services can use scoped search access and no key material", () => {
  const row = examples()[2];
  row.declaration.visibility = "public";
  row.declaration.clientCredentials = "scoped-search-only";
  row.trial.steps.anonymous = ["alpha-v2"];
  row.trial.steps.otherTenant = ["alpha-v2"];
  row.trial.declarationDigest = declarationDigest(row.declaration);
  assert.equal(result(row).status, "conforming");
  row.declaration.clientCredentials = "admin";
  assert.deepEqual(result(row).findings, ["invalid-shape"]);
  row.repository = "example/secret-value";
  assert.throws(() => result(row), /invalid consumer/);
});

test("CLI exports schema, returns findings and suppresses parser diagnostics", () => {
  const run = (args, input = "") => spawnSync(process.execPath, [cli, ...args], { input, encoding: "utf8" });
  const exportSchema = run(["schema"]);
  assert.equal(exportSchema.status, 0);
  assert.deepEqual(JSON.parse(exportSchema.stdout), schema);
  const rows = examples();
  const check = () => run(["audit", date], JSON.stringify(rows));
  assert.equal(check().status, 0);
  rows[0].trial.steps.deleted.push("hidden-item");
  const fail = check();
  assert.equal(fail.status, 1);
  assert.ok(!fail.stdout.includes("hidden-item"));
  assert.deepEqual(JSON.parse(fail.stdout), audit(rows, date));
  assert.equal(run(["adopt", date], JSON.stringify(rows)).status, 2);
  assert.equal(run(["audit", date], " ".repeat(4194305)).status, 2);
  assert.equal(run(["audit", date, "extra"], "[]").status, 2);
  const invalid = run(["audit", date], "hidden-item");
  assert.equal(invalid.status, 2);
  assert.ok(!invalid.stderr.includes("hidden-item"));
  assert.equal(invalid.stdout, "");
});
