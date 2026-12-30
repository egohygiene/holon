import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { plan, previewChange, sourceReview } from "./plan.mjs";

function file(path, binary = false) {
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.size > (binary ? 8 : 1) * 1024 * 1024) throw new Error("Invalid file");
  const bytes = readFileSync(path);
  if (binary) return bytes;
  const text = bytes.toString("utf8");
  if (!bytes.equals(Buffer.from(text))) throw new Error("Invalid text");
  return text;
}

function directory(path) {
  if (!lstatSync(path).isDirectory()) throw new Error("Invalid source directory");
  return path;
}

function audit(pack, root) {
  const packages = directory(join(directory(root), "packages"));
  const manifests = readdirSync(packages).sort().map((folder) => {
    if (!/^[a-z0-9-]+$/.test(folder)) throw new Error("Unexpected package directory");
    const json = file(join(directory(join(packages, folder)), "package.json"));
    const manifest = JSON.parse(json);
    if (manifest.name !== "@egohygiene/" + folder) throw new Error("Package folder mismatch");
    return manifest;
  });
  const tokens = directory(join(packages, "design-tokens", "src"));
  return sourceReview(pack, manifests, file(join(tokens, "generated.css")));
}

function preview(pack, root, approval) {
  directory(root);
  const request = JSON.parse(file(join(root, "request.json")));
  const evidence = approval === "-" ? undefined : {
    approval, receipt: file(join(root, "receipt.json")),
    tarball: file(join(root, "package.tgz"), true), css: file(join(root, "styles.css")),
  };
  return plan(pack, request, evidence);
}

function run(args) {
  const pack = JSON.parse(file(fileURLToPath(new URL("../../blueprints/react-vite/blueprint.json", import.meta.url))));
  const [operation, root, approval, target, secondApproval] = args;
  if (operation === "audit" && args.length === 2) return audit(pack, root);
  if (operation === "preview" && args.length === 3) return preview(pack, root, approval);
  if (operation === "diff" && args.length === 5) {
    return previewChange(preview(pack, root, approval), preview(pack, target, secondApproval));
  }
  throw new Error("Expected audit ROOT, preview INPUT APPROVAL or diff OLD APPROVAL NEW APPROVAL");
}

try {
  console.log(JSON.stringify(run(process.argv.slice(2)), null, 2));
} catch (error) {
  // Keep parse excerpts, paths and file contents out of diagnostics.
  const diagnostic = error.code || error instanceof SyntaxError || error instanceof TypeError ?
    "Check the input files and JSON structure" : error.message;
  console.error(diagnostic);
  process.exitCode = 1;
}
