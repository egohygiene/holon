import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const rootFiles = new Set(["package.json", "index.html", "egolint.javascript-package-quality.json",
  "package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock"]);

// Read only an extracted, quiescent local snapshot. No package manager,
// untrusted config loader, dynamic import or source execution is involved.
export function collect(root) {
  const files = Object.create(null);
  let remaining = 4 * 1024 * 1024;
  let entries = 0;
  function visit(directory, prefix, depth) {
    if (depth > 8 || !lstatSync(directory).isDirectory()) throw new Error("Unsafe source directory");
    for (const name of readdirSync(directory).sort()) {
      if (++entries > 1500) throw new Error("Too many entries");
      if (!prefix && !rootFiles.has(name) && name !== "src") continue;
      if (name.startsWith(".") || ["node_modules", "dist", "coverage"].includes(name)) continue;
      const path = join(directory, name);
      const info = lstatSync(path);
      if (info.isDirectory() && (prefix || name === "src")) {
        visit(path, prefix + name + "/", depth + 1);
        continue;
      }
      if (!info.isFile() || name === "src" && !prefix) throw new Error("Unexpected source entry");
      if (prefix && !/\.(?:[jt]sx?|css)$/i.test(name)) continue;
      if (info.nlink !== 1 || info.size > 1024 * 1024 || info.size > remaining) {
        throw new Error("Unreviewable file or size");
      }
      const bytes = readFileSync(path);
      const text = bytes.toString("utf8");
      if (bytes.length !== info.size || !bytes.equals(Buffer.from(text)) || text.includes("\0")) {
        throw new Error("Expected stable UTF-8 files");
      }
      remaining -= bytes.length;
      files[prefix + name] = text;
    }
  }
  visit(root, "", 0);
  if (!files["package.json"]) throw new Error("Missing package metadata");
  return files;
}
