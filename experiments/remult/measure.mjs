import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { once } from "node:events";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const start = performance.now();
const { sqlite } = await import("./sqlite.mjs");
const { repository } = await import("./repository.mjs");
const { api } = await import("./http.mjs");
const db = sqlite();
const server = api(await repository(db), [["fixture", "alice"]]);
server.listen(0, "127.0.0.1");
await once(server, "listening");
const readyMs = performance.now() - start;
const requestsMs = [];
try {
  for (let n = 0; n < 21; n++) {
    const before = performance.now();
    const result = await fetch("http://127.0.0.1:" + server.address().port + "/api/v1/tasks", {
      headers: { Authorization: "Bearer fixture" },
    });
    if (!result.ok || (await result.json()).tasks.length !== 3) throw new Error("Unexpected list");
    requestsMs.push(performance.now() - before);
  }
} finally {
  await server.stopLab();
  await db.end();
}
const serverMemory = process.memoryUsage();
function timed(script) {
  const before = performance.now();
  execFileSync(process.execPath, script, { stdio: ["ignore", "ignore", "inherit"] });
  return performance.now() - before;
}
const testsMs = timed(["--test", "policy.test.mjs", "integration.test.mjs"]);
const build = () => timed(["node_modules/vite/bin/vite.js", "build", "--config", "vite.config.mjs"]);
const buildMs = [build(), build()];
const bundle = readdirSync("client/dist", { recursive: true }).sort().flatMap((file) => {
  const path = join("client/dist", file);
  if (!statSync(path).isFile()) return [];
  const data = readFileSync(path);
  if (/\b(?:private note|remult_lab|NodeSqliteDataProvider|PostgresDataProvider)\b/.test(data.toString())) {
    throw new Error("Server marker in web bundle");
  }
  return [{ file, bytes: data.length, gzip: gzipSync(data).length }];
});
console.log(JSON.stringify({
  node: process.version, platform: process.platform, arch: process.arch,
  sqlite: process.versions.sqlite, dependencies: JSON.parse(readFileSync("package.json", "utf8")).dependencies,
  readyMs, requestsMs, serverMemory, testsMs, buildMs, bundle,
}, null, 2));
