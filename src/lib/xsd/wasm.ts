// Precompiled WebAssembly modules for the vendored libxml2 (see vendor/README.md). Workers refuse to compile wasm
// from bytes at runtime, so the build imports each file as a module (`?module`); Vitest gets the same shape.
import main from './vendor/libxml2.wasm?module';
import ii from './vendor/w_ii.wasm?module';
import iiii from './vendor/w_iiii.wasm?module';
import vii from './vendor/w_vii.wasm?module';

export default { main, wrap: { ii, iiii, vii } };
