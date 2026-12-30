import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { benchmark, inspect } from "../../experiments/bolt/review.mjs";
import { collect } from "../../experiments/bolt/collect.mjs";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
const root = fileURLToPath(new URL("../../blueprints/react-vite/files", import.meta.url));
const cli = fileURLToPath(new URL("../../experiments/bolt/cli.mjs", import.meta.url));
const example = read("examples/react-vite-site.manifest.json");
const pack = read("blueprints/react-vite/blueprint.json");
const css = read("blueprints/react-vite/files/src/styles/identity-fallback.css");
const brief = benchmark(example, pack, css);

test("only the pinned neutral example enters a local brief", () => {
  assert.equal(brief.request.includes(JSON.parse(example).parameters.site_title), true);
  assert.doesNotMatch(JSON.stringify(brief), /ghcr\.io|egohygiene\/|canonical_url|preserve_paths/);
  for (const part of [0, 1, 2]) {
    const args = [example, pack, css];
    args[part] += " ";
    assert.throws(() => benchmark(...args), /drift|changed/);
  }
  assert.deepEqual(JSON.parse(execFileSync(process.execPath, [cli, "brief"], { encoding: "utf8" })), brief);
});

test("repeatable pack inspection reports only observed source markers", () => {
  const result = inspect(collect(root), brief);
  assert.deepEqual(JSON.parse(execFileSync(process.execPath, [cli, "inspect", root], { encoding: "utf8" })), result);
  const saved = JSON.parse(read("experiments/bolt/public-sources.json"));
  assert.deepEqual(result, saved.holon.result);
  assert.equal(result.execution, "none");
  assert.deepEqual(result.dependencies, { total: 2, exact: 2 });
  assert.deepEqual(result.development, { total: 10, exact: 10 });
  assert.deepEqual(result.lockfiles, ["pnpm-lock.yaml"]);
  assert.equal(result.testFiles, 1);
  assert.ok(result.pins.every((p) => p.matches));
  assert.ok(Object.values(result.markers).every(Boolean));
  assert.match(result.inspectedSha256, /^[a-f0-9]{64}$/);
});

test("untrusted scripts, dependency values, filenames and test-only markers stay out of reports", () => {
  const files = {
    "package.json": JSON.stringify({
      dependencies: { privateName: "file:privateDir", react: "^19.2.8" },
      scripts: { postinstall: "neverExecute", test: "privateName" },
    }),
    "src/privateDir.ts": "throw Error('neverExecute')",
    "src/view.spec.tsx": "<main><nav aria-label='Example'></nav></main>",
  };
  const first = inspect(files, brief);
  assert.doesNotMatch(JSON.stringify(first), /privateName|privateDir|neverExecute/);
  assert.equal(first.markers.navigation, false);
  assert.equal(first.markers.main, false);
  assert.equal(first.dependencies.exact, 0);
  assert.equal(first.lifecycleReview, true);
  assert.deepEqual(first.commands, ["test"]);
  files["src/privateDir.ts"] += " ";
  assert.notEqual(inspect(files, brief).inspectedSha256, first.inspectedSha256);
  assert.throws(() => inspect({ "package.json": '{"dependencies":{"bad":true}}' }, brief));
});

test("reader omits unrelated files and rejects oversized or linked inputs", () => {
  const dir = mkdtempSync(join(tmpdir(), "holon-brief-"));
  try {
    writeFileSync(join(dir, "package.json"), "{}");
    writeFileSync(join(dir, ".env"), "excluded");
    mkdirSync(join(dir, "src"));
    const file = join(dir, "src", "index.ts");
    writeFileSync(file, "export {}");
    assert.deepEqual(Object.keys(collect(dir)), ["package.json", "src/index.ts"]);
    writeFileSync(file, "a".repeat(1024 * 1024 + 1));
    assert.throws(() => collect(dir), /size/);
    rmSync(file);
    if (process.platform !== "win32") {
      symlinkSync(join(dir, ".env"), file);
      assert.throws(() => collect(dir), /Unexpected source/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
