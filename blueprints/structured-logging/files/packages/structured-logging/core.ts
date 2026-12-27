// Keep application code on this small interface. Only adapters know about transports.
const events = {
  "render.failed": "error",
  "request.completed": "info",
  "request.failed": "error",
  "task.started": "debug",
  "task.completed": "info",
  "task.failed": "error",
  "dependency.unavailable": "warn",
} as const;

export type EventName = keyof typeof events;
export type Level = (typeof events)[EventName];
export type Surface = "browser" | "server" | "cli";

export interface Details {
  status?: number;
  durationMs?: number;
  error?: unknown;
}

export interface Span {
  traceId: string;
  spanId: string;
}

export interface Entry {
  surface: Surface;
  event: EventName;
  severity: Level;
  correlationId?: string;
  traceId?: string;
  spanId?: string;
  status?: number;
  durationMs?: number;
  errorKind?: "type" | "range" | "other";
}

export interface Diagnostics {
  record(event: EventName, details?: Details): void;
  /** Start one request or task. Pass the returned handle to downstream functions. */
  operation(span?: Span): Diagnostics;
}

export type Sink = (entry: Readonly<Entry>) => void | Promise<void>;

export const silent: Diagnostics = {
  record() {},
  operation: () => silent,
};

function correlation(span?: Span): Partial<Entry> {
  const correlationId = globalThis.crypto.randomUUID();
  // Only pass a local tracing SDK's active span. Never parse inbound headers here.
  const traceId = span?.traceId;
  const spanId = span?.spanId;
  if (
    typeof traceId === "string" &&
    /^[a-f0-9]{32}$/.test(traceId) &&
    !/^0+$/.test(traceId) &&
    typeof spanId === "string" &&
    /^[a-f0-9]{16}$/.test(spanId) &&
    !/^0+$/.test(spanId)
  ) {
    return { correlationId, traceId, spanId };
  }
  return { correlationId };
}

function fields(details: Details): Partial<Entry> {
  const { status, durationMs, error } = details;
  const safe: Partial<Entry> = {};
  if (typeof status === "number" && Number.isInteger(status) && status >= 100 && status <= 599) {
    safe.status = status;
  }
  if (typeof durationMs === "number" && durationMs >= 0 && durationMs <= 3_600_000) {
    safe.durationMs = Math.round(durationMs);
  }
  if (error !== undefined) {
    safe.errorKind =
      error instanceof TypeError ? "type" : error instanceof RangeError ? "range" : "other";
  }
  return safe;
}

/** Construct once per application. Children share the sampling and volume counters. */
export function diagnostics(surface: Surface, sink?: Sink, development = false): Diagnostics {
  if (!sink || !["browser", "server", "cli"].includes(surface)) return silent;
  const emit = sink;
  let started = Date.now();
  let remaining = 120;
  let successes = 0;

  function handle(context: Partial<Entry>): Diagnostics {
    return {
      operation(span) {
        try {
          return handle(correlation(span));
        } catch {
          return handle({});
        }
      },
      record(event, details = {}) {
        try {
          if (typeof event !== "string" || !Object.hasOwn(events, event)) return;
          const severity = events[event];
          const now = Date.now();
          if (now - started >= 60_000) {
            started = now;
            remaining = 120;
            successes = 0;
          }
          if (remaining === 0) return;
          if (development !== true) {
            if (severity === "debug") return;
            if (severity === "info" && (surface === "browser" || successes++ % 10 !== 0)) return;
          }
          remaining--;
          const result = emit(
            Object.freeze({ surface, event, severity, ...context, ...fields(details) }),
          );
          // A failed observer must not trigger retries, recursive logging or raw fallback output.
          if (result) void result.catch(() => {});
        } catch {
          // Malformed input and failing transports are dropped.
        }
      },
    };
  }
  return handle({});
}
