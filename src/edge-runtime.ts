// The edge runtimes, independent of how the host supplies the engine: the
// edge entry hands in the wasm module it imports, a caller with its own
// assets hands in bytes or a URL.
import { ArtifactLoadError, type AsciiUnitsOptions, type RuntimeLoader } from "./core.js";
import { ARTIFACT_JSON } from "./embedded/artifact.js";
import { webEngine } from "./engine.js";
import { ENGINE_WASM_SHA256 } from "./pin.js";
import { runtimeLoader } from "./runtimes.js";
import { sha256Hex } from "./verify.js";

export type EngineInput = WebAssembly.Module | BufferSource | string | URL;

const isBuffer = (value: object): value is ArrayBuffer =>
  Object.prototype.toString.call(value) === "[object ArrayBuffer]";

/**
 * The engine as the web engine takes it. Bytes are digested against the
 * engine pin first; a precompiled module — what Workers hand out — was
 * verified by the platform at upload and has no bytes to digest.
 */
export async function engineSource(engine: EngineInput): Promise<EngineInput> {
  if (engine instanceof WebAssembly.Module) return engine;
  if (typeof engine === "string" || engine instanceof URL) return engine;
  const bytes = ArrayBuffer.isView(engine)
    ? new Uint8Array(engine.buffer, engine.byteOffset, engine.byteLength)
    : isBuffer(engine)
      ? new Uint8Array(engine)
      : null;
  if (bytes === null) {
    throw new ArtifactLoadError(
      `asciiunits engine must be a WebAssembly.Module, bytes or a URL, not ${Object.prototype.toString.call(engine)}`,
    );
  }
  const hex = await sha256Hex(bytes);
  if (hex === null || `sha256:${hex}` !== ENGINE_WASM_SHA256) {
    throw new ArtifactLoadError(
      `asciiunits engine checksum mismatch: expected ${ENGINE_WASM_SHA256}, got ` +
        (hex === null ? "unverifiable (WebCrypto unavailable)" : `sha256:${hex}`),
    );
  }
  return bytes;
}

/** Runtimes over the embedded artifact and `engine`; `options.wasm` overrides the engine. */
export function embeddedRuntimeLoader(
  options: AsciiUnitsOptions,
  engine: EngineInput,
): RuntimeLoader {
  let source: Promise<EngineInput> | null = null;
  return runtimeLoader(
    options,
    // The engine is verified before the web engine's singleton is consulted:
    // an engine that is already up must not hide a bad one.
    async () => webEngine(options.wasm ?? (await (source ??= engineSource(engine)))),
    ({ artifact }) => artifact ?? ARTIFACT_JSON,
  );
}
