// One migration, one private connection. Temporary tables disappear at close.
// Neither provider runs automatic schema synchronization.
export const migration = [
  "CREATE TEMP TABLE projects (id TEXT PRIMARY KEY, owner TEXT NOT NULL UNIQUE, name TEXT NOT NULL)",
  "CREATE TEMP TABLE tasks (id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id)," +
    " title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 80), done BOOLEAN NOT NULL," +
    " created TEXT NOT NULL, memo TEXT)",
  "CREATE INDEX project_tasks ON tasks(project, done, id)",
];
