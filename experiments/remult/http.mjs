import { createServer } from "node:http";
import { Failure, sessions } from "./policy.mjs";

function fail(status, message) {
  throw new Failure(status, message);
}

async function body(request) {
  if (request.headers["content-type"] !== "application/json") fail(415, "json_required");
  const chunks = [];
  let count = 0;
  for await (const bytes of request.iterator({ destroyOnReturn: false })) {
    count += bytes.length;
    if (count > 1024) {
      request.resume();
      fail(413, "body_too_large");
    }
    chunks.push(bytes);
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    fail(400, "invalid_json");
  }
}

// Only expose the application API. No generated REST, admin or schema endpoints.
export function api(store, tickets, now = Date.now) {
  const auth = sessions(now);
  for (const [id, actor] of tickets) auth.open(id, actor);
  let windowStart = now();
  let requests = 0;
  const server = createServer(async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    function json(status, data) {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify(data));
    }
    try {
      const { method, headers } = request;
      const address = "127.0.0.1:" + server.address().port;
      if (headers.host !== address || !request.url?.startsWith("/") ||
          request.url.startsWith("//") || request.url.includes("\\") ||
          (headers.origin !== undefined && headers.origin !== "http://127.0.0.1:5173")) {
        fail(403, "local_only");
      }
      const { pathname, searchParams } = new URL(request.url, "http://" + address);
      if (method === "GET" && pathname === "/api/v1/health") return json(200, { ready: true });
      if (now() - windowStart >= 60_000) {
        windowStart = now();
        requests = 0;
      }
      if (++requests > 120) fail(429, "request_limit");
      const id = headers.authorization?.match(/^Bearer ([a-zA-Z0-9-]{1,80})$/)?.[1];
      const actor = auth.actor(id);
      if (method === "DELETE" && pathname === "/api/v1/session") {
        auth.revoke(id);
        return json(200, { loggedOut: true });
      }
      if (method === "GET" && pathname === "/api/v1/events") {
        response.writeHead(200, { "Content-Type": "text/event-stream", "X-Accel-Buffering": "no" });
        const detach = auth.subscribe(id, {
          send() {
            if (!response.write("data: refresh\n\n")) response.end();
          },
          close: () => response.end(),
        });
        response.once("close", detach);
        response.write(": connected\n\n");
        return;
      }
      const match = /^\/api\/v1\/tasks(?:\/([a-z0-9-]{1,64}))?$/.exec(pathname);
      if (!match) fail(404, "missing_route");
      const action = match[1] ? { PATCH: "update", DELETE: "delete" }[method] :
        { GET: "list", POST: "create" }[method];
      if (!action) fail(405, "unsupported_method");
      if (action !== "list" && searchParams.size) fail(400, "invalid_request");
      const payload = ["create", "update"].includes(action) ? await body(request) : undefined;
      const result = await store.run(() => auth.actor(id), {
        action, id: match[1], entries: searchParams, body: payload,
      });
      auth.actor(id);
      if (action !== "list") auth.invalidate(actor);
      json(action === "create" ? 201 : 200, result);
    } catch (error) {
      if (response.headersSent) return response.end();
      if (error instanceof Failure) return json(error.status, { error: error.message });
      json(500, { error: "unavailable" });
    }
  });
  const timer = setInterval(auth.expire, 1000);
  timer.unref();
  server.maxConnections = 32;
  server.requestTimeout = 10_000;
  server.once("close", () => clearInterval(timer));
  server.stopLab = () => {
    auth.close();
    return new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
  };
  return server;
}
