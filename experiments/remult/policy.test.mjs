import test from "node:test";
import assert from "node:assert/strict";
import { command, projectTask, query, sessions } from "./policy.mjs";

test("allow only approved fields and primitive values", () => {
  assert.deepEqual(command({ title: "Read" }, true), { title: "Read" });
  assert.deepEqual(command({ done: false }, false), { done: false });
  for (const value of [null, [], {}, { id: "a" }, { title: " " }, { title: "x\n" }, { title: "x".repeat(81) },
    { title: "x", project: "p" }, { owner: "a" }, { memo: "internal" }, { done: "false" },
    { created: "yesterday" }, { title: { nested: true } }]) {
    assert.throws(() => command(value, false), /invalid_request/);
  }
  assert.throws(() => command({ done: false }, true), /invalid_request/);
});

test("stable ordering, filtering and bounded pagination", () => {
  assert.deepEqual(query([["page", "2"], ["done", "false"], ["sort", "desc"]]),
    { filter: { done: false }, page: 2, limit: 10, orderBy: { id: "desc" } });
  for (const pair of [["page", "0"], ["limit", "26"], ["page", "1.2"], ["project", "alpha"],
    ["done", "0"], ["page", "101"], ["sort", "memo"]]) {
    assert.throws(() => query([pair]), /invalid_request/);
  }
  assert.throws(() => query([["page", "1"], ["page", "2"]]), /invalid_request/);
});

test("DTO projection excludes private and provider-added fields", () => {
  const task = { id: "a", title: "Example", created: "2026-01-01T12:00:00.000Z", done: true };
  assert.deepEqual(projectTask({ ...task, project: "p", memo: "internal", hidden: true }), task);
  for (const delta of [{ done: 1 }, { created: "2026-02-31T12:00:00.000Z" }, { created: null }]) {
    assert.throws(() => projectTask({ ...task, ...delta }), /invalid_record/);
  }
});

test("invalidation isolates actors and stops at disconnect, replacement, revocation and expiry", () => {
  let now = 0;
  const events = [];
  const auth = sessions(() => now);
  const listener = (id) => ({ send: () => events.push(id), close: () => events.push("-" + id) });
  assert.throws(() => auth.subscribe("unknown", listener("a")), /login_required/);
  auth.open("s1", "alice");
  auth.open("s2", "bob");
  assert.throws(() => auth.open("s1", "bob"), /invalid_session/);
  assert.throws(() => auth.open(undefined, "alice"), /invalid_session/);
  assert.throws(() => auth.open("invalid", null), /invalid_session/);
  assert.equal(auth.actor("s1"), "alice");
  const old = auth.subscribe("s1", listener("a"));
  auth.subscribe("s1", listener("b"));
  old();
  const stop = auth.subscribe("s2", listener("c"));
  auth.invalidate("alice");
  stop();
  auth.invalidate("bob");
  auth.revoke("s1");
  auth.invalidate("alice");
  assert.throws(() => auth.actor("s1"), /login_required/);
  auth.subscribe("s2", listener("d"));
  now = 300_000;
  auth.invalidate("bob");
  assert.throws(() => auth.actor("s2"), /login_required/);
  assert.deepEqual(events, ["-a", "b", "-b", "-d"]);
});
