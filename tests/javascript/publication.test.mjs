import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { select } from "../../tools/publication/negotiate.mjs";
import { inspect, publish, verify } from "../../tools/publication/publish.mjs";
import { sha256, siteSuite, zensicalPages } from "../../tools/publication/source.mjs";
import { measure } from "../../tools/publication/measure.mjs";

const policy = {
  revision: "3cb0b555c50671b043f6192faf7b5576f4d77029",
  generatedAt: "2026-12-28T15:00:00Z",
  originRoot: true,
  maxBytes: 4096,
};

// A small static renderer for comparisons and contract tests only.
// Native site builds exercise the same API via the CLI.
function htmlPage(url, title, intro, body) {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<link rel="canonical" href="' + url + '"><title>' + title +
    '</title></head><body><main><h1>' + title + "</h1><p>" + intro +
    "</p>" + body + "</main></body></html>\n";
}

function fixture(name = "generic", prefix = "") {
  const filename = "../../examples/site-suite-" + name + ".manifest.json";
  const { parameters } = JSON.parse(readFileSync(new URL(filename, import.meta.url), "utf8"));
  const content = JSON.stringify(parameters.site_suite_content);
  const base = parameters.canonical_url + prefix;
  const profile = JSON.stringify({ schema: "holon.materialized-site-suite/v1" });
  const { title, introduction, pages } = parameters.site_suite_content.documentation;
  const links = pages.map((p) => '<li><a href="' + p.slug + '/">' + p.title + "</a> — " + p.summary + "</li>");
  const html = {
    "docs/": htmlPage(base + "docs/", title, introduction, "<ul>" + links.join("") + "</ul>"),
  };
  for (const page of pages) {
    const key = "docs/" + page.slug + "/";
    const body = page.body.replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>");
    html[key] = htmlPage(base + key, page.title, page.summary, "<p>" + body + "</p>");
  }
  return {
    content, html, profile, settings: JSON.stringify({ canonical_url: base }),
    receipt: JSON.stringify({
      schema: "holon.site-suite-artifact/v1",
      content_sha256: sha256(content), profile_sha256: sha256(profile),
      routes: { documentation: "/docs/" },
    }),
  };
}

// Auto-approve only controlled test fixtures. Operators review the digest separately.
function approve(site, options = {}) {
  const input = { ...policy, ...options };
  return { ...input, approvedPublic: inspect(site, input).fingerprint };
}

for (const name of ["generic", "optiflow"]) {
  test(name + " projects the reviewed Zensical hub, pages and metadata in stable order", () => {
    const input = fixture(name);
    const site = siteSuite(input);
    const reviewed = approve(site);
    const result = publish(site, reviewed);
    const { manifest, files } = result;
    const { documentation } = JSON.parse(input.content);
    verify(site, reviewed, result);
    assert.deepEqual(manifest.mechanisms.map((r) => r.id),
      Array.from({ length: 25 }, (_, i) => "W" + String(i + 1).padStart(2, "0")));
    assert.deepEqual(manifest.mechanisms.filter((r) => r.status === "generated").map((r) => r.id),
      ["W12", "W13"]);
    assert.deepEqual(manifest.mechanisms[12].evidence, { eligible: 3, rendered: 3 });
    assert.equal(manifest.mechanisms[11].evidence.mode, "aggregate");
    assert.equal(Object.keys(files).length, 4);
    assert.ok(files["/docs/index.md"].startsWith("# " + documentation.title + "\n\n" +
      documentation.introduction + "\n\n"));
    for (const page of documentation.pages) {
      const path = "docs/" + page.slug + "/";
      const url = site.base + path;
      const body = files["/" + path + "index.md"];
      assert.ok(body.startsWith("# " + page.title + "\n\n" + page.summary + "\n\n" + page.body + "\n"));
      assert.ok(body.includes("[Canonical page](" + url + ")"));
      assert.ok(body.includes(policy.revision));
      assert.ok(files["/docs/index.md"].includes("](" + url + "index.md)"));
      assert.ok(files["/llms-full.txt"].includes(body));
      assert.equal(manifest.headers["/" + path].Link,
        "<" + url + 'index.md>; rel="alternate"; type="text/markdown"');
    }
    assert.equal(manifest.headers["/llms-full.txt"]["Content-Type"], "text/markdown; charset=utf-8");
    assert.equal(manifest.headers["/docs/index.md"]["X-Robots-Tag"], "noindex");
    assert.equal(manifest.headers["/docs/index.md"].Link,
      "<" + site.base + 'docs/>; rel="canonical"');
    for (const { path, bytes, sha256: hash } of manifest.artifacts) {
      assert.equal(bytes, Buffer.byteLength(files[path]));
      assert.equal(hash, sha256(files[path]));
    }
    assert.equal(manifest.mechanisms[11].evidence.bytes, Buffer.byteLength(files["/llms-full.txt"]));
    site.pages.reverse();
    assert.equal(JSON.stringify(publish(site, reviewed)), JSON.stringify(result));
    const sample = measure(site, result, 2);
    assert.equal(sample.results.length, 3);
    for (const { html, markdown } of sample.results) {
      for (const metric of [html, markdown]) {
        assert.ok(metric.bytes > 0 && metric.estimatedTokens > 0 && metric.microsecondsPerRequest >= 0);
      }
    }
  });
}

