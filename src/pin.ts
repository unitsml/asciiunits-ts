// The producer pins, compiled into the package so a runtime cannot be talked
// into a different artifact or engine by swapping the files next to it. The
// artifact pins must equal artifacts/unitsml.checksums.txt and the engine pin
// must equal parsanol's vendored web engine (test/pin.test.ts and
// scripts/embed-assets.mjs enforce this).

/** sha256 of artifacts/unitsml.json's bytes. */
export const ARTIFACT_FILE_SHA256 =
  "sha256:246e3d6dc9b76cb9c2fc0c83286feac17fed716d1be9580c04acb23756677ad5";

/** Parsanol's own envelope checksum (the artifact's `checksum` field). */
export const ARTIFACT_ENVELOPE_CHECKSUM =
  "sha256:024f448366e83715ab55695f0772e44b3fba4b32141e1e8ffdd08b828c0df298";

/** sha256 of the parsanol engine wasm embedded for runtimes without a
 * filesystem (the entry's asciiunits/edge). Byte-identical to the engine the
 * Node entry loads from parsanol's package. */
export const ENGINE_WASM_SHA256 =
  "sha256:4f97281e992478d507a23e652337faec05610270696cfdd40267b8031825fcf4";
