import { once } from "node:events";
import { get } from "node:http";
import { requireValue, sha256 } from "../../tools/publication/source.mjs";

// Only probe a caller-started preview. Never follow redirects, import build
// code, or derive a request authority from the rendered HTML.
async function check(port, path, type, body) {
  requireValue(typeof port === "string" && /^[1-9][0-9]{0,4}$/.test(port) &&
    Number(port) <= 65535, "Expected a numeric loopback port");
  const expected = Buffer.from(body);
  const request = get({
    hostname: "127.0.0.1", port: Number(port), path, agent: false,
    headers: { Accept: type || "*/*", "Accept-Encoding": "identity" },
    signal: AbortSignal.timeout(4000),
  });
  try {
    const [response] = await once(request, "response");
    // A deadline can also expire after headers, during streaming.
    request.on("error", (error) => response.destroy(error));
    const { statusCode, headers } = response;
    requireValue(statusCode === (type ? 200 : 204), "Unexpected status for " + path);
    if (type) {
      const mime = headers["content-type"]?.split(";")[0].trim().toLowerCase();
      requireValue(mime === type, "Unexpected media type for " + path);
      requireValue((headers["content-encoding"] ?? "identity").toLowerCase() === "identity",
        "Unexpected encoding for " + path);
    } else {
      requireValue(headers["cache-control"]?.toLowerCase() === "no-store" &&
        headers["transfer-encoding"] === undefined && headers["content-length"] === undefined,
      "Expected an uncached, empty health response");
    }
    let offset = 0;
    for await (const chunk of response) {
      requireValue(expected.subarray(offset, offset + chunk.length).equals(chunk),
        "Preview content differs for " + path);
      offset += chunk.length;
    }
    requireValue(response.complete && offset === expected.length, "Incomplete response for " + path);
    return { path, status: statusCode, type, bytes: offset, sha256: sha256(expected) };
  } finally {
    request.destroy();
  }
}

function checkMount(mount) {
  requireValue(typeof mount === "string" && /^\/(?:[a-z0-9-]+\/)*$/.test(mount),
    "Expected a local directory mount");
}

export async function probePreview(port, mount, tree) {
  checkMount(mount);
  const checks = [];
  for (const path of ["", "guide/"]) {
    checks.push(await check(port, mount + path, "text/html", tree[path + "index.html"]));
  }
  checks.push(await check(port, mount + "tokens.css", "text/css", tree["tokens.css"]));
  checks.push(await check(port, mount + "marker.png", "image/png", tree["marker.png"]));
  return checks;
}

export async function probeService(port, mount) {
  checkMount(mount);
  return check(port, mount + "health/", null, "");
}