test("keep subpath alternates and enforce exact UTF-8 budget and origin authority", () => {
  const site = siteSuite(fixture("generic", "manual/v1/"));
  const exact = publish(site, approve(site)).manifest.mechanisms[11].evidence.bytes;
  const full = publish(site, approve(site, { maxBytes: exact }));
  assert.ok(full.files["/llms-full.txt"]);
  assert.ok(full.files["/manual/v1/docs/index.md"].includes("/manual/v1/docs/materialization/index.md"));
  assert.equal(full.files["/manual/v1/llms-full.txt"], undefined);
  for (const [options, reason] of [
    [{ maxBytes: exact - 1 }, "over-budget"],
    [{ originRoot: false }, "no-origin-authority"],
  ]) {
    const result = publish(site, approve(site, options));
    assert.equal(result.manifest.mechanisms[11].evidence.reason, reason);
    assert.equal(result.files["/llms-full.txt"], undefined);
    assert.equal(result.manifest.headers["/llms-full.txt"], undefined);
    assert.equal(result.files["/manual/v1/docs/index.md"], full.files["/manual/v1/docs/index.md"]);
  }
});

test("deep routes, redirects and unsupported pages have an explicit disposition", () => {
  const site = siteSuite(fixture());
  const target = "docs/a/b/";
  site.pages.push({ path: target, kind: "markdown", markdown: "# Nested\n" },
    { path: "old/", kind: "redirect", target },
    { path: "status/", kind: "generated" }, { path: "video/", kind: "unsupported" });
  for (const page of site.pages.slice(3)) site.html[page.path] = htmlPage(site.base + page.path, "Page", "", "");
  const result = publish(site, approve(site));
  assert.deepEqual(result.manifest.mechanisms[12].evidence, { eligible: 4, rendered: 7 });
  assert.ok(result.files["/docs/a/b/index.md"]);
  const redirect = result.manifest.routes.find((r) => r.path === "old/");
  assert.equal(redirect.redirect, site.base + target);
  assert.throws(() => select(redirect, "text/markdown"), /redirects/);
  for (const path of ["old/", "video/", "status/"]) {
    assert.equal(result.files["/" + path + "index.md"], undefined);
    assert.equal(result.manifest.headers["/" + path], undefined);
  }
  site.pages[4].target = "old/";
  assert.throws(() => inspect(site, policy), /redirect/);
});

