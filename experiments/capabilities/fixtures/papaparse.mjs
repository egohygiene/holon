import Papa from "papaparse";

export function smoke() {
  const table = [{ title: "Name, with comma", id: "a" }];
  const parsed = Papa.parse(Papa.unparse(table), { header: true });
  return parsed.errors.length === 0 && parsed.data[0].title === table[0].title;
}
