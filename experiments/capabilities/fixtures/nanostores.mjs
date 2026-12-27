import { atom } from "nanostores";

export function smoke() {
  const count = atom(0);
  const values = [];
  const stop = count.subscribe((value) => values.push(value));
  count.set(1);
  stop();
  count.set(2);
  return values.join(",") === "0,1";
}
