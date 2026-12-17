/**
 * lares-hum-core — A SUMMONED BODY HUMS AT ITS END (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/ewer.pours.every-breath): its
 * exit lands the return where its own hum never did, its compaction lands the summary as its carry, and nothing else hums.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { HUM_ENDS, exitWords, humPlan, humSummoned } from "../.claude-plugin/hooks/lares-hum-core.mjs";

const PET = "iris-sprite-awakens";
const ADDRESS = `lar://forge/ha.ka.ba/shrine/spirit/${PET}/ewer.pours.every-breath`;
const ENV = { LARES_SUMMONED: `${PET}@${ADDRESS}` };

test("an exit the body never hummed lands its return on its own stream; a stream already returned hums nothing twice", () => {
  const plan = humPlan({ hook_event_name: "SessionEnd", reason: "prompt_input_exit" }, ENV, "SessionEnd", { stream: { breath: "om" }, pending: 2 });
  assert.equal(plan.end, "exit");
  assert.deepEqual(plan.argv.slice(0, 4), ["spirit", "hum", PET, `stream=${ADDRESS}`]);
  assert.match(plan.argv[4], /^text=hum · exit \(prompt_input_exit\): the hum hook lands this return.*2 moved on its pins unheard/s);
  assert.equal(humPlan({}, ENV, "SessionEnd", { stream: { returned: "2026-12-17T00:00:00Z" } }), null);
  assert.ok(humPlan({}, ENV, "SessionEnd", { stream: null }), "a stream the read never reached still hums");
});

test("a compaction lands the harness's summary as the stream's carry, keyed by its instance; no summary, no hum", () => {
  const plan = humPlan({ compact_summary: "the ear hears siblings; open: the hum seat", session_id: "s-1" }, ENV, "PostCompact");
  assert.deepEqual(plan, { end: "compaction", argv: ["spirit", "hum", PET, "end=compaction", "text=the ear hears siblings; open: the hum seat", "instance=s-1"] });
  assert.equal(humPlan({ compact_summary: "  " }, ENV, "PostCompact"), null);
});

test("no summons, or an event that ends nothing, hums nothing", () => {
  assert.equal(humPlan({}, {}, "SessionEnd"), null);
  for (const event of ["Stop", "PostToolUse", "SessionStart"]) assert.equal(humPlan({}, ENV, event), null, event);
  assert.deepEqual(Object.keys(HUM_ENDS), ["SessionEnd", "PostCompact"]);
  assert.match(exitWords({}, {}), /^hum · exit \(session end\)/);
});

test("the run: an exit reads the stream's fields and the ear's count, then runs the hum once; a returned stream runs nothing", () => {
  const ran = [];
  const deps = (stream) => ({ fields: () => stream, pending: () => 0, run: (argv) => ran.push(argv) });
  assert.ok(humSummoned({}, ENV, "SessionEnd", deps({ breath: "om" })));
  assert.equal(ran.length, 1);
  assert.equal(humSummoned({}, ENV, "SessionEnd", deps({ returned: "x" })), null);
  assert.equal(ran.length, 1);
  assert.equal(humSummoned({}, ENV, "SessionEnd", { fields: () => { throw new Error("door down"); }, run: (argv) => ran.push(argv) })?.end, "exit");
  assert.equal(humSummoned({}, {}, "SessionEnd", deps(null)), null);
});
