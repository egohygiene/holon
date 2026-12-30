import { stdin } from "node:process";
import { audit } from "./audit.mjs";
import { schema } from "./profile.mjs";

async function readInventory() {
  const chunks = [];
  let size = 0;
  for await (const part of stdin) {
    size += part.length;
    if (size > 4194304) throw new Error("oversize");
    chunks.push(part);
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
}

const [command, asOf, ...extra] = process.argv.slice(2);
try {
  if (command === "schema" && asOf === undefined) {
    console.log(JSON.stringify(schema, null, 2));
  } else if (command === "audit" && asOf && !extra.length) {
    const report = audit(await readInventory(), asOf);
    console.log(JSON.stringify(report, null, 2));
    const complete = ["conforming", "not-applicable", "exempt"];
    if (report.rows.some(row => !complete.includes(row.status))) process.exitCode = 1;
  } else {
    throw new Error("usage");
  }
} catch {
  // Parser errors may quote input bytes. Emit only a fixed diagnostic.
  console.error("Expected schema or audit YYYY-MM-DD with a valid inventory on stdin");
  process.exitCode = 2;
}
