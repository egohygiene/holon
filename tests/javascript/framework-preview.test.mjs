import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { profiles, siteInput } from "../../experiments/frameworks/contract.mjs";
import { generate } from "../../experiments/frameworks/generate.mjs";
import { probePreview, probeService } from "../../experiments/frameworks/preview.mjs";

const cli = fileURLToPath(new URL("../../experiments/frameworks/cli.mjs", import.meta.url));
const input = JSON.parse(readFileSync(join(dirname(cli), "fixture.json"), "utf8"));
const tokens = readFileSync(join(dirname(cli), "../../blueprints/react-vite/files/src/styles/identity-fallback.css"), "utf8");

async function run(...args) {
  const { stdout } = await promisify(execFile)(process.execPath, [cli, ...args], { timeout: 15000 });
  return stdout && JSON.parse(stdout);
}

async function loopback(t, handler) {
  const server = createServer(handler);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  return String(server.address().port);
}

// Exercise the CLI with a synthetic disk tree and an independent HTTP response map.
for (const mount of ["/", "/manual/"]) {
  test("probe checks the selected build and direct routes at " + mount, async (t) => {
    const tmp = mkdtempSync(join(tmpdir(), "holon-preview-"));
    t.after(() => rmSync(tmp, { recursive: true, force: true }));
    const work = join(tmp, "projects");
    const flags = mount === "/" ? ["--root"] : [];
    await run(...flags, "generate", work);
    const fixture = { ...input, base: "https://example.test" + mount };
    const { routes, links, assets } = siteInput(fixture, tokens);
    const pages = new Map();
    const nav = [...routes.map((r) => r.href), ...links.map((l) => l.url)]
      .map((href) => '<a href="' + href + '">Link</a>').join("");
    for (const page of routes) {
      const html = '<html lang="en"><head><title>' + page.title + '</title><meta name="description" content="' +
        page.summary + '"><link rel="canonical" href="' + page.canonical + '"><link rel="stylesheet" href="' +
        mount + 'tokens.css"></head><body><a href="#content">Skip</a><nav>' + nav + '</nav><main id="content"><h1>' +
        page.title + '</h1><p>' + page.summary + '</p></main><footer></footer></body></html>';
      pages.set(page.href, ["text/html; charset=utf-8", html]);
    }
    for (const [name, value] of Object.entries(assets)) {
      pages.set(mount + name, [name.endsWith(".png") ? "image/png" : "text/css", value]);
    }
    for (const profile of profiles) {
      const dist = join(work, profile, generate(profile, fixture, tokens).output);
      mkdirSync(join(dist, "guide"), { recursive: true });
      for (const page of routes) writeFileSync(join(dist, page.path, "index.html"), pages.get(page.href)[1]);
      for (const [path, body] of Object.entries(assets)) writeFileSync(join(dist, path), body);
    }
    const verified = await run(...flags, "verify", work);
    assert.deepEqual(Object.keys(verified), profiles);
    const visited = [];
    const port = await loopback(t, (req, res) => {
      visited.push(req.url);
      const [type, body] = pages.get(req.url) ?? ["text/plain", "missing"];
      res.writeHead(200, { "Content-Type": type }).end(body);
    });
    for (const id of profiles) {
      visited.length = 0;
      const report = await run(...flags, "probe", work, id, port);
      assert.deepEqual(Object.keys(report), [id]);
      assert.deepEqual(visited, [mount, mount + "guide/", mount + "tokens.css", mount + "marker.png"]);
      assert.deepEqual(report[id].preview.map((r) => r.path), visited);
      assert.equal(report[id].digest, verified[id].digest);
      assert.deepEqual(report[id].routes, routes.map((r) => r.canonical));
      assert.ok(report[id].preview.every((r) => r.bytes > 0 && /^[a-f0-9]{64}$/.test(r.sha256)));
    }
    await assert.rejects(run(...flags, "probe", work, "unknown", port), /Usage/);
    if (flags.length) await assert.rejects(run("probe", work, "astro", port), /source drift/);
    assert.equal(visited.length, 4);

    // Only these synthetic pages get automatic approval, confined to this test.
    const approvals = join(tmp, "approval.json");
    const stage = join(tmp, "stage");
    writeFileSync(approvals, JSON.stringify(Object.fromEntries(profiles.map((id) => [id, verified[id].fingerprint]))));
    await run(...flags, "stage", work, approvals, stage);
    for (const id of profiles) {
      const page = readFileSync(join(stage, id, "public" + mount, "guide/index.html"), "utf8");
      assert.ok(page.includes('href="' + mount + 'site.webmanifest"'));
    }
    const dist = generate("astro", fixture, tokens).output;
    writeFileSync(join(work, "astro", dist, "index.html"), Buffer.from([255]));
    await assert.rejects(run(...flags, "probe", work, "astro", port), /Invalid UTF-8/);
    assert.equal(visited.length, 4);
  });
}

test("reject redirect, wrong MIME, substituted, oversized and short bodies", async (t) => {
  const replies = [
    [302, { Location: "/redirected" }, ""],
    [200, { "Content-Type": "text/plain" }, "page"],
    [200, { "Content-Type": "text/html", "Content-Encoding": "gzip" }, "page"],
    [200, { "Content-Type": "text/html" }, "oops"],
    [200, { "Content-Type": "text/html" }, "page!"],
    [200, { "Content-Type": "text/html" }, "pag"],
  ];
  const port = await loopback(t, (req, res) => {
    assert.equal(req.url, "/manual/");
    const [status, headers, body] = replies.shift();
    res.writeHead(status, headers).end(body);
  });
  for (const pattern of [/status/, /media type/, /encoding/, /content differs/, /content differs/, /Incomplete/]) {
    await assert.rejects(probePreview(port, "/manual/", { "index.html": "page" }), pattern);
  }
  assert.equal(replies.length, 0);
});

test("service requires an uncached 204 on the selected mount and a numeric port", async (t) => {
  const port = await loopback(t, (req, res) => {
    if (req.url === "/manual/health/") res.writeHead(204, { "Cache-Control": "no-store" });
    else res.writeHead(204);
    res.end();
  });
  const report = await run("probe-service", port);
  assert.equal(report.status, 204);
  assert.equal(report.bytes, 0);
  assert.equal(report.path, "/manual/health/");
  await assert.rejects(probeService(port, "/"), /uncached/);
  for (const bad of ["//", "/../", "/docs", "http://example.test/", "/?x=/"]) {
    await assert.rejects(probeService(port, bad), /directory mount/);
    await assert.rejects(probePreview(port, bad, {}), /directory mount/);
  }
  for (const bad of ["0", "65536", "80/path", "user@localhost", "1e3", "http://example.test"]) {
    await assert.rejects(probeService(bad, "/manual/"), /numeric loopback port/);
  }
});
