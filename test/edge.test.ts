// The edge runtimes and the browser entry, both exercised on Node: neither
// needs a filesystem nor a network. (The edge entry itself imports its engine
// as a wasm module, which only Workers and bundlers provide; it runs in
// scripts/smoke-workerd.mjs.)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as browser from "../dist/browser.js";
import {
  ArtifactChecksumError,
  ArtifactLoadError,
  asciiUnits,
  type AsciiUnits,
  type RuntimeLoader,
} from "../dist/core.js";
import { embeddedRuntimeLoader } from "../dist/edge-runtime.js";
import { ARTIFACT_FILE_SHA256 } from "../dist/pin.js";
import { ARTIFACT_JSON } from "../dist/embedded/artifact.js";
import { Unit } from "../dist/model.js";

const engine = new Uint8Array(readFileSync(new URL("../vendor/engine.wasm", import.meta.url)));
const corrupt = ARTIFACT_JSON.replace("UnitsmlAscii", "UnitsmlAzcii");
const edge = (loader: RuntimeLoader): AsciiUnits => asciiUnits(loader);

async function refusal(promise, Klass, pattern) {
  const error = await promise.then(
    () => null,
    (caught) => caught,
  );
  assert.ok(error instanceof Klass, `expected ${Klass.name}, got ${error?.name}: ${error?.message}`);
  if (pattern) assert.match(error.message, pattern);
  return error;
}

test("the edge runtimes parse from the embedded artifact and pinned engine bytes", async () => {
  const parser = edge(embeddedRuntimeLoader({}, engine));
  assert.equal(await parser.artifactChecksum(), ARTIFACT_FILE_SHA256);
  assert.ok((await parser.parse("km")) instanceof Unit);
  assert.equal(await parser.parseShape("10m"), null);
  assert.deepEqual(await parser.artifactTestFailures(), []);
});

test("the edge runtimes refuse a corrupt artifact like every entry", async () => {
  await refusal(
    edge(embeddedRuntimeLoader({ artifact: corrupt }, engine)).parse("m"),
    ArtifactChecksumError,
  );
});

test("a precompiled engine module is taken as the platform verified it", async () => {
  // The form Workers hand out for an imported wasm module.
  const parser = edge(embeddedRuntimeLoader({}, new WebAssembly.Module(engine)));
  assert.ok((await parser.parse("km")) instanceof Unit);
});

test("engine bytes that differ from the pin are refused before they run", async () => {
  const flipped = engine.slice();
  flipped[flipped.length - 1] ^= 1;
  await refusal(
    edge(embeddedRuntimeLoader({}, flipped)).parse("m"),
    ArtifactLoadError,
    /engine checksum mismatch/,
  );
  await refusal(
    edge(embeddedRuntimeLoader({}, {})).parse("m"),
    ArtifactLoadError,
    /must be a WebAssembly.Module, bytes or a URL/,
  );
});

test("a caller's wasm overrides the entry's engine", async () => {
  const parser = edge(embeddedRuntimeLoader({ wasm: engine }, new Uint8Array([0, 1, 2, 3])));
  assert.ok((await parser.parse("km")) instanceof Unit);
});

test("the browser entry parses from an injected artifact and wasm", async () => {
  const parser = browser.createAsciiUnits({ artifact: ARTIFACT_JSON, wasm: engine });
  assert.equal(await parser.artifactChecksum(), ARTIFACT_FILE_SHA256);
  assert.ok((await parser.parse("km")) instanceof Unit);
});

test("the browser entry names the packaged artifact's URL where it has one", () => {
  assert.equal(readFileSync(browser.defaultArtifactURL(), "utf8"), ARTIFACT_JSON);
});
