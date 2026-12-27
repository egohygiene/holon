import { createServer } from "node:http";
import { once } from "node:events";
import { nodeDiagnostics } from "./packages/structured-logging/node.ts";
import { silent } from "./packages/structured-logging/core.ts";

const app = process.argv.includes("--diagnose") ? nodeDiagnostics("server") : silent;
const server = createServer((request, response) => {
  const operation = app.operation();
  operation.record("dependency.unavailable");
  operation.record("request.failed", {
    status: 503,
    error: new Error(request.url, { cause: request.headers }),
  });
  response.writeHead(503).end("retry");
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
try {
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Expected TCP listener");
  const result = await fetch(`http://127.0.0.1:${address.port}/?search=PRIVATE`, {
    headers: { authorization: "Bearer PRIVATE" },
  });
  console.log(result.status, await result.text());
} finally {
  server.close();
}
