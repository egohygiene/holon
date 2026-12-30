import test from "node:test";
import { postgres } from "./postgres.mjs";
import { scenarios } from "./scenarios.mjs";

test("disposable PostgreSQL lifecycle and rollback", async () => {
  await scenarios(await postgres());
});
