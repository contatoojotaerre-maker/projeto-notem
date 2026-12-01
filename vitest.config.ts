import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { readFileSync } from "node:fs";
import { notemDocs } from "./src/docs-site/vite-plugin";

// `*.wasm?module` (precompiled WebAssembly.Module, as the Workers build provides) for the XSD validator tests.
const wasmModule = {
  name: "notem-wasm-module",
  enforce: "pre" as const,
  load(id: string) {
    if (!id.endsWith(".wasm?module")) return null;
    const file = id.slice(0, -"?module".length);
    return `export default new WebAssembly.Module(Uint8Array.from(atob(${JSON.stringify(readFileSync(file).toString("base64"))}), c => c.charCodeAt(0)));`;
  },
};

export default defineConfig({
  plugins: [wasmModule, react(), notemDocs()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
