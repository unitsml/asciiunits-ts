// The parsanol Node engine, loaded on first use. Only the Node entry
// imports this module: the browser and edge entries' graphs must never
// reach parsanol's Node entry, which reads wasm from disk.
import { ArtifactLoadError, type ShapeEngine } from "./core.js";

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
