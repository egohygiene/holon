import { performance } from "node:perf_hooks";
import { diagnostics, silent } from "./packages/structured-logging/core.ts";
import { nodeDiagnostics } from "./packages/structured-logging/node.ts";

const results = {};
for (const [name, factory] of [
  ["silent", () => silent],
  ["allowlist", () => diagnostics("server", () => {})],
  ["loglayer_pino", () => nodeDiagnostics("server")],
]) {
  // Keep each batch inside the volume budget. No logger construction in the timed region.
  const times = [];
  for (let run = 0; run < 31; run++) {
    const logger = factory().operation();
    const start = performance.now();
    for (let event = 0; event < 100; event++) {
      logger.record("request.failed", { status: 503, durationMs: event });
    }
    if (run > 0) times.push((performance.now() - start) * 1000 / 100);
  }
  results[name] = Number(times.sort((a, b) => a - b)[15].toFixed(3));
}
console.log(JSON.stringify({ median_microseconds_per_call: results }));
