// Platform-neutral pieces shared by every entry (Node, browser, edge).
// Nothing here may touch a filesystem, import.meta.url or a Node builtin:
// importing an entry must be side-effect free on every runtime.
import type { initialize } from "parsanol/browser";
import { mapTree } from "./mapper.js";
import type { ModelNode } from "./model.js";
import { treeToModel, type AsciiunitsModelDocument } from "./typed.js";

/** The artifact bytes do not match the pinned producer checksum. */
export class ArtifactChecksumError extends Error {
  constructor(expected: string, actual: string) {
    super(
      `asciiunits artifact checksum mismatch: expected ${expected}, got ${actual}`,
    );
    this.name = "ArtifactChecksumError";
  }
}

/** The artifact (or engine) asset could not be obtained at all. */
export class ArtifactLoadError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ArtifactLoadError";
  }
}

export type Bytes = ArrayBuffer | Uint8Array;

/**
 * Where the artifact comes from. A string is the artifact's exact JSON text
 * when it starts with `{`; any other string is a URL to fetch it from. A
 * parsed object is not a source: parsanol's checksums bind the artifact's
 * serialization, which re-serializing changes.
 */
export type ArtifactSource = string | Bytes | URL | (() => Promise<Bytes>);

/** Where the parsanol web engine's wasm comes from (URL, bytes, Response, module). */
export type WasmSource = Parameters<typeof initialize>[0];

export interface AsciiUnitsOptions {
  /** The artifact; defaults to the entry's own. */
  artifact?: ArtifactSource;
  /**
   * The parsanol web engine's wasm. The browser and edge entries always use
   * the web engine; the Node entry uses its Node engine unless this is given.
   */
  wasm?: WasmSource;
  /** fetch used for URL sources; defaults to globalThis.fetch. */
  fetch?: typeof fetch;
}

export interface ParseOptions {
  /** The artifact for this call only; defaults to the parser's own. */
  artifact?: ArtifactSource;
}

export interface AsciiUnitsTree {
  // Capture-named tree: unit/prefix/dimension/integer/power_numerator/
  // extender/sqrt/int_exp/sequence/first_set/second_set — see
  // asciiunits README "Artifact tree contract".
  [capture: string]: unknown;
}

/** The subset of a parsanol PargRuntime the parser surface relies on. */
export interface ShapeRuntime {
  parseShape(input: string): unknown;
  runTests(): string[];
}

/** Builds runtimes from artifact JSON text that already verified. */
export type ShapeEngine = (artifactJson: string) => ShapeRuntime;

/** A runtime over verified artifact text, with the digest of that text. */
export interface LoadedRuntime {
  runtime: ShapeRuntime;
  checksum: string;
}

/** Resolves the runtime for a call: the given artifact, else the loader's own. */
export type RuntimeLoader = (artifact?: ArtifactSource) => Promise<LoadedRuntime>;

export interface AsciiUnitsParser {
  /** The raw parsanol-shape capture tree, or null when the input is rejected. */
  parseShape(input: string, options?: ParseOptions): Promise<AsciiUnitsTree | null>;
  /** Parse to the typed model; null on reject. */
  parse(input: string, options?: ParseOptions): Promise<ModelNode | Record<string, unknown> | null>;
  tryParse(input: string, options?: ParseOptions): Promise<ReturnType<typeof mapTree> | null>;
  /** Parse to the generated LutaML Document (pinned LML bundle); null on reject. */
  parseModel(input: string, options?: ParseOptions): Promise<AsciiunitsModelDocument | null>;
  /** Embedded artifact tests; empty list means green. */
  artifactTestFailures(options?: ParseOptions): Promise<string[]>;
}

export interface AsciiUnits extends AsciiUnitsParser {
  /** Resolves once the artifact is verified and the engine loaded; rejects with that load error. */
  ready(options?: ParseOptions): Promise<void>;
  /**
   * `sha256:` digest of the artifact text handed to the engine — the pinned
   * file digest for the package's own artifact.
   */
  artifactChecksum(options?: ParseOptions): Promise<string>;
}

/**
 * Builds the parse surface over a runtime loader. Only a grammar rejection
 * becomes null: a runtime that fails to load (missing asset, checksum
 * mismatch, engine init) rejects every call with that error.
 */
export function bindParser(
  runtime: (artifact?: ArtifactSource) => Promise<ShapeRuntime>,
): AsciiUnitsParser {
  const parseShape = async (
    input: string,
    options?: ParseOptions,
  ): Promise<AsciiUnitsTree | null> => {
    const rt = await runtime(options?.artifact);
    try {
      return rt.parseShape(input) as AsciiUnitsTree;
    } catch (error) {
      if (typeof WebAssembly !== "undefined" && error instanceof WebAssembly.RuntimeError) {
        throw error;
      }
      if (
        error instanceof Error &&
        ["CallDepthLimitExceeded", "RecursionLimitExceeded", "ShapeDepthLimitExceeded"].includes(error.name)
      ) {
        throw error;
      }
      return null;
    }
  };
  const parse = async (input: string, options?: ParseOptions) => {
    const shape = await parseShape(input, options);
    if (shape === null) return null;
    return mapTree(shape);
  };
  return {
    parseShape,
    parse,
    tryParse: parse,
    parseModel: async (input: string, options?: ParseOptions) => {
      const shape = await parseShape(input, options);
      return shape === null ? null : treeToModel(shape);
    },
    artifactTestFailures: async (options?: ParseOptions) =>
      (await runtime(options?.artifact)).runTests(),
  };
}

export function asciiUnits(load: RuntimeLoader): AsciiUnits {
  const parser = bindParser(async (artifact) => (await load(artifact)).runtime);
  return {
    ...parser,
    ready: async (options) => {
      await load(options?.artifact);
    },
    artifactChecksum: async (options) => (await load(options?.artifact)).checksum,
  };
}

/**
 * A module-level parser over the entry's default artifact that
 * `configure` can rebind, and isolated parsers through `createAsciiUnits`.
 */
export function entrySurface(loader: (options: AsciiUnitsOptions) => RuntimeLoader) {
  let shared = asciiUnits(loader({}));
  return {
    createAsciiUnits: (options: AsciiUnitsOptions = {}): AsciiUnits =>
      asciiUnits(loader(options)),
    configure: (options: AsciiUnitsOptions): Promise<void> => {
      shared = asciiUnits(loader(options));
      return shared.ready();
    },
    ready: (options?: ParseOptions): Promise<void> => shared.ready(options),
    parseShape: (input: string, options?: ParseOptions): Promise<AsciiUnitsTree | null> =>
      shared.parseShape(input, options),
    parse: (input: string, options?: ParseOptions) => shared.parse(input, options),
    tryParse: (input: string, options?: ParseOptions) => shared.tryParse(input, options),
    parseModel: (input: string, options?: ParseOptions) => shared.parseModel(input, options),
    artifactTestFailures: (options?: ParseOptions): Promise<string[]> =>
      shared.artifactTestFailures(options),
    artifactChecksum: (options?: ParseOptions): Promise<string> =>
      shared.artifactChecksum(options),
  };
}
