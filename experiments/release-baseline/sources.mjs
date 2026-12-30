// Source evidence only. These are deliberately independent of release availability.
import { createHash } from "node:crypto";

export const sha256 = (text) => createHash("sha256").update(text).digest("hex");

const pins = {
  "empathy": {
    "owner": "egohygiene/empathy",
    "commit": "45eb366cd3914d71a7e037dcd63ec9ef6b523771",
    "path": "foundation/catalog.json",
    "sha256": "b9d7388be197f52757b5f6b82e0b1261c55ce9a194604d41a884f41266bc8f81"
  },
  "policy": {
    "owner": "egohygiene/hygiene",
    "commit": "ae804ceae733d8db58889ccdc7656e9f54308016",
    "path": "catalog/repository-release-policy.json",
    "sha256": "20030513c311416c5130a15af897590892025b55cfd79d210be362d47748063f"
  },
  "contract": {
    "owner": "egohygiene/aether",
    "commit": "8a2a3d08f3aa9da3847bd5277843506ab855192e",
    "path": "library/organization/specs/release/repository-release.spec.md",
    "sha256": "efa833d9f5bdbcf6255ee2900a229aa35be386bbcb72b69cdd6f3d5948e22c43"
  },
  "schema": {
    "owner": "egohygiene/aether",
    "commit": "8a2a3d08f3aa9da3847bd5277843506ab855192e",
    "path": "catalog/schemas/aether.repository-release.v1.schema.json",
    "sha256": "8431ea7651336aa7695aee5b9aedce536b1e7c76c3cb15927f64a6206f9cc1f5"
  }
};

export function sourcePins() {
  return structuredClone(pins);
}

// Export only the facts used to locate and protect existing consumer surfaces.
// Reconstruct this projection from exact upstream bytes with verifySources().
function project({ empathy, policy, schema }) {
  const catalog = JSON.parse(empathy);
  const baseline = JSON.parse(policy);
  const declaration = JSON.parse(schema);
  const contract = baseline.aether_contract;
  if (contract.revision !== pins.schema.commit || contract.revision !== pins.contract.commit ||
      contract.repository !== pins.schema.owner || contract.repository !== pins.contract.owner ||
      contract.specification !== pins.contract.path || contract.schema_url !== declaration.$id ||
      contract.id !== declaration.properties.schema_version.const) {
    throw new Error("Inconsistent Aether reference");
  }
  return {
    catalog: catalog.version,
    policy: baseline.version,
    status: baseline.status,
    declaration: baseline.migration.repository_facts.declaration_path,
    schema: contract.id,
    releaseProfiles: baseline.repository_profiles,
    authorityKinds: declaration.properties.components.items.properties.version_authority.properties.kind.enum,
    taskfile: catalog.artifacts.find(({ id }) => id === "taskfile").path,
    adapters: catalog.artifacts.filter(({ category }) => category === "release")
      .map(({ id, path, profiles, ownership }) => ({ id, path, profiles, ownership })),
  };
}

const inventory = {
  "catalog": "3.0.0",
  "policy": "1.0.0-alpha.1",
  "status": "proposed",
  "declaration": ".egohygiene/release.json",
  "schema": "egohygiene.repository-release/v1",
  "releaseProfiles": [
    "cli-library",
    "container-image",
    "contract",
    "internal-only",
    "npm-package",
    "publication",
    "python-package",
    "static-site",
    "workspace"
  ],
  "authorityKinds": [
    "git-tag",
    "cargo-manifest",
    "pyproject-project",
    "package-json",
    "container-tag",
    "publication-metadata",
    "catalog-record",
    "workspace-manifest",
    "external"
  ],
  "taskfile": "Taskfile.yml",
  "adapters": [
    {
      "id": "release-manifest",
      "path": ".release-please-manifest.json",
      "profiles": [
        "release-automated"
      ],
      "ownership": "repository-owned"
    },
    {
      "id": "release-config",
      "path": "release-please-config.json",
      "profiles": [
        "release-automated"
      ],
      "ownership": "repository-owned"
    }
  ]
};

export function sourceInventory() {
  return structuredClone(inventory);
}

export function verifySources(files) {
  for (const [id, pin] of Object.entries(pins)) {
    if (typeof files?.[id] !== "string" || sha256(files[id]) !== pin.sha256) {
      throw new Error("Missing or different producer source: " + id);
    }
  }
  if (JSON.stringify(project(files)) !== JSON.stringify(inventory)) {
    throw new Error("Refresh the release inventory");
  }
  return { evidence: "source-only", releaseVerified: false };
}
