// Runs on workerd against the INSTALLED asciiunits package through a bundle
// built the way a Vite SSR build builds it (esbuild with Node conditions and
// no "workerd"): the bare "asciiunits" specifier resolves to the Node entry,
// whose engine reads wasm from disk. Importing must still be side-effect
// free, the failure must be a typed error that names the remedy, and a
// caller who supplies the engine as a wasm module must parse. Reports each
// check as JSON for scripts/smoke-workerd.mjs to assert.
import * as asciiunits from "asciiunits";
// Left to the next bundler (wrangler), which turns it into a module.
import engine from "asciiunits/engine.wasm";

const checks = [];
// The cause chain matters here: the engine's own error sits under ours.
function describe(error) {
  let text = `${error?.name}: ${error?.message}`;
  for (let cause = error?.cause; cause; cause = cause.cause) {
    text += ` <- ${cause.name}: ${String(cause.message).slice(0, 300)}`;
  }
  return text;
}
async function check(name, fn) {
  try {
    const detail = await fn();
    checks.push({ name, ok: true, detail: detail ?? null });
  } catch (error) {
    checks.push({ name, ok: false, error: describe(error) });
  }
}
const expect = (condition, message) => {
  if (!condition) throw new Error(message);
};

export default {
  async fetch() {
    await check("importing the Node entry on workerd did not throw", () => {
      // This handler runs, so the module graph — artifact included —
      // evaluated without a filesystem.
      expect(typeof asciiunits.parse === "function", "no parse export");
      return { userAgent: navigator.userAgent, importMetaUrl: String(import.meta.url) };
    });
    await check("parse() without options is a typed load error naming the remedy", async () => {
      const error = await asciiunits.parse("km").then(
        () => null,
        (caught) => caught,
      );
      expect(error?.name === "ArtifactLoadError", `expected ArtifactLoadError, got ${error}`);
      expect(/asciiunits\/edge/.test(error.message), `no remedy in: ${error.message}`);
      expect(/Cloudflare Workers/.test(error.message), `no diagnosis in: ${error.message}`);
      return error.message;
    });
    await check("the same error is reported on every call", async () => {
      const first = await asciiunits.parseShape("km").then(
        () => null,
        (caught) => caught,
      );
      const again = await asciiunits.artifactChecksum().then(
        () => null,
        (caught) => caught,
      );
      expect(first?.message === again?.message, `${first?.message} != ${again?.message}`);
    });
    await check("a corrupt artifact is refused before any engine is needed", async () => {
      const error = await asciiunits
        .createAsciiUnits({ artifact: () => Promise.resolve(new TextEncoder().encode("{}")) })
        .parse("m")
        .then(
          () => null,
          (caught) => caught,
        );
      expect(error?.name === "ArtifactChecksumError", `got ${error?.name}: ${error?.message}`);
    });
    await check("the caller's engine module makes the Node entry parse", async () => {
      expect(engine instanceof WebAssembly.Module, "the engine import is not a module");
      const parser = asciiunits.createAsciiUnits({ wasm: engine });
      expect((await parser.parse("km"))?.unitName === "m", "supplied-module parse failed");
      expect(
        (await parser.artifactChecksum()) === asciiunits.ARTIFACT_FILE_SHA256,
        "artifact digest differs",
      );
      expect((await parser.parseShape("10m")) === null, "10m accepted");
    });
    return Response.json({ mode: "node-entry", checks });
  },
};
