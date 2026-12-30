import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { digest, plan, previewChange, sourceReview } from "../../experiments/package-set/plan.mjs";
import { tokenReview } from "../../experiments/package-set/tokens.mjs";

const json = (path) => JSON.parse(readFileSync(new URL("../../" + path, import.meta.url), "utf8"));
const pack = json("blueprints/react-vite/blueprint.json");
const snapshot = json("experiments/package-set/producer.json");
const name = "@egohygiene/design-tokens";
const inputs = {
  schema: "holon.package-request/v1", profile: "static", tokens: true,
  identity: digest("synthetic Identity review"), consumer: digest("custom About component"),
  blueprint: pack.version,
};

// Synthetic opaque bytes only prove the digest boundary. No install or
// real producer approval is involved in these contract tests.
function evidence(change = {}, bytes = "synthetic archive") {
  const tarball = Buffer.from(bytes);
  const css = [":root {",
    ...["background", "surface", "darkForeground", "darkMuted", "focus",
      "highContrastForeground", "highContrastAccent"].map((key) => "  --eh-color-" + key + ": #ffffff;"),
    ...["foreground", "muted", "accentStrong", "border", "darkBackground", "darkSurface",
      "highContrastBackground", "highContrastSurface"].map((key) => "  --eh-color-" + key + ": #000000;"),
    "  --eh-typography-fontSans: sans-serif;", "  --eh-size-radiusSm: 4px;", "  --eh-size-radiusLg: 8px;",
    "}", "",
  ].join("\n");
  const receipt = JSON.stringify({
    schema: "holon.token-release/v1", owner: "egohygiene/egohygiene.io", name, version: "1.0.0",
    status: "published", license: "MIT", revision: "a".repeat(40), toolchain: snapshot.review.toolchain,
    profiles: ["static"], peers: {}, identity: inputs.identity,
    provenance: digest("synthetic provenance"), canary: digest("synthetic test"), migration: digest("notes"),
    tarball: digest(tarball), stylesheet: digest(css), ...change,
  });
  return { receipt, tarball, css, approval: digest(receipt) };
}

test("observed producer evidence remains blocked and exposes workspace dependencies", () => {
  const { review } = snapshot;
  assert.equal(review.status, "blocked");
  assert.equal(review.packages.length, 12);
  assert.ok(review.packages.every((p) => p.private && p.sourceOnlyEntry));
  assert.deepEqual(review.packages.find((p) => p.name === "@egohygiene/ui").workspaceDependencies,
    ["@egohygiene/icons", "@egohygiene/themes", "@egohygiene/utilities"]);
  const tokens = { name, version: "0.1.0", private: true, exports: { ".": "./src/index.ts" } };
  const second = { ...tokens, name: "@egohygiene/themes", dependencies: { [name]: "workspace:*" } };
  const { css } = evidence();
  assert.deepEqual(sourceReview(pack, [tokens, second], css), sourceReview(pack, [second, tokens], css));
  assert.throws(() => sourceReview(pack, [second], css), /Unresolved/);
  assert.throws(() => sourceReview(pack, [tokens, tokens], css), /unique/);
});

test("minimal opt-out and scoped opt-in keep consumer files and runtime services untouched", () => {
  const original = JSON.stringify(inputs);
  const minimal = plan(pack, { ...inputs, tokens: false });
  assert.deepEqual(minimal.manifest.dependencies, {});
  assert.equal(minimal.adapter, null);
  const candidate = plan(pack, inputs, evidence());
  assert.equal(candidate.manifest.activation, "preview-only");
  assert.deepEqual(candidate.manifest.dependencies, { [name]: "1.0.0" });
  assert.ok(candidate.adapter.includes("var(--eh-color-accentStrong)"));
  assert.ok(candidate.adapter.includes("prefers-contrast: more"));
  assert.ok(!candidate.adapter.includes("#ffffff"));
  assert.equal(JSON.stringify(inputs), original);
  assert.deepEqual(candidate, plan(pack, inputs, evidence()));
  const service = { ...inputs, profile: "service" };
  assert.throws(() => plan(pack, service, evidence()), /profile/);
  const qualified = plan(pack, service, evidence({ profiles: ["static", "service"] }));
  assert.equal(qualified.manifest.profile, "service");
  assert.deepEqual(qualified.manifest.dependencies, candidate.manifest.dependencies);
  assert.throws(() => previewChange(candidate, qualified), /inputs changed/);
});

