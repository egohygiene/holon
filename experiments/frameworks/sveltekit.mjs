export function sveltekit({ origin, mount, routes }, service = false) {
  const adapter = service ? "@sveltejs/adapter-node" : "@sveltejs/adapter-static";
  const options = service ? '{ out: "server" }' : "{ strict: true }";
  const files = {
    "vite.config.js": `import { sveltekit } from "@sveltejs/kit/vite";
  import adapter from ${JSON.stringify(adapter)};
  import { defineConfig } from "vite";

  export default defineConfig({
  plugins: [sveltekit({
    adapter: adapter(${options}),
    paths: {
      base: ${JSON.stringify(mount.slice(0, -1))},
      origin: ${JSON.stringify(origin)}, relative: false,
    },
    version: { name: "holon-fixture-v1" },
  })],
});
`,
    "tsconfig.json": JSON.stringify({
      extends: "$app/tsconfig",
      compilerOptions: { strict: true, skipLibCheck: true },
      include: ["src", "test", "*"], exclude: ["src/service-worker"],
    }, null, 2) + "\n",
    "src/app.html": `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8"/>
    <meta name="viewport" content="width=device-width, initial-scale=1"/>
    %sveltekit.head%
  </head>
  <body><div style="display: contents">%sveltekit.body%</div></body>
</html>
`,
    "src/routes/+layout.ts": `export const prerender = true;
  export const trailingSlash = "always";
  export const csr = false;
`,
    "src/Document.svelte": `<script lang="ts">
  import { routes, links, mount } from "./data";
  let { index }: { index: number } = $props();
  const page = $derived(routes[index]);
</script>

<svelte:head>
  <title>{page.title}</title>
  <meta name="description" content={page.summary}/>
  <link rel="canonical" href={page.canonical}/>
  <link rel="stylesheet" href={mount + "tokens.css"}/>
</svelte:head>

<a href="#content">Skip to content</a>
<nav aria-label="Pages">{#each routes as r (r.path)}<a href={r.href}>{r.title}</a>{/each}</nav>
<main id="content"><h1>{page.title}</h1><p>{page.summary}</p></main>
<footer>{#each links as l (l.url)}<a href={l.url}>{l.label}</a>{/each}</footer>
`,
  };
  routes.forEach(({ path }, index) => {
    const parent = path ? "../.." : "..";
    files["src/routes/" + path + "+page.svelte"] =
      '<script lang="ts">\n  import Document from "' + parent + '/Document.svelte";\n</script>\n<Document index={' + index + '}/>\n';
  });
  if (service) {
    files["src/routes/health/+server.ts"] = `export const prerender = false;
  export const trailingSlash = "always";

  export function GET() {
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  }
`;
  }
  return {
    files, assets: "static", output: service ? "server" : "build",
    dependencies: {
      "@sveltejs/kit": "3.7.0", [adapter]: service ? "6.0.8" : "4.0.2",
      "@sveltejs/vite-plugin-svelte": "7.4.0", svelte: "5.63.0",
      "svelte-check": "4.8.2", typescript: "6.0.3", vite: "8.4.6",
    },
    check: "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json && vite build",
    preview: "vite preview --host 127.0.0.1",
  };
}
