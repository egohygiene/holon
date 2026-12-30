import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import test from "node:test";
import { review, compareSnapshots } from "../../experiments/release-baseline/review.mjs";
import { sourcePins, verifySources } from "../../experiments/release-baseline/sources.mjs";

const fixture = name => JSON.parse(readFileSync(
  new URL("../../experiments/release-baseline/fixtures/" + name + ".json", import.meta.url), "utf8"));
const file = (plan, path) => plan.files.find(item => item.path === path);
const declaration = ".egohygiene/release.json";

function edit(input, change) {
  const record = JSON.parse(input.files[declaration]);
  change(record);
  input.files[declaration] = JSON.stringify(record);
}

test("an empty internal repository gets a blocked inventory and no publisher", () => {
  const report = review(fixture("new"));
  assert.equal(report.repository, "first-lab/leaf");
  assert.equal(report.status, "blocked");
  assert.equal(report.evidence, "source-only");
  assert.deepEqual(report.writes, []);
  assert.deepEqual(report.files.map(item => item.path), [declaration, "CHANGELOG.md", "Taskfile.yml"]);
  assert.ok(report.files.every(item => item.action === "defer" && item.sha256 === null));
  assert.ok(report.gates.includes("empathy#101"));
  assert.throws(() => review({ ...fixture("new"), approved: true }));
  assert.throws(() => review({ ...fixture("new"), profile: "auto" }));
  assert.throws(() => review({ ...fixture("new"), files: { path: "\ud800" } }));
});

test("mixed consumer retains local versions, history, local text and legacy publisher", () => {
  const input = fixture("existing");
  const original = structuredClone(input);
  const report = review(input);
  assert.equal(report.repository, "other-lab/atlas");
  assert.deepEqual(input, original);
  assert.deepEqual(report.writes, []);
  assert.deepEqual(file(report, "Cargo.toml").roles, ["version-authority:atlas-core"]);
  assert.deepEqual(file(report, "web/package.json").roles, ["version-authority:atlas-sdk"]);
  assert.equal(file(report, "CHANGELOG.md").action, "preserve");
  assert.deepEqual(file(report, "NOTES.md").sources, ["consumer"]);
  assert.deepEqual(file(report, ".releaserc.json").conflicts, ["possible-alternate-engine"]);
  assert.deepEqual(file(report, ".github/workflows/legacy.yml").conflicts,
    ["possible-publisher", "review-trigger-overlap"]);
  assert.equal(file(report, ".github/workflows/prepare.yml").action, "defer");
  assert.ok(!JSON.stringify(report).includes("local migration instructions"));
  input.files = Object.fromEntries(Object.entries(input.files).reverse());
  assert.deepEqual(review(input), report);
  assert.deepEqual(compareSnapshots(original, input),
    { status: "blocked", preserved: true, changed: [] });
});

test("adapter ownership, shared paths and opaque workflows require review", () => {
  const input = fixture("existing");
  input.files[".release-please-manifest.json"] = "{}";
  input.files["release-please-config.json"] = "{}";
  input.files[".github/workflows/another.yaml"] = "on: workflow_dispatch";
  input.files["CHANGELOG.md"] = "# Local history\n";
  input.files["Taskfile.yml"] = "cmds: [npm publish]";
  edit(input, d => { d.components[1].version_authority.path = "Cargo.toml"; });
  const report = review(input);
  assert.deepEqual(file(report, ".release-please-manifest.json").sources, ["empathy"]);
  assert.deepEqual(file(report, "release-please-config.json").conflicts, ["adapter-owns-file"]);
  assert.deepEqual(file(report, ".github/workflows/another.yaml").conflicts, ["review-trigger-overlap"]);
  assert.deepEqual(file(report, "Cargo.toml").conflicts, ["review-shared-path"]);
  assert.deepEqual(file(report, "CHANGELOG.md").conflicts, ["review-unreleased-heading"]);
  assert.deepEqual(file(report, "Taskfile.yml").conflicts, ["possible-publisher"]);
  assert.deepEqual(report.writes, []);
});

