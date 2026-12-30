import { readFileSync } from "node:fs";
import { collect } from "./collect.mjs";
import { benchmark, inspect } from "./review.mjs";

const [command, root, ...extra] = process.argv.slice(2);
if (extra.length || !(command === "brief" && root === undefined || command === "inspect" && root)) {
  console.error("Usage: node experiments/bolt/cli.mjs brief | inspect EXPORT_DIR");
  process.exitCode = 2;
} else {
  try {
    const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
    const brief = benchmark(read("examples/react-vite-site.manifest.json"),
      read("blueprints/react-vite/blueprint.json"),
      read("blueprints/react-vite/files/src/styles/identity-fallback.css"));
    console.log(JSON.stringify(command === "brief" ? brief : inspect(collect(root), brief), null, 2));
  } catch {
    // Parsing and filesystem errors can contain private input or paths.
    console.error("Check the pinned example and the size, format and file types of the local export.");
    process.exitCode = 1;
  }
}
