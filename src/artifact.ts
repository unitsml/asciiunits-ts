// The Node entry's runtimes. The artifact is embedded as text, so nothing is
// read from disk or resolved through import.meta.url and importing the entry
// is side-effect free on every runtime. The parsanol Node engine loads on
// first use — the web engine instead, when the caller supplies its wasm.
import type { AsciiUnitsOptions, RuntimeLoader } from "./core.js";
import { ARTIFACT_JSON } from "./embedded/artifact.js";
import { webEngine } from "./engine.js";
import { nodeEngine } from "./node-engine.js";
import { runtimeLoader } from "./runtimes.js";

export function nodeRuntimeLoader(options: AsciiUnitsOptions): RuntimeLoader {
  return runtimeLoader(
    options,
    () => (options.wasm === undefined ? nodeEngine() : webEngine(options.wasm)),
    ({ artifact }) => artifact ?? ARTIFACT_JSON,
  );
}
