// Evaluate an isolated proposal for the neutral fixture. Never replace
// consumer Identity assets, import a workspace path or copy a color value.
const modes = {
  light: ["background", "surface", "foreground", "muted", "accentStrong", "surface", "border"],
  dark: ["darkBackground", "darkSurface", "darkForeground", "darkMuted", "focus", "darkBackground", "darkMuted"],
  contrast: ["highContrastBackground", "highContrastSurface", "highContrastForeground",
    "highContrastForeground", "highContrastAccent", "highContrastBackground", "highContrastForeground"],
};
const roles = ["canvas", "surface", "ink", "muted", "accent", "accent-ink", "border"];

function luminance(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error("Expected an opaque six-digit color");
  const [r, g, b] = hex.slice(1).match(/../g).map((pair) => {
    const v = parseInt(pair, 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(left, right) {
  const a = luminance(left);
  const b = luminance(right);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// Accept only the producer's generated flat :root format, never arbitrary CSS.
export function tokenReview(css) {
  const lines = css.trim().split(/\r?\n/);
  if (lines.shift() !== ":root {" || lines.pop() !== "}") throw new Error("Unexpected token sheet");
  const values = new Map();
  for (const line of lines) {
    const match = /^  --eh-([A-Za-z0-9-]+): ([^;{}]+);$/.exec(line);
    if (!match || /[\\!]|\/\*|\*\/|url\s*\(/i.test(match[2]) || values.has(match[1])) throw new Error("Ambiguous token declaration");
    values.set(match[1], match[2]);
  }
  const results = {};
  function reference(name) {
    if (!values.has(name)) throw new Error("Missing token " + name);
    return "var(--eh-" + name + ")";
  }
  const declarations = Object.entries(modes).map(([mode, names]) => {
    const selector = { light: "", dark: "(prefers-color-scheme: dark)", contrast: "(prefers-contrast: more)" }[mode];
    const definitions = names.map((name, i) =>
      "  --identity-color-" + roles[i] + ": " + reference("color-" + name) + ";");
    if (mode === "light") {
      definitions.push("  --identity-font-body: " + reference("typography-fontSans") + ";",
        "  --identity-radius-small: " + reference("size-radiusSm") + ";",
        "  --identity-radius-large: " + reference("size-radiusLg") + ";");
    }
    const color = (i) => values.get("color-" + names[i]);
    // Holon's accent is both link text and a button background.
    const pairs = [[2, 0], [2, 1], [3, 0], [3, 1], [4, 0], [4, 1], [5, 4]];
    const minimum = Math.min(...pairs.map(([a, b]) => ratio(color(a), color(b))));
    if (minimum < 4.5) throw new Error("Insufficient text contrast for " + mode);
    results[mode] = { pairs: pairs.length, minimum: Number(minimum.toFixed(3)) };
    const block = ":root {\n" + definitions.join("\n") + "\n}";
    return selector ? "@media " + selector + " {\n" + block + "\n}" : block;
  });
  return {
    properties: values.size, textContrast: results,
    adapter: '@import "@egohygiene/design-tokens/styles.css" layer(identity);\n' +
      "@layer identity {\n" + declarations.join("\n") + "\n}\n",
  };
}
