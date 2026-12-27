// Node-only. Never import this module into browser code.
import { readFileSync } from "node:fs";

const schema = JSON.parse(readFileSync(new URL("./schema.v1.json", import.meta.url), "utf8"));
const reserved =
  /^(?:VITE|PUBLIC|NEXT_PUBLIC|REACT_APP|NUXT_PUBLIC|EXPO_PUBLIC|DOTENV|APP|SERVER|RUNTIME|PROVIDER|TEST)_/i;

// Project only the reserved application namespaces from an OS environment.
// An explicitly supplied record must already be scoped, with no extra names.
function applicationInputs() {
  return Object.fromEntries(Object.entries(process.env).filter(([name]) => reserved.test(name)));
}

export function check(profile, inputs = applicationInputs()) {
  const scope = schema.oneOf.find((entry) => entry.title === profile);
  if (!scope || inputs === null || typeof inputs !== "object" || Array.isArray(inputs)) {
    throw new Error("Expected a client, service or test input record.");
  }
  const names = Object.keys(inputs);
  for (const name of names) {
    if (!scope.propertyNames.enum.includes(name)) {
      throw new Error("Unknown or forbidden environment input. Check the selected profile.");
    }
    const rule = schema.properties[name];
    const value = inputs[name];
    if (
      typeof value !== "string" ||
      (rule.enum ? !rule.enum.includes(value) : !new RegExp(rule.pattern).test(value))
    ) {
      throw new Error("Invalid environment input. Check schema.v1.json.");
    }
  }
  if (scope.required.some((name) => !names.includes(name))) {
    throw new Error("Missing required input. Check the binding for this profile.");
  }
  // No input values, private record or credential handles in the result.
}

export function viteEnvironment() {
  const inputs = applicationInputs();
  check("client", inputs);
  return {
    envDir: false,
    envPrefix: [],
    define: { "import.meta.env.VITE_SITE_STAGE": JSON.stringify(inputs.VITE_SITE_STAGE) },
  };
}
