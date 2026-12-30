import { createHash } from "node:crypto";

const fixtureHash = "b2698157c8304bbbdcd0d05f2d03fbb808b49e17bf6a595ff2801b94f2e4d357";
const packHash = "fb1dca5082f207bcf49ca720f307bd53a8ce2fe666b6b53b1076d2ae9b11e8b2";
const digest = (text) => createHash("sha256").update(text).digest("hex");

// Limit the brief to this public example and its explicitly neutral stylesheet.
// A changed fixture needs a new review before its values enter a prompt.
export function benchmark(manifest, blueprint, stylesheet) {
  if (digest(manifest) !== fixtureHash || digest(blueprint) !== packHash) {
    throw new Error("Review changed benchmark inputs");
  }
  const pack = JSON.parse(blueprint);
  const pin = pack.files.find((f) => f.path === "src/styles/identity-fallback.css");
  if (digest(stylesheet) !== pin.sha256) throw new Error("Identity fallback drift");
  const { site_title, site_description } = JSON.parse(manifest).parameters;
  const { react, vite, typescript } = pack.toolchain;
  return {
    schema: "holon.prototype-brief/v1",
    fixture: fixtureHash, blueprint: packHash, identity: pin.sha256,
    stack: { react, vite, typescript },
    request: [
      "Build a static React and Vite site in strict TypeScript at the domain root.",
      "Use the following public example title and description verbatim.",
      site_title, site_description,
      "Include home, /about/, a render-error state and a useful not-found state with a way home.",
      "Provide a skip link, named navigation, current-page indication, one main region,",
      "keyboard focus, a responsive layout and a readable no-JavaScript fallback.",
      "Use the supplied neutral CSS variables. Preserve light, dark and high-contrast modes.",
      "Include local unit tests, a lockfile, build and preview commands.",
      "No external services, analytics, external fonts, credentials, generated brand assets or deployment.",
      "Provide the source for local review. Keep dependencies minimal and versions exact.",
    ].join("\n"),
    followUp: "Change only the home page headline to A small React site. Preserve my manual edit on About.",
    neutralCss: stylesheet,
  };
}

function record(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected object");
  return value;
}

function packages(group) {
  const versions = Object.values(record(group === undefined ? {} : group));
  if (versions.some((v) => typeof v !== "string")) throw new Error("Invalid dependency map");
  return { total: versions.length, exact: versions.filter((v) => /^\d+\.\d+\.\d+$/.test(v)).length };
}

const scripts = ["dev", "build", "preview", "test", "typecheck", "lint", "check"];
const lockfiles = ["package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock"];
const matches = (object, key) => Object.hasOwn(object, key) && typeof object[key] === "string" &&
  object[key].trim().length > 0;

// Never echo export contents, dependency names, arbitrary paths, URLs or scripts.
// Source markers are hints for manual review, never runtime or accessibility proof.
export function inspect(files, brief) {
  const pkg = record(JSON.parse(files["package.json"]));
  const commands = record(pkg.scripts === undefined ? {} : pkg.scripts);
  const dependencies = packages(pkg.dependencies);
  const development = packages(pkg.devDependencies);
  const paths = Object.keys(files).sort();
  const tests = paths.filter((p) => /\.(spec|test)\.[jt]sx?$/i.test(p) || p.includes("/__tests__/"));
  const app = paths.filter((p) => p.startsWith("src/") && !tests.includes(p) && /\.[jt]sx?$/.test(p));
  const markup = app.map((p) => files[p]).join("\n");
  const css = paths.filter((p) => p.endsWith(".css")).map((p) => files[p]).join("\n");
  const html = files["index.html"] ?? "";
  const lifecycle = ["preinstall", "install", "postinstall", "prepare", "prepublish", "prepack"];
  const pins = Object.entries(brief.stack).map(([name, pin]) => ({
    name, matches: [pkg.dependencies, pkg.devDependencies].some((group) => group?.[name] === pin),
  }));
  return {
    schema: "holon.prototype-inspection/v1",
    fixture: brief.fixture,
    // This fingerprint only identifies the inspected subset, never a release.
    inspectedSha256: digest(JSON.stringify(paths.map((p) => [p, digest(files[p])]))),
    filesRead: paths.length, sourceFiles: app.length, testFiles: tests.length,
    dependencies, development, pins,
    commands: scripts.filter((key) => matches(commands, key)),
    lifecycleReview: lifecycle.some((key) => matches(commands, key)),
    lockfiles: lockfiles.filter((key) => matches(files, key)),
    markers: {
      navigation: /<nav\b[^>]*\baria-label(?:ledby)?\s*=/.test(markup),
      main: /<main\b/.test(markup),
      skipTarget: /href=["']#main-content["']/.test(markup) && /<main\b[^>]*\bid=["']main-content["']/.test(markup),
      about: markup.includes("/about"),
      fallback: /<noscript\b/i.test(html),
      focus: /:focus(?:-visible)?\b/.test(css),
      identity: /var\(\s*--identity-/.test(css),
      neutralSheet: paths.some((p) => p.endsWith(".css") && digest(files[p]) === brief.identity),
      qualityManifest: Object.hasOwn(files, "egolint.javascript-package-quality.json"),
    },
    execution: "none",
    requiresReview: ["provenance", "scripts-and-dependencies", "build-and-tests", "browser",
      "identity", "egolint", "relay", "timing-and-cleanup"],
  };
}
