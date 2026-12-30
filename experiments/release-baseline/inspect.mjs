import { readFileSync } from "node:fs";
import { review, compareSnapshots } from "./review.mjs";
import { verifySources } from "./sources.mjs";

try {
  const input = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(0)));
  const [command, ...extra] = process.argv.slice(2);
  if (extra.length) throw new Error();
  let report;
  switch (command) {
    case "review": report = review(input); break;
    case "compare": report = compareSnapshots(input.before, input.after); break;
    case "verify-sources": report = verifySources(input); break;
    default: throw new Error();
  }
  console.log(JSON.stringify(report, null, 2));
} catch {
  // Do not include JSON excerpts or consumer text in error output.
  console.error("Invalid input. See docs/release-baseline.md for review, compare and verify-sources.");
  process.exitCode = 1;
}
