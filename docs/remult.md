# Remult behind a local reading board

## Proposed decision for [Holon #55](https://github.com/egohygiene/holon/issues/55)

**Defer adoption.** The [isolated experiment](../experiments/remult/) uses
Remult to map two related tables and handle transactions behind an explicit
application API. The React client has no data-provider dependency. This
retains the ability to switch providers and to enforce actor-specific
commands. It also gives up much of the attraction of shared entities,
generated CRUD and inferred clients. For two tables, direct parameterized
SQL is a useful comparison before accepting the extra model layer.

The reference pack, root dependency graph and generated sites stay unchanged.
There is no new catalog entry, consumer migration or Realm service request.
Reconsider only with a measured advantage, independently reviewed access
controls and two representative consumer validations.

| Profile | Disposition | Evidence needed or reason |
| --- | --- | --- |
| Disposable prototype | optional | Synthetic loopback-only data and easy reset |
| Small self-hosted app | defer | Durable migrations, backup and monitoring |
| Local-first | defer | Offline conflict and sync behavior |
| Authenticated CRUD | defer | Real identity, abuse limits and record policy |
| Realtime collaboration | defer | Durable delivery, revocation and recovery across processes |
| Multi-package React/Vite | defer | Package boundary checks and bundle evidence |
| Existing app migration | defer | Shadow comparisons, compatible APIs and rollback |
| Reusable library | not applicable | Do not make database lifecycle a UI dependency |
| Static site | not applicable | No server or database requirement |
| Sensitive or multi-tenant product | prohibited pending additional review | Independent assurance, isolation and audit controls |

## Reproduce on loopback

Use Node 24.15 or newer. Copy the experiment to a disposable directory so
installs and lockfiles remain independent. These commands use npm, a public
registry and local CPU. No GitHub Actions or hosted service is required.

```sh
lab="$(mktemp -d)"
cp -R experiments/remult/. "$lab/"
cd "$lab" || exit 1
node --version
npm --version
npm install --include=optional
npm test
npm run build
node measure.mjs > run.local.json
npm ls --all > dependency-tree.local.txt
npm run server
```

The API binds to `127.0.0.1:5416`. In another terminal in the same copy run
`npm run dev`, open `http://127.0.0.1:5173` and enter a temporary code from
the server terminal. Use different sample accounts in two windows. Add,
toggle, filter, page through and delete tasks. Verify the other board stays
unchanged. Sign out, then verify the old code fails. Restart the API for
fresh sessions and reset data. Stop Vite before using `npm run preview`
on the same port. Verify production output as well as edit and reload behavior.
Never put codes in URLs, diagnostic reports or recordings.

For PostgreSQL, use an isolated local Docker context, an unused port 55439
and a fresh Compose project. Use a shell without PG environment variables.
Never point it at an existing database. Install the optional `pg` dependency
if your npm configuration skipped it.

```sh
(
  set -eu
  export HOLON_LAB_PASSWORD="$(node -p 'require("node:crypto").randomUUID()')"
  export COMPOSE_PROJECT_NAME="holon-remult-$"
  trap 'docker compose down' EXIT
  docker compose up -d --wait postgres
  npm run test:postgres
)
```

Keep the shutdown trap in place on failure. Record the resolved image
digest. The database directory is in memory. The adapter uses a dedicated
session with temporary tables under `pg_temp`, with no connection URL input.
Both scenarios run the same DDL, deterministic seeds, ordered lists, CRUD,
denials and revoked-session rollback. They serialize work on one connection.
They cannot establish pool safety or multi-process isolation.

## Evidence and version boundaries

