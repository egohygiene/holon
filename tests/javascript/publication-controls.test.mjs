import assert from "node:assert/strict";
import test from "node:test";
import { inspect, publish, staticRedirects, verify } from "../../tools/publication/publish.mjs";
import { select } from "../../tools/publication/negotiate.mjs";

const base = "https://site.test/product/";
const pages = [
  { kind: "markdown", path: "docs/", markdown: "# Tips & tricks\n\nRead this guide.\n" },
  { kind: "markdown", path: "start/", markdown: "# Start\n\nSet up first!\n" },
  { kind: "unsupported", path: "legacy/" },
];
const html = Object.fromEntries(pages.map(({ path }) =>
  [path, '<head><link rel="canonical" href="' + base + path + '"></head>']));
const site = { base, pages, html };
const approval = "b".repeat(64);
const expires = "2027-01-01T00:00:00Z";

function inputs() {
  return {
    originRoot: true, maxBytes: 4096, generatedAt: "2026-12-28T00:00:00Z", revision: "a".repeat(40),
    discovery: {
      schema: "holon.discovery/v1", crawl: [{ agent: "*", access: "allow" }],
      trust: { approval, expires, facts: [
        { key: "controlledby", value: "other.test", counterpart: {
          host: "other.test", key: "control", value: "site.test", approval, expires,
        } },
        { key: "social", value: "https://social.test/profile", controlVerified: true },
        { key: "contact", value: "https://site.test/report" },
        { key: "datatrainingallowed", value: "no", ownerApproved: true },
      ] },
      entities: { approval, expires, publisher: "Sample & Press", guides: [
        { id: "guide", path: "docs/", requires: ["start"] }, { id: "start", path: "start/" },
      ] },
      tdm: { approval, expires, reserved: true, delivery: "headers", policy: "https://site.test/rights" },
      indexNow: { key: "fixture-key", previous: [] },
      apiCatalog: { approval, expires, apis: [{
        anchor: "https://site.test/api/", description: "https://site.test/openapi.json",
        docs: "docs/", visibility: "public", specification: "OpenAPI",
      }] },
    },
  };
}

function stage(policy) {
  policy.approvedPublic = inspect(site, policy).fingerprint;
  return publish(site, policy);
}

test("one trust endpoint, reciprocal evidence stays private and API docs use the canonical", () => {
  const policy = inputs();
  const output = stage(policy);
  const { files, manifest } = output;
  verify(site, policy, output, policy.generatedAt);
  assert.equal(files["/trust.txt"], undefined);
  assert.equal(staticRedirects(manifest), "/trust.txt /.well-known/trust.txt 301\n");
  assert.equal(files["/.well-known/trust.txt"],
    "contact=https://site.test/report\ncontrolledby=other.test\ndatatrainingallowed=no\nsocial=https://social.test/profile\n");
  assert.ok(!JSON.stringify(output).includes(approval));
  const catalog = "/.well-known/api-catalog";
  const [api] = JSON.parse(files[catalog]).linkset;
  assert.equal(api["service-doc"][0].href, base + "docs/");
  assert.equal(api["service-desc"][0].href, "https://site.test/openapi.json");
  assert.equal(manifest.headers[catalog]["Content-Type"],
    'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"');
  assert.equal(files["/fixture-key.txt"], "fixture-key");
  assert.equal(manifest.indexNow.dryRun, true);
  assert.deepEqual(manifest.indexNow.batches[0].urlList, [base + "docs/", base + "start/"]);
  assert.equal(manifest.mechanisms.find((m) => m.id === "W19").status, "dry-run");
  assert.equal(manifest.mechanisms.length, 25);
});

