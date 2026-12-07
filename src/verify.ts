// Artifact and engine verification with WebCrypto, for every runtime.
import {
  ArtifactChecksumError,
  ArtifactLoadError,
  type ArtifactSource,
} from "./core.js";
import { ARTIFACT_ENVELOPE_CHECKSUM, ARTIFACT_FILE_SHA256 } from "./pin.js";

export interface VerifiedArtifact {
  /** The artifact JSON text, byte-for-byte what its digest covers. */
  text: string;
  /** `sha256:` digest of that text's UTF-8 bytes. */
  checksum: string;
}

const encoder = new TextEncoder();

/** Bare hex sha256 digest, or null where WebCrypto is unavailable. */
export async function sha256Hex(bytes: Uint8Array): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  const digest = new Uint8Array(
    await subtle.digest("SHA-256", bytes as BufferSource),
  );
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}

const UNVERIFIABLE =
  "unverifiable (WebCrypto unavailable; a secure context is required)";

const isView = (value: object): value is Uint8Array => ArrayBuffer.isView(value);
const isBuffer = (value: object): value is ArrayBuffer =>
  Object.prototype.toString.call(value) === "[object ArrayBuffer]";
const isUrl = (value: object): value is URL =>
  Object.prototype.toString.call(value) === "[object URL]";

/** An artifact source as bytes: text encoded as UTF-8, or bytes fetched or loaded. */
async function artifactBytes(
  source: ArtifactSource,
  fetchImpl: typeof fetch,
): Promise<Uint8Array> {
  if (typeof source === "string") {
    return source.trimStart().startsWith("{")
      ? encoder.encode(source)
      : fetchBytes(source, fetchImpl);
  }
  if (isView(source)) return source;
  if (isBuffer(source)) return new Uint8Array(source);
  if (isUrl(source)) return fetchBytes(source, fetchImpl);
  if (typeof source === "function") {
    try {
      const loaded = await source();
      return isView(loaded) ? loaded : new Uint8Array(loaded);
    } catch (cause) {
      throw new ArtifactLoadError("asciiunits artifact loader failed", { cause });
    }
  }
  throw new ArtifactLoadError(
    "asciiunits artifact must be its JSON text, bytes, a URL or a loader " +
      "(a parsed object is not accepted: its re-serialization no longer matches the engine's checksums)",
  );
}

async function fetchBytes(
  source: string | URL,
  fetchImpl: typeof fetch,
): Promise<Uint8Array> {
  let response: Response;
  try {
    response = await fetchImpl(source);
  } catch (cause) {
    throw new ArtifactLoadError(`asciiunits artifact fetch failed: ${source}`, {
      cause,
    });
  }
  if (!response.ok) {
    throw new ArtifactLoadError(
      `asciiunits artifact fetch failed: HTTP ${response.status} for ${source}`,
    );
  }
  return new Uint8Array(await response.arrayBuffer());
}

/**
 * An artifact source as the JSON text the engine takes: the bytes must
 * digest to the pinned producer checksum, and the envelope to parsanol's.
 */
export async function verifiedArtifact(
  source: ArtifactSource,
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<VerifiedArtifact> {
  const bytes = await artifactBytes(source, fetchImpl);
  const hex = await sha256Hex(bytes);
  const actual = hex === null ? UNVERIFIABLE : `sha256:${hex}`;
  if (hex === null || actual !== ARTIFACT_FILE_SHA256) {
    throw new ArtifactChecksumError(ARTIFACT_FILE_SHA256, actual);
  }
  const text = new TextDecoder().decode(bytes);
  const envelope = (JSON.parse(text) as { checksum?: unknown }).checksum;
  if (envelope !== ARTIFACT_ENVELOPE_CHECKSUM) {
    throw new ArtifactChecksumError(ARTIFACT_ENVELOPE_CHECKSUM, String(envelope));
  }
  return { text, checksum: actual };
}
