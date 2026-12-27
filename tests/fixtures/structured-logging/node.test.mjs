import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

for (const [fixture, output, events] of [
  ["cli.ts", "ready\n", ["task.completed"]],
  ["api.ts", "503 retry\n", ["dependency.unavailable", "request.failed"]],
]) {
  test(`${fixture} emits bounded JSON over stderr only when enabled`, () => {
    for (const enabled of [true, false]) {
      const args = enabled ? [fixture, "--diagnose"] : [fixture];
      const run = spawnSync(process.execPath, args, { encoding: "utf8", timeout: 10_000 });
      assert.equal(run.status, 0, run.stderr);
      assert.equal(run.stdout, output);
      assert.doesNotMatch(run.stderr, /PRIVATE|Bearer|\bstack\b|hostname|headers/);
      if (!enabled) {
        assert.equal(run.stderr, "");
        continue;
      }
      const entries = run.stderr.trim().split("\n").map((line) => JSON.parse(line));
      assert.deepEqual(entries.map((entry) => entry.event), events);
      assert.ok(entries[0].correlationId);
      assert.ok(entries.every((entry) => entry.correlationId === entries[0].correlationId));
      if (fixture === "api.ts") {
        assert.equal(entries[1].errorKind, "other");
        assert.equal(entries[1].status, 503);
      }
    }
  });
}
