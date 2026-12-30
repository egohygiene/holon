import { randomUUID } from "node:crypto";
import { describeEntity, Fields, Remult } from "remult";
import { Failure, command, projectTask, query } from "./policy.mjs";
import { migration } from "./schema.mjs";

class Project {}
describeEntity(Project, "projects", {
  id: Fields.string(),
  owner: Fields.string({ includeInApi: false }),
  name: Fields.string(),
}, { allowApiCrud: false });

class Task {}
describeEntity(Task, "tasks", {
  id: Fields.string(),
  project: Fields.string({ includeInApi: false }),
  title: Fields.string(),
  done: Fields.boolean(),
  created: Fields.string(),
  memo: Fields.string({ allowNull: true, includeInApi: false }),
}, { allowApiCrud: false });

const epoch = "2026-01-01T00:00:00.000Z";

async function seed(context) {
  const projects = context.repo(Project);
  const tasks = context.repo(Task);
  for (const actor of ["alice", "bob"]) {
    const project = actor + "-board";
    await projects.insert({ id: project, owner: actor, name: actor + " workspace" });
    for (const index of [1, 2, 3]) {
      await tasks.insert({
        id: actor + "-" + index, project, title: "Read guide " + index,
        created: epoch, done: index === 2, memo: index === 1 ? "private note" : null,
      });
    }
  }
}

// Deliberately serialized. A second transaction must never borrow a shared
// SQLite or PostgreSQL connection between an earlier BEGIN and COMMIT.
export async function repository(database, { id = randomUUID, now = () => new Date() } = {}) {
  await database.transaction(async (tx) => {
    for (const statement of migration) await tx.execute(statement);
    await seed(new Remult(tx));
  });
  let tail = Promise.resolve();
  return {
    async run(authenticate, request) {
      const previous = tail;
      let release;
      tail = new Promise((resolve) => { release = resolve; });
      await previous;
      try {
        let result;
        await database.transaction(async (tx) => {
          const actor = authenticate();
          if (typeof actor !== "string" || !actor.trim()) throw new Failure(401, "login_required");
          const context = new Remult(tx);
          const board = await context.repo(Project).findFirst({ owner: actor });
          if (!board) throw new Failure(403, "no_board");
          const tasks = context.repo(Task);
          const scope = { project: board.id };
          if (request.action === "list") {
            const { filter, ...page } = query(request.entries);
            const rows = await tasks.find({ ...page, where: { ...scope, ...filter } });
            result = { board: board.name, tasks: rows.map(projectTask) };
          } else if (request.action === "create") {
            const task = await tasks.insert({
              ...scope, ...command(request.body, true), id: id(), done: false,
              created: now().toISOString(), memo: null,
            });
            result = projectTask(task);
          } else {
            if (!["update", "delete"].includes(request.action) ||
                typeof request.id !== "string" || !/^[a-z0-9-]{1,64}$/.test(request.id)) {
              throw new Failure(400, "invalid_request");
            }
            const task = await tasks.findFirst({ ...scope, id: request.id });
            if (!task) throw new Failure(404, "missing_task");
            if (request.action === "delete") {
              await tasks.delete(task);
              result = null;
            } else {
              result = projectTask(await tasks.update(task, command(request.body, false)));
            }
          }
          if (authenticate() !== actor) throw new Failure(401, "login_required");
        });
        return result;
      } finally {
        release();
      }
    },
  };
}
