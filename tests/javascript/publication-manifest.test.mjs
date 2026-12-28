import assert from "node:assert/strict";
import test from "node:test";
import { crc32 } from "node:zlib";

import { iconPath, pngInfo, webManifest } from "../../tools/publication/manifest.mjs";
import { inspect, publish, verify } from "../../tools/publication/publish.mjs";
import { select } from "../../tools/publication/negotiate.mjs";
import { fixturePng } from "../fixtures/publication/marker.mjs";

const png = fixturePng;
const base = "https://site.test/project/";
const routes = [{ path: "docs/", kind: "markdown", canonical: base + "docs/" }];
const config = () => ({ name: "Guide", start: "docs/", icons: [{ path: "icons/guide.png", data: png() }] });

test("manifest links and mounted PNG evidence match the reviewed bytes", () => {
  const bytes = png();
  const wrapped = new Uint8Array(bytes.length + 8);
  wrapped.set(bytes, 7);
  assert.deepEqual(pngInfo(wrapped.subarray(7, 7 + bytes.length)), { width: 16, height: 16 });
  const result = webManifest(config(), { base, routes });
  assert.deepEqual(result, webManifest(config(), { base, routes }));
  assert.deepEqual(JSON.parse(result.body), {
    name: "Guide", id: "/project/", start_url: "/project/docs/", scope: "/project/", display: "browser",
    icons: [{ src: "/project/icons/guide.png", sizes: "16x16", type: "image/png" }],
  });
  assert.deepEqual(result.assets, [{
    path: "/project/icons/guide.png", bytes: 340, type: "image/png",
    sha256: "fdbe2e152dc9731491c3091551724ecf813dcda58fda2e3be259d218f430bd30",
  }]);
  assert.deepEqual(result.links, [
    '<https://site.test/project/site.webmanifest>; rel="manifest"; type="application/manifest+json"',
    '<https://site.test/project/icons/guide.png>; rel="icon"; type="image/png"; sizes="16x16"',
  ]);
  const root = "https://site.test/";
  const home = webManifest({ ...config(), start: "" }, {
    base: root, routes: [{ kind: "markdown", canonical: root, path: "" }],
  });
  assert.equal(JSON.parse(home.body).start_url, "/");
  assert.equal(home.assets[0].path, "/icons/guide.png");
});

test("reject unreviewed routes, aliases, invented display options and path tricks", () => {
  for (const bad of ["http://site.test/", "https://private@site.test/", base + "../", base + "#fragment"]) {
    assert.throws(() => webManifest(config(), { base: bad, routes }));
  }
  for (const change of [
    { start: "draft/" }, { start: "/docs/" }, { name: "" }, { name: "untrusted\nheader" },
    { icons: [] }, { icons: Array(9).fill(config().icons[0]) }, { display: "fullscreen" },
    { icons: [{ ...config().icons[0], type: "image/jpeg" }] },
    { icons: [...config().icons, ...config().icons] },
  ]) {
    assert.throws(() => webManifest({ ...config(), ...change }, { base, routes }));
  }
  for (const change of [{ kind: "redirect" }, { kind: "unsupported" }, { canonical: "https://other.test/" }]) {
    assert.throws(() => webManifest(config(), { base, routes: [{ ...routes[0], ...change }] }));
  }
  for (const path of ["../logo.png", "/a.png", "//site.test/a.png", "a.svg", "logo.png#x",
    "dir%2Flogo.png", "icons//icon.png", "bad\\icon.png", "name\n.png"]) {
    assert.throws(() => iconPath(path));
  }
});

test("PNG validation checks the entire file including chunk CRC, decoded length and zlib payload", () => {
  const broken = png();
  broken[65] ^= 1;
  const truncated = png().subarray(0, 32);
  for (const data of [null, "text", new Uint8Array(50), broken, truncated, Uint8Array.from([...png(), 0])]) {
    assert.throws(() => pngInfo(data));
  }
  for (const [offset, value] of [[16, 0], [16, 15], [20, 4096]]) {
    const bytes = png();
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    view.setUint32(offset, value);
    view.setUint32(29, crc32(bytes.subarray(12, 29)));
    assert.throws(() => pngInfo(bytes));
  }
  const corrupt = png();
  const view = new DataView(corrupt.buffer, corrupt.byteOffset, corrupt.length);
  const end = 41 + view.getUint32(33);
  corrupt[end - 1] ^= 1;
  view.setUint32(end, crc32(corrupt.subarray(37, end)));
  assert.throws(() => pngInfo(corrupt));
});

function example() {
  const canonical = base + "docs/";
  const site = {
    base,
    html: {
      "docs/": '<html><head><link rel="canonical" href="' + canonical + '">' +
        "</head><body><h1>Examples &amp; tips</h1><p>Start here.</p></body></html>",
      "old/": "<head></head>",
    },
    pages: [
      { path: "docs/", kind: "markdown", markdown: "# Examples & tips\n\nStart here.\n" },
      { path: "old/", kind: "redirect", target: "docs/" },
    ],
    readAsset: (path) => {
      assert.ok(["icons/guide.png", "preview.png"].includes(path));
      return png();
    },
  };
  const policy = {
    originRoot: false, generatedAt: "2026-12-28T00:00:00Z", revision: "a".repeat(40), maxBytes: 4096,
    discovery: {
      schema: "holon.discovery/v1",
      app: { name: "Guide", start: "docs/", icons: [{ path: "icons/guide.png" }] },
      pageMetadata: { structured: true, social: { image: "preview.png", alt: 'Diagonal "line" & dots' } },
    },
  };
  return { site, policy };
}