test("approval is bound to the current build, route set, metadata, policy and output", () => {
  const site = siteSuite(fixture());
  const reviewed = approve(site);
  assert.throws(() => publish(site, policy), /review/);
  assert.throws(() => publish(site, { ...reviewed, originRoot: false }), /review/);
  for (const change of [
    (s) => { delete s.html["docs/"]; },
    (s) => { s.html["docs/extra/"] = s.html["docs/"]; },
    (s) => { s.html["docs/"] += "changed"; },
    (s) => { s.html["docs/"] = s.html["docs/"].replace("</head>", '<link type="text/markdown"></head>'); },
    (s) => { s.pages[1].markdown += "changed"; },
    (s) => { s.pages.push(s.pages[0]); },
    (s) => { s.html["docs/"] = s.html["docs/"].replace("canonical", "alternate"); },
    (s) => { s.html["docs/"] = s.html["docs/"].replace("https:", "http:"); },
  ]) {
    const candidate = siteSuite(fixture());
    change(candidate);
    assert.throws(() => publish(candidate, reviewed));
  }
  for (const change of [
    (r) => { delete r.files["/docs/index.md"]; },
    (r) => { r.files["/llms-full.txt"] += "stale"; },
    (r) => { r.files["/unexpected.md"] = "extra"; },
    (r) => { delete r.manifest.headers["/docs/"]; },
    (r) => { r.manifest.mechanisms[12].evidence.eligible = 0; },
  ]) {
    const result = publish(site, reviewed);
    change(result);
    assert.throws(() => verify(site, reviewed, result));
  }
  const input = fixture();
  assert.throws(() => siteSuite({ ...input, content: input.content + "\n" }), /receipt/);
  assert.throws(() => siteSuite({ ...input, profile: input.profile + "\n" }), /receipt/);
});

test("exclude other surfaces and reject restricted, hidden and ambiguous material", () => {
  const input = fixture();
  const source = JSON.parse(input.content);
  source.legal.introduction = "private-canary";
  source.garden = { note: "private-canary" };
  input.content = JSON.stringify(source);
  input.receipt = JSON.stringify({ ...JSON.parse(input.receipt), content_sha256: sha256(input.content) });
  const site = siteSuite(input);
  assert.ok(!JSON.stringify(publish(site, approve(site))).includes("private-canary"));
  for (const key of ["draft", "private", "session", "garden", "buildOnly", "hidden"]) {
    const doc = JSON.parse(input.content).documentation;
    doc.pages[0][key] = true;
    assert.throws(() => zensicalPages(doc, site.base), /fields/);
    site.pages[0].kind = key;
    assert.throws(() => inspect(site, policy), /public/);
  }
  for (const body of ["<!--private-->", "---\ndraft: true\n---", "{{ secrets }}", "[link](hidden.md)",
    "[bad](javascript:evil)", "[hidden]: https://site.test/", "![asset](../secret.png)"]) {
    const doc = JSON.parse(input.content).documentation;
    doc.pages[0].body = body;
    assert.throws(() => zensicalPages(doc, site.base), body);
  }
});

test("resolve source-relative links and preserve approved absolute assets", () => {
  const doc = JSON.parse(fixture().content).documentation;
  doc.pages[0].body = "[Hub](index.md) [Next](site-profiles.md#setup) ![icon](https://site.test/icon.png)";
  const page = zensicalPages(doc, "https://site.test/base/")[1];
  assert.ok(page.markdown.includes("[Hub](https://site.test/base/docs/index.md)"));
  assert.ok(page.markdown.includes("[Next](https://site.test/base/docs/site-profiles/index.md#setup)"));
  assert.ok(page.markdown.includes("![icon](https://site.test/icon.png)"));
});

test("reject unsafe URL parts and ambiguous policy values before approval", () => {
  const site = siteSuite(fixture());
  for (const base of ["http://site.test/", "https://a@site.test/", "https://site.test/a/../",
    "https://site.test/%2e%2e/", "https://site.test/?token=x", "https://site.test//", "https://site.test"]) {
    assert.throws(() => inspect({ ...site, base }, policy), /HTTPS/);
  }
  for (const change of [{ originRoot: "yes" }, { maxBytes: 0 }, { maxBytes: 1.5 },
    { revision: "main" }, { generatedAt: "2026-02-30T12:00:00Z" }]) {
    assert.throws(() => inspect(site, { ...policy, ...change }), /UTC/);
  }
  for (const path of ["../", "docs/../", "//", "docs/a%2Fb/", "file.md"]) {
    site.pages[0].path = path;
    assert.throws(() => inspect(site, policy), /route/);
  }
});

