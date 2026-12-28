import { WebSocket, WebSocketServer } from "ws";
import { once } from "node:events";

export async function smoke() {
  const server = new WebSocketServer({ port: 0, host: "127.0.0.1" });
  await once(server, "listening");
  server.on("connection", (socket) => socket.send("ready"));
  const client = new WebSocket("ws://127.0.0.1:" + server.address().port);
  try {
    const [data] = await once(client, "message");
    return data.toString() === "ready";
  } finally {
    client.terminate();
    server.close();
  }
}
