# Optional structured logging

Choose `structured-logging` 1.0.0 for a service, build tool or application that needs
correlated diagnostics. A static site can omit the capability entirely. No logger,
provider SDK or telemetry endpoint is added to the generic React/Vite site.

## Connect a consumer

1. Follow [developer profiles](developer-profiles.md) to add `structured-logging`
   to `capabilities.include`. See the [example manifest](../examples/developer-profiles.manifest.json).
   Review the five files under `packages/structured-logging/` before rendering.
2. Keep consumer wiring outside the managed package. Application functions accept
   the `Diagnostics` interface from `core.ts`. Use its `silent` implementation when
   diagnostics are disabled. The examples below assume a file in the consumer root.
3. For a Node process, use Node 24.15+ and install the private package's exact
   dependencies once. Browser-only imports need no install. The TypeScript sources
   use erasable syntax and explicit extensions. Use `allowImportingTsExtensions`
   for no-emit type checks or configure a bundler to resolve these paths.

```sh
npm ci --prefix packages/structured-logging --workspaces=false --ignore-scripts
```

```ts
import { nodeDiagnostics } from "./packages/structured-logging/node.ts";

const service = nodeDiagnostics("server"); // create once for the process
const request = service.operation();       // one handle per request
request.record("request.completed", { status: 200, durationMs: 19 });
```

For a CLI, use `nodeDiagnostics("cli")` and one `operation()` per task.
LogLayer 9.4.0 sends only the allowed record to Pino 10.4.0 through
`@loglayer/transport-pino` 3.3.0. JSON goes to stderr. Program output stays on stdout.
Pass `true` as the second argument for development. An interactive terminal gets
readable event names and objects. Redirected stderr retains structured JSON.

For a React 19 client, import only the browser adapter. Replace any raw
`console.error(error, info.componentStack)` in your boundary and keep the
accessible fallback. Use one reporting site to avoid duplicate events.

```tsx
import { createRoot } from "react-dom/client";
import { browserDiagnostics } from "./packages/structured-logging/browser.ts";

const ui = browserDiagnostics(import.meta.env.DEV);
const root = createRoot(document.getElementById("root")!, {
  onCaughtError(error) {
    ui.record("render.failed", { error });
  },
});
```

The production browser defaults to silence. Development uses the local console.
An optional second argument accepts a reviewed sink. An explicit Node-only package
mapping stops the Vite build on accidental client imports of the server adapter,
including relative imports. Keep the module-graph guard when changing bundlers.

## Data and volume contract

| Signal | Behavior |
| --- | --- |
| Debug | `task.started` is development only. |
| Info | `task.completed` and `request.completed` use the first of each ten successes in production Node. Production browser drops both. |
| Warn | `dependency.unavailable` reports a bounded failure signal. |
| Error | `task.failed`, `request.failed` and `render.failed` classify an error as `type`, `range` or `other`. |
| Context | Surface is browser, server or CLI. Status is an integer from 100 to 599. Duration is rounded to whole milliseconds from 0 to 3,600,000. |
| Correlation | Each operation gets a fresh random UUID. Pass the handle through the call chain. A trusted OpenTelemetry SDK's active span may supply nonzero lowercase hex trace and span IDs of 32 and 16 digits. Invalid pairs are omitted. |

The logger constructs a fresh frozen object. Unknown events are dropped. It never
serializes supplied messages, error names, stacks, causes, bodies, headers, query
parameters, user content, environment data or arbitrary metadata. Never pass raw
headers or secrets as span IDs. Shape checks cannot establish provenance.
The SDK, remote destinations and retention policy remain consumer decisions.

A logger and all its child handles share 120 attempted records per 60-second
window, including development and high-severity events. After exhaustion all
levels are dropped until reset. A throwing sink or rejected promise drops that
record without retry or raw fallback. These diagnostics are best effort.
Use separate durable systems for audit records and domain events.

## Verify, upgrade and remove

The [fixture harness](../tests/fixtures/structured-logging/check.py) creates a
temporary consumer and installs locked dependencies with lifecycle scripts disabled.
The full trial requires Python Playwright, a Chromium executable and a Relay checkout.
Omit either optional flag to skip that integration. The first command is offline.

```sh
python3 -m unittest discover -s tests -p 'test_structured_logging*.py'
python3 tests/fixtures/structured-logging/check.py --chromium "$(command -v chromium)" --relay ../relay
```

Use a collecting sink for deterministic assertions on event names, safe fields and
correlation equality. The tests include missing providers, throwing and rejecting
sinks, a real loopback API, CLI output separation, a React fallback and a browser
build that must reject the Node adapter.

For an upgrade, review the new pack and lockfile with the normal
[plan, render, verify and rollback commands](materialization-engine.md).
Reinstall dependencies and rerun consumer checks. For removal, first disconnect
consumer imports, then unselect the capability. Review deletions of unchanged
managed files. Modified files require reconciliation. Rollback restores managed
bytes, while consumer imports and installed dependencies remain consumer-owned.
Keep `node_modules/` ignored and clean the package's local install separately.

## Local evidence

On 2026-12-27, Linux x86_64, Node 24.19.0, npm 11.9.0, TypeScript 7.0.2,
Vite 8.4.6 and React 19.2.8 passed strict checks and the three integration trials.
Chromium 151.0.7922.173 with Playwright 1.62.0 rendered the same fallback with
and without diagnostics. Both lockfiles returned zero npm audit findings.

The [Relay report](evidence/structured-logging-budget.json) compares the same
static page built twice. The enabled sink added 1,437 raw bytes, from 189,606 to
191,043, below the fixture's 4,096-byte increase limit. Neither build included
LogLayer or Pino. Relay measured filesystem bytes. A separate local microbenchmark
observed median costs of 0.037 µs for silence, 0.569 µs for the allowlist with an
empty sink and 5.582 µs for LogLayer/Pino writing to a local file. The trial timed
30 batches of 100 error events after one warmup, excluding logger creation. These
observations depend on machine and sink and carry no latency guarantee.

The report binds both variants to Holon source `2bb473f42f0048e52faa83a28ab3d7ffc010250d`
and uses Relay `b4a88db20bc26f9ddefbee174baa8162cbe94ff2`. To compare inputs after
history changes, use `git rev-parse HEAD:blueprints/structured-logging` and
`git rev-parse HEAD:tests/fixtures/structured-logging`. Their measured tree IDs
were `dde456c9cf695ed3f5c76fe6831c7aee778c0b7c` and
`347509bd8243b48bf8c9d4388d0222eb302cf2d3` respectively.