test("negotiated responses keep resource identity, availability and cache separation", () => {
  const row = inspect(siteSuite(fixture()), policy).routes[0];
  const md = select(row, "text/markdown", "Origin");
  assert.equal(md.headers["Content-Location"], row.canonical + "index.md");
  assert.equal(md.headers["Content-Type"], "text/markdown; charset=utf-8");
  assert.equal(md.headers.Vary, "Origin, Accept");
  assert.equal(md.headers.Link, "<" + row.canonical + '>; rel="canonical"');
  const html = select(row, "*/*");
  assert.equal(html.headers["Content-Location"], undefined);
  assert.equal(html.headers["Content-Type"], "text/html; charset=utf-8");
  assert.equal(html.headers.Vary, "Accept");
  const unavailable = { ...row, kind: "unsupported" };
  assert.equal(select(unavailable, "text/html").headers.Link, undefined);
  const rejected = select(unavailable, "text/markdown");
  assert.equal(rejected.status, 406);
  assert.equal(rejected.headers["Cache-Control"], "no-store");
  assert.equal(rejected.headers.Vary, "Accept");
});

test("CLI stages only reviewed files and rejects overwrites, drift and excess routes", () => {
  const work = mkdtempSync(join(tmpdir(), "holon-publication-"));
  const root = join(work, "suite");
  const output = join(work, "output");
  const policyPath = join(work, "policy.json");
  function put(path, body) {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
  }
  function run(command, ...args) {
    const cli = fileURLToPath(new URL("../../tools/publication/cli.mjs", import.meta.url));
    return execFileSync(process.execPath, [cli, command, root, policyPath, ...args],
      { encoding: "utf8", stdio: "pipe" });
  }
  try {
    const input = fixture();
    put("site-docs/content.json", input.content);
    put("site-docs/settings.json", input.settings);
    put("holon.site-suite.json", input.profile);
    put("dist/site-suite.manifest.json", input.receipt);
    for (const [path, html] of Object.entries(input.html)) put("dist/" + path + "index.html", html);
    const { title, introduction, pages } = JSON.parse(input.content).documentation;
    const links = pages.map((p) => "- [" + p.title + "](" + p.slug + ".md) — " + p.summary);
    put("site-docs/.generated/docs/index.md", "# " + title + "\n\n" + introduction + "\n\n" + links.join("\n") + "\n");
    for (const p of pages) {
      put("site-docs/.generated/docs/" + p.slug + ".md",
        "# " + p.title + "\n\n" + p.summary + "\n\n" + p.body.trimEnd() + "\n");
    }
    writeFileSync(policyPath, JSON.stringify(policy));
    const review = JSON.parse(run("inspect"));
    assert.throws(() => run("build", output), /public review/);
    writeFileSync(policyPath, JSON.stringify({ ...policy, approvedPublic: review.fingerprint }));
    assert.throws(() => run("build", join(root, "dist", "stage")), /outside/);
    run("build", output);
    run("verify", output);
    assert.equal(JSON.parse(run("measure")).results.length, 3);
    assert.equal(readFileSync(join(root, "dist", "docs", "index.html"), "utf8"), input.html["docs/"]);
    assert.throws(() => run("build", output), /EEXIST/);
    const headersPath = join(output, "_headers");
    const headers = readFileSync(headersPath, "utf8");
    assert.ok(headers.includes('/docs/\n  Link: <https://holon.egohygiene.io/docs/index.md>; rel="alternate"; type="text/markdown"'));
    assert.ok(headers.includes("/llms-full.txt\n  Content-Type: text/markdown; charset=utf-8"));
    writeFileSync(headersPath, "");
    assert.throws(() => run("verify", output), /header drift/);
    writeFileSync(headersPath, headers);
    writeFileSync(join(output, "public", "llms-full.txt"), "stale");
    assert.throws(() => run("verify", output), /stale/);
    writeFileSync(policyPath, JSON.stringify({ ...policy, originRoot: false }));
    put("dist/llms-full.txt", "old corpus");
    assert.throws(() => run("inspect"), /Existing corpus/);
    rmSync(join(root, "dist", "llms-full.txt"));
    put("site-docs/.generated/docs/index.md", "wrong source");
    assert.throws(() => run("inspect"), /disagree/);
    put("dist/docs/surprise.html", "extra");
    assert.throws(() => run("inspect"), /Undeclared/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
