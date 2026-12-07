import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  parse,
  parseShape,
  createAsciiUnits,
  configure,
  artifactChecksum,
  ArtifactChecksumError,
  ArtifactLoadError,
  ARTIFACT_FILE_SHA256,
  Unit,
  Formula,
  type ArtifactSource,
} from "../dist/index.js";
// The engine bytes the edge entry imports as a module.
const engine = new Uint8Array(
  readFileSync(new URL("../vendor/engine.wasm", import.meta.url)),
);

const text = readFileSync(new URL("../artifacts/unitsml.json", import.meta.url), "utf8");
const bytes = new TextEncoder().encode(text);
// Same length, different bytes: only the checksum can refuse it.
const corrupt = text.replace("UnitsmlAscii", "UnitsmlAzcii");

/** Awaits the refusal, checks its class and message, and returns it. */
async function refusal(promise, Klass, pattern) {
  const error = await promise.then(
    () => null,
    (caught) => caught,
  );
  assert.ok(error instanceof Klass, `expected ${Klass.name}, got ${error?.name}: ${error?.message}`);
  if (pattern) assert.match(error.message, pattern);
  return error;
}

test("the default parser verifies the embedded artifact before parsing", async () => {
  assert.equal(await artifactChecksum(), ARTIFACT_FILE_SHA256);
  assert.ok((await parse("km")) instanceof Unit);
  assert.equal(await parseShape("10m"), null);
});

test("the artifact can be supplied as text, bytes or a loader", async () => {
  const sources: [string, ArtifactSource][] = [
    ["text", text],
    ["bytes", bytes],
    ["buffer", bytes.buffer],
    ["loader", () => Promise.resolve(bytes.buffer)],
  ];
  for (const [name, artifact] of sources) {
    const parser = createAsciiUnits({ artifact });
    assert.equal(await parser.artifactChecksum(), ARTIFACT_FILE_SHA256, name);
    assert.notEqual(await parser.parseShape("m*s^-1"), null, name);
  }
});

test("the artifact can be fetched from a URL, with the caller's fetch", async () => {
  const asked = [];
  const parser = createAsciiUnits({
    artifact: "https://example.invalid/unitsml.json",
    fetch: async (input) => {
      asked.push(String(input));
      return new Response(text);
    },
  });
  assert.ok((await parser.parse("m")) instanceof Unit);
  assert.deepEqual(asked, ["https://example.invalid/unitsml.json"]);
  assert.equal(await parser.artifactChecksum(), ARTIFACT_FILE_SHA256);
});

test("a failed artifact fetch is a load error, not a rejection", async () => {
  const parser = createAsciiUnits({
    artifact: new URL("https://example.invalid/unitsml.json"),
    fetch: async () => new Response("gone", { status: 404 }),
  });
  await refusal(parser.parse("m"), ArtifactLoadError, /HTTP 404/);
  await refusal(parser.ready(), ArtifactLoadError, /HTTP 404/);
});

test("a corrupt artifact rejects every call with the checksum error", async () => {
  const parser = createAsciiUnits({ artifact: corrupt });
  const first = await refusal(parser.parse("m"), ArtifactChecksumError);
  assert.ok(first.message.includes(ARTIFACT_FILE_SHA256));
  // The failure is remembered: the next call reports the same thing.
  const again = await refusal(parser.parseShape("m"), ArtifactChecksumError);
  assert.equal(again.message, first.message);
  await refusal(parseShape("m", { artifact: corrupt }), ArtifactChecksumError);
});

test("a per-call artifact overrides the default for that call only", async () => {
  assert.notEqual(await parseShape("m", { artifact: text }), null);
  await refusal(parse("m", { artifact: corrupt }), ArtifactChecksumError);
  assert.ok((await parse("m")) instanceof Unit);
  assert.equal(await artifactChecksum({ artifact: text }), ARTIFACT_FILE_SHA256);
});

test("a parsed object is not an artifact source", async () => {
  const parser = createAsciiUnits({ artifact: JSON.parse(text) as unknown as ArtifactSource });
  await refusal(parser.parse("m"), ArtifactLoadError, /parsed object is not accepted/);
});

test("engine wasm that does not initialize is a load error", async () => {
  // Runs before any successful web-engine start in this process.
  await refusal(
    createAsciiUnits({ wasm: new Uint8Array([0, 1, 2, 3]) }).parse("m"),
    ArtifactLoadError,
    /failed to initialize/,
  );
});

test("the caller can choose the web engine by passing its wasm", async () => {
  const parser = createAsciiUnits({ wasm: engine });
  assert.ok((await parser.parse("mm*s^-2")) instanceof Formula);
  assert.deepEqual(await parser.artifactTestFailures(), []);
});

test("configure rebinds the module-level parser", async () => {
  await configure({ artifact: text, wasm: engine });
  assert.ok((await parse("km")) instanceof Unit);
  await configure({});
  assert.ok((await parse("km")) instanceof Unit);
  assert.equal(await artifactChecksum(), ARTIFACT_FILE_SHA256);
});
