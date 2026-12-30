import assert from "node:assert/strict";
import test from "node:test";

import { indexNow } from "../../tools/publication/indexnow.mjs";

const base = "https://site.test/project/";
const key = "test-key-123";
const entry = (slug, digit = "a") => ({ canonical: base + slug + "/", sha256: digit.repeat(64) });
const page = (slug, digit) => {
  const { canonical, sha256 } = entry(slug, digit);
  return { kind: "markdown", canonical, html: { sha256 } };
};

test("only current additions and modified HTML enter the private dry run", () => {
  const previous = [entry("stay"), entry("changed", "b"), entry("now-private", "c")];
  const routes = [page("stay"), page("changed"), page("added"),
    { kind: "redirect", canonical: base + "old/" },
    { kind: "unsupported", canonical: base + "skip/" }];
  const result = indexNow({ key, previous }, { base, routes });
  const { path, body, plan } = result;
  assert.equal(path, "/test-key-123.txt");
  assert.equal(body, key);
  assert.equal(plan.dryRun, true);
  assert.equal(plan.verified, false);
  assert.deepEqual(plan.counts, { added: 1, modified: 1, unchanged: 1, removed: 1 });
  assert.deepEqual(plan.ledger, [entry("added"), entry("changed"), entry("stay")]);
  assert.deepEqual(plan.batches, [{
    host: "site.test", key, keyLocation: "https://site.test/test-key-123.txt",
    urlList: [base + "added/", base + "changed/"],
  }]);
  assert.ok(!JSON.stringify(result).includes("now-private"));
  assert.ok(!JSON.stringify(result).includes("c".repeat(64)));
  assert.deepEqual(result, indexNow({ key, previous: [...previous].reverse() },
    { base, routes: [...routes].reverse() }));
  assert.deepEqual(indexNow({ key, previous: plan.ledger }, { base, routes }).plan.batches, []);
  const empty = indexNow({ key, previous: plan.ledger }, { base, routes: [] });
  assert.equal(empty.plan.counts.removed, 3);
  assert.deepEqual(empty.plan.ledger, []);
  assert.deepEqual(empty.plan.batches, []);
  assert.equal(previous.length, 3);
});

test("reject unsafe keys, dispatch flags, duplicates and cross-mount URLs", () => {
  const site = { base, routes: [page("valid")] };
  for (const invalid of ["short", "x".repeat(129), "--------", "../robots", "robots", "llms-full",
    "LLMS-FULL", "ai-crawler", "security", "secret.key", "key\nvalue", null]) {
    assert.throws(() => indexNow({ key: invalid, previous: [] }, site), /configuration/);
  }
  assert.throws(() => indexNow({ key, previous: [], live: true }, site), /configuration/);
  for (const invalid of ["http://site.test/", "https://user@site.test/", "https://site.test/../",
    "https://site.test/site", "https://site.test/?query/"]) {
    assert.throws(() => indexNow({ key, previous: [] }, { base: invalid, routes: [] }), /site/);
  }
  for (const canonical of [base + "../", base + "doc/?private", base + "%2e%2e/",
    base + "doc/#snippet", "https://other.test/project/", "https://site.test/project-b/"]) {
    assert.throws(() => indexNow({ key, previous: [{ ...entry("x"), canonical }] }, site), /ledger/);
    assert.throws(() => indexNow({ key, previous: [] },
      { base, routes: [{ ...page("x"), canonical }] }), /ledger/);
  }
  for (const previous of [[entry("one"), entry("one")], [{ ...entry("x"), state: "private" }],
    [entry("x", "z")]]) {
    assert.throws(() => indexNow({ key, previous }, site), /ledger/);
  }
  assert.throws(() => indexNow({ key, previous: [] }, { base, routes: [page("x"), page("x")] }), /ledger/);
});

test("split large changes into deterministic, bounded, disjoint batches", () => {
  const routes = Array.from({ length: 10001 }, (_, i) => page("doc-" + i));
  const { batches } = indexNow({ key, previous: [] }, { base, routes }).plan;
  assert.deepEqual(batches.map((batch) => batch.urlList.length), [10000, 1]);
  const urls = batches.flatMap((batch) => batch.urlList);
  assert.equal(new Set(urls).size, routes.length);
  assert.deepEqual(urls, routes.map((row) => row.canonical).sort());
});
