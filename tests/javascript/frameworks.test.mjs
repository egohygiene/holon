import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { inspectBuild, profiles, siteInput, stageBuild } from "../../experiments/frameworks/contract.mjs";
import { generate, generateService } from "../../experiments/frameworks/generate.mjs";

function source(path) {
  return readFileSync(new URL("../../" + path, import.meta.url), "utf8");
}

const input = JSON.parse(source("experiments/frameworks/fixture.json"));
const tokens = source("blueprints/react-vite/files/src/styles/identity-fallback.css");
const baseline = JSON.parse(source("blueprints/react-vite/blueprint.json"));

// Test the verifier with controlled output, never pass this off as a native
// framework build. The separate CLI reads the actual compilers' output.
function sample(profile, request) {
  const { assets, mount, links, routes } = siteInput(request, tokens);
  const tree = { ...assets };
  const nav = routes.map((r) => '<a href="' + r.href + '">' + r.title + "</a>").join("");
  const footer = links.map((l) => '<a href="' + l.url + '">' + l.label + "</a>").join("");
  for (const page of routes) {
    tree[page.path + "index.html"] = '<html lang="en"><head><title>' + page.title +
      '</title><meta name="description" content="' + page.summary + '"/>' +
      '<link rel="canonical" href="' + page.canonical + '"/><link rel="stylesheet" href="' + mount + 'tokens.css"/></head>' +
      '<body data-fixture="' + profile + '"><a href="#content">Skip</a><nav>' + nav +
      '</nav><main id="content"><h1>' + page.title + "</h1><p>" + page.summary +
      "</p></main><footer>" + footer + "</footer></body></html>";
  }
  return tree;
}

test("generate each project deterministically with isolated dependencies and shared Identity", () => {
  assert.equal(baseline.version, "1.0.1");
  assert.equal(baseline.files.find((f) => f.path.endsWith("identity-fallback.css")).sha256, input.identity.sha256);
  for (const profile of profiles) {
    const plan = generate(profile, input, tokens);
    assert.deepEqual(plan, generate(profile, input, tokens));
    const deps = JSON.parse(plan.files["package.json"]).devDependencies;
    assert.ok(Object.values(deps).every((v) => /^\d+\.\d+\.\d+$/.test(v)));
    const css = plan.files[profile === "sveltekit" ? "static/tokens.css" : "public/tokens.css"];
    assert.ok(css.startsWith(tokens) && css.includes(":focus-visible"));
    if (profile === "react-vite") {
      assert.equal(deps.react, baseline.toolchain.react);
      assert.equal(deps.vite, baseline.toolchain.vite);
    } else {
      assert.ok(!Object.keys(deps).some((k) => k.includes("react")));
      assert.ok(JSON.parse(plan.files["tsconfig.json"]).compilerOptions.strict);
    }
    if (profile === "astro") {
      assert.ok(plan.files["astro.config.mjs"].includes('base: "/manual/"'));
      assert.ok(plan.files["src/pages/guide.astro"].includes("<Document"));
      assert.equal(deps.svelte, undefined);
    }
    if (profile === "sveltekit") {
      assert.ok(plan.files["vite.config.js"].includes('base: "/manual"'));
      assert.ok(plan.files["vite.config.js"].includes("@sveltejs/adapter-static"));
      assert.ok(plan.files["src/routes/+layout.ts"].includes("prerender = true"));
      assert.equal(deps.astro, undefined);
    }
  }
});

test("distinct HTML snapshots share mounted static outputs and the full W01–W25 inventory", () => {
  for (const base of ["https://example.test/", "https://example.test/manual/v2/"]) {
    const fixture = { ...input, base };
    const mount = base.slice(base.indexOf("/", 8));
    const fingerprints = new Set();
    const parity = new Set();
    for (const profile of profiles) {
      const tree = sample(profile, fixture);
      const { review } = inspectBuild(fixture, tokens, tree);
      assert.throws(() => stageBuild(fixture, tokens, tree, undefined), /review/);
      // Synthetic fixture approval is confined to this test.
      const result = stageBuild(fixture, tokens, tree, review.fingerprint);
      fingerprints.add(review.fingerprint);
      parity.add(result.parity);
      const { files, manifest } = result.candidate;
      assert.equal(manifest.mechanisms.length, 25);
      assert.ok(files[mount + "sitemap.xml"].includes("<loc>" + base + "guide/</loc>"));
      assert.ok(files[mount + "guide/index.md"].includes(base + "guide/"));
      assert.equal(files["/llms-full.txt"], undefined);
      const app = JSON.parse(files[mount + "site.webmanifest"]);
      assert.equal(app.start_url, mount);
      assert.equal(app.icons[0].src, mount + "marker.png");
      assert.equal(files[mount + "marker.png"], undefined);
      for (const path of ["index.html", "guide/index.html"]) {
        const page = files[mount + path];
        assert.ok(page.includes('data-fixture="' + profile + '"'));
        assert.ok(page.includes('href="' + mount + 'site.webmanifest"'));
        assert.ok(page.includes('content="' + base + 'marker.png"'));
        assert.ok(page.includes('"@type":"WebPage"'));
      }
      assert.ok(Object.keys(files).every((path) => path.startsWith(mount)));
      for (const name of ["feed.xml", "atom.xml", "feed.json"]) {
        assert.ok(files[mount + name].includes(base + "guide/"));
        assert.ok(manifest.headers[mount].Link.includes(base + name));
      }
    }
    assert.equal(fingerprints.size, 3);
    assert.equal(parity.size, 1);
  }
});

