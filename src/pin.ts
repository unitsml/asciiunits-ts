// The producer pins, compiled into the package so a runtime cannot be talked
// into a different artifact or engine by swapping the files next to it. The
// artifact pins must equal artifacts/unitsml.checksums.txt and the engine pin
// must equal parsanol's vendored web engine (test/pin.test.ts and
// scripts/embed-assets.mjs enforce this).

/** sha256 of artifacts/unitsml.json's bytes. */
export const ARTIFACT_FILE_SHA256 =
  "sha256:904f5cde182d6a1c5e613535d33a1ef70108e07c04bd8e6b265b461b91c6cfa4";

/** Parsanol's own envelope checksum (the artifact's `checksum` field). */
export const ARTIFACT_ENVELOPE_CHECKSUM =
  "sha256:2159dfb6e4faaf04a846ed351dd84b545d4ecfeb3c33905bea378ac97cc4ab48";

/** sha256 of the parsanol engine wasm embedded for runtimes without a
 * filesystem (the entry's asciiunits/edge). Byte-identical to the engine the
 * Node entry loads from parsanol's package. */
export const ENGINE_WASM_SHA256 =
  "sha256:4f97281e992478d507a23e652337faec05610270696cfdd40267b8031825fcf4";
