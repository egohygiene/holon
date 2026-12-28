import assert from "node:assert/strict";
import test from "node:test";

import { feeds } from "../../tools/publication/feeds.mjs";

const snapshot = {
  base: "https://site.test/product/",
  title: "Updates & releases",
  description: "News for the public",
  entries: [
    { path: "docs/start/", title: "First", summary: "Install", updated: "2024-02-29T12:00:00Z", author: "Docs" },
    { path: "docs/next/", title: "A & B", summary: "Read \"café\" & Ω", updated: "2025-01-01T00:00:00Z", author: "R&D" },
    { path: "", title: "Home", summary: "Read more", updated: "2025-01-01T00:00:00Z", author: "Editors" },
  ],
};

test("all feeds project the same entries, times and stable links without mutating the source", () => {
  const before = JSON.stringify(snapshot);
  const output = feeds(snapshot);
  assert.equal(JSON.stringify(snapshot), before);
  assert.deepEqual(feeds({ ...snapshot, entries: [...snapshot.entries].reverse() }), output);
  assert.deepEqual(output.types, {
    "feed.xml": "application/rss+xml", "atom.xml": "application/atom+xml", "feed.json": "application/feed+json",
  });
  const { "feed.xml": rss, "atom.xml": atom, "feed.json": json } = output.files;
  const feed = JSON.parse(json);
  assert.equal(feed.version, "https://jsonfeed.org/version/1.1");
  assert.equal(feed.home_page_url, snapshot.base);
  assert.equal(feed.feed_url, snapshot.base + "feed.json");
  assert.ok(rss.includes('rel="self" href="' + snapshot.base + 'feed.xml"'));
  assert.ok(atom.includes('rel="self" href="' + snapshot.base + 'atom.xml"'));
  assert.ok(rss.includes("<lastBuildDate>Wed, 01 Jan 2025 00:00:00 GMT</lastBuildDate>"));
  assert.ok(!rss.includes("<pubDate>"));
  const items = rss.split("<item>").slice(1);
  const entries = atom.split("<entry>").slice(1);
  assert.equal(items.length, 3);
  assert.equal(entries.length, 3);
  assert.equal(feed.items.length, 3);
  for (const [rank, index] of [2, 1, 0].entries()) {
    const { path, title, summary, author, updated } = snapshot.entries[index];
    const url = snapshot.base + path;
    assert.ok(items[rank].includes('<guid isPermaLink="true">' + url + "</guid>"));
    assert.ok(items[rank].includes("<dc:date>" + updated + "</dc:date>"));
    assert.ok(entries[rank].includes("<id>" + url + "</id>"));
    assert.ok(entries[rank].includes("<updated>" + updated + "</updated>"));
    assert.deepEqual(feed.items[rank], {
      id: url, url, title, content_text: summary, date_modified: updated, authors: [{ name: author }],
    });
  }
  assert.ok(items[1].includes("<dc:creator>R&amp;D</dc:creator>"));
  assert.ok(entries[1].includes("<name>R&amp;D</name>"));
  for (const xml of [atom, rss]) {
    assert.ok(xml.includes("Read &quot;café&quot; &amp; Ω"));
    assert.ok(xml.includes("<title>A &amp; B</title>"));
  }
});

test("reject ambiguous origins, route traversal and duplicate entries", () => {
  for (const base of ["http://site.test/", "https://user@site.test/", "https://site.test/a",
    "https://site.test//", "https://site.test/../", "https://site.test/?user=1", "https://site.test/#a"]) {
    assert.throws(() => feeds({ ...snapshot, base }), /base/);
  }
  for (const path of ["/", "docs", "docs//", "../", "a%2fb/", "a/#x", "https://site.test/", null]) {
    assert.throws(() => feeds({ ...snapshot, entries: [{ ...snapshot.entries[0], path }] }), /path/);
  }
  assert.throws(() => feeds({ ...snapshot, entries: [...snapshot.entries, snapshot.entries[1]] }), /duplicate/);
  assert.throws(() => feeds({ ...snapshot, entries: [] }), /entries/);
});

test("reject non-public fields, invalid dates, markup and unsafe author metadata", () => {
  assert.throws(() => feeds({ ...snapshot, session: {} }), /fields/);
  assert.throws(() => feeds({ ...snapshot, description: "<p>News</p>" }), /text/);
  for (const change of [
    { hidden: true }, { draft: true }, { title: "" }, { author: "private@site.test" },
    { author: "https://site.test/" }, { summary: "<i>hello</i>" }, { summary: "\u0000" },
    { title: "invalid\ud800" }, { updated: "2025-02-29T00:00:00Z" },
    { updated: "2021-01-01T24:00:00Z" }, { updated: "2021-01-01T23:55:00+00:00" },
  ]) {
    assert.throws(() => feeds({ ...snapshot, entries: [{ ...snapshot.entries[0], ...change }] }));
  }
});
