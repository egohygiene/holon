import assert from "node:assert/strict";
import test from "node:test";

import { auditHumans, humans } from "../../tools/publication/humans.mjs";

const humanFixture = {
  "schema": "holon.humans/v1",
  "public": true,
  "reviewed": true,
  "reviewedAt": "2026-01-01T00:00:00Z",
  "project": "Guide",
  "organization": "Example Team",
  "source": "https://site.test/source",
  "license": "https://site.test/license",
  "corrections": "https://site.test/contact",
  "people": [
    { "name": "Guide Team", "role": "Maintainer", "area": "Docs", "consent": true }
  ]
};

const humanBuild = "2026-02-01T00:00:00Z";

test("the same reviewed attribution yields identical repository and site bytes", () => {
  const record = {
    ...humanFixture, tools: ["Zensical"], imprint: "Example Press", inspiration: "https://site.test/prior",
    people: [{
      ...humanFixture.people[0], name: "@public", profile: "https://site.test/credits/public",
      timezone: "UTC", publicAndRelevant: true,
    }],
  };
  const output = humans(record, humanBuild);
  assert.equal(output, humans(record, record.reviewedAt));
  assert.ok(output.includes("Reviewed: 2026-01-01T00:00:00Z\n"));
  assert.ok(output.includes("Inclusion, correction or removal: https://site.test/contact\n"));
  assert.ok(output.includes("Tool: Zensical\n"));
  assert.ok(output.includes("Name: @public\n"));
  assert.ok(output.includes("Timezone: UTC\n"));
  assert.ok(!output.includes("consent"));
  assert.ok(!humans({ ...record, people: [] }, humanBuild).includes("@public"));
});

test("fail closed on absent consent, hidden inputs, private details and unreviewed facts", () => {
  for (const change of [
    { public: false }, { reviewed: false }, { reviewedAt: "2026-02-30T00:00:00Z" },
    { reviewedAt: "2026-02-01T00:00:01Z" }, { schema: "next" }, { corrections: "" },
    { corrections: "https://site.test/?token=x" }, { source: "https://user@site.test/" },
    { staff: "private-canary" }, { tools: ["name\nunexpected"] },
  ]) {
    assert.throws(() => humans({ ...humanFixture, ...change }, humanBuild));
  }
  for (const change of [
    { consent: false }, { consent: "yes" }, { location: "City" }, { timezone: "UTC", publicAndRelevant: false },
    { email: "private-canary" }, { name: "private@site.test" }, { profile: "http://site.test/" },
    { role: "editor\r\nextra" },
  ]) {
    const people = [{ ...humanFixture.people[0], ...change }];
    assert.throws(() => humans({ ...humanFixture, people }, humanBuild));
  }
  assert.throws(() => humans(humanFixture, "invalid"), /timestamp/);
});

test("organization audit counts only verified observations and drops all identifiers", () => {
  const baseline = {
    public: true, archived: false, exempt: false, reviewed: true,
    site: true, repository: true, published: true, current: true,
  };
  const cases = [
    [{}, "repository-and-site"],
    [{ site: false, published: false }, "repository-only"],
    [{ public: false, archived: true }, "private-restricted"],
    [{ archived: true }, "archived"],
    [{ exempt: true, repository: false }, "exempt"],
    [{ exempt: true, reviewed: false }, "needs-review"],
    [{ current: false }, "stale"],
    [{ reviewed: false }, "needs-review"],
    [{ current: undefined }, "needs-review"],
    [{ repository: false }, "missing"],
    [{ published: false, current: undefined }, "unpublished"],
  ];
  const rows = cases.map(([change]) => ({ ...baseline, ...change, name: "private-canary" }));
  const report = auditHumans(rows);
  assert.deepEqual(report.results.map((row) => row.status), cases.map(([, status]) => status));
  assert.equal(report.counts.conforming, 2);
  assert.equal(report.counts["needs-review"], 3);
  assert.equal(report.results.filter((r) => r.conforming).length, 2);
  assert.ok(!JSON.stringify(report).includes("private-canary"));
  assert.equal(auditHumans([{}]).results[0].status, "private-restricted");
});
