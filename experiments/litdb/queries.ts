import { Table, sqlite, postgres, mysql } from "litdb";

// Mirror the small temp schema, never expose these models to UI code.
export class Project {
  declare id: number;
  declare title: string;
}
export class Task {
  declare id: number;
  declare project: number;
  declare label: string;
  declare note: string | null;
  declare state: "open" | "done";
}

Table(Project, {
  table: { alias: "projects" },
  columns: { id: { type: "INTEGER" }, title: { type: "TEXT" } },
});
Table(Task, {
  table: { alias: "tasks" },
  columns: {
    id: { type: "INTEGER" }, project: { type: "INTEGER" }, label: { type: "TEXT" },
    note: { type: "TEXT" }, state: { type: "TEXT" },
  },
});

export const dialects = { sqlite, postgres, mysql };
export function queries($: typeof sqlite) {
  const t = $.ref(Task, "t");
  const p = $.ref(Project, "p");
  // Bind runtime values explicitly. Literal interpolation in 0.0.33 can
  // omit falsy values. Only static column/table references use the tag.
  return {
    lookup: (id: number) => $.from(Task)
      .select(x => $`${x.id}, ${x.label}, ${x.note}, ${x.state}`)
      .where(x => $.sql($`${x.id} = $id`, { id })).build(),
    matching: (label: string) => $.from(Task).select(x => $`${x.id}`)
      .where(x => $.sql($`${x.label} = $label`, { label })).build(),
    page: (state: Task["state"], take: number, skip: number) => $.from(Task)
      .select(x => $`${x.id}, ${x.label}`)
      .where(x => $.sql($`${x.state} = $state`, { state }))
      .orderBy(x => $`${x.id}`).limit(take, skip).build(),
    join: () => $`SELECT ${p.title}, ${t.label} FROM ${p} p
      LEFT JOIN ${t} t ON ${t.project} = ${p.id} ORDER BY ${p.id}, ${t.id}`,
    count: (state: Task["state"]) => $.sql($`SELECT ${p.id},
      (SELECT COUNT(*) FROM ${t} t WHERE ${t.project} = ${p.id} AND ${t.state} = $state) AS total
      FROM ${p} p ORDER BY ${p.id}`, { state }),
    insert: (row: Task) => $.sql($`INSERT INTO ${t} (id, project, label, note, state)
      VALUES ($id, $project, $label, $note, $state)`, { ...row }),
    update: (id: number, note: string | null) => $.update(Task)
      .set({ note }).where(x => $.sql($`${x.id} = $id`, { id })).build(),
    remove: (id: number) => $.deleteFrom(Task)
      .where(x => $.sql($`${x.id} = $id`, { id })).build(),
  };
}

// Diagnostic only. Never execute the resulting SQL.
export function interpolationProbe($: typeof sqlite) {
  return [0, "", false, null].map(value => {
    try {
      const fragment = $`SELECT ${value}`;
      return Object.values(fragment.params).includes(value) ? "bound" : "omitted";
    } catch {
      return "threw";
    }
  });
}
