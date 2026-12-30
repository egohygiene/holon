import { existsSync, realpathSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { inspect, publish, staticHeaders, staticRedirects, verify } from "./publish.mjs";
import { requireValue, siteSuite } from "./source.mjs";
import { measure } from "./measure.mjs";

const [command, root, policyPath, output, ...extra] = process.argv.slice(2);
requireValue(["inspect", "build", "verify", "measure"].includes(command) &&
  root && policyPath && !extra.length &&
  (["build", "verify"].includes(command) ? output : output === undefined),
  "Usage: node tools/publication/cli.mjs inspect|build|verify|measure SITE POLICY [OUTPUT]");

function read(path) {
  requireValue(lstatSync(path).isFile(), "Expected a regular file");
  const value = readFileSync(path);
  const text = value.toString("utf8");
  requireValue(value.equals(Buffer.from(text)), "Invalid UTF-8");
  return text;
}

function* walk(dir, prefix = "") {
  requireValue(lstatSync(dir).isDirectory(), "Expected a directory without symlinks");
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    const stat = lstatSync(path);
    if (stat.isDirectory()) yield* walk(path, prefix + name + "/");
    else {
      requireValue(stat.isFile(), "Unexpected non-file in artifact");
      yield prefix + name;
    }
  }
}

function rendered() {
  const html = Object.create(null);
  const docs = join(root, "dist", "docs");
  for (const file of walk(docs)) {
    requireValue(!/\.md$/i.test(file), "Existing Markdown in rendered docs");
    if (!/\.html?$/i.test(file)) continue;
    requireValue(/^(?:[a-z0-9-]+\/)*index\.html$/.test(file), "Undeclared HTML route");
    html["docs/" + file.slice(0, -"index.html".length)] = read(join(docs, file));
  }
  return html;
}

function stage({ manifest, files }) {
  const dest = resolve(output);
  const rel = relative(realpathSync(root), join(realpathSync(dirname(dest)), basename(dest)));
  requireValue(rel === ".." || rel.startsWith(".." + sep), "Use a new directory outside the site");
  mkdirSync(dest);
  for (const [path, body] of Object.entries(files)) {
    const target = join(dest, "public", path.slice(1));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, body, { flag: "wx" });
  }
  writeFileSync(join(dest, "_headers"), staticHeaders(manifest), { flag: "wx" });
  if (manifest.redirects) writeFileSync(join(dest, "_redirects"), staticRedirects(manifest), { flag: "wx" });
  writeFileSync(join(dest, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", { flag: "wx" });
}

function readStage() {
  const manifest = JSON.parse(read(join(output, "manifest.json")));
  requireValue(read(join(output, "_headers")) === staticHeaders(manifest), "Static header drift");
  if (manifest.redirects) {
    requireValue(read(join(output, "_redirects")) === staticRedirects(manifest), "Static redirect drift");
  }
  const files = {};
  for (const path of walk(output)) {
    if (manifest.redirects && path === "_redirects") continue;
    if (path === "manifest.json" || path === "_headers") continue;
    requireValue(path.startsWith("public/"), "Unexpected file in staging directory");
    files[path.slice("public".length)] = read(join(output, path));
  }
  return { manifest, files };
}

const policy = JSON.parse(read(policyPath));
// Never overlay a site-owned file. Origin paths sit outside a subpath
// deployment, so the host must also reconcile existing root files.
if (policy.discovery) {
  const reserved = {
    app: ["site.webmanifest"], sitemap: ["sitemap.xml"], index: ["llms.txt"], updates: ["feed.xml", "atom.xml", "feed.json"],
    crawl: ["robots.txt"], humans: ["humans.txt"], security: [".well-known/security.txt"],
    cats: [".well-known/cats.txt"], aiCrawler: ["ai-crawler.txt"],
    ads: ["ads.txt"], appAds: ["app-ads.txt"],
    trust: ["trust.txt", ".well-known/trust.txt"], entities: ["entitymap.json", "entitymap.html"],
    apiCatalog: [".well-known/api-catalog"], tdm: [".well-known/tdmrep.json"],
  };
  for (const [option, names] of Object.entries(reserved)) {
    if (!Object.hasOwn(policy.discovery, option)) continue;
    for (const name of names) {
      requireValue(!existsSync(join(root, "dist", name)), "Existing discovery file in dist: " + name);
    }
  }
}
requireValue(!existsSync(join(root, "dist", "llms-full.txt")), "Existing corpus in dist");
const site = siteSuite({
  content: read(join(root, "site-docs", "content.json")),
  settings: read(join(root, "site-docs", "settings.json")),
  profile: read(join(root, "holon.site-suite.json")),
  receipt: read(join(root, "dist", "site-suite.manifest.json")),
  readGenerated: (slug) => read(join(root, "site-docs", ".generated", "docs", slug + ".md")),
  html: rendered(),
});
// Path syntax is checked by the projection before we open an asset.
site.readAsset = (path) => {
  const parts = path.split("/");
  let current = join(root, "dist");
  for (const part of parts) {
    requireValue(lstatSync(current).isDirectory(), "Expected an asset directory without symlinks");
    current = join(current, part);
  }
  const stat = lstatSync(current);
  requireValue(stat.isFile() && stat.size <= 4 * 1024 * 1024, "Expected a bounded regular asset");
  return readFileSync(current);
};
if (policy.discovery?.indexNow) {
  // Resolve the path only after validating the host key and ledger.
  const path = inspect(site, policy).discovery.W19.evidence.path;
  requireValue(!existsSync(join(root, "dist", path.slice(1))), "Existing IndexNow file in dist");
}
if (command === "inspect") {
  console.log(JSON.stringify(inspect(site, policy), null, 2));
} else if (command === "measure") {
  console.log(JSON.stringify(measure(site, publish(site, policy)), null, 2));
} else {
  if (command === "build") stage(publish(site, policy));
  verify(site, policy, readStage(), new Date().toISOString());
  console.log("Verified publication artifacts");
}
