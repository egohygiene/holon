import assert from "node:assert/strict";
import { bind, direct } from "./direct.mjs";
import { dialects, interpolationProbe, queries } from "./queries.ts";

const punctuation = "O'Reilly — $id ? % _";
const row = (id, label) => ({ id, label, project: 1, note: null, state: "open" });

function shapes(q) {
  return {
    lookup: q.lookup(0), matching: q.matching(punctuation), page: q.page("open", 1, 1),
    join: q.join(), count: q.count("open"), insert: q.insert(row(0, punctuation)),
    update: q.update(0, ""), remove: q.remove(0),
  };
}

export function inspectQueries() {
  const evidence = {};
  const baseline = shapes(direct);
  for (const [name, $] of Object.entries(dialects)) {
    const captured = {};
    const inputs = shapes(queries($));
    assert.match(inputs.lookup.sql, name === "mysql" ? /`tasks`/ : /"tasks"/);
    assert.match(inputs.page.sql, name === "mysql" ? /LIMIT \$offset, \$limit/ : /LIMIT \$limit OFFSET \$offset/);
    for (const [key, fragment] of Object.entries(inputs)) {
      assert.ok(!fragment.sql.includes(punctuation));
      // Keep the native dialect SQL and names only. Show no parameter values.
      captured[key] = { sql: fragment.sql, parameters: Object.keys(fragment.params).sort() };
      if (name === "mysql") continue;
      const result = bind(fragment, name);
      assert.deepEqual(result.values, bind(baseline[key], name).values);
      const placeholders = result.statement.match(name === "sqlite" ? /\?/g : /\$\d+/g) ?? [];
      assert.deepEqual(placeholders, result.values.map((_, index) => name === "sqlite" ? "?" : "$" + (index + 1)));
    }
    evidence[name] = { interpolation: interpolationProbe($), queries: captured };
  }
  const sample = direct.lookup(1);
  assert.throws(() => bind({ ...sample, params: {} }, "sqlite"), /Missing/);
  assert.throws(() => bind({ ...sample, params: { id: 1, extra: 1 } }, "postgres"), /Unused/);
  assert.throws(() => bind(direct.lookup({}), "sqlite"), /Unsupported/);
  return evidence;
}

// Schema version 1 lives here alone. A fresh in-memory database or private
// PostgreSQL session owns all objects. No user schema is created or reset.
async function migrate(db) {
  await db.exec("CREATE TEMP TABLE projects (id INTEGER PRIMARY KEY, title TEXT NOT NULL)");
  await db.exec(`CREATE TEMP TABLE tasks (
    id INTEGER PRIMARY KEY, project INTEGER NOT NULL REFERENCES projects(id),
    label TEXT NOT NULL, note TEXT, state TEXT NOT NULL CHECK (state IN ('open','done'))
  )`);
  await db.exec("INSERT INTO projects VALUES (1,'Manual'), (2,'Empty')");
  // Unlike simply reading zero rows, preparing this query checks every
  // required column name, including those used only on the write path.
  await db.read({ sql: "SELECT id, project, label, note, state FROM tasks WHERE 1 = 0", params: {} });
}

async function checkTypes(db) {
  const sqlite = db.dialect === "sqlite";
  const statement = sqlite
    ? "SELECT 0 AS flag, CAST(char(0,1,127) AS BLOB) AS payload, CAST(9223372036854775807 AS TEXT) AS big"
    : "SELECT FALSE AS flag, decode($hex, $codec) AS payload, CAST(9223372036854775807 AS TEXT) AS big";
  const [record] = await db.read({ sql: statement, params: sqlite ? {} : { hex: "00017f", codec: "hex" } });
  assert.equal(record.flag, sqlite ? 0 : false);
  assert.equal(record.big, "9223372036854775807");
  assert.deepEqual([...record.payload], [0, 1, 127]);
  const timestamp = "2025-01-01T10:30:00.000Z";
  const json = JSON.stringify({ pinned: false });
  const [value] = await db.read({
    sql: "SELECT CAST($when AS TEXT) AS stamp, CAST($json AS TEXT) AS data",
    params: { when: timestamp, json },
  });
  assert.equal(new Date(value.stamp).toISOString(), timestamp);
  assert.deepEqual(JSON.parse(value.data), { pinned: false });
}

