import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { api } from "./http.mjs";
import { repository } from "./repository.mjs";
import { sqlite } from "./sqlite.mjs";

const database = sqlite();
try {
  const store = await repository(database);
  const tickets = ["alice", "bob"].map((actor) => [randomUUID(), actor]);
  const server = api(store, tickets);
  server.listen(5416, "127.0.0.1");
  await once(server, "listening");
  console.log("Local synthetic sessions, valid for five minutes. Keep this terminal private.");
  for (const [key, actor] of tickets) console.log(actor, key);
  const stop = () => server.stopLab();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  await once(server, "close");
} finally {
  await database.end();
}
