import { LogLayer } from "loglayer";
import { PinoTransport } from "@loglayer/transport-pino";
import { pino } from "#server-pino";
import { diagnostics, type Diagnostics, type Sink } from "./core.ts";

/** JSON goes to stderr so a CLI can keep stdout machine-readable. */
export function nodeDiagnostics(
  surface: "server" | "cli",
  development = false,
): Diagnostics {
  const logger = new LogLayer({
    transport: new PinoTransport({ logger: pino({ base: null, level: "debug" }, process.stderr) }),
  });
  const send: Sink = (entry) => {
    if (development === true && process.stderr.isTTY) {
      console.error(entry.event, entry);
      return;
    }
    logger.withMetadata({ ...entry })[entry.severity](entry.event);
  };
  return diagnostics(surface, send, development);
}
