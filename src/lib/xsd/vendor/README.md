# libxml2-wasm 0.7.2 (MIT; libxml2 under its own MIT license) — vendored with a Workers patch

Source: npm `libxml2-wasm@0.7.2` (`lib/*.mjs`, without maps, typings and `nodejs.mjs`).
Patches, both needed because Cloudflare Workers forbid compiling WebAssembly from bytes:
1. `libxml2raw.mjs`: the embedded wasm string was removed; `addFunction` takes its 35-byte signature wrappers from
   `globalThis.__xmlWrap` (`w_ii.wasm`, `w_iiii.wasm`, `w_vii.wasm`, bytes identical to the ones Emscripten generates).
2. `libxml2.mjs`: instantiates the precompiled `libxml2.wasm` given in `globalThis.__notemLibxml2`.
`libxml2.wasm` is the module that was embedded in the original package (818 810 bytes).
Only `src/lib/dps-xsd.server.ts` imports this folder; it sets Symbol.metadata/Symbol.dispose itself because the build drops the side-effect-only shim imports (package.json sideEffects: false). Update only by repeating both patches on a new release.
