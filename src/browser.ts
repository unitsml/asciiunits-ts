// Browser entry (the "browser" export condition). Same parse surface and
// model mapping as the other entries, but the sealed artifact is fetched (or
// injected) and the parsanol web engine's wasm taken from its asset URL (or
// injected), so the bundle stays small. WebCrypto verifies the artifact
// against the compiled-in producer pin before the engine sees it. No Node
// builtins, no filesystem; the module URL is read on first use only, because
// a bundler may leave import.meta.url undefined.
import {
  ArtifactLoadError,
  entrySurface,
  type AsciiUnitsOptions,
  type RuntimeLoader,
} from "./core.js";
import { webEngine } from "./engine.js";
import { runtimeLoader } from "./runtimes.js";

export * from "./entry.js";

/** The package's own artifact URL (for hosts that copy assets elsewhere). */
export function defaultArtifactURL(): URL {
  try {
    return new URL("../artifacts/unitsml.json", import.meta.url);
  } catch (cause) {
    throw new ArtifactLoadError(
      "the packaged artifact has no URL on this runtime: pass { artifact }, " +
        "or use the asciiunits/edge entry",
      { cause },
    );
  }
}

export function browserRuntimeLoader(options: AsciiUnitsOptions): RuntimeLoader {
  return runtimeLoader(
    options,
    () => webEngine(options.wasm),
    ({ artifact }) => artifact ?? defaultArtifactURL(),
  );
}

const surface = entrySurface(browserRuntimeLoader);

/** An isolated parser with its own artifact and engine wasm. */
export const createAsciiUnits = surface.createAsciiUnits;
/** Rebind the module-level parser; resolves once the new artifact has verified. */
export const configure = surface.configure;
/** Resolves once the artifact has been fetched, verified and loaded. */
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
