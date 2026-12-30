// Compare the existing pack's React, DOM and Vite versions in a disposable
// static control. Keep this process separate from consumer pack generation.
export function reactVite({ mount }) {
  return {
    assets: "public", output: "dist",
    dependencies: { react: "19.2.8", "react-dom": "19.2.8", vite: "8.4.6" },
    check: "node render.mjs && vite build", preview: "vite preview --host 127.0.0.1",
    files: {
      "vite.config.mjs": `import { defineConfig } from "vite";
  export default defineConfig({
  base: ${JSON.stringify(mount)},
  build: { modulePreload: false, rolldownOptions: { input: ["index.html", "guide/index.html"] } },
});
`,
      "render.mjs": `import { mkdirSync, writeFileSync } from "node:fs";
  import { createElement as h } from "react";
  import { renderToStaticMarkup } from "react-dom/server";
  import { links, routes } from "./src/data.mjs";

for (const page of routes) {
  const doc = h("html", { lang: "en" },
    h("head", null,
      h("meta", { charSet: "utf-8" }),
      h("meta", { name: "viewport", content: "width=device-width, initial-scale=1" }),
      h("title", null, page.title),
      h("meta", { name: "description", content: page.summary }),
      h("link", { rel: "canonical", href: page.canonical }),
      h("link", { rel: "stylesheet", href: "/tokens.css" })),
    h("body", null,
      h("a", { href: "#content" }, "Skip to content"),
      h("nav", { "aria-label": "Pages" },
        routes.map((r) => h("a", { key: r.path, href: r.href }, r.title))),
      h("main", { id: "content" }, h("h1", null, page.title), h("p", null, page.summary)),
      h("footer", null, links.map((l) => h("a", { key: l.label, href: l.url }, l.label)))));
  if (page.path) mkdirSync(page.path, { recursive: true });
  writeFileSync(page.path + "index.html", "<!doctype html>" + renderToStaticMarkup(doc) + "\\n");
}
`,
    },
  };
}
