import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { review, schema } from "../../experiments/support/preview.mjs";

const cli = fileURLToPath(new URL("../../experiments/support/cli.mjs", import.meta.url));
const data = readFileSync(new URL("../../experiments/support/fixtures.json", import.meta.url), "utf8");
const slot = "<!-- holon-support:slot -->";
const hash = s => createHash("sha256").update(s).digest("hex");
const preview = input => review(input, "preview").rows[0];

function sample() {
  const input = JSON.parse(data);
  input.repositories.length = 1;
  return input;
}

function applyInMemory(input) {
  const { before, after, start, stop, replacement } = preview(input);
  const row = input.repositories[0];
  assert.equal(hash(row.readme), before);
  row.readme = row.readme.slice(0, start) + replacement + row.readme.slice(stop);
  assert.equal(hash(row.readme), after);
}

test("audit is sorted, anonymous, read-only and independent of input order", () => {
  const input = JSON.parse(data);
  const report = review(input);
  assert.equal(report.publicationAllowed, false);
  assert.equal(report.schema, "holon.support-report/experimental-v1");
  assert.deepEqual(report.rows.map(row => row.status),
    ["missing", "exempt", "archived", "private", "missing-readme"]);
  assert.equal(report.rows[1].participation, "governance-opt-out");
  assert.equal(report.rows[2].scope, "archived");
  assert.equal(JSON.stringify(input), JSON.stringify(JSON.parse(data)));
  input.repositories.reverse();
  assert.deepEqual(review(input), report);
  assert.throws(() => review(input, "check"));
  assert.throws(() => preview(input));
  assert.equal(JSON.stringify(report).includes("Example"), false);
});

test("preview has stable pins, fallback without a provider and exact repeat behavior", () => {
  const input = sample();
  const plan = preview(input);
  assert.equal(plan.after, "6ea6c124284c6a0c9527c5365b97fb048b19025adff058850def8b785531eeb9");
  assert.equal(plan.status, "missing");
  assert.match(plan.replacement, /Synthetic preview\. Do not send funds/);
  assert.match(plan.replacement, /DEMO on the Demo Sandbox network/);
  assert.match(plan.replacement, /Verify the network and destination/);
  assert.ok(plan.replacement.includes(input.manifest.fallback));
  assert.equal(plan.replacement.includes("provider"), false);
  input.manifest = Object.fromEntries(Object.entries(input.manifest).reverse());
  assert.deepEqual(preview(input), plan);
  applyInMemory(input);
  assert.deepEqual(preview(input), { id: "fixture/001", status: "current" });
  assert.deepEqual(review(input, "check").rows[0], preview(input));
});

test("rotation requires exact prior content and keeps authored CRLF and Unicode", () => {
  const input = sample();
  const row = input.repositories[0];
  row.readme = "# Demo 🌐\r\n\r\n" + slot + "\r\n\r\n## License\r\n\r\nOK";
  const original = row.readme;
  const target = input.manifest;
  input.manifest = { ...target, revision: 1, provider: "simulated", fallback: "https://help.example.invalid/first" };
  applyInMemory(input);
  assert.match(row.readme, /Example provider/);
  const prior = input.manifest;
  input.manifest = target;
  assert.equal(preview(input).status, "altered");
  input.previous = prior;
  assert.equal(preview(input).status, "stale");
  const replacement = preview(input).replacement;
  applyInMemory(input);
  assert.equal(row.readme, original.replace(slot, replacement));
  assert.equal(row.readme.includes("Example provider"), false);
  assert.equal(row.readme.includes(prior.fallback), false);
  assert.equal(preview(input).status, "current");
  input.previous = target;
  assert.throws(() => preview(input));
});

test("unreviewed or excluded inventory never produces a plan", () => {
  const input = sample();
  const row = input.repositories[0];
  row.participation = "unreviewed";
  assert.equal(preview(input).status, "needs-decision");
  for (const scope of ["private", "archived", "fork", "template", "mirror", "generated"]) {
    row.scope = scope;
    row.readme = "# Example";
    assert.throws(() => preview(input));
    row.readme = null;
    assert.deepEqual(preview(input), { id: row.id, status: scope });
  }
});

test("opt-outs suppress proposals and flag existing sections for manual removal", () => {
  for (const reason of ["governance-opt-out", "funding-opt-out"]) {
    const input = sample();
    const row = input.repositories[0];
    row.participation = reason;
    assert.equal(preview(input).status, "exempt");
    row.participation = "opt-in";
    applyInMemory(input);
    row.participation = reason;
    assert.deepEqual(preview(input), { id: row.id, status: "removal-review" });
  }
});

