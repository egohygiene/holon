import { astro } from "./astro.mjs";
import { reactVite } from "./react-vite.mjs";
import { sveltekit } from "./sveltekit.mjs";
import { siteInput } from "./contract.mjs";

const adapters = { astro, "react-vite": reactVite, sveltekit };

export function generate(profile, input, tokens) {
  if (!Object.hasOwn(adapters, profile)) throw new Error("Unknown framework");
  const site = siteInput(input, tokens);
  return project(profile, site, adapters[profile](site));
}

// Explicit runtime experiment only. Its output is never a static publication target.
export function generateService(input, tokens) {
  if (input.target !== "service") throw new Error("Expected an explicit service target");
  const site = siteInput({ ...input, target: "static" }, tokens);
  return project("sveltekit-node", site, sveltekit(site, true));
}

function project(profile, site, adapter) {
  const { files, assets, output, dependencies, check, preview } = adapter;
  const packageJson = {
    name: "holon-" + profile + "-fixture",
    private: true,
    type: "module",
    engines: { node: ">=24.15.0" },
    scripts: { check, preview },
    devDependencies: dependencies,
  };
  files["package.json"] = JSON.stringify(packageJson, null, 2) + "\n";
  const ts = profile !== "react-vite";
  files["src/data." + (ts ? "ts" : "mjs")] = ["routes", "links", "mount"].map((key) =>
    "export const " + key + " = " + JSON.stringify(site[key]) + (ts ? " as const" : "") + ";\n").join("");
  for (const [name, source] of Object.entries(site.assets)) files[assets + "/" + name] = source;
  return { profile, output, files };
}
