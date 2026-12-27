import { spawnSync } from "node:child_process";
import { check } from "./profile.mjs";

// Inspect the index, including staged changes hidden by working-tree edits.
// Never forward Git diagnostics, filenames or matching lines to logs.
function checkIndex() {
  const files = spawnSync("git", ["ls-files", "--cached", "-z", "--", ":/"], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (files.status !== 0 || files.error) {
    throw new Error("Cannot inspect the Git index.");
  }
  if (files.stdout.split("\0").some((path) => /(^|\/)\.env($|\.)/i.test(path))) {
    throw new Error("Remove tracked environment files. Use native injection.");
  }
  const matches = spawnSync(
    "git",
    [
      "grep",
      "--cached",
      "-q",
      "-I",
      "-i",
      "-E",
      "^[[:space:]]*(export[[:space:]]+)?(SERVER_TOKEN|DOTENV_PRIVATE_KEY[A-Z0-9_]*)[[:space:]]*=",
      "--",
      ":/",
    ],
    { stdio: "ignore" },
  );
  if (matches.status !== 1 || matches.error) {
    throw new Error("Cannot verify the index is free of credential assignments.");
  }
}

try {
  const [profile, ...extra] = process.argv.slice(2);
  if (extra.length) throw new Error();
  if (profile === "index") checkIndex();
  else check(profile);
  console.log("Environment check passed.");
} catch {
  console.error("Environment check failed. Review the selected scope, bindings and Git index.");
  process.exitCode = 1;
}
