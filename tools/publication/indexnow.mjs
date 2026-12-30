// W19 only prepares a review plan. The caller verifies origin ownership,
// the published key file and the current route inventory before any dispatch.
const batchLimit = 10000;
const reserved = new Set([
  "ads", "app-ads", "humans", "robots", "llms", "llms-full", "security",
  "ai-crawler", "trust", "cats",
]);

function exactPair(value, a, b) {
  return value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === 2 && Object.hasOwn(value, a) && Object.hasOwn(value, b);
}

function addPublicRow(map, base, canonical, sha256) {
  if (typeof canonical !== "string" || canonical.length > 2048 || !canonical.startsWith(base) ||
      !/^(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/.test(canonical.slice(base.length)) ||
      typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256) || map.has(canonical)) {
    throw new Error("Invalid or duplicate IndexNow ledger row");
  }
  map.set(canonical, sha256);
}

export function indexNow(config, { base, routes }) {
  if (!exactPair(config, "key", "previous") || !Array.isArray(config.previous) ||
      typeof config.key !== "string" || !/^[A-Za-z0-9-]{8,128}$/.test(config.key) ||
      !/[A-Za-z0-9]/.test(config.key) || reserved.has(config.key.toLowerCase())) {
    throw new Error("Invalid IndexNow configuration or reserved key path");
  }
  if (typeof base !== "string" || base.length > 2048 ||
      !/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/.test(base) ||
      !Array.isArray(routes)) {
    throw new Error("Invalid IndexNow site");
  }

  const { key, previous } = config;
  const old = new Map();
  for (const row of previous) {
    if (!exactPair(row, "canonical", "sha256")) throw new Error("Invalid prior IndexNow ledger");
    addPublicRow(old, base, row.canonical, row.sha256);
  }
  const current = new Map();
  for (const row of routes) {
    if (row.kind === "markdown") addPublicRow(current, base, row.canonical, (row.stagedHtml ?? row.html)?.sha256);
  }

  const path = "/" + key + ".txt";
  const host = base.slice(8, base.indexOf("/", 8));
  const keyLocation = "https://" + host + path;
  const counts = { added: 0, modified: 0, unchanged: 0, removed: 0 };
  const ledger = [];
  const batches = [];
  for (const canonical of [...current.keys()].sort()) {
    const sha256 = current.get(canonical);
    ledger.push({ canonical, sha256 });
    const before = old.get(canonical);
    old.delete(canonical);
    if (before === sha256) {
      counts.unchanged++;
      continue;
    }
    if (before === undefined) counts.added++;
    else counts.modified++;
    if (!batches.length || batches.at(-1).urlList.length === batchLimit) {
      batches.push({ host, key, keyLocation, urlList: [] });
    }
    batches.at(-1).urlList.push(canonical);
  }
  // A retired route may now be private. Never disclose its URL or old digest.
  counts.removed = old.size;
  return { path, body: key, plan: { dryRun: true, verified: false, counts, ledger, batches } };
}
