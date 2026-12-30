import assert from "node:assert/strict";
import test from "node:test";

import { inspect, publish, verify } from "../../tools/publication/publish.mjs";

const base = "https://publisher.example/docs/";
const site = {
  base,
  pages: [{ path: "", kind: "markdown", markdown: "# Fixture\n\nSynthetic page.\n" }],
  html: { "": '<head><link rel="canonical" href="' + base + '"></head>' },
};

function declaration(app) {
  const domain = "publisher.example";
  const storeId = "example.fixture.app";
  const listing = {
    storeId, url: "https://play.google.com/store/apps/details?id=" + storeId,
    developerUrl: "https://" + domain + "/", approval: "d".repeat(64),
  };
  function claim(tuple, digest) {
    return {
      ...tuple,
      counterpart: {
        ...tuple, domain, approval: digest.repeat(64), inventory: app ? "app" : "web",
        ...(app ? { listingUrl: listing.url } : {}),
      },
    };
  }
  return {
    state: "authorized_sellers", domain, publicSuffix: "example",
    approval: "a".repeat(64), expires: "2027-01-01T00:00:00Z",
    ...(app ? { listing } : {}),
    sellers: [
      claim({ system: "z.example", account: "fixture-20", relationship: "DIRECT" }, "b"),
      claim({ system: "a.example", account: "fixture-01", relationship: "RESELLER",
        certification: "0123456789abcdef" }, "c"),
    ],
  };
}

function input(discovery) {
  return {
    generatedAt: "2026-12-30T12:00:00Z", originRoot: true, maxBytes: 4096, revision: "e".repeat(40),
    discovery: { schema: "holon.discovery/v1", ...discovery },
  };
}

test("each reviewed declaration produces only sorted public seller fields at the origin", () => {
  const policy = input({ ads: declaration(false), appAds: declaration(true) });
  const review = inspect(site, policy);
  policy.approvedPublic = review.fingerprint;
  const result = publish(site, policy);
  verify(site, policy, result, "2026-12-31T23:59:59Z");
  for (const [id, path] of [["W22", "/ads.txt"], ["W23", "/app-ads.txt"]]) {
    assert.equal(result.manifest.discovery[id].status, "generated");
    assert.deepEqual(result.manifest.discovery[id].evidence,
      { path, sellers: 2, expires: policy.discovery.ads.expires });
    assert.equal(result.manifest.headers[path]["Content-Type"], "text/plain; charset=utf-8");
    assert.equal(result.files[path],
      "a.example, fixture-01, RESELLER, 0123456789abcdef\nz.example, fixture-20, DIRECT\n");
  }
  assert.doesNotMatch(JSON.stringify([review, result.manifest]),
    /fixture-20|example\.fixture\.app|a{64}|b{64}|c{64}|d{64}/);
  result.files["/app-ads.txt"] += "extra.example, injected, DIRECT\n";
  assert.throws(() => verify(site, policy, result), /artifact/);
});

test("each inventory requires root authority, renewed approval and an unexpired review", () => {
  for (const key of ["ads", "appAds"]) {
    const record = declaration(key === "appAds");
    const policy = input({ [key]: record });
    assert.throws(() => inspect(site, { ...policy, originRoot: false }), /Origin authority/);
    policy.approvedPublic = inspect(site, policy).fingerprint;
    const result = publish(site, policy);
    assert.throws(() => verify(site, policy, result, record.expires), /review/);
    assert.throws(() => verify(site, policy, result, "2026-01-01T00:00:00Z"), /review/);
    record.sellers[0].counterpart.approval = "f".repeat(64);
    assert.throws(() => publish(site, policy), /stale public review/);
    record.expires = policy.generatedAt;
    assert.throws(() => inspect(site, policy), /current record/);
  }
});

test("incomplete, injected, conflicting and uncorroborated seller claims fail closed", () => {
  for (const mutate of [
    (r) => { r.sellers = []; },
    (r) => { r.approval = "a".repeat(63); },
    (r) => { r.expires = "2027-02-30T00:00:00Z"; },
    (r) => { delete r.sellers[0].counterpart; },
    (r) => { r.sellers = Array(101).fill(r.sellers[0]); },
    (r) => { r.sellers.push(r.sellers[0]); },
    (r) => { r.sellers[0].counterpart.approval = r.approval; },
    (r) => { r.sellers[0].counterpart.approval = "missing"; },
    (r) => { r.sellers[0].counterpart.domain = "other.example"; },
    (r) => { r.sellers[0].counterpart.inventory = "app"; },
    (r) => { r.sellers[0].counterpart.account = "different"; },
    (r) => { r.sellers[0].counterpart.system = "other.example"; },
    (r) => { r.sellers[0].counterpart.relationship = "RESELLER"; },
    (r) => { delete r.sellers[1].counterpart.certification; },
    (r) => { r.sellers[1].counterpart.certification = "0".repeat(16); },
    (r) => { r.publicSuffix = "publisher.example"; },
    (r) => { r.domain = "other.example"; },
    (r) => { r.listing = declaration(true).listing; },
    (r) => { r.directive = "OWNERDOMAIN=other.example"; },
    (r) => { r.state = "no_authorized_sellers"; },
    (r) => { r.state = "not_applicable"; },
  ]) {
    const ads = declaration(false);
    mutate(ads);
    assert.throws(() => inspect(site, input({ ads })));
  }
  for (const patch of [
    { account: "x, y" }, { account: "test\n# injected" }, { account: "manager=example" },
    { account: 123 }, { relationship: "OWNER" }, { certification: "invalid" },
    { system: "invalid-.example" }, { system: "placeholder.example.com" },
    { system: "a.example", account: "fixture-01" },
    { system: "a.example", certification: "f".repeat(16) },
  ]) {
    const ads = declaration(false);
    Object.assign(ads.sellers[0], patch);
    Object.assign(ads.sellers[0].counterpart, patch);
    assert.throws(() => inspect(site, input({ ads })));
  }
});

test("app-ads requires an independent store listing tied to the developer and sellers", () => {
  for (const mutate of [
    (r) => { delete r.listing; },
    (r) => { r.listing.storeId = "example.another"; },
    (r) => { r.listing.url += "&other"; },
    (r) => { r.listing.developerUrl = "https://publisher.example.other/"; },
    (r) => { r.listing.developerUrl = "https://publisher.example@other.example/"; },
    (r) => { r.listing.approval = r.approval; },
    (r) => { r.listing.approval = "invalid"; },
    (r) => { r.sellers[0].counterpart.inventory = "web"; },
    (r) => { r.sellers[0].counterpart.approval = r.listing.approval; },
    (r) => { r.sellers[0].counterpart.listingUrl = "https://other.example/app"; },
  ]) {
    const appAds = declaration(true);
    mutate(appAds);
    assert.throws(() => inspect(site, input({ appAds })));
  }
  const wrongStore = declaration(true);
  wrongStore.listing.url = "https://other.example/app";
  for (const seller of wrongStore.sellers) seller.counterpart.listingUrl = wrongStore.listing.url;
  assert.throws(() => inspect(site, input({ appAds: wrongStore })), /app-store listing/);
  const appAds = declaration(true);
  appAds.listing.storeId = "1111111111111111111";
  appAds.listing.url = "https://apps.apple.com/app/id" + appAds.listing.storeId;
  for (const seller of appAds.sellers) seller.counterpart.listingUrl = appAds.listing.url;
  assert.equal(inspect(site, input({ appAds })).discovery.W23.status, "generated");
});
