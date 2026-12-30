import { existsSync, lstatSync, mkdirSync, realpathSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { staticHeaders } from "../../tools/publication/publish.mjs";
import { requireValue, sha256 } from "../../tools/publication/source.mjs";
import { inspectBuild, profiles, stageBuild } from "./contract.mjs";
import { probePreview, probeService } from "./preview.mjs";
import { generate, generateService } from "./generate.mjs";

function read(path) {
  requireValue(lstatSync(path).isFile(), "Expected regular file");
  return readFileSync(path, "utf8");
}

function write(root, files) {
  mkdirSync(root);
  for (const [file, value] of Object.entries(files)) {
    requireValue(!file.startsWith("/") && !file.includes("\\") &&
      file.split("/").every((part) => part && part !== "." && part !== ".."), "Unsafe output path");
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, value, { flag: "wx" });
  }
}

// Hash every asset. Only load the two shared assets and HTML for review.
function builtFiles(root) {
  const tree = {};
  const hashes = [];
  function walk(dir, prefix) {
    requireValue(lstatSync(dir).isDirectory(), "Expected build directory");
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      const key = prefix + name;
      const stat = lstatSync(path);
      if (stat.isDirectory()) walk(path, key + "/");
      else {
        requireValue(stat.isFile(), "Unexpected build entry");
        const data = readFileSync(path);
        hashes.push([key, sha256(data)]);
        if (/\.html?$/i.test(key) || key === "tokens.css" || key === "marker.png") {
          if (key === "marker.png") tree[key] = data;
          else {
            const text = data.toString("utf8");
            requireValue(data.equals(Buffer.from(text)), "Invalid UTF-8 in static build");
            tree[key] = text;
          }
        }
      }
    }
  }
  walk(root, "");
  return { tree, digest: sha256(JSON.stringify(hashes)) };
}

const args = process.argv.slice(2);
const atRoot = args[0] === "--root";
if (atRoot) args.shift();
const [command, root, ...options] = args;
const [approvals, output] = command === "stage" ? options : [];
const [selected, port] = command === "probe" ? options : [];
requireValue(root && (
  (["generate", "generate-service", "verify"].includes(command) && args.length === 2) ||
  (command === "stage" && args.length === 4 && approvals && output) ||
  (command === "probe" && args.length === 4 && profiles.includes(selected)) ||
  (command === "probe-service" && args.length === 2)
), "Usage: node cli.mjs [--root] generate|generate-service|verify WORK, " +
  "stage WORK APPROVALS OUTPUT, probe WORK PROFILE PORT or probe-service PORT");

const input = JSON.parse(read(new URL("./fixture.json", import.meta.url)));
if (atRoot) input.base = new URL("/", input.base).href;
const mount = new URL(input.base).pathname;
const tokens = read(new URL("../../blueprints/react-vite/files/src/styles/identity-fallback.css", import.meta.url));
const plans = profiles.map((profile) => generate(profile, input, tokens));
if (command === "probe-service") {
  console.log(JSON.stringify(await probeService(root, mount), null, 2));
} else if (command === "generate-service") {
  write(root, generateService({ ...input, target: "service" }, tokens).files);
} else if (command === "generate") {
  mkdirSync(root);
  for (const { profile, files } of plans) write(join(root, profile), files);
} else {
  const approved = command === "stage" ? JSON.parse(read(approvals)) : null;
  if (command === "stage") {
    requireValue(approved && Object.keys(approved).length === profiles.length &&
      profiles.every((p) => Object.hasOwn(approved, p)), "Missing or unexpected framework approval");
  }
  const staged = [];
  const summary = {};
  for (const { profile, files, output: dist } of plans) {
    if (command === "probe" && profile !== selected) continue;
    for (const [path, source] of Object.entries(files)) {
      const generated = join(root, profile, path);
      requireValue(lstatSync(generated).isFile() && sha256(readFileSync(generated)) === sha256(source),
        "Generated source drift in " + profile);
    }
    const { tree, digest } = builtFiles(join(root, profile, dist));
    const { review } = inspectBuild(input, tokens, tree);
    summary[profile] = { digest, fingerprint: review.fingerprint, routes: review.routes.map((r) => r.canonical) };
    if (command === "probe") summary[profile].preview = await probePreview(port, mount, tree);
    if (command === "stage") {
      const result = stageBuild(input, tokens, tree, approved[profile]);
      for (const path of Object.keys(result.candidate.files)) {
        const relativePath = path.slice(mount.length);
        requireValue(path.startsWith(mount) && (path.endsWith("/index.html") ||
          !existsSync(join(root, profile, dist, relativePath))), "Native file conflicts with staged publication");
      }
      staged.push(result);
    }
  }
  if (command === "stage") {
    requireValue(new Set(staged.map((item) => item.parity)).size === 1, "Public projections diverged");
    const dest = resolve(output);
    const rel = relative(realpathSync(root), join(realpathSync(dirname(dest)), basename(dest)));
    requireValue(rel === ".." || rel.startsWith(".." + sep), "Stage outside the project directory");
    // Each reviewed overlay includes the original framework-specific HTML.
    const files = {};
    staged.forEach(({ candidate }, i) => {
      const prefix = profiles[i] + "/";
      files[prefix + "_headers"] = staticHeaders(candidate.manifest);
      files[prefix + "manifest.json"] = JSON.stringify(candidate.manifest, null, 2) + "\n";
      for (const [path, text] of Object.entries(candidate.files)) files[prefix + "public" + path] = text;
    });
    write(output, files);
  }
  console.log(JSON.stringify(summary, null, 2));
}
