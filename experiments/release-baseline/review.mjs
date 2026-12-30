import { sha256, sourceInventory, sourcePins } from "./sources.mjs";

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const workflow = /^\.github\/workflows\/[\w.-]+\.ya?ml$/i;
const alternate = /(?:^|\/)(?:\.releaserc(?:\.[\w.-]+)?|release\.config\.[\w.-]+|\.changeset\/config\.json)$/i;
const publisher = /\b(?:semantic-release|release-please|goreleaser|action-gh-release|gh\s+release\s+create|git\s+push|npm\s+publish|cargo\s+publish|twine\s+upload|changeset\s+publish)\b/i;

function check(condition, code) {
  if (!condition) throw new Error(code);
}

function safePath(path) {
  check(typeof path === "string" && path.length <= 512 &&
    path.split("/").every(part => /^[\w.-]+$/.test(part) &&
      !part.endsWith(".") && !/^\.git$/i.test(part)), "Invalid inventory path");
  return path;
}

function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readDeclaration(text, request, inventory, mark, flag) {
  let record;
  try {
    record = JSON.parse(text);
  } catch {
    throw new Error("Unreadable release declaration");
  }
  check(record?.schema_version === inventory.schema, "Unknown declaration contract");
  check(record.repository?.id === request.repository &&
    record.repository.release_profile === request.profile, "Repository or profile mismatch");
  mark(record.changelog?.path, "authored-history", "schema");
  mark(record.automation?.taskfile_path, "local-tasks", "schema");
  const caller = record.automation?.github?.workflow_path;
  check(typeof caller === "string" && workflow.test(caller), "Invalid workflow path");
  mark(caller, "declared-workflow", "schema");

  const ids = new Set();
  check(Array.isArray(record.components) && record.components.length > 0, "Missing components");
  for (const component of record.components) {
    const { id, version_authority: authority } = component ?? {};
    check(typeof id === "string" && /^[a-z][a-z0-9-]{1,63}$/.test(id) &&
      !ids.has(id), "Invalid or duplicate component");
    ids.add(id);
    check(object(authority) && inventory.authorityKinds.includes(authority.kind),
      "Unknown version authority");
    if (authority.path === undefined) {
      flag(inventory.declaration, "review-authority-without-path:" + id);
      continue;
    }
    const path = authority.path;
    mark(path, "version-authority:" + id, "schema");
    if (!Object.hasOwn(request.files, path)) flag(path, "authority-file-absent");
  }
}

// The caller supplies text, never filesystem roots or commands. Every path is
// consumer-owned even when its name matches a producer catalog entry.
export function review(request) {
  const inventory = sourceInventory();
  check(object(request) && object(request.files) &&
    Object.keys(request).every(key => ["repository", "profile", "files"].includes(key)),
    "Expected a repository, profile and file inventory");
  check(typeof request.repository === "string" &&
    /^[\w-]+\/[\w.-]+$/.test(request.repository) &&
    !request.repository.endsWith("."), "Invalid repository");
  check(inventory.releaseProfiles.includes(request.profile), "Unknown release profile");

  const rows = new Map();
  const spellings = new Map();
  const directories = new Map();
  function row(path) {
    const key = safePath(path).toLowerCase();
    check(!spellings.has(key) || spellings.get(key) === path, "Ambiguous path spelling");
    spellings.set(key, path);
    if (!rows.has(path)) {
      const present = Object.hasOwn(request.files, path);
      const text = request.files[path];
      check(!present || (typeof text === "string" && !/[\uD800-\uDFFF]/u.test(text)),
        "Expected Unicode file text");
      rows.set(path, {
        path,
        owner: "consumer",
        action: present ? "preserve" : "defer",
        sha256: present ? sha256(text) : null,
        roles: new Set(),
        sources: new Set(),
        conflicts: new Set(),
      });
    }
    return rows.get(path);
  }
  function mark(path, role, source) {
    const item = row(path);
    item.roles.add(role);
    item.sources.add(source);
  }
  function flag(path, code) {
    row(path).conflicts.add(code);
  }

  const { declaration, taskfile, adapters } = inventory;
  mark(declaration, "repository-facts", "policy");
  mark("CHANGELOG.md", "authored-history", "contract");
  mark(taskfile, "local-tasks", "empathy");
  if (Object.hasOwn(request.files, declaration)) {
    readDeclaration(request.files[declaration], request, inventory, mark, flag);
  }

  for (const [path, text] of Object.entries(request.files)) {
    const item = row(path);
    const adapter = adapters.find(candidate => path.toLowerCase() === candidate.path);
    if (adapter) {
      mark(path, adapter.id, "empathy");
      flag(path, "adapter-owns-file");
    }
    if (alternate.test(path)) {
      mark(path, "engine-config", "consumer");
      flag(path, "possible-alternate-engine");
    }
    if (workflow.test(path)) {
      mark(path, "existing-workflow", "consumer");
      flag(path, "review-trigger-overlap");
    }
    if (workflow.test(path) || item.roles.has("local-tasks") ||
        /(?:^|\/)(?:package\.json|Taskfile\.ya?ml)$/i.test(path)) {
      if (publisher.test(text)) flag(path, "possible-publisher");
    }
    if (item.roles.has("authored-history") && !/^## \[Unreleased\]\r?$/m.test(text)) {
      flag(path, "review-unreleased-heading");
    }
    if (item.roles.size === 0) mark(path, "local-extension", "consumer");
  }

  for (const path of spellings.keys()) {
    const segments = spellings.get(path).split("/");
    while (segments.length > 1) {
      segments.pop();
      const directory = segments.join("/");
      const key = directory.toLowerCase();
      check(!spellings.has(key), "File and directory overlap");
      check(!directories.has(key) || directories.get(key) === directory, "Ambiguous directory spelling");
      directories.set(key, directory);
    }
  }
  const files = [...rows.values()].sort((a, b) => compare(a.path, b.path)).map(item => {
    const roles = [...item.roles].sort();
    const substantive = roles.filter(role => role !== "existing-workflow");
    if (substantive.length > 1 || (roles.includes("existing-workflow") &&
        substantive.length && !roles.includes("declared-workflow"))) {
      item.conflicts.add("review-shared-path");
    }
    return { ...item, roles, sources: [...item.sources].sort(), conflicts: [...item.conflicts].sort() };
  });
  return {
    repository: request.repository,
    profile: request.profile,
    evidence: "source-only",
    status: "blocked",
    gates: ["empathy#101", "approved-released-inputs", "consumer-migration-review"],
    pins: sourcePins(),
    files,
    writes: [],
  };
}

// Recompute both reports. A matching snapshot only attests preservation of
// the supplied paths. It never grants permission to prepare or publish.
export function compareSnapshots(before, after) {
  const a = review(before);
  const b = review(after);
  check(a.repository === b.repository && a.profile === b.profile, "Different consumer");
  const index = plan => new Map(plan.files.map(file => [file.path, file.sha256]));
  const oldFiles = index(a);
  const newFiles = index(b);
  const paths = new Set([...oldFiles.keys(), ...newFiles.keys()]);
  const changed = [...paths].sort().filter(path => oldFiles.get(path) !== newFiles.get(path));
  return { status: "blocked", preserved: changed.length === 0, changed };
}