- The [pack](../blueprints/react-vite/blueprint.json) supplies the React and
  Vite versions. The [fixture package](../experiments/remult/package.json)
  pins Remult 3.5.3 and the optional PostgreSQL driver 8.23.1. Remult's
  [release script](https://github.com/remult/remult/blob/ec6811f1cbe954cd4d2d1ef1d1d0b63204e80e6d/misc/update-versions.ts)
  copies the root version into the published package. Its
  [changelog](https://github.com/remult/remult/blob/ec6811f1cbe954cd4d2d1ef1d1d0b63204e80e6d/CHANGELOG.md)
  describes recent API filter and subscription fixes. Review later advisories
  before installing. The core declares MIT. Review the installed licenses,
  integrity, optional peers and transitive tree before promotion.
- The isolated V8 check used that upstream revision, TypeScript 5.6.3
  transpilation to ES2022, import and assertion shims and
  [SQL.js](https://github.com/sql-js/sql.js/blob/3067bdf1a0e292d5ad2bf2835358a5379fe878b4/dist/sql-asm.js)
  with SQLite 3.54.1. The repository scenario passed with Remult's SQL.js
  provider and separately with its Node SQLite provider over a simulated
  statement interface. Both paths passed 37 policy checks and 21 repository
  checks including an orphan row rejection. Replaying the Node integration
  callbacks with simulated HTTP and database bindings also checked fresh
  reset, session, origin, body, event and revocation behavior. These checks use
  synthetic data and bypass native module loading.
- Native Node SQLite, sockets, the npm install, Vite builds, browser
  interactions, Docker and PostgreSQL require independent replay. Keep
  [#116](https://github.com/egohygiene/holon/issues/116) open for those gates.
  Retain the local lock and repeat with `npm ci`. Record OS, npm, Node,
  dependency tree and image digest alongside the raw measurement JSON.
  It reports in-process time through listen, 21 list requests in order,
  process memory after shutdown, test time, two build timings and raw and
  gzipped file sizes. The first request includes connection setup. A second
  build is only a repeat, with no guaranteed cache state. Measure process
  startup and peak memory separately before drawing performance conclusions.

## Contract and threat review

`GET /api/v1/health` reports that the seeded service is listening. All other
routes require a server-issued short-lived bearer code. There is no real
identity provider. The API maps each session to one actor and checks it in
the transaction and again before responding. The project lookup selects one
board per owner. Reads and mutation lookups include its ID. A task outside
the board returns the same 404 as a missing task. The database enforces a
foreign key. Only the serialized process can change this private fixture.
A shared production database would require atomic scoped writes and
independent tenant protections.

- `GET /api/v1/tasks` permits only `done`, ID `sort`, `page` and `limit`.
  Bounded pages avoid unrestricted results. A list uses one project lookup
  and one task query, without per-task relationship expansion. Offset paging
  can shift during edits. Bulk writes and arbitrary queries are unavailable.
- `POST /api/v1/tasks` accepts only a title. `PATCH /api/v1/tasks/{id}`
  accepts title and completion. `DELETE` targets a single scoped task.
  The server validates JSON, fields, primitive types and size. A task DTO
  contains an ID, title, boolean and UTC string. Private nullable memo,
  project and actor stay on the server. JSDoc aids editors. Runtime input and
  output checks enforce the wire contract. Add an explicit new version for
  incompatible changes and separate domain commands for operations such as
  board transfer. No implicit enum or date conversion crosses the API.
- `GET /api/v1/events` provides authenticated server-sent invalidations,
  one current listener per ticket. The UI reloads through the authorized
  list endpoint. Events contain no row data. Disconnect, replacement,
  expiry and `DELETE /api/v1/session` remove access. Writes notify after
  commit. This exercises the explicit event alternative. Remult native
  live queries, generated REST, GraphQL, OpenAPI and admin endpoints stay
  disabled. Independently verify native channel authorization and revocation
  before considering any of them.
- No ambient cookies, permissive CORS or persistent browser storage. The
  API checks loopback host and browser origin. Vite proxies only the API,
  skips environment files and checks the build graph for server imports.
  Source maps are off in production. Inspect generated chunks independently.
  The shared connection and request caps help bound local tests. Treat every
  local process as trusted. Terminal access, compromised dependencies or
  injected browser code could still disclose a ticket. A production design
  needs TLS, managed authentication, CSRF protection for cookies, per-actor
  rate limits and an audit sink. Responses hide provider error details.
  Remult's SQL error logging can include arguments. Keep this fixture
  synthetic and never upload raw server logs.

## Alternatives and removal

| Approach | Benefit | Cost or boundary |
| --- | --- | --- |
| Explicit Node HTTP + parameterized SQL | Visible operation and SQL, small removal surface | Maintain mappings, runtime checks and migrations |
| Hono, Express or Fastify with schemas | Established routing, middleware and validation options | Still own field policy, sessions and persistence |
| Remult behind this API | Repository mapping and a common transaction interface | Keep explicit DTOs, access policy, schema and translation |
| Remult integrated client | Inferred entity client and managed live queries | Larger shared contract and separate review of every exposed field and subscription |
| Drizzle, Kysely or Prisma | Typed query or generated model conventions | Choose one migration owner and measure tooling and generated code |
| [LitDB](https://github.com/egohygiene/holon/issues/54) | Inspectable typed SQL behind the same application boundary | Separate experiment. Do not duplicate the schema or install both by default |
| No backend | Zero data-service operations | Appropriate for static sites only |

The client manages pending operations, cancellation and request errors.
A query cache could own refetching later if keys and logout clearing are
scoped to the actor. There is no SSR, offline synchronization, Bun,
production image or horizontal fanout in this experiment.

[Schema migration](../experiments/remult/schema.mjs) owns both tables.
Remult auto-sync stays off. Reset by closing the database and reconnecting.
To upgrade, preserve the old lock, inspect changes and advisories, run both
database scenarios in fresh copies, compare responses and measurements,
then replay the previous lock on failure. No durable data is created.
For a real application require versioned migrations, backups, tested restore
and independent export before approval. To remove, stop the processes,
bring down only the temporary Compose project and discard the scratch copy.
No production blueprint, database, workspace dependency or deploy target
requires repair.
