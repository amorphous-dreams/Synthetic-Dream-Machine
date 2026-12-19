// The host's hand for a bare hum: the arms' heads read by git on the host and ride to the vessel as data.
import assert from "node:assert/strict";
import { test } from "node:test";
import { handHeads, humLineOf } from "./hum-heads.mjs";
import { headsOfWord } from "../packages/lares-cli/src/landed-read.ts";

const A = "a".repeat(40), B = "b".repeat(40);

test("RED the hand reads the pet's arm heads on the host and hands them to the hum as heads=", async () => {
  const asked = [], hums = [];
  const out = await handHeads("ferry", ["aperture=beat", `heads=${"c".repeat(40)}`], {
    heads: async (pet) => { asked.push(pet); return [A, B]; },
    hum: async (argv) => { hums.push(argv); return 0; },
    say: () => {},
  });
  assert.deepEqual(asked, ["ferry"]);
  assert.deepEqual(hums, [["spirit", "hum", "ferry", `heads=${A},${B}`, "aperture=beat"]], "git's heads win over a passed heads=");
  assert.equal(out.exit, 0);
});

test("RED an arm-less lane names no heads=, so the hum reads the lane-head fact's own; the hum's exit answers", async () => {
  const hums = [];
  const out = await handHeads("oar", [], { heads: async () => [], hum: async (a) => { hums.push(a); return 4; }, say: () => {} });
  assert.deepEqual(hums, [["spirit", "hum", "oar"]]);
  assert.equal(out.exit, 4);
  assert.deepEqual(humLineOf("x", [A], ["span=pulse"]), ["spirit", "hum", "x", `heads=${A}`, "span=pulse"]);
});

test("the heads= word reads shas alone, each once", () => {
  assert.deepEqual(headsOfWord(`${A}, ${B} ${A}`), [A, B]);
  assert.equal(headsOfWord("main"), null);
  assert.deepEqual(headsOfWord(""), []);
});
