import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ARTIFACT_FILE_SHA256, ARTIFACT_ENVELOPE_CHECKSUM, ENGINE_WASM_SHA256 } from "../dist/pin.js";
import { artifactChecksum } from "../dist/index.js";
import { ARTIFACT_JSON } from "../dist/embedded/artifact.js";

const sha256 = (bytes) => `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
const vendored = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const artifactFile = vendored("artifacts/unitsml.json");
const checksums = vendored("artifacts/unitsml.checksums.txt").toString("utf8");
const pinned = (key) =>
  checksums.split("\n").find((l) => l.startsWith(`${key} `))?.trim().split(/\s+/)[1];

test("artifact pins equal the checksums file and the vendored bytes", async () => {
  assert.equal(ARTIFACT_FILE_SHA256, pinned("artifacts/unitsml.json"));
  assert.equal(ARTIFACT_FILE_SHA256, sha256(artifactFile));
  assert.equal(ARTIFACT_ENVELOPE_CHECKSUM, pinned("artifact_checksum"));
  assert.equal(ARTIFACT_ENVELOPE_CHECKSUM, JSON.parse(artifactFile.toString("utf8")).checksum);
  assert.equal(await artifactChecksum(), ARTIFACT_FILE_SHA256);
});

test("the embedded artifact is the vendored file's exact text", () => {
  assert.equal(ARTIFACT_JSON, artifactFile.toString("utf8"));
  assert.equal(sha256(ARTIFACT_JSON), ARTIFACT_FILE_SHA256);
});

test("the vendored engine is parsanol's engine binary, for both of its targets", () => {
  const web = vendored("node_modules/parsanol/vendor/parsanol-web/parsanol_bg.wasm");
  const node = vendored("node_modules/parsanol/vendor/parsanol-wasm/parsanol_bg.wasm");
  // The Node entry must parse with the same binary the edge entry imports.
  assert.equal(sha256(node), ENGINE_WASM_SHA256);
  assert.equal(sha256(web), ENGINE_WASM_SHA256);
  assert.equal(sha256(vendored("vendor/engine.wasm")), ENGINE_WASM_SHA256);
  assert.match(vendored("vendor/ENGINE.txt").toString("utf8"), new RegExp(`sha256 ${ENGINE_WASM_SHA256}`));
});
