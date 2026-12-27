import Prism from "prismjs";

export function smoke() {
  const html = Prism.highlight("const value = 1;", Prism.languages.javascript, "javascript");
  return html.includes("token keyword") && html.includes("token number");
}
