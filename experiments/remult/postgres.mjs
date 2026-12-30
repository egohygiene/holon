import pg from "pg";
import { SqlDatabase } from "remult";
import { PostgresDataProvider } from "remult/postgres";

// Dedicated disposable service only. No DATABASE_URL input, no named schema
// or persistent writes. Keep all temporary tables on exactly one connection.
export async function postgres() {
  const password = process.env.HOLON_LAB_PASSWORD;
  if (!password || Object.keys(process.env).some((name) => name.startsWith("PG"))) {
    throw new Error("Use a disposable lab password and remove PG environment overrides");
  }
  const client = new pg.Client({
    host: "127.0.0.1", port: 55439, user: "remult_lab", database: "remult_lab",
    password, ssl: false, connectionTimeoutMillis: 3000,
  });
  await client.connect();
  const query = (sql, values) => client.query(sql, values);
  const pinned = {
    query,
    connect: async () => ({ query, release() {} }),
    end: () => client.end(),
  };
  try {
    await client.query("SET search_path TO pg_temp");
    return new SqlDatabase(new PostgresDataProvider(pinned));
  } catch (error) {
    await client.end();
    throw error;
  }
}
