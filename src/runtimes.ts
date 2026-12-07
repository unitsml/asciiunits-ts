// Runtimes over verified artifacts: one engine per loader, one runtime per
// artifact source, and a failed load is remembered, so every call after it
// rejects with the same error instead of looking like a syntax rejection.
import {
  ArtifactLoadError,
  type ArtifactSource,
  type AsciiUnitsOptions,
  type LoadedRuntime,
  type RuntimeLoader,
  type ShapeEngine,
  type ShapeRuntime,
} from "./core.js";
import { verifiedArtifact } from "./verify.js";

/**
 * `engine` acquires the engine and `own` the entry's default artifact for
 * these options; both run on first use only.
 */
export function runtimeLoader(
  options: AsciiUnitsOptions,
  engine: () => Promise<ShapeEngine>,
  own: (options: AsciiUnitsOptions) => ArtifactSource | Promise<ArtifactSource>,
): RuntimeLoader {
  let enginePromise: Promise<ShapeEngine> | null = null;
  let ownPromise: Promise<LoadedRuntime> | null = null;
  const byText = new Map<string, Promise<LoadedRuntime>>();
  const byObject = new WeakMap<object, Promise<LoadedRuntime>>();

  const build = async (source: ArtifactSource): Promise<LoadedRuntime> => {
    const { text, checksum } = await verifiedArtifact(source, options.fetch);
    const start = await (enginePromise ??= engine());
    let runtime: ShapeRuntime;
    try {
      runtime = start(text);
    } catch (cause) {
      throw new ArtifactLoadError("the parsanol engine rejected the verified artifact", {
        cause,
      });
    }
    return { runtime, checksum };
  };
  const cached = (source: ArtifactSource): Promise<LoadedRuntime> => {
    if (typeof source === "string") {
      let pending = byText.get(source);
      if (!pending) byText.set(source, (pending = build(source)));
      return pending;
    }
    const key = source as object;
    let pending = byObject.get(key);
    if (!pending) byObject.set(key, (pending = build(source)));
    return pending;
  };
  return (artifact) => {
    if (artifact !== undefined) return cached(artifact);
    return (ownPromise ??= (async () => cached(await own(options)))());
  };
}
