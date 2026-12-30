import { createHash } from "node:crypto";
import { tokenReview } from "./tokens.mjs";

const exactVersion = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const hex = /^[a-f0-9]{64}$/;
const producer = "egohygiene/egohygiene.io";
const tokenPackage = "@egohygiene/design-tokens";

export function digest(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function requireFact(condition, message) {
  if (!condition) throw new Error(message);
}

function exact(record, keys) {
  requireFact(record && typeof record === "object" && !Array.isArray(record) &&
    keys.every((k) => Object.hasOwn(record, k)) && Object.keys(record).length === keys.length,
  "Unexpected package-set fields");
}

function checksum(value) {
  return typeof value === "string" && hex.test(value);
}

function toolchain(pack) {
  requireFact(pack.capability === "site-react-vite" && pack.status === "active" &&
    pack.identity.canonical_source === "egohygiene/identity", "Expected the active Identity-aware React pack");
  const { react, vite, typescript, node } = pack.toolchain;
  return { react, "react-dom": pack.dependencies.runtime["react-dom"], vite, typescript, node };
}

// A source inventory is an observation, never a registry release declaration.
export function sourceReview(pack, manifests, css) {
  const rows = manifests.map((manifest) => {
    const { name, version, dependencies, exports } = manifest;
    requireFact(typeof name === "string" && /^@egohygiene\/[a-z0-9-]+$/.test(name) &&
      typeof version === "string" && exactVersion.test(version), "Unexpected producer package");
    const edges = Object.entries(dependencies ?? {}).filter(([, v]) => v.startsWith("workspace:"))
      .map(([key]) => key).sort();
    requireFact(edges.every((key) => manifests.some((m) => m.name === key)), "Unresolved workspace dependency");
    return {
      name, version, private: manifest.private === true, workspaceDependencies: edges,
      sourceOnlyEntry: typeof exports?.["."] === "string" && /\.[cm]?tsx?$/.test(exports["."]),
    };
  }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  requireFact(new Set(rows.map((r) => r.name)).size === rows.length && rows.some((r) => r.name === tokenPackage),
    "Expected a unique producer inventory with tokens");
  const { properties, textContrast } = tokenReview(css);
  return {
    schema: "holon.package-sources/v1", producer, toolchain: toolchain(pack), packages: rows,
    tokenSheet: { sha256: digest(css), properties, textContrast },
    status: "blocked", reason: "requires-independent-release-evidence",
  };
}

// Caller supplies a separately reviewed hash of the exact release receipt.
// A matching file alone cannot prove publisher identity or registry availability.
export function plan(pack, request, evidence) {
  exact(request, ["schema", "profile", "tokens", "identity", "blueprint", "consumer"]);
  requireFact(request.schema === "holon.package-request/v1" &&
    ["static", "service"].includes(request.profile) && typeof request.tokens === "boolean" &&
    checksum(request.identity) && checksum(request.consumer) && request.blueprint === pack.version,
  "Invalid profile, blueprint, Identity or consumer revision");
  const current = toolchain(pack);
  requireFact(Object.values(current).every((value) => typeof value === "string" && value.length),
    "Incomplete blueprint toolchain");
  const manifest = {
    schema: "holon.package-plan/v1", profile: request.profile, blueprint: request.blueprint,
    toolchain: current, identity: request.identity, consumer: request.consumer,
    capabilities: [], dependencies: {}, release: null, activation: "preview-only",
  };
  if (!request.tokens) {
    requireFact(evidence === undefined, "Unexpected package input for an opted-out site");
    return { manifest, adapter: null };
  }
  exact(evidence, ["receipt", "approval", "tarball", "css"]);
  const { receipt, approval, tarball, css } = evidence;
  requireFact(typeof receipt === "string" && checksum(approval) && digest(receipt) === approval,
    "Release review missing or stale");
  const release = JSON.parse(receipt);
  exact(release, ["schema", "owner", "name", "version", "status", "license", "revision", "toolchain",
    "profiles", "peers", "migration", "tarball", "stylesheet", "provenance", "canary", "identity"]);
  requireFact(release.schema === "holon.token-release/v1" && release.owner === producer &&
    release.name === tokenPackage && typeof release.version === "string" && exactVersion.test(release.version) &&
    release.status === "published" && typeof release.license === "string" &&
    /^[A-Za-z0-9.-]{2,60}$/.test(release.license) && !/^unlicensed$/i.test(release.license) &&
    typeof release.revision === "string" && /^[a-f0-9]{40}$/.test(release.revision),
  "Expected a reviewed licensed release with an exact version");
  exact(release.toolchain, Object.keys(current));
  exact(release.peers, []);
  requireFact(Object.entries(current).every(([key, v]) => release.toolchain[key] === v) &&
    Array.isArray(release.profiles) && release.profiles.includes(request.profile) &&
    new Set(release.profiles).size === release.profiles.length &&
    release.profiles.every((x) => ["static", "service"].includes(x)),
  "Unqualified toolchain or deployment profile");
  requireFact(release.identity === request.identity && [release.provenance, release.migration,
    release.canary, release.tarball, release.stylesheet].every(checksum),
  "Missing Identity, provenance, migration or canary evidence");
  requireFact(tarball instanceof Uint8Array && tarball.length > 0 && digest(tarball) === release.tarball &&
    typeof css === "string" && digest(css) === release.stylesheet, "Package or stylesheet drift");
  const { adapter } = tokenReview(css);
  manifest.capabilities.push("design-tokens");
  manifest.dependencies[tokenPackage] = release.version;
  manifest.release = {
    receipt: approval, tarball: release.tarball, stylesheet: release.stylesheet,
    revision: release.revision, adapter: digest(adapter),
  };
  return { manifest, adapter };
}

export function previewChange(previous, next) {
  const before = previous.manifest;
  const after = next.manifest;
  requireFact(before.consumer === after.consumer && before.profile === after.profile &&
    before.identity === after.identity && before.blueprint === after.blueprint, "Consumer inputs changed");
  const oldPin = before.dependencies[tokenPackage] ?? null;
  const newPin = after.dependencies[tokenPackage] ?? null;
  if (newPin && oldPin === newPin) {
    requireFact(before.release.tarball === after.release.tarball &&
      before.release.stylesheet === after.release.stylesheet, "Same version with changed artifacts");
  }
  return {
    before: digest(JSON.stringify(before)), after: digest(JSON.stringify(after)),
    previous: oldPin, proposed: newPin, writes: [],
  };
}
