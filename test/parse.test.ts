import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parse,
  parseShape,
  artifactChecksum,
  artifactTestFailures,
  ArtifactChecksumError,
  Formula,
  Unit,
  Prefix,
  Number,
  Fenced,
  Sqrt,
} from "../dist/index.js";

test("artifact checksum is stable", async () => {
  assert.match(await artifactChecksum(), /^sha256:[0-9a-f]{64}$/);
});

test("artifact embedded tests are green", async () => {
  assert.deepEqual(await artifactTestFailures(), []);
});

test("parses a bare unit", async () => {
  const tree = await parse("m");
  assert.ok(tree instanceof Unit);
  assert.equal(tree.unitName, "m");
  assert.equal(tree.powerNumerator, undefined);
});

test("parses a prefixed unit", async () => {
  const tree = await parse("mm");
  assert.ok(tree instanceof Unit);
  assert.equal(tree.unitName, "m");
  assert.ok(tree.prefix instanceof Prefix);
  assert.equal(tree.prefix.prefixName, "m");
});

test("parses products and powers into formulas", async () => {
  const tree = await parse("mm*s^-2");
  assert.ok(tree instanceof Formula);
});

test("parses square roots", async () => {
  const tree = await parse("sqrt(Hz)");
  assert.ok(tree instanceof Sqrt || tree instanceof Formula);
});

test("maps the unit one with a sequence like the Ruby mapper", async () => {
  // {unit, sequence} has no Transform rule in unitsml-ruby either — the
  // mapper leaves the raw (mapped-children) object, which the unitsml-ts
  // parse layer's post-parse passes normalize.
  const tree = await parse("1m");
  assert.ok(tree !== null && typeof tree === "object");
  assert.ok("unit" in tree && "sequence" in tree);
});

test("parses the decibel-watt, decibel-volt and decibel-microvolt symbols and short names", async () => {
  // Added to the artifact by the unitsdb v2.2.9 regeneration: the dBW, dBV
  // and dBuV symbols and their UnitsDB short names.
  for (const token of [
    "dBW",
    "dBV",
    "dBuV",
    "decibel_watt",
    "decibel_volt",
    "decibel_microvolt",
  ]) {
    const tree = await parse(token);
    assert.ok(tree instanceof Unit, token);
    assert.equal(tree.unitName, token, token);
  }
  // The longer symbols do not swallow a neighbouring unit name.
  assert.equal(await parseShape("dBmW"), null);
});

test("rejects a value bound to a unit", async () => {
  assert.equal(await parseShape("10m"), null);
  assert.equal(await parse("10m"), null);
});

test("rejects garbage", async () => {
  assert.equal(await parseShape("not a unit"), null);
});

test("model equality is structural", async () => {
  const a = new Unit("m", undefined, new Prefix("m"));
  const b = new Unit("m", undefined, new Prefix("m"));
  assert.ok(a.equals(b));
  assert.ok(!a.equals(new Unit("m")));
});

test("fenced and number equality", () => {
  assert.ok(new Number("1").equals(new Number("1")));
  assert.ok(new Fenced("(", new Number("2"), ")").equals(new Fenced("(", new Number("2"), ")")));
});

// The vendored artifact is a parsanol `edition 2` grammar compiled by
// parsanol 1.5.8: its raw trees still name the hyphen suffix arms, but no
// longer emit the unnamed fence and end_guard refs that 1.3.113 did
// (asciiunits-testsuite generation 3a5d423e). The model layer sees none of
// them (unitsml-ruby strips them in its normalize pass).
test("edition-2 structural names reach the raw tree, never the model", async () => {
  const has = (t: unknown, k: string): boolean =>
    JSON.stringify(t).includes(JSON.stringify(k) + ":");
  for (const [input, present, absent] of [
    ["m", [], ["end_guard"]],
    ["mW*cm^(-2)", [], ["lparen", "rparen"]],
    ["k-", ["hyphen"], []],
  ] as const) {
    const raw = await parseShape(input);
    assert.notEqual(raw, null, input);
    const model = await parse(input);
    assert.notEqual(model, null, input);
    for (const name of present) assert.ok(has(raw, name), `${input}: raw tree carries ${name}`);
    for (const name of absent) assert.ok(!has(raw, name), `${input}: raw tree omits ${name}`);
    for (const name of [...present, ...absent]) assert.ok(!has(model, name), `${input}: model drops ${name}`);
  }
  assert.ok((await parse("m")) instanceof Unit);
});

test("parses the IEC 62720 unit symbols and short names added by the unitsdb v2.2.12 artifact", async () => {
  // Added to the artifact by the unitsdb v2.2.12 regeneration: the 39 named
  // IEC 62720 units and their CDD symbols and short names.
  for (const token of [
    "mho",
    "clo",
    "dpt",
    "Ly",
    "octet",
    "quad",
    "cord",
    "us_liquid_barrel",
    "perm_0c",
    "metre_water",
    "momme_pearl",
  ]) {
    const tree = await parse(token);
    assert.ok(tree instanceof Unit, token);
    assert.equal(tree.unitName, token, token);
  }
  assert.equal(await parseShape("perm_9c"), null);
});

test("parses the restored time-unit angle-prime compatibility tokens", async () => {
  for (const token of ["prime_min", "'_min", "dprime_s", "\"_s"]) {
    const tree = await parse(token);
    assert.ok(tree instanceof Unit, token);
    assert.equal(tree.unitName, token, token);
  }
});

test("parses the NIST SP 811 unit symbols and short names added by the unitsdb v2.2.13 artifact", async () => {
  for (const token of [
    "faraday",
    "ksi",
    "rpm",
    "cubic_mile",
    "foot_poundal",
    "foot_to_the_fourth_power",
    "kip_per_square_inch",
    "ohm_centimeter",
    "ohm_circular_mil_per_foot",
    "perm_inch_0c",
    "perm_inch_23c",
    "us_survey_square_mile",
  ]) {
    const tree = await parse(token);
    assert.ok(tree instanceof Unit, token);
    assert.equal(tree.unitName, token, token);
  }
  assert.equal(await parseShape("not_a_unit"), null);
});
