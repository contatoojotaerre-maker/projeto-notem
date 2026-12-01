// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import path from "node:path";
import { notemDocs } from "./src/docs-site/vite-plugin";

// XSD validator (src/lib/dps-xsd.server.ts): `*.wasm?module` imports stay external in the SSR bundle (bare name)
// so nitro's unwasm step turns them into Cloudflare module imports; Workers forbid compiling wasm from bytes.
const WASM_DIR = path.resolve(__dirname, "src/lib/xsd/vendor");
const wasmModuleExternal = {
  name: "notem-wasm-module-external",
  enforce: "pre" as const,
  async resolveId(
    this: {
      environment?: { name: string };
      resolve: (id: string, importer?: string, o?: object) => Promise<unknown>;
    },
    id: string,
    importer?: string,
  ) {
    if (!id.endsWith(".wasm?module")) return null;
    const file = path.basename(id.slice(0, -"?module".length));
    if (!/^[a-z0-9_]+\.wasm$/.test(file)) return null;
    // SSR bundle: keep a stable bare name; the nitro (Workers) bundle maps it back to the file for unwasm.
    if (this.environment?.name === "ssr")
      return { id: `notem-wasm/${file}?module`, external: true };
    if (id.startsWith("notem-wasm/"))
      return this.resolve(path.join(WASM_DIR, file) + "?module", importer, { skipSelf: true });
    return null;
  },
};

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  // Public documentation (docs.notemfiscal.com.br) is built from docs/api at build time; see src/docs-site.
  vite: { plugins: [notemDocs(), wasmModuleExternal] },
});
