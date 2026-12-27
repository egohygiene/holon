import assert from "node:assert/strict";
import { resolve } from "node:path";
import { build } from "vite";

for (const variant of ["off", "on"]) {
  const result = await build({
    configFile: false,
    base: "./",
    resolve: { alias: { "site-diagnostics": resolve(`${variant}.ts`) } },
    build: { outDir: `dist/${variant}`, sourcemap: false },
  });
  const modules = (Array.isArray(result) ? result : [result])
    .flatMap((bundle) => bundle.output)
    .flatMap((chunk) => (chunk.type === "chunk" ? Object.keys(chunk.modules) : []))
    .join("\n").replaceAll("\\", "/");
  assert.doesNotMatch(modules, /(?:@?loglayer|pino|thread-stream|structured-logging\/node\.ts)/i);
  assert.equal(modules.includes("structured-logging/browser.ts"), variant === "on");
  assert.equal(modules.includes("structured-logging/core.ts"), variant === "on");
}

// A mistaken relative import bypasses package exports. The Node-only Pino mapping must
// still stop the build instead of resolving Pino's browser substitute.
await assert.rejects(
  build({
    configFile: false,
    logLevel: "silent",
    build: {
      write: false,
      lib: { entry: resolve("packages/structured-logging/node.ts"), formats: ["es"] },
    },
  }),
  /#server-pino/,
);