test("stage only reviewed HTML, using canonical text and verified mounted assets", () => {
  const { site, policy } = example();
  const original = site.html["docs/"];
  policy.approvedPublic = inspect(site, policy).fingerprint;
  const output = publish(site, policy);
  verify(site, policy, output);
  const { files, manifest } = output;
  const path = "/project/docs/";
  const page = files[path + "index.html"];
  assert.equal(site.html["docs/"], original);
  assert.ok(page.endsWith(original.slice(original.indexOf("</head>"))));
  assert.ok(page.includes('<link rel="manifest" type="application/manifest+json" href="/project/site.webmanifest">'));
  assert.ok(page.includes('href="/project/icons/guide.png" sizes="16x16"'));
  assert.ok(page.includes('property="og:image" content="' + base + 'preview.png"'));
  assert.ok(page.includes("Diagonal &quot;line&quot; &amp; dots"));
  assert.ok(page.includes("Examples &amp; tips"));
  const data = JSON.parse(page.match(/<script [^>]+>(.+)<\/script>/)[1]);
  assert.deepEqual(data, {
    "@context": "https://schema.org", "@type": "WebPage", url: base + "docs/",
    name: "Examples & tips", description: "Start here.",
  });
  assert.equal(files["/project/old/index.html"], undefined);
  assert.equal(files["/project/icons/guide.png"], undefined);
  assert.equal(JSON.parse(files["/project/site.webmanifest"]).start_url, path);
  assert.equal(manifest.headers["/project/site.webmanifest"]["Content-Type"],
    "application/manifest+json; charset=utf-8");
  assert.equal(manifest.headers[path].Link, select(manifest.routes[0], "text/html").headers.Link);
  assert.ok(manifest.headers[path].Link.includes('rel="manifest"'));
  assert.ok(manifest.headers[path].Link.includes('rel="icon"'));
  assert.ok(!select(manifest.routes[0], "text/markdown").headers.Link.includes('rel="icon"'));
  for (const id of ["W03", "W04", "W05", "W06", "W20"]) {
    assert.equal(manifest.discovery[id].status, ["W03", "W06"].includes(id) ? "verified" : "generated");
  }
  files[path + "index.html"] = original;
  assert.throws(() => verify(site, policy, output), /stale/);
});

test("a valid same-size PNG replacement invalidates the original review", () => {
  const { site, policy } = example();
  policy.approvedPublic = inspect(site, policy).fingerprint;
  const bytes = png();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const end = 41 + view.getUint32(33);
  // This fixture stores its pixel data uncompressed. Update Adler-32 and the chunk CRC.
  bytes[49] ^= 1;
  let a = 1;
  let b = 0;
  for (const pixel of bytes.subarray(48, end - 4)) {
    a = (a + pixel) % 65521;
    b = (b + a) % 65521;
  }
  view.setUint32(end - 4, b * 65536 + a);
  view.setUint32(end, crc32(bytes.subarray(37, end)));
  site.readAsset = () => bytes;
  assert.throws(() => publish(site, policy), /stale public review/);
});

test("existing tags, hidden source, unsafe paths and absent images fail closed", () => {
  for (const tag of ['<link rel="manifest">', "<link rel=icon>", '<meta property="og:url">',
    '<script type="application/ld+json">{}</script>', "<head></head>", '<base href="https://other.test/">']) {
    const { site, policy } = example();
    site.html["docs/"] = site.html["docs/"].replace("</head>", tag + "</head>");
    assert.throws(() => inspect(site, policy));
  }
  for (const change of [
    (s) => { delete s.readAsset; },
    (s) => { s.readAsset = () => new Uint8Array(10); },
    (s) => { s.html["docs/"] = s.html["docs/"].replace("Start here.", "<!-- Start here. -->"); },
    (_, d) => { d.pageMetadata.social.alt = "\n"; },
    (_, d) => { d.pageMetadata.structured = false; },
    (_, d) => { d.app.icons[0].data = "private"; },
    (_, d) => { d.app.start = "old/"; },
  ]) {
    const { site, policy } = example();
    change(site, policy.discovery);
    assert.throws(() => inspect(site, policy));
  }
  const { site, policy } = example();
  delete policy.discovery.pageMetadata;
  policy.discovery.app.icons[0].path = "../outside.png";
  let reads = 0;
  site.readAsset = () => { reads++; };
  assert.throws(() => inspect(site, policy), /relative/);
  assert.equal(reads, 0);
});

test("IndexNow tracks the delivered page hash and TDM includes its directory alias", () => {
  const { site, policy } = example();
  policy.originRoot = true;
  policy.discovery.indexNow = { key: "fixture-key", previous: [] };
  policy.discovery.tdm = {
    approval: "c".repeat(64), expires: "2027-01-01T00:00:00Z", reserved: true, delivery: "headers",
  };
  policy.approvedPublic = inspect(site, policy).fingerprint;
  const { manifest } = publish(site, policy);
  const path = "/project/docs/index.html";
  assert.equal(manifest.headers[path]["tdm-reservation"], "1");
  const hash = manifest.artifacts.find((f) => f.path === path).sha256;
  assert.equal(manifest.indexNow.ledger[0].sha256, hash);
  policy.discovery.indexNow.previous = manifest.indexNow.ledger;
  assert.equal(inspect(site, policy).indexNow.counts.unchanged, 1);
  policy.discovery.pageMetadata.social.alt = "New caption";
  assert.equal(inspect(site, policy).indexNow.counts.modified, 1);
});
