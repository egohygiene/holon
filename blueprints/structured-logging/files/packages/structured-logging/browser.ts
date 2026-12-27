import { diagnostics, type Diagnostics, type Sink } from "./core.ts";

/** No network, Node imports or environment reads. Production is silent without an explicit sink. */
export function browserDiagnostics(development = false, sink?: Sink): Diagnostics {
  const local: Sink = (entry) => console[entry.severity](entry.event, entry);
  return diagnostics("browser", sink ?? (development === true ? local : undefined), development);
}
