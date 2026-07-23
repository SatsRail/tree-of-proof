import { defineConfig } from "vite";

// Relative base so the built page works from any static host or subpath.
export default defineConfig({
  base: "./",
  server: { port: 5175, strictPort: true },
  build: { target: "es2022", outDir: "dist" },
});
