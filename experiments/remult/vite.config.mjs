import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("./client/", import.meta.url));
const local = {
  host: "127.0.0.1", port: 5173, strictPort: true, cors: false,
  proxy: { "/api/v1": { target: "http://127.0.0.1:5416", changeOrigin: true } },
};

// Limit dev-server access to UI sources and installed client dependencies.
export default defineConfig({
  root,
  envDir: false,
  server: { ...local, fs: { strict: true, allow: [
    root, fileURLToPath(new URL("./node_modules/", import.meta.url)),
  ] } },
  preview: local,
  build: { sourcemap: false },
  plugins: [{
    name: "server-boundary",
    generateBundle() {
      for (const id of this.getModuleIds()) {
        const path = id.replaceAll("\\", "/");
        if (/\/node_modules\/(?:remult|pg)\//.test(path) || id.startsWith("node:") ||
          /\/(?:repository|http|policy|schema|postgres|sqlite|server)\.mjs$/.test(path)) {
          this.error("Server-only module in client graph");
        }
      }
    },
  }],
});
