// Use only the local, lockfile-selected Nx. No downloader or remote cache.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";

const require = createRequire(import.meta.url);
const nx = resolve(dirname(require.resolve("nx/package.json")), require("nx/package.json").bin.nx);
const [mode, base = process.env.NX_BASE, head = process.env.NX_HEAD, ...extra] = process.argv.slice(2);
if (process.argv.length > 2 && (mode !== "--affected" || extra.length)) {
  console.error("Use pnpm check or pnpm affected BASE_COMMIT HEAD_COMMIT.");
  process.exit(2);
}

function git(...args) {
  const run = spawnSync("git", args, { encoding: "utf8" });
  return run.status === 0 ? run.stdout.trim() : null;
}

function range() {
  if (!mode) return null;
  const sha = /^[0-9a-f]{40}$/;
  if (sha.test(base) && sha.test(head) && git("rev-parse", "HEAD") === head &&
      git("status", "--porcelain") === "" &&
      git("rev-parse", "--is-shallow-repository") === "false") {
    const common = git("merge-base", base, head);
    if (common && common !== head) {
      const files = git("diff", "--no-renames", "--name-only", "-z", common, head);
      // Root inputs and anything outside the graph require a complete check.
      if (files && files.split("\0").filter(Boolean).every((file) =>
        /^(apps\/(site|preview)|packages\/tokens)\//.test(file))) {
        return ["affected", "--base=" + common, "--head=" + head];
      }
    }
  }
  console.warn("No trustworthy PR range. Checking all workspace projects.");
  return null;
}

const command = range() ?? ["run-many"];
const result = spawnSync(process.execPath, [
  nx, ...command, "-t", "format:check", "lint", "typecheck", "unit", "build", "--output-style=static",
], {
  env: { ...process.env, NX_DAEMON: "false", NX_NO_CLOUD: "true", NX_TUI: "false", NX_ISOLATE_PLUGINS: "true" },
  stdio: "inherit",
});
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
