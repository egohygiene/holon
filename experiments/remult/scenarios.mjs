import assert from "node:assert/strict";
import { repository } from "./repository.mjs";

export async function scenarios(database) {
  try {
    const store = await repository(database, {
      id: () => "created-1", now: () => new Date("2026-12-01T00:00:00Z"),
    });
    // Check the schema on this exact connection, independently of DTO policy.
    await assert.rejects(database.transaction(async (tx) => {
      await tx.execute("INSERT INTO tasks (id, project, title, done, created) VALUES " +
        "('orphan', 'no-board', 'Invalid', FALSE, '2026-01-01T00:00:00.000Z')");
    }), /foreign key/i);
    const alice = (action, options) => store.run(() => "alice", { action, ...options });
    const list = (entries = []) => alice("list", { entries });
    const { board, tasks } = await list();
    assert.equal(board, "alice workspace");
    assert.deepEqual(tasks.map((t) => t.id), ["alice-1", "alice-2", "alice-3"]);
    assert.deepEqual(Object.keys(tasks[0]).sort(), ["created", "done", "id", "title"]);
    const page = await list([["done", "false"], ["sort", "desc"], ["limit", "1"], ["page", "2"]]);
    assert.deepEqual(page.tasks, [tasks[0]]);
    for (const invalid of [undefined, null, "", " "]) {
      await assert.rejects(store.run(() => invalid, { action: "list", entries: [] }), /login_required/);
    }
    await assert.rejects(store.run(() => "unknown", { action: "list", entries: [] }), /no_board/);
    for (const action of ["update", "delete"]) {
      await assert.rejects(alice(action, { id: "bob-1", body: { done: true } }), /missing_task/);
    }
    assert.equal((await store.run(() => "bob", { action: "list", entries: [] })).tasks[0].done, false);
    const added = await alice("create", { body: { title: "Read documentation" } });
    assert.equal(added.id, "created-1");
    assert.equal(added.created, "2026-12-01T00:00:00.000Z");
    await assert.rejects(alice("update", { id: added.id, body: { project: "bob-board" } }), /invalid_request/);
    // Revoke after the mutation but before commit. Verify a real rollback.
    let calls = 0;
    await assert.rejects(store.run(() => ++calls === 1 ? "alice" : null, {
      action: "update", id: added.id, body: { done: true },
    }), /login_required/);
    assert.deepEqual((await list()).tasks.at(-1), added);
    const [saved, fresh] = await Promise.all([
      alice("update", { id: added.id, body: { done: true } }), list(),
    ]);
    assert.equal(saved.done, true);
    assert.deepEqual(fresh.tasks.at(-1), saved);
    await alice("delete", { id: added.id });
    assert.deepEqual((await list()).tasks, tasks);
  } finally {
    await database.end();
  }
}