test("guide JSON and HTML share visible sources, citations and relations", () => {
  const { files } = stage(inputs());
  const [guide] = JSON.parse(files["/entitymap.json"]).entities;
  const view = files["/entitymap.html"];
  assert.equal(guide.name, "Tips & tricks");
  assert.equal(guide.hasChunks[0].sourceUrl, base + "docs/");
  assert.equal(guide.relations[0].targetId, "start");
  assert.ok(view.includes('<cite><a href="' + base + 'docs/">Tips &amp; tricks</a>'));
  assert.ok(view.includes("Sample &amp; Press"));
  assert.ok(view.includes('href="#start"'));
  assert.equal(view.match(/application\/ld\+json/g).length, 2);
  assert.ok(files["/robots.txt"].includes("EntityMap: https://site.test/entitymap.json\n"));
});

test("one TDM method covers both representations, never an unsupported route", () => {
  const policy = inputs();
  const path = "/product/docs/";
  const { manifest, files } = stage(policy);
  for (const type of ["text/html", "text/markdown"]) {
    const { headers } = select(manifest.routes[0], type);
    assert.equal(headers["tdm-reservation"], "1");
    assert.equal(headers["tdm-policy"], "https://site.test/rights");
  }
  assert.equal(manifest.headers[path + "index.md"]["tdm-reservation"], "1");
  assert.equal(manifest.headers["/llms-full.txt"]["tdm-reservation"], "1");
  assert.equal(files["/.well-known/tdmrep.json"], undefined);
  policy.maxBytes = 1;
  policy.discovery.tdm = { approval, expires, delivery: "well-known", reserved: false };
  const staged = stage(policy);
  assert.equal(staged.manifest.headers[path]["tdm-reservation"], undefined);
  assert.deepEqual(JSON.parse(staged.files["/.well-known/tdmrep.json"]),
    [path, path + "index.md", "/product/start/", "/product/start/index.md"]
      .map((location) => ({ location: location + "$", "tdm-reservation": 0 })));
  const conflict = { ...site, html: { ...html, "docs/": html["docs/"] + '<meta name="tdm-policy">' } };
  assert.throws(() => inspect(conflict, policy), /reconciliation/);
});

test("expiry, withdrawal, stale input and missing authority stop delivery", () => {
  const policy = inputs();
  const cutoff = "2026-12-31T00:00:00Z";
  policy.discovery.trust.facts[0].counterpart.expires = cutoff;
  const output = stage(policy);
  assert.throws(() => verify(site, policy, output, cutoff), /expired/);
  delete policy.discovery.trust;
  assert.throws(() => publish(site, policy), /stale/);
  assert.equal(staticRedirects(stage(policy).manifest), "");
  for (const name of ["trust", "entities", "indexNow", "apiCatalog", "tdm"]) {
    const current = inputs();
    current.discovery.tdm.delivery = "well-known";
    current.discovery = { schema: current.discovery.schema, [name]: current.discovery[name] };
    current.originRoot = false;
    assert.throws(() => inspect(site, current), /authority/);
  }
});

test("do not guess or repair missing owner, source or API evidence", () => {
  for (const mutate of [
    (d) => { delete d.trust.facts[0].counterpart; },
    (d) => { d.trust.facts[0].counterpart.key = "member"; },
    (d) => { d.trust.facts.push(d.trust.facts[0]); },
    (d) => { d.trust.facts[1].controlVerified = false; },
    (d) => { d.trust.facts[3].ownerApproved = false; },
    (d) => { d.entities.guides[0].requires = ["missing"]; },
    (d) => { d.entities.guides[0].path = "legacy/"; },
    (d) => { d.entities.guides[0].text = "invented"; },
    (d) => { d.tdm.reserved = false; },
    (d) => { d.tdm.approval = ""; },
    (d) => { d.apiCatalog.expires = "2026-02-31T00:00:00Z"; },
    (d) => { d.apiCatalog.apis[0].visibility = "private"; },
    (d) => { d.apiCatalog.apis[0].description = "https://other.test/private.json"; },
    (d) => { d.apiCatalog.apis[0].docs = "missing/"; },
  ]) {
    const policy = inputs();
    mutate(policy.discovery);
    assert.throws(() => inspect(site, policy));
  }
});