test("explicit pin changes can be previewed both ways while edits and repacks stop reconciliation", () => {
  const before = plan(pack, inputs, evidence());
  const after = plan(pack, inputs, evidence({ version: "2.0.0" }, "new bytes"));
  const change = previewChange(before, after);
  const undo = previewChange(after, before);
  assert.equal(change.before, undo.after);
  assert.equal(change.after, undo.before);
  assert.deepEqual(change.writes, []);
  assert.equal(change.proposed, "2.0.0");
  assert.throws(() => previewChange(before, plan(pack, inputs, evidence({}, "repacked"))), /Same version/);
  const edited = plan(pack, { ...inputs, consumer: digest("local edit") }, evidence());
  assert.throws(() => previewChange(before, edited), /inputs changed/);
});

test("release, content, ownership, toolchain and supply chain claims are independently checked", () => {
  for (const change of [
    { version: "0.1.0-review.0" }, { version: "workspace:*" }, { version: "^1.0.0" },
    { version: "latest" }, { status: "private" }, { status: "deprecated" }, { status: "unpublished" },
    { license: "UNLICENSED" }, { owner: "unknown" }, { name: "@egohygiene/consent" },
    { identity: digest("other project") }, { provenance: "" }, { migration: null }, { canary: null },
    { toolchain: { ...snapshot.review.toolchain, vite: "8.2.0" } }, { peers: { react: "*" } },
    { profiles: ["static", "unknown"] }, { postinstall: "unreviewed" },
  ]) assert.throws(() => plan(pack, inputs, evidence(change)));
  for (const change of [
    { approval: digest("stale") }, { css: "other" }, { tarball: Buffer.from("different") },
  ]) assert.throws(() => plan(pack, inputs, { ...evidence(), ...change }));
  assert.throws(() => plan(pack, { ...inputs, tokens: false }, evidence()));
  assert.throws(() => plan(pack, { ...inputs, analytics: true }, evidence()));
});

test("21 text pairs meet the floor and missing, ambiguous or low-contrast tokens stop the preview", () => {
  const { css } = evidence();
  for (const result of Object.values(tokenReview(css).textContrast)) {
    assert.equal(result.pairs, 7);
    assert.equal(result.minimum, 21);
  }
  assert.throws(() => tokenReview(css.replace("sans-serif", "url(external)")), /Ambiguous/);
  assert.throws(() => tokenReview(css.replace("accentStrong", "unknown")), /Missing/);
  assert.throws(() => tokenReview(css.replace("accentStrong", "foreground")), /Ambiguous/);
  assert.throws(() => tokenReview(css.replace("focus: #ffffff", "focus: #000000")), /contrast/);
});

test("CLI reads only the selected inputs and refuses a modified artifact", () => {
  const root = mkdtempSync(join(tmpdir(), "holon-token-preview-"));
  const cli = fileURLToPath(new URL("../../experiments/package-set/cli.mjs", import.meta.url));
  const run = (hash) => JSON.parse(execFileSync(process.execPath, [cli, "preview", root, hash],
    { encoding: "utf8", stdio: "pipe" }));
  try {
    const sample = evidence();
    const put = (name, contents) => writeFileSync(join(root, name), contents);
    put("request.json", JSON.stringify(inputs));
    put("receipt.json", sample.receipt);
    put("package.tgz", sample.tarball);
    put("styles.css", sample.css);
    assert.deepEqual(run(sample.approval), plan(pack, inputs, sample));
    put("package.tgz", "replaced");
    assert.throws(() => run(sample.approval), /drift/);
    put("request.json", JSON.stringify({ ...inputs, tokens: false }));
    assert.deepEqual(run("-").manifest.dependencies, {});
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
