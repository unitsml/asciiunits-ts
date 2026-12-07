// Node entry. Same parse surface as the other entries; see artifact.ts for
// how the artifact and engine are obtained.
import { nodeRuntimeLoader } from "./artifact.js";
import { entrySurface } from "./core.js";

export * from "./entry.js";

const surface = entrySurface(nodeRuntimeLoader);

/** An isolated parser with its own artifact (and, off Node, its own engine wasm). */
export const createAsciiUnits = surface.createAsciiUnits;
/** Rebind the module-level parser; resolves once the new artifact has verified. */
export const configure = surface.configure;
/** Resolves once the default artifact has verified and the engine loaded. */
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
