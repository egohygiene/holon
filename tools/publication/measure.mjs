import { select } from "./negotiate.mjs";

// Approximate context cost only. Count Unicode words and punctuation separately.
// Timings are local request selection plus a full text scan, never network RTT.
function tokens(text) {
  return text.match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu)?.length ?? 0;
}

function trial(row, accept, resources, iterations) {
  let count = 0;
  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    const choice = select(row, accept);
    count += tokens(resources[choice.location]);
  }
  return {
    microsecondsPerRequest: (performance.now() - start) * 1000 / iterations,
    estimatedTokens: count / iterations,
    bytes: Buffer.byteLength(resources[select(row, accept).location]),
  };
}

export function measure(site, { manifest, files }, iterations = 1000) {
  const results = [];
  for (const row of manifest.routes) {
    if (row.kind !== "markdown") continue;
    const path = row.canonical.slice(row.canonical.indexOf("/", 8));
    const resources = {
      [row.canonical]: files[path + "index.html"] ?? site.html[row.path],
      [row.canonical + "index.md"]: files[path + "index.md"],
    };
    const run = (type, n) => trial(row, type, resources, n);
    run("text/html", 100);
    run("text/markdown", 100);
    results.push({
      path: row.path,
      html: run("text/html", iterations),
      markdown: run("text/markdown", iterations),
    });
  }
  return { iterations, results };
}
