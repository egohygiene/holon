# LitDB in a server-side repository

## Proposed decision for [Holon #54](https://github.com/egohygiene/holon/issues/54)

**Defer adoption.** The typed references catch an unknown column and the
builder can share a query shape between drivers. The most consequential
finding was a data correctness problem. In the pinned source, interpolating
`0`, `""` or `false` directly into the SQL tag lost the parameter. Interpolating
`null` threw. This affects all three query dialects. The
[upstream implementation](https://github.com/litdb/litdb/blob/987f378538e12a08266d691734fd184061d6fde1/src/sql.ts#L34-L90)
handles several object cases and then tests truthiness. Rerun the diagnostic
against the published package before reporting upstream.

The [lab](../experiments/litdb/) uses explicit named parameters for values
and LitDB references for trusted identifiers. It runs identical repository
operations with direct SQL and the builder. Leave both experiments out of
the default catalog. An application chooses its repository, migrations and
driver. Neither a React client nor a shared UI package receives a database
connection, environment reader, model or SQL fragment. This respects
[Holon's dependency boundary](../DECISIONS.md#adr-0004-keep-reactvite-utility-dependencies-platform-first-and-capability-gated).

## Evidence and limits

The [recorded source run](../experiments/litdb/evidence.json) includes
parameter names, SQL, diagnostics and raw batch timings. It used the
[0.0.33 tag](https://github.com/litdb/litdb/tree/987f378538e12a08266d691734fd184061d6fde1)
and [SQL.js asm.js](https://github.com/sql-js/sql.js/blob/3067bdf1a0e292d5ad2bf2835358a5379fe878b4/dist/sql-asm.js)
in isolated V8. The in-memory TypeScript 5.6.3 host used the upstream
sources, selected standard library definitions and minimal Node globals.
It checked `queries.ts` and `negative.ts` with strict types. Removing the
expected-error directives gave three errors for an unknown column, an
invalid state and a nullable field. Emission used CommonJS and ES2022.
The published declarations and native module loading still need review.

The test harness supplied a small assertion adapter and replaced the native
SQLite constructor with a SQL.js shim over `prepare`, `bind`, `step`,
`getAsObject`, `free` and `close`. The engine executed real in-memory SQLite
3.54.1 statements. There were 106 checks, then 104 correctness checks with a
fresh connection and identical generated SQL. The four falsy probes record
observations separately. Correctness checks exercise the explicit binding
path. No Bun, Node addon, live PostgreSQL or MySQL execution is claimed.

Elapsed milliseconds per batch in this harness, median of five samples
after one warmup batch with alternating execution order, were as follows.

| Operation | Iterations | Direct | LitDB |
| --- | ---: | ---: | ---: |
| lookup | 25 | 10 | 10 |
| page | 25 | 25 | 27 |
| join | 25 | 81 | 72 |
| count | 25 | 28 | 29 |
| transaction | 5 | 3 | 3 |
| bulk | 5 | 44 | 45 |

Both paths include fragment construction, binding, statement preparation
and database work. The transaction test rolls back one update. The bulk
test rolls back ten pairs of inserts and updates. The dataset has 20 tasks.
Whole-millisecond timing, process scheduling and the shim dominate small
differences. These results warrant no native performance or portability
claim. Native runs additionally report import time, first row, engine,
runtime, OS, architecture and process RSS. Repeat in clean processes.

## Run without hosted CI

Use Node 24.15 or later for built-in type stripping. Copy only the lab to
a private temporary directory, keeping the workspace and its lockfiles
untouched. Review dependencies and lifecycle scripts before local install.
The lab pins direct versions. Keep the generated lock and record its digest
to reproduce the exact transitive resolution on another clean install.

```sh
lab="$(mktemp -d)"
cp -R experiments/litdb/. "$lab/"
cd "$lab" || exit 1
mkdir evidence-local
npm install --no-audit --no-fund || exit 1
npm ls --all > evidence-local/dependencies.txt
du -sk node_modules node_modules/litdb > evidence-local/footprint.txt
npm run typecheck || exit 1
node cli.mjs queries > evidence-local/queries.json || exit 1
node cli.mjs node > evidence-local/node.json
node cli.mjs node > evidence-local/repeated.json
```

Measure a fresh `npm ci` and `npm run typecheck` with the system time
utility. Keep their timings and the npm version with the local evidence.
The source runs directly. There is no bundling or application build to time.
Each CLI run compares all generated statements, parameter names and the
interpolation probes with the checked-in evidence. A `SQL_DRIFT` failure
requires source and package review, even when the difference is an upstream
fix. To inspect a difference without executing queries, run
`node --input-type=module -e 'import { inspectQueries } from "./exercise.mjs"; console.log(JSON.stringify(inspectQueries(), null, 2))'`.
Keep the original evidence until the behavior change is understood.

The optional Bun comparison uses the same checkout and native `bun:sqlite`.
Record `bun --version` and run `bun cli.mjs bun > evidence-local/bun.json`.
Node runs independently. The query-only command needs no running database.

For the optional PostgreSQL run, use a clean shell without PG environment
variables and an unused loopback port 55432. Run in the temporary lab.
This command starts one disposable local container with temporary storage.
It does not target a user-supplied connection URL. The shell trap shuts the
project down even if a check fails.

```sh
(
  set -eu
  export HOLON_LAB_PASSWORD="$(node -p 'require("node:crypto").randomUUID()')"
  export COMPOSE_PROJECT_NAME="holon-litdb-$$"
  trap 'docker compose down' EXIT
  docker compose up --wait -d
  docker compose images > evidence-local/images.txt
  node cli.mjs postgres > evidence-local/postgres.json
)
```

Do not share connection strings, raw driver exceptions or container
configuration dumps. Keep aggregate data and sanitized measurements.
Review any failed code locally. The CLI logs only a limited error category.

## Applicability

| Profile | Decision | Rationale |
| --- | --- | --- |
| Node CLI with SQLite | Optional | Local lab with a small explicit repository and binding tests |
| Bun CLI | Defer | Native SQLite and packaging evidence outstanding |
| Local-first process | Defer | Sync, concurrency, conflict and recovery policy are separate |
| React/Vite backend | Defer | A server adapter and independent runtime validation are prerequisites |
| PostgreSQL service | Defer | Disposable database and pool failure checks needed |
| MySQL service | Defer | Dialect generation only |
| Connection-free SQL library | Optional | Controlled builder experiments with named parameters |
| Browser demo | Prohibited | Keep executable database access and this server lab out of the client |
| Migration administration | Not applicable | Migrations have a separate owner |
| Analytics or graph queries | Defer | Check native plans, operators and workload costs first |

Optional indicates isolated evaluation only. No consumer migration is proposed.

## Design and operational tradeoffs

- **Binding.** [queries.ts](../experiments/litdb/queries.ts) uses typed
  references, a correlated count, an outer join, named inserts and updates.
  [direct.mjs](../experiments/litdb/direct.mjs) translates fixed placeholders
  to ordered SQLite or PostgreSQL parameters. Tests cover quotes, punctuation,
  Unicode, zero, empty strings, nulls, unbound and excess keys. This narrow
  adapter is only for the fixed query set. Never pass arbitrary SQL,
  identifiers, symbols, sort expressions or template fragments from callers.
  Validate DTOs and authorization before the repository boundary. TypeScript
  alone cannot establish permissions, database state or result shape.
- **Schema.** Version 1 DDL in [exercise.mjs](../experiments/litdb/exercise.mjs)
  owns both tables, constraints and seeds. Models mirror the columns. The
  suite prepares named projections and tests writes, joins, constraints,
  failed inserts, rollback and reset. Production work would require reviewed
  forward and compensating migrations, introspection, schema drift checks,
  backups and restore rehearsal. Do not let LitDB and a second ORM write DDL.
- **Semantics.** SQLite and PostgreSQL emit quoted identifiers and limit
  before offset. MySQL emits backticks and offset before limit. Counts cross
  the driver boundary as a number or decimal string. Preserve large integer
  text, nullable values, text timestamps and JSON explicitly. Verify native
  booleans and binary results separately for each driver. The portable subset
  uses assigned IDs. Returning keys, upserts, full text, time zones, native
  JSON, extensions, pagination under writes and schema-qualified names need
  engine-specific tests.
- **Resources.** SQLite calls block the current thread. Move sustained work
  to a worker or service and measure contention. PostgreSQL reserves one
  session so temporary relations and transactions remain together. The lab
  restricts the search path, binds values through postgres.js, releases the
  connection and closes the pool. No production pooling or isolation claim.
- **Maintenance.** The [package manifest](https://github.com/litdb/litdb/blob/987f378538e12a08266d691734fd184061d6fde1/package.json)
  declares BSD-3-Clause, an ESM import and a Node types dependency. The tag
  dates to March 2025. Upstream main at `c22af8d` was dated October 2025.
  Recheck release activity, dependency licenses, advisory status and
  downloaded native binaries before promotion. The lab uses
  [builder-only integration](https://github.com/litdb/litdb/blob/987f378538e12a08266d691734fd184061d6fde1/README.md#install)
  with [better-sqlite3](https://github.com/WiseLibs/better-sqlite3/tree/v13.2.0),
  Bun SQLite or [postgres.js](https://github.com/porsager/postgres/tree/v4.4.0).
  The upstream wrapper packages pin different LitDB ranges and would add a
  second variable to a driver overhead comparison. Qualify them separately.

## Alternatives and exit

| Option | What it owns | Cost to evaluate or remove |
| --- | --- | --- |
| Direct parameterized SQL | Driver and explicit statements | Transparent for small tools, manual mapping and dialect work |
| LitDB | Query expressions inside a repository | Explicit binds and model mirror need maintenance |
| Kysely | Typed SQL over a database interface | Review inferred joins, generated types and dialect migration support |
| Drizzle | Schema-first typed SQL and optional migration tooling | Agree on one schema and migration history before switching |
| Prisma | Schema, generated client and lifecycle tools | Larger generation and data migration boundary to unwind |
| Remult | Entity, API and persistence conventions | Evaluate separately under [#55](https://github.com/egohygiene/holon/issues/55) to avoid duplicate models and authority |
| Native driver alone | Engine-specific features and diagnostics | Fewer layers for scripts, less reusable cross-engine code |

Only the first two were run. For cleanup, shut down Compose, retain approved
evidence separately and discard the temporary copy. No catalog, shared
dependency, persistent table or client code needs reversal. Before adoption
require a fixed or explicitly guarded binding path, native declaration and
driver runs, fresh-install and removal proof, transitive review and two
representative opt-in consumers. Keep missing evidence in [#116](https://github.com/egohygiene/holon/issues/116).
