// The two parsanol engines, each loaded on first use so importing an entry
// costs nothing and a bundled module's URL is never resolved at evaluation.
import { ArtifactLoadError, type ShapeEngine, type WasmSource } from "./core.js";

const NODE_ENGINE_HELP =
  "It reads its wasm from the parsanol package on disk, so it needs a " +
  "filesystem and an unbundled parsanol. On a runtime without one (Cloudflare " +
  "Workers, Deno Deploy, a bundler) use the asciiunits/edge entry, or pass the " +
  "web engine's wasm: createAsciiUnits({ wasm }).";

/** True on Cloudflare Workers (workerd), for the engine error's diagnosis. */
function isWorkerd(): boolean {
  return (globalThis as { navigator?: { userAgent?: string } }).navigator?.userAgent === "Cloudflare-Workers";
}

/**
 * The parsanol Node engine: synchronous wasm, loaded from its own package.
 * Node, Bun and Deno's Node compatibility only.
 */
export async function nodeEngine(): Promise<ShapeEngine> {
  let PargRuntime;
  try {
    ({ PargRuntime } = await import("parsanol"));
  } catch (cause) {
    throw new ArtifactLoadError(
      `the parsanol Node engine could not be loaded on this runtime` +
        `${isWorkerd() ? " (Cloudflare Workers)" : ""}. ${NODE_ENGINE_HELP}`,
      { cause },
    );
  }
  return (artifactJson) => new PargRuntime(artifactJson, "expression");
}

/**
 * The parsanol web engine (the wasm-bindgen web build): browsers, workerd,
 * Deno. Same engine binary as the Node entry. `wasm` defaults to the URL
 * next to parsanol's module; the engine is a per-realm singleton, so the
 * first initialization wins.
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