test("reject unexpected, restricted, service-backed and out-of-budget input", () => {
  assert.throws(() => generate("other", input, tokens), /Unknown framework/);
  assert.throws(() => siteInput(input, tokens + " "), /Identity/);
  for (const mutate of [
    (x) => { x.base = "https://outside.example/"; },
    (x) => { x.base = "https://example.test/../"; },
    (x) => { x.target = "service"; },
    (x) => { x.publication.originRoot = true; },
    (x) => { x.publication.approvedPublic = "automatic"; },
    (x) => { x.pages[1].private = true; },
    (x) => { x.pages[0].title = "<iframe>"; },
    (x) => { x.pages[1].path = "../"; },
    (x) => { x.surfaces.legal = "javascript:alert()"; },
    (x) => { x.budget.maxStylesheetBytes = 1; },
    (x) => { x.budget.clientScripts = true; },
  ]) {
    const bad = JSON.parse(JSON.stringify(input));
    mutate(bad);
    assert.throws(() => generate("sveltekit", bad, tokens));
  }
});

test("reject missing, mismatched, excessive or script-dependent static output", () => {
  const tree = sample("astro", input);
  for (const mutate of [
    (t) => { delete t["guide/index.html"]; },
    (t) => { t["admin/index.html"] = "unreviewed"; },
    (t) => { t["tokens.css"] += " "; },
    (t) => { t["marker.png"] = new Uint8Array(0); },
    (t) => { t["index.html"] += "<script>go()</script>"; },
    (t) => { t["index.html"] = t["index.html"].replace('id="content"', ""); },
    (t) => { t["index.html"] = t["index.html"].replace("https://example.test/", "https://wrong.test/"); },
    (t) => { t["index.html"] = t["index.html"].replace("/manual/tokens.css", "/tokens.css"); },
    (t) => { t["index.html"] += "a".repeat(input.budget.maxPageBytes); },
  ]) {
    const candidate = { ...tree };
    mutate(candidate);
    assert.throws(() => inspectBuild(input, tokens, candidate));
  }
});

test("the service probe only exists in the separate SvelteKit Node target", () => {
  const service = { ...input, target: "service" };
  const plan = generateService(service, tokens);
  assert.equal(plan.output, "server");
  const deps = JSON.parse(plan.files["package.json"]).devDependencies;
  assert.ok(deps["@sveltejs/adapter-node"]);
  assert.equal(deps["@sveltejs/adapter-static"], undefined);
  assert.ok(plan.files["vite.config.js"].includes('out: "server"'));
  const route = "src/routes/health/+server.ts";
  assert.ok(plan.files[route].includes("prerender = false"));
  assert.ok(plan.files[route].includes("no-store"));
  assert.ok(plan.files[route].includes('trailingSlash = "always"'));
  assert.equal(generate("sveltekit", input, tokens).files[route], undefined);
  assert.throws(() => generateService(input, tokens), /explicit service/);
  assert.throws(() => inspectBuild(service, tokens, {}), /separate runtime/);
});

test("CLI separates overlays, refuses collisions, stale reviews and source drift", () => {
  const tmp = mkdtempSync(join(tmpdir(), "holon-pilots-"));
  const work = join(tmp, "projects");
  const app = fileURLToPath(new URL("../../experiments/frameworks/cli.mjs", import.meta.url));
  const run = (...args) => execFileSync(process.execPath, [app, ...args], { encoding: "utf8", stdio: "pipe" });
  const approvals = join(tmp, "approval.json");
  const output = join(tmp, "outputs");
  try {
    run("generate-service", join(tmp, "service"));
    run("generate", work);
    assert.throws(() => run("generate", work), /EEXIST/);
    for (const profile of profiles) {
      const { output: dir } = generate(profile, input, tokens);
      for (const [file, value] of Object.entries(sample(profile, input))) {
        const path = join(work, profile, dir, file);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, value);
      }
    }
    const result = JSON.parse(run("verify", work));
    const evidence = Object.fromEntries(profiles.map((id) => [id, result[id].fingerprint]));
    writeFileSync(approvals, JSON.stringify({ ...evidence, astro: "stale" }));
    assert.throws(() => run("stage", work, approvals, output), /public review/);
    writeFileSync(approvals, JSON.stringify(evidence));
    assert.throws(() => run("stage", work, approvals, join(work, "unsafe")), /outside/);
    run("stage", work, approvals, output);
    for (const id of profiles) {
      const rendered = readFileSync(join(output, id, "public/manual/guide/index.html"), "utf8");
      assert.ok(rendered.includes('data-fixture="' + id + '"'));
      const manifest = JSON.parse(readFileSync(join(output, id, "manifest.json"), "utf8"));
      assert.equal(manifest.fingerprint, evidence[id]);
    }
    writeFileSync(join(work, "astro/dist/feed.xml"), "owned");
    assert.throws(() => run("stage", work, approvals, join(tmp, "collision")), /conflicts/);
    writeFileSync(join(work, "astro/package.json"), "{}");
    assert.throws(() => run("verify", work), /source drift/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