test("manual, malformed, duplicated or altered sections are never overwritten", () => {
  const input = sample();
  const row = input.repositories[0];
  const { replacement } = preview(input);
  for (const [text, status] of [
    ["Authored prose", "needs-slot"],
    [slot + "\n" + slot, "duplicate"],
    [replacement + "\n" + replacement, "duplicate"],
    ["<!-- holon-support:end -->", "malformed"],
    ["  " + slot, "malformed"],
    [replacement.replace("DEMO", "changed"), "altered"],
    ["~~~\n\n" + slot + "\n\n~~~", "manual"],
    ["<!-- repository-presentation:begin -->\n\n" + slot + "\n\n<!-- repository-presentation:end -->", "manual"],
    ["## Optional support\n\n" + slot, "manual"],
    ["Text\r\n\n" + slot, "manual"],
  ]) {
    row.readme = "# Test\n\n" + text;
    assert.deepEqual(preview(input), { id: row.id, status });
  }
});

test("do not propose a replacement that cannot pass the next review", () => {
  const input = sample();
  const row = input.repositories[0];
  row.readme = "# Demo\n\n" + "a".repeat(131000) + "\n\n" + slot;
  assert.deepEqual(preview(input), { id: row.id, status: "manual" });
});

test("schema consumers cannot broaden the accepted fallback links", () => {
  const input = sample();
  const links = schema.properties.manifest.properties.fallback.enum;
  input.manifest.fallback = "https://other.invalid/";
  links.push(input.manifest.fallback);
  try {
    assert.throws(() => preview(input), /Invalid support fixture/);
  } finally {
    links.pop();
  }
});

test("expired, future or retired sources cannot be previewed", () => {
  const input = sample();
  for (const date of ["2025-01-01", input.manifest.reviewDue]) {
    input.asOf = date;
    assert.equal(preview(input).status, "outside-review");
  }
  input.asOf = input.manifest.verified;
  input.manifest.status = "retired";
  assert.equal(preview(input).status, "retired");
  input.asOf = "2026-02-29";
  assert.throws(() => preview(input));
});

test("closed contract rejects additional, credential-like and unsafe input", () => {
  for (const mutate of [
    i => { i.schema += ".1"; },
    i => { i.manifest.canonical = "https://example.org/"; },
    i => { i.manifest.disclosure = "[click](file://example)"; },
    i => { i.manifest.network = "Other"; },
    i => { i.repositories.push(i.repositories[0]); },
    i => { i.repositories[0].id = "owner/private"; },
    i => { i.repositories[0].readme = "\ud800"; },
    i => { i.repositories[0].readme = "recovery phrase"; },
    i => { i.repositories[0].readme = "x".repeat(131073); },
    i => { i.privateKey = "fake"; },
    i => { i.manifest.seedPhrase = "fake"; },
    i => { i.previous = { ...i.manifest, revision: 1, keystore: "fake" }; },
    i => { i.repositories[0].walletExport = "fake"; },
  ]) {
    const input = sample();
    mutate(input);
    assert.throws(() => review(input), /Invalid support fixture/);
  }
});

function run(mode, input) {
  return spawnSync(process.execPath, [cli, mode], { input, encoding: "utf8" });
}

test("CLI separates invalid input, findings, and successful previews", () => {
  assert.deepEqual(JSON.parse(run("schema", "").stdout), schema);
  assert.equal(run("audit", data).status, 1);
  const input = sample();
  const missing = run("check", JSON.stringify(input));
  assert.equal(missing.status, 1);
  assert.deepEqual(JSON.parse(missing.stdout), review(input, "check"));
  const plan = run("preview", JSON.stringify(input));
  assert.equal(plan.status, 0);
  assert.deepEqual(JSON.parse(plan.stdout), review(input, "preview"));
  applyInMemory(input);
  assert.equal(run("check", JSON.stringify(input)).status, 0);
});

test("CLI distinguishes excluded scope from generated source needing review", () => {
  const input = sample();
  const row = input.repositories[0];
  row.readme = null;
  row.participation = "unreviewed";
  for (const [scope, code] of [["private", 0], ["generated", 1]]) {
    row.scope = scope;
    const result = run("audit", JSON.stringify(input));
    assert.equal(result.status, code);
    assert.deepEqual(JSON.parse(result.stdout), review(input));
  }
});

test("CLI never echoes malformed, oversized, secret-like, or invalid UTF-8 input", () => {
  for (const [mode, input] of [
    ["write", data], ["audit", "CANARY"], ["preview", Buffer.from([255])],
    ["audit", " ".repeat(2097152) + data],
    ["audit", JSON.stringify({ ...sample(), recoveryCredential: "CANARY" })],
  ]) {
    const result = run(mode, input);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, "Invalid support preview input. Use schema, check, preview or audit.\n");
  }
});
