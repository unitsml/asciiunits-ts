/** Wasm imported as a module: a precompiled module under Workers and some
 * bundlers, bytes under bundlers configured with a binary loader, a URL
 * under asset-handling bundlers. */
declare module "*.wasm" {
  const engine: WebAssembly.Module | ArrayBuffer | Uint8Array | string;
  export default engine;
}
