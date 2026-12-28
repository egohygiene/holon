import { set, get, del } from "idb-keyval";

export async function smoke() {
  await set("example", "value");
  const value = await get("example");
  await del("example");
  return value === "value" && (await get("example")) === undefined;
}