test("compare detects inserted, removed, and altered text without disclosing it", () => {
  const original = fixture("existing");
  const after = fixture("existing");
  delete after.files["web/package.json"];
  after.files["CHANGELOG.md"] += "Extra notes";
  after.files["local.txt"] = "Private text";
  assert.deepEqual(file(review(after), "web/package.json").conflicts, ["authority-file-absent"]);
  assert.deepEqual(compareSnapshots(original, after), {
    status: "blocked", preserved: false, changed: ["CHANGELOG.md", "local.txt", "web/package.json"],
  });
  assert.throws(() => compareSnapshots(original, fixture("new")));
});

test("incomplete authority and ambiguous input cannot authorize a plan", () => {
  for (const change of [
    d => { d.repository.id = "different/repo"; },
    d => { d.schema_version = "unreviewed"; },
    d => { d.repository.release_profile = "internal-only"; },
    d => { d.components[0].version_authority.path = "../outside"; },
    d => { delete d.components[0].version_authority; },
    d => { d.components[0].version_authority.kind = "unrecognized"; },
    d => { d.components.push(d.components[0]); },
    d => { d.automation.github.workflow_path = "unrelated.yml"; },
  ]) {
    const input = fixture("existing");
    edit(input, change);
    assert.throws(() => review(input));
  }
  for (const path of ["path\\file", "/root", "sub/../file", ".git/HEAD", "changelog.md", "NOTES.md/sub", "WEB/other.json"]) {
    const input = fixture("existing");
    input.files[path] = "text";
    assert.throws(() => review(input));
  }
});

test("a local override and an external authority remain visible", () => {
  const input = fixture("existing");
  edit(input, d => {
    d.changelog.path = "sdk/CHANGELOG.md";
    d.components[0].version_authority = { kind: "external" };
  });
  input.files["sdk/CHANGELOG.md"] = "## [Unreleased]\r\n";
  const report = review(input);
  assert.deepEqual(file(report, "sdk/CHANGELOG.md").sources, ["schema"]);
  assert.deepEqual(file(report, "sdk/CHANGELOG.md").conflicts, []);
  assert.deepEqual(file(report, "CHANGELOG.md").sources, ["contract"]);
  assert.deepEqual(file(report, declaration).conflicts, ["review-authority-without-path:atlas-core"]);
  assert.equal(file(report, "Cargo.toml").action, "preserve");
});

test("source pins cannot be promoted or changed through report mutation", () => {
  const pins = sourcePins();
  assert.equal(pins.schema.commit, pins.contract.commit);
  for (const pin of Object.values(pins)) {
    assert.match(pin.commit, /^[0-9a-f]{40}$/);
    assert.match(pin.sha256, /^[0-9a-f]{64}$/);
  }
  pins.policy.commit = "main";
  assert.notEqual(review(fixture("new")).pins.policy.commit, "main");
  assert.throws(() => verifySources({}));
  assert.throws(() => verifySources({ empathy: "{}" }));
});

test("CLI reports stay read-only and parse errors do not echo input", () => {
  const script = fileURLToPath(new URL("../../experiments/release-baseline/inspect.mjs", import.meta.url));
  const run = (command, input) => spawnSync(process.execPath, [script, command], { input, encoding: "utf8" });
  const snapshot = fixture("existing");
  const result = run("review", JSON.stringify(snapshot));
  assert.equal(result.status, 0);
  assert.deepEqual(JSON.parse(result.stdout), review(snapshot));
  const pair = { before: snapshot, after: snapshot };
  const compared = run("compare", JSON.stringify(pair));
  assert.equal(compared.status, 0);
  assert.deepEqual(JSON.parse(compared.stdout), compareSnapshots(snapshot, snapshot));
  for (const [command, input] of [
    ["review", "malformed local text"],
    ["review", Buffer.concat([Buffer.from('{"repository":"org/name","profile":"workspace","files":{"note":"'),
      Buffer.from([0xff]), Buffer.from('"}}')])],
    ["verify-sources", "{}"],
    ["apply", JSON.stringify(snapshot)],
  ]) {
    const failed = run(command, input);
    assert.equal(failed.status, 1);
    assert.equal(failed.stdout, "");
    assert.ok(!failed.stderr.includes("local text"));
  }
});
