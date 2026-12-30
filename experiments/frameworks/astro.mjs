export function astro({ origin, mount, routes }) {
  const files = {
    "astro.config.mjs": `import { defineConfig } from "astro/config";
  export default defineConfig({
  site: ${JSON.stringify(origin)}, base: ${JSON.stringify(mount)},
  output: "static", trailingSlash: "always", compressHTML: false,
  build: { format: "directory" },
});
`,
    "tsconfig.json": JSON.stringify({ extends: "astro/tsconfigs/strict", compilerOptions: { strict: true } }) + "\n",
    "src/Document.astro": `---
  import { routes, links, mount } from "./data";
interface Props { index: number }
const page = routes[Astro.props.index];
---
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8"/>
    <meta name="viewport" content="width=device-width, initial-scale=1"/>
    <title>{page.title}</title>
    <meta name="description" content={page.summary}/>
    <link rel="canonical" href={page.canonical}/>
    <link is:inline rel="stylesheet" href={mount + "tokens.css"}/>
  </head>
  <body>
    <a href="#content">Skip to content</a>
    <nav aria-label="Pages">{routes.map((r) => <a href={r.href}>{r.title}</a>)}</nav>
    <main id="content"><h1>{page.title}</h1><p>{page.summary}</p></main>
    <footer>{links.map((l) => <a href={l.url}>{l.label}</a>)}</footer>
  </body>
</html>
`,
  };
  routes.forEach(({ path }, index) => {
    files["src/pages/" + (path ? "guide" : "index") + ".astro"] =
      '---\nimport Document from "../Document.astro";\n---\n<Document index={' + index + '}/>\n';
  });
  return {
    files, assets: "public", output: "dist",
    dependencies: { astro: "7.5.3", "@astrojs/check": "0.9.12", typescript: "6.0.3" },
    check: "astro check && astro build", preview: "astro preview --host 127.0.0.1",
  };
}
