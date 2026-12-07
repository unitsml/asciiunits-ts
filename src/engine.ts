// The parsanol web engine (the wasm-bindgen web build): browsers, workerd,
// Deno. Loaded on first use, so importing an entry costs nothing and a
// bundled module's URL is never resolved at evaluation time.
import { ArtifactLoadError, type ShapeEngine, type WasmSource } from "./core.js";

/**
 * The web engine. `wasm` defaults to the URL next to parsanol's module; the
 * engine is a per-realm singleton, so the first initialization wins.
 */
export async function webEngine(wasm?: WasmSource): Promise<ShapeEngine> {
  let module;
  try {
    module = await import("parsanol/browser");
  } catch (cause) {
    throw new ArtifactLoadError("the parsanol web engine could not be loaded", {
      cause,
    });
  }
  try {
    await module.initialize(wasm);
  } catch (cause) {
    throw new ArtifactLoadError("the parsanol web engine failed to initialize", {
      cause,
    });
  }
  const { PargRuntime } = module;
  return (artifactJson) => new PargRuntime(artifactJson, "expression");
}
