import { review, schema } from "./preview.mjs";

async function readFixture() {
  const chunks = [];
  let length = 0;
  for await (const chunk of process.stdin) {
    length += chunk.length;
    if (length > 2 * 1024 * 1024) throw new Error("Oversized fixture");
    chunks.push(chunk);
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
}

try {
  const mode = process.argv[2];
  if (process.argv.length !== 3 || !["schema", "preview", "check", "audit"].includes(mode)) {
    throw new Error("Invalid arguments");
  }
  const report = mode === "schema" ? schema : review(await readFixture(), mode);
  const clean = ["current", "exempt", "private", "archived", "fork", "template", "mirror"];
  if (report.rows?.some(row => !clean.includes(row.status) && !row.replacement)) process.exitCode = 1;
  console.log(JSON.stringify(report, null, 2));
} catch {
  // Parser exceptions can include source excerpts or argument values.
  console.error("Invalid support preview input. Use schema, check, preview or audit.");
  process.exitCode = 2;
}
