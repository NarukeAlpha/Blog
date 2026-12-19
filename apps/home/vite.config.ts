import path from "node:path";

import { defineConfig } from "vite";

const workspaceRoot = path.resolve(__dirname, "../..");

export default defineConfig(({ mode }) => ({
  root: __dirname,
  envDir: workspaceRoot,
  base: mode === "embedded" ? "/home/" : "./",
  publicDir: mode === "embedded" ? false : "public",
  server: {
    host: "127.0.0.1",
    port: 5175,
    fs: {
      allow: [workspaceRoot]
    }
  },
  preview: {
    host: "0.0.0.0",
    port: 4175
  },
  cacheDir: path.resolve(workspaceRoot, "node_modules/.vite/home"),
  build: {
    outDir: path.resolve(workspaceRoot, mode === "embedded" ? "dist/site/home" : "dist/home"),
    emptyOutDir: true
  }
}));
