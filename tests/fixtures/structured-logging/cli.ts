import { nodeDiagnostics } from "./packages/structured-logging/node.ts";
import { silent } from "./packages/structured-logging/core.ts";

const log = process.argv.includes("--diagnose") ? nodeDiagnostics("cli").operation() : silent;
log.record("task.started");
log.record("task.completed", { durationMs: 21 });
process.stdout.write("ready\n");
