import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteEnvironment } from "./.config/holon/environment/profile.mjs";

export default defineConfig({
  plugins: [react()],
  build: { sourcemap: true },
  ...viteEnvironment(),
});
