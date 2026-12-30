import { sqlite } from "litdb";
import { queries, Task } from "./queries.ts";

const row = sqlite.ref(Task, "t");
// @ts-expect-error Unknown columns must fail during type checking.
row.removed_column;
// @ts-expect-error Only a known state can be passed to this repository.
queries(sqlite).page("archived", 1, 0);
// @ts-expect-error Null notes must be narrowed before access.
const upper = (task: Task) => task.note.toUpperCase();
