import { browserDiagnostics } from "./packages/structured-logging/browser.ts";

// Test-only sink. Production uses the default silent path unless the project opts in.
const logger = browserDiagnostics(false, (entry) => console.info(JSON.stringify(entry)));
export function report(error: unknown): void {
  logger.record("render.failed", { error });
}
