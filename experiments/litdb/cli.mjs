import { isDeepStrictEqual } from "node:util";
import { readFileSync } from "node:fs";
import { open } from "./db.mjs";

const [profile, ...extra] = process.argv.slice(2);
if (!["node", "bun", "postgres", "queries"].includes(profile) || extra.length ||
  (profile === "bun") !== Boolean(process.versions.bun)) {
  throw Error("Use node cli.mjs node|postgres|queries or bun cli.mjs bun");
}

function version(name) {
  const file = new URL("./node_modules/" + name + "/package.json", import.meta.url);
  return JSON.parse(readFileSync(file, "utf8")).version;
}

async function main() {
  const start = performance.now();
  const { inspectQueries, exercise, benchmark } = await import("./exercise.mjs");
  const importMs = performance.now() - start;
  const result = {
    schema: "holon.litdb-run/v1",
    profile,
    os: process.platform,
    arch: process.arch,
    runtime: process.versions.bun ?? process.version,
    litdb: version("litdb"),
    importMs,
    generated: inspectQueries(),
  };
  // Treat a fix for the interpolation findings as a reason to review the
  // decision too. Never accept a new package or SQL shape silently.
  const recorded = JSON.parse(readFileSync(new URL("./evidence.json", import.meta.url), "utf8"));
  if (result.litdb !== "0.0.33" || !isDeepStrictEqual(result.generated, recorded.generated)) {
    throw Object.assign(new Error("Review generated SQL against source evidence"), { code: "SQL_DRIFT" });
  }
  if (profile === "queries") return result;
  const pg = profile === "postgres";
  result.driver = profile === "bun" ? "bun:sqlite" : version(pg ? "postgres" : "better-sqlite3");
  const connectStart = performance.now();
  const db = await open(profile);
  try {
    const sql = pg ? "SHOW server_version" : "SELECT sqlite_version() AS version";
    const [engine] = await db.read({ sql, params: {} });
    result.engine = engine.server_version ?? engine.version;
    result.connectToFirstRowMs = performance.now() - connectStart;
    result.checks = await exercise(db);
    result.measurements = await benchmark(db);
    result.rssBytes = process.memoryUsage().rss;
  } finally {
    await db.close();
  }
  return result;
}

try {
  console.log(JSON.stringify(await main(), null, 2));
} catch (error) {
  // Driver errors can include query parameters or connection details.
  const code = String(error?.code ?? "");
  const safe = /^(?:SQLITE_[A-Z_]+|[0-9A-Z]{5}|ECONNREFUSED|ERR_ASSERTION|ERR_MODULE_NOT_FOUND|SQL_DRIFT)$/.test(code);
  console.error("Lab failed in " + profile + " (" + (safe ? code : "check local setup") + ")");
  process.exitCode = 1;
}
