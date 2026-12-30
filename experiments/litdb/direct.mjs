// A plain parameterized baseline with the same adapter and projections.
export const direct = {
  lookup: id => ({ sql: "SELECT id, label, note, state FROM tasks WHERE id = $id", params: { id } }),
  matching: label => ({ sql: "SELECT id FROM tasks WHERE label = $label", params: { label } }),
  page: (state, limit, offset) => ({
    sql: "SELECT id, label FROM tasks WHERE state = $state ORDER BY id LIMIT $limit OFFSET $offset",
    params: { state, limit, offset },
  }),
  join: () => ({
    sql: "SELECT p.title, t.label FROM projects p LEFT JOIN tasks t ON t.project = p.id ORDER BY p.id, t.id",
    params: {},
  }),
  count: state => ({
    sql: `SELECT p.id, (SELECT COUNT(*) FROM tasks t WHERE t.project = p.id AND t.state = $state) AS total
          FROM projects p ORDER BY p.id`,
    params: { state },
  }),
  insert: row => ({
    sql: "INSERT INTO tasks (id, project, label, note, state) VALUES ($id, $project, $label, $note, $state)",
    params: { ...row },
  }),
  update: (id, note) => ({ sql: "UPDATE tasks SET note = $note WHERE id = $id", params: { id, note } }),
  remove: id => ({ sql: "DELETE FROM tasks WHERE id = $id", params: { id } }),
};

// Only this lab's constant query templates use this adapter. They contain
// no dollar quoting, string literals or SQL comments. This is not a parser.
export function bind({ sql, params }, dialect) {
  if (!["sqlite", "postgres"].includes(dialect) || /[';]|--|\/\*/.test(sql)) {
    throw Error("Unexpected query shape");
  }
  const names = [];
  const values = [];
  const statement = sql.replace(/\$([a-z_][a-z0-9_]*)/gi, (_, name) => {
    if (!Object.hasOwn(params, name)) throw Error("Missing parameter");
    const value = params[name];
    if (value !== null && typeof value !== "string" && !Number.isSafeInteger(value)) {
      throw Error("Unsupported parameter");
    }
    names.push(name);
    values.push(value);
    return dialect === "postgres" ? "$" + values.length : "?";
  });
  if (new Set(names).size !== Object.keys(params).length) throw Error("Unused parameter");
  return { statement, names, values };
}