async function rollback(db, work) {
  await db.exec("BEGIN");
  try {
    await work();
  } finally {
    await db.exec("ROLLBACK");
  }
}

async function checkQueries(db, q) {
  await db.exec("BEGIN");
  try {
    await db.write(q.insert(row(0, punctuation)));
    await db.write(q.insert(row(1, "Second")));
    await db.write(q.insert({ ...row(2, "Third"), state: "done" }));
    await db.exec("COMMIT");
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }

  const [first] = await db.read(q.lookup(0));
  assert.equal(first.note, null);
  assert.equal(first.label, punctuation);
  assert.deepEqual((await db.read(q.matching(punctuation))).map(x => x.id), [0]);
  assert.equal((await db.read(q.matching("O'Reilly"))).length, 0);
  assert.deepEqual((await db.read(q.page("open", 1, 1))).map(x => x.id), [1]);
  assert.deepEqual((await db.read(q.page("open", 1, 0))).map(x => x.id), [0]);
  assert.deepEqual((await db.read(q.join())).map(x => x.label), [punctuation, "Second", "Third", null]);
  assert.deepEqual((await db.read(q.count("open"))).map(x => Number(x.total)), [2, 0]);
  await db.write(q.update(0, ""));
  assert.equal((await db.read(q.lookup(0)))[0].note, "");
  await rollback(db, async () => {
    await db.write(q.update(0, "temporary"));
    await db.write(q.remove(2));
    assert.equal((await db.read(q.lookup(2))).length, 0);
  });
  assert.equal((await db.read(q.lookup(0)))[0].note, "");
  assert.equal((await db.read(q.lookup(2))).length, 1);
  for (const bad of [
    row(0, "duplicate"), { ...row(3, "orphan"), project: 404 }, { ...row(3, "bad state"), state: "unknown" },
  ]) {
    await assert.rejects(rollback(db, () => db.write(q.insert(bad))), error => {
      return /^(23505|23503|23514|SQLITE_CONSTRAINT.*)$/.test(error.code) ||
        /(?:UNIQUE|FOREIGN KEY|CHECK) constraint failed/i.test(error.message);
    });
  }
  assert.equal((await db.read(q.lookup(3))).length, 0);
  for (const id of [0, 1, 2]) await db.write(q.remove(id));
  assert.deepEqual((await db.read(q.count("open"))).map(x => Number(x.total)), [0, 0]);
}

export async function exercise(db) {
  await migrate(db);
  await checkTypes(db);
  const built = queries(dialects[db.dialect]);
  await checkQueries(db, direct);
  await checkQueries(db, built);
  return { baseline: "passed", litdb: "passed", dialect: db.dialect };
}

export async function benchmark(db, now = () => performance.now()) {
  const rounds = 5;
  const times = {};
  const methods = { direct, litdb: queries(dialects[db.dialect]) };
  const jobs = {
    lookup: q => db.read(q.lookup(5)),
    page: q => db.read(q.page("open", 4, 3)),
    join: q => db.read(q.join()),
    count: q => db.read(q.count("open")),
    transaction: q => rollback(db, () => db.write(q.update(0, "changed"))),
    bulk: q => rollback(db, async () => {
      for (let i = 100; i < 110; i++) {
        await db.write(q.insert(row(i, "draft")));
        await db.write(q.update(i, "reviewed"));
      }
    }),
  };
  for (let i = 0; i < 20; i++) await db.write(direct.insert(row(i, "item " + i)));
  for (const [name, job] of Object.entries(jobs)) {
    const iterations = name === "bulk" || name === "transaction" ? 5 : 25;
    const sample = times[name] = { iterations, direct: [], litdb: [] };
    for (let round = -1; round < rounds; round++) {
      const order = round % 2 ? ["direct", "litdb"] : ["litdb", "direct"];
      for (const key of order) {
        const start = now();
        for (let i = 0; i < iterations; i++) await job(methods[key]);
        if (round >= 0) sample[key].push(now() - start);
      }
    }
  }
  assert.equal((await db.read(direct.lookup(0)))[0].note, null);
  assert.equal((await db.read(direct.lookup(100))).length, 0);
  for (let i = 0; i < 20; i++) await db.write(direct.remove(i));
  return { unit: "ms per batch", warmupBatches: 1, times };
}
