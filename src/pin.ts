// The producer pins, compiled into the package so a runtime cannot be talked
// into a different artifact or engine by swapping the files next to it. The
// artifact pins must equal artifacts/unitsml.checksums.txt and the engine pin
// must equal parsanol's vendored web engine (test/pin.test.ts and
// scripts/embed-assets.mjs enforce this).

/** sha256 of artifacts/unitsml.json's bytes. */
export const ARTIFACT_FILE_SHA256 =
  "sha256:f8492fc10cde058421497c03d755c0b429cfc2252f50f15aed8a4943d1ba1c37";

/** Parsanol's own envelope checksum (the artifact's `checksum` field). */
export const ARTIFACT_ENVELOPE_CHECKSUM =
  "sha256:8797b849fdd26f9cc2ebb58cf9354049b996ea017e8d941532b8fc2a83275769";

/** sha256 of the parsanol engine wasm embedded for runtimes without a
 * filesystem (the entry's asciiunits/edge). Byte-identical to the engine the
 * Node entry loads from parsanol's package. */
export const ENGINE_WASM_SHA256 =
  "sha256:f0d861017f33ea730824f5e10bf4bed98eab12bdda57de0f0deb7357a63c7567";
