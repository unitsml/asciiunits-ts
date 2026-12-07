// The package's module graph must stay loadable where there is no
// filesystem and import.meta.url is not a file URL: no Node builtin, no
// bare specifier besides the two parsanol engines (both loaded on first
// use), one imported asset — the edge entry's engine, a wasm module — and
// import.meta.url consulted only where the browser entry looks for its
// packaged artifact.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const IMPORT =
  /(?:^|[;\s])(?:import|export)\s*(?:[^"'`;]*?\sfrom\s*)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/gm;

function crawl(entry) {
  const modules = new Map();
  const assets = [];
  const visit = (file) => {
    if (modules.has(file)) return;
    const specifiers = [
      ...readFileSync(join(DIST, file), "utf8").matchAll(IMPORT),
    ].map((m) => m[1] ?? m[2]);
    modules.set(file, specifiers);
    for (const specifier of specifiers) {
      if (!specifier.startsWith(".")) continue;
      const target = join(dirname(file), specifier);
      if (target.endsWith(".js")) visit(target);
      else assets.push(`${file} -> ${target}`);
    }
  };
  visit(entry);
  return { modules, assets };
}

test("no entry needs a Node builtin or a bare specifier besides the parsanol engines", () => {
  for (const entry of ["index.js", "edge.js", "browser.js"]) {
    const { modules, assets } = crawl(entry);
    assert.ok(modules.size >= 10, `${entry}: graph of ${modules.size} modules`);
    const bare = [...modules.entries()].flatMap(([file, specifiers]) =>
      specifiers
        .filter((specifier) => !specifier.startsWith("."))
        .map((specifier) => `${file} -> ${specifier}`),
    );
    assert.deepEqual(
      [...bare].sort(),
      entry === "index.js"
        ? ["engine.js -> parsanol/browser", "node-engine.js -> parsanol"]
        : ["engine.js -> parsanol/browser"],
      entry,
    );
    assert.deepEqual(assets, entry === "edge.js" ? ["edge.js -> ../vendor/engine.wasm"] : [], entry);
  }
});

test("import.meta.url is consulted only by the browser entry's artifact lookup", () => {
  for (const entry of ["index.js", "edge.js", "browser.js"]) {
    for (const file of crawl(entry).modules.keys()) {
      const uses = readFileSync(join(DIST, file), "utf8").includes("import.meta.url");
      assert.equal(uses, file === "browser.js", `${entry}: ${file}`);
    }
  }
});
