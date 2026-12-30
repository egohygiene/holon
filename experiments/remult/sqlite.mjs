import { DatabaseSync } from "node:sqlite";
import { SqlDatabase } from "remult";
import { NodeSqliteDataProvider } from "remult/remult-node-sqlite";

export function sqlite() {
  const connection = new DatabaseSync(":memory:");
  connection.exec("PRAGMA foreign_keys=ON");
  return new SqlDatabase(new NodeSqliteDataProvider(connection));
}
