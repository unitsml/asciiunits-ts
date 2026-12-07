// Runs on workerd against the INSTALLED asciiunits package, through the
// bundle `wrangler deploy --dry-run` produces: wrangler's default conditions
// ("workerd", "worker", "browser") resolve the bare "asciiunits" specifier
// to the edge entry, so nothing needs a filesystem. Reports each check as
// JSON for scripts/smoke-workerd.mjs to assert.
import * as asciiunits from "asciiunits";
import * as edge from "asciiunits/edge";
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
const refusal = async (promise, name, pattern) => {
  const error = await promise.then(
    () => null,
    (caught) => caught,
  );
  expect(error?.name === name, `expected ${name}, got ${error?.name}: ${error?.message}`);
  if (pattern) expect(pattern.test(error.message), `message ${error.message} !~ ${pattern}`);
  return `${error.name}: ${error.message}`;
};

export default {
  async fetch() {
    await check("this is Cloudflare Workers (workerd)", () => {
      expect(navigator.userAgent === "Cloudflare-Workers", navigator.userAgent);
      return { userAgent: navigator.userAgent, importMetaUrl: String(import.meta.url) };
    });
    await check("no filesystem was needed to import the package", async () => {
      // The module graph evaluated before this handler ran; parsing only
      // needs the embedded artifact and engine, verified with WebCrypto.
      const started = Date.now();
      await asciiunits.ready();
      return { readyMs: Date.now() - started };
    });
    await check("parse() through the bare specifier", async () => {
      const formula = await asciiunits.parse("mm*s^-2");
      expect(formula?.constructor?.name === "Formula", `not a Formula: ${JSON.stringify(formula)}`);
      const prefixed = await asciiunits.parse("km");
      expect(prefixed?.unitName === "m" && prefixed?.prefix?.prefixName === "k", "km is not a prefixed metre");
      return formula.constructor.name;
    });
    await check("a grammar rejection is null, not an error", async () => {
      expect((await asciiunits.parseShape("10m")) === null, "10m accepted");
      expect((await asciiunits.parse("not a unit ((")) === null, "garbage accepted");
    });
    await check("the artifact was verified against its pin", async () => {
      const digest = await asciiunits.artifactChecksum();
      expect(digest === asciiunits.ARTIFACT_FILE_SHA256, `${digest} != ${asciiunits.ARTIFACT_FILE_SHA256}`);
      return digest;
    });
    await check("the embedded artifact tests are green", async () => {
      const failures = await asciiunits.artifactTestFailures();
      expect(Array.isArray(failures) && failures.length === 0, JSON.stringify(failures).slice(0, 300));
    });
    await check("parseModel reads the typed Document", async () => {
      const model = await asciiunits.parseModel("m");
      expect(model !== null && typeof model === "object", "no Document");
    });
    await check("the explicit asciiunits/edge entry parses the same", async () => {
      await edge.ready();
      expect((await edge.parse("km*s^-1"))?.constructor?.name === "Formula", "edge parse failed");
      expect(await edge.artifactChecksum() === asciiunits.ARTIFACT_FILE_SHA256, "edge digest differs");
    });
    await check("a corrupt artifact is refused before the engine loads", async () =>
      refusal(
        asciiunits.createAsciiUnits({ artifact: () => Promise.resolve(new TextEncoder().encode("{}")) })
          .parse("m"),
        "ArtifactChecksumError",
      ),
    );
    await check("a parsed JSON object is refused as an artifact", async () =>
      refusal(
        asciiunits.createAsciiUnits({ artifact: {} }).parse("m"),
        "ArtifactLoadError",
        /parsed object is not accepted/,
      ),
    );
    await check("a corrupt per-call artifact refuses that call only", async () => {
      const corrupt = () => Promise.resolve(new TextEncoder().encode("{}"));
      await refusal(asciiunits.parse("m", { artifact: corrupt }), "ArtifactChecksumError");
      expect((await asciiunits.parse("m"))?.unitName === "m", "the default parser broke");
    });
    await check("the exported engine wasm arrives as a module", async () => {
      // What a caller passes as `wasm` where the Node entry was selected.
      expect(engine instanceof WebAssembly.Module, `${Object.prototype.toString.call(engine)} is not a module`);
      const parser = asciiunits.createAsciiUnits({ wasm: engine });
      expect((await parser.parse("km"))?.unitName === "m", "supplied-module parse failed");
    });
    return Response.json({ mode: "default", checks });
  },
};
