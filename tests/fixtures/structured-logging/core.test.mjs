import assert from "node:assert/strict";
import test from "node:test";
import { diagnostics, silent } from "./packages/structured-logging/core.ts";
import { browserDiagnostics } from "./packages/structured-logging/browser.ts";

test("privacy boundary constructs fresh typed entries and rejects arbitrary labels", () => {
  const entries = [];
  const sink = (entry) => { entries.push(entry); };
  const app = diagnostics("server", sink);
  const logger = app.operation({ traceId: "a".repeat(32), spanId: "b".repeat(16), header: "PRIVATE" });
  const hidden = new TypeError("PRIVATE");
  hidden.name = "PRIVATE";
  const data = {
    headers: { authorization: "PRIVATE" }, environment: "PRIVATE", token: "PRIVATE",
    query: "?PRIVATE", content: "PRIVATE", status: 502, durationMs: 2.9, error: hidden,
  };
  logger.record("PRIVATE", data);
  logger.record("toString", data);
  logger.record("request.failed", data);
  logger.record("request.completed", { status: "PRIVATE", durationMs: Infinity });
  assert.equal(entries.length, 2);
  const correlationId = entries[0].correlationId;
  assert.match(correlationId, /^[a-f0-9-]{36}$/);
  const context = { surface: "server", correlationId, traceId: "a".repeat(32), spanId: "b".repeat(16) };
  assert.deepEqual(entries[0], {
    ...context, event: "request.failed", severity: "error",
    status: 502, durationMs: 3, errorKind: "type",
  });
  assert.deepEqual(entries[1], { ...context, event: "request.completed", severity: "info" });
  assert.equal(Object.isFrozen(entries[0]), true);
  for (const traceId of ["PRIVATE", "0".repeat(32)]) {
    app.operation({ traceId, spanId: "b".repeat(16) }).record("task.failed", { error: data });
    assert.equal(entries.at(-1).errorKind, "other");
    assert.equal("traceId" in entries.at(-1), false);
    assert.equal("spanId" in entries.at(-1), false);
    assert.notEqual(entries.at(-1).correlationId, correlationId);
  }
  assert.doesNotMatch(JSON.stringify(entries), /PRIVATE/);
});

test("production filters, stable sampling and the per-logger minute budget apply across children", (t) => {
  let now = 1;
  t.mock.method(Date, "now", () => now);
  const events = [];
  const sink = ({ event }) => { events.push(event); };
  const app = diagnostics("cli", sink);
  app.record("task.started");
  for (let i = 0; i < 20; i++) app.operation().record("task.completed");
  assert.deepEqual(events, ["task.completed", "task.completed"]);
  for (let i = 0; i < 120; i++) app.operation().record("dependency.unavailable");
  assert.equal(events.length, 120);
  now += 60_000;
  app.record("task.failed");
  assert.equal(events.length, 121);
  assert.equal(events.at(-1), "task.failed");
  const browser = browserDiagnostics(false, sink);
  browser.record("task.completed");
  browser.record("render.failed");
  assert.deepEqual(events.slice(121), ["render.failed"]);
  browserDiagnostics(true, sink).record("task.started");
  assert.equal(events.at(-1), "task.started");
});

test("absence, throwing sinks, rejected promises and bad metadata cannot break the caller", async () => {
  assert.equal(browserDiagnostics(), silent);
  assert.equal(diagnostics("server").operation(), silent);
  const app = diagnostics("server", () => { throw new Error("PRIVATE"); });
  app.record("task.failed");
  app.record("task.failed", { get status() { throw new Error("PRIVATE"); } });
  browserDiagnostics(false, async () => { throw new Error("PRIVATE"); }).record("render.failed");
  await new Promise((done) => setImmediate(done));
});
