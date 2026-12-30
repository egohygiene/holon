import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { api } from "./http.mjs";
import { repository } from "./repository.mjs";
import { scenarios } from "./scenarios.mjs";
import { sqlite } from "./sqlite.mjs";

test("SQLite lifecycle and fresh reset", async () => {
  await scenarios(sqlite());
  await scenarios(sqlite());
});

test("loopback API denies other boards and revokes live updates", { timeout: 15000 }, async () => {
  const db = sqlite();
  try {
    await runHttpScenarios(db);
  } finally {
    await db.end();
  }
});

async function runHttpScenarios(db) {
  const server = api(await repository(db), [["one", "alice"], ["two", "bob"]]);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port + "/api/v1/";
  const get = (path, token, method = "GET", body) => fetch(base + path, {
    method, signal: AbortSignal.timeout(5000),
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: JSON.stringify(body),
  });
  try {
    assert.equal((await get("health")).status, 200);
    assert.equal((await get("tasks")).status, 401);
    assert.equal((await fetch(base + "tasks", {
      headers: { Origin: "https://other.test", Authorization: "Bearer one" },
    })).status, 403);
    assert.equal((await get("events")).status, 401);
    assert.equal((await get("admin", "one")).status, 404);
    assert.equal((await get("tasks?owner=bob", "one")).status, 400);
    assert.equal((await get("tasks", "one", "POST", { title: "X", memo: "overpost" })).status, 400);
    assert.equal((await get("tasks", "one", "POST", { title: "x".repeat(2000) })).status, 413);
    const denied = await get("tasks/bob-1", "one", "DELETE");
    assert.equal(denied.status, 404);
    assert.deepEqual(await denied.json(), { error: "missing_task" });
    const stream = await get("events", "one");
    const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader();
    // HTTP stream chunks can split a message at arbitrary byte boundaries.
    let pending = "";
    async function message() {
      while (!pending.includes("\n\n")) {
        const { value, done } = await reader.read();
        assert.ok(!done);
        pending += value;
      }
      const end = pending.indexOf("\n\n") + 2;
      const result = pending.slice(0, end);
      pending = pending.slice(end);
      return result;
    }
    assert.equal(await message(), ": connected\n\n");
    const created = await get("tasks", "one", "POST", { title: "Read" });
    assert.equal(created.status, 201);
    assert.equal(await message(), "data: refresh\n\n");
    const { id } = await created.json();
    const updated = await get("tasks/" + id, "one", "PATCH", { done: true });
    assert.equal((await updated.json()).done, true);
    assert.equal(await message(), "data: refresh\n\n");
    assert.equal((await get("session", "one", "DELETE")).status, 200);
    assert.ok((await reader.read()).done);
    assert.equal((await get("tasks", "one")).status, 401);
    assert.equal((await get("tasks", "two")).status, 200);
    assert.equal((await get("tasks", "two", "POST", { title: "Bob only" })).status, 201);
  } finally {
    await server.stopLab();
  }
}
