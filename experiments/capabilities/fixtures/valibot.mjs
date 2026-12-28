import { object, safeParse, string } from "valibot";

export function smoke() {
  const schema = object({ title: string() });
  return safeParse(schema, { title: "Holon" }).success && !safeParse(schema, { title: 2 }).success;
}
