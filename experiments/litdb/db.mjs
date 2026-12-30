import { bind } from "./direct.mjs";

function sqliteAdapter(db, bun) {
  const dialect = "sqlite";
  function run(fragment, method) {
    const { statement, values } = bind(fragment, dialect);
    const prepared = db.prepare(statement);
    try {
      return prepared[method](...values);
    } finally {
      if (bun) prepared.finalize();
    }
  }
  return {
    dialect,
    exec(sql) { db.exec(sql); },
    read(fragment) { return run(fragment, "all"); },
    write(fragment) { run(fragment, "run"); },
    close() { db.close(); },
  };
}

async function openPostgres() {
  const password = process.env.HOLON_LAB_PASSWORD;
  if (!password || Object.keys(process.env).some(k => k.startsWith("PG"))) {
    throw Error("Set HOLON_LAB_PASSWORD in a shell without PG variables");
  }
  const { default: postgres } = await import("postgres");
  const pool = postgres({
    host: "127.0.0.1", port: 55432, database: "holon_lab", user: "holon_lab",
    password, max: 1, connect_timeout: 5, debug: false, prepare: false,
    connection: { application_name: "holon-litdb-lab", statement_timeout: 5000 },
  });
  try {
    const session = await pool.reserve();
    async function query(fragment) {
      const { statement, values } = bind(fragment, "postgres");
      return Array.from(await session.unsafe(statement, values));
    }
    // A single session preserves transaction and temporary table scope.
    // Restrict unqualified resolution before any DDL or DML is allowed.
    await session.unsafe("SET search_path TO pg_temp, pg_catalog");
    return {
      dialect: "postgres",
      exec: sql => session.unsafe(sql),
      read: query, write: query,
      async close() {
        session.release();
        await pool.end({ timeout: 3 });
      },
    };
  } catch (error) {
    await pool.end({ timeout: 1 });
    throw error;
  }
}

export async function open(profile) {
  if (profile === "postgres") return openPostgres();
  if (!["node", "bun"].includes(profile)) throw Error("Unknown lab profile");
  const bun = profile === "bun";
  const Database = bun ? (await import("bun:sqlite")).Database : (await import("better-sqlite3")).default;
  const db = new Database(":memory:");
  try {
    db.exec("PRAGMA foreign_keys = ON");
    return sqliteAdapter(db, bun);
  } catch (error) {
    db.close();
    throw error;
  }
}
