// The producer pins, compiled into the package so a runtime cannot be talked
// into a different artifact or engine by swapping the files next to it. The
// artifact pins must equal artifacts/unitsml.checksums.txt and the engine pin
// must equal parsanol's vendored web engine (test/pin.test.ts and
// scripts/embed-assets.mjs enforce this).

/** sha256 of artifacts/unitsml.json's bytes. */
export const ARTIFACT_FILE_SHA256 =
  "sha256:f2aa6d198bb6a138b7c7ec62edae2e8eb60c382b0d4b920468227c9b71d9c730";

/** Parsanol's own envelope checksum (the artifact's `checksum` field). */
export const ARTIFACT_ENVELOPE_CHECKSUM =
  "sha256:9336bbe8b3477c4793bd0e4114c41e9c273f751812649e56dd99cbbaa3a44c30";

/** sha256 of the parsanol engine wasm embedded for runtimes without a
 * filesystem (the entry's asciiunits/edge). Byte-identical to the engine the
 * Node entry loads from parsanol's package. */
export const ENGINE_WASM_SHA256 =
  "sha256:f0d861017f33ea730824f5e10bf4bed98eab12bdda57de0f0deb7357a63c7567";
