// Edge entry (the "workerd" and "worker" export conditions, and the
// asciiunits/edge specifier): for runtimes with no filesystem — Cloudflare
// Workers (workerd), Deno Deploy, edge functions. The artifact is embedded
// here as text and WebCrypto verifies it against the pin before use. The
// parsanol web engine comes in as a wasm module: Workers refuse to compile
// wasm from bytes at runtime, so the engine must be part of the Worker's
// module graph, which is what importing it as a module makes it (wrangler
// and the Cloudflare Vite plugin wire this with no configuration).
import engine from "../vendor/engine.wasm";
import { entrySurface, type AsciiUnitsOptions, type RuntimeLoader } from "./core.js";
import { embeddedRuntimeLoader } from "./edge-runtime.js";

export * from "./entry.js";

export function edgeRuntimeLoader(options: AsciiUnitsOptions): RuntimeLoader {
  return embeddedRuntimeLoader(options, engine);
}

const surface = entrySurface(edgeRuntimeLoader);

/** An isolated parser with its own artifact and engine wasm. */
export const createAsciiUnits = surface.createAsciiUnits;
/** Rebind the module-level parser; resolves once the new artifact has verified. */
export const configure = surface.configure;
/** Resolves once the embedded artifact has verified and the engine loaded. */
export const ready = surface.ready;
/** The raw parsanol-shape capture tree, or null when the input is rejected. */
export const parseShape = surface.parseShape;
/** Parse to the typed model; null on reject. */
export const parse = surface.parse;
export const tryParse = surface.tryParse;
/** Parse to the generated LutaML Document; null on reject. */
export const parseModel = surface.parseModel;
/** Embedded artifact tests; empty list means green. */
export const artifactTestFailures = surface.artifactTestFailures;
/** `sha256:` digest of the artifact text handed to the engine. */
export const artifactChecksum = surface.artifactChecksum;
