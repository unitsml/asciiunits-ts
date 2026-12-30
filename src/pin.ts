// The producer pins, compiled into the package so a runtime cannot be talked
// into a different artifact or engine by swapping the files next to it. The
// artifact pins must equal artifacts/unitsml.checksums.txt and the engine pin
// must equal parsanol's vendored web engine (test/pin.test.ts and
// scripts/embed-assets.mjs enforce this).

/** sha256 of artifacts/unitsml.json's bytes. */
export const ARTIFACT_FILE_SHA256 =
  "sha256:8058123be7345126512d21d148cee48d9c4765a05c051441e4603eb7cee11fab";

/** Parsanol's own envelope checksum (the artifact's `checksum` field). */
export const ARTIFACT_ENVELOPE_CHECKSUM =
  "sha256:b0285e504b050b6854b6f73ba598bb1d820c5914bf5cff9c800ddabb63aeafcb";

/** sha256 of the parsanol engine wasm embedded for runtimes without a
 * filesystem (the entry's asciiunits/edge). Byte-identical to the engine the
 * Node entry loads from parsanol's package. */
export const ENGINE_WASM_SHA256 =
  "sha256:62815ef5b426856e1ea3138ddb5ec9be7f29084b961cce4d785f62f6e4818d18";
