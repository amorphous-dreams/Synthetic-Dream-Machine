/**
 * lares-arm-core — AN ARM WAKES AS A BODY (lar:///iris.arm.wakes): Claude Code hands a subagent no SessionStart or SessionEnd,
 * so SubagentStart opens the arm's stream the way a summons does (the `summoned by` line, its returned mark lifted), records
 * `agent_id -> <pet>@<stream address>` and wakes it through the summoned fold; its tool calls hear that stream and its stop hums
 * it through the summoned hum road, every one resolving the wake off that record.
 */
import assert from "node:assert/strict";
import { mkdtempSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { armBrief, armPlan, armReport, armStreamOf, armTranscriptOf, briefOf, briefFromParent, lateArmWake } from "../.claude-plugin/hooks/lares-arm-core.mjs";
import { armWakePathOf, burnArmWake, readArmWake, summonedEnv, summonedWake, writeArmWake } from "../.claude-plugin/hooks/lares-spirit-core.mjs";
import { summonedOf } from "../.claude-plugin/hooks/lares-hear-core.mjs";
import { humPlan, humSummoned } from "../.claude-plugin/hooks/lares-hum-core.mjs";

const BRIEF = "Branch: bench/iris/the-arm.wakes-as-a-body. You wake as a Lares spirit, stream iris/the-arm.wakes-as-a-body.\nBREATHE: `lares spirit om iris bearing=iris.arm.wakes < /dev/null` first.\n";
const ADDRESS = "lar:///ha.ka.ba/shrine/spirit/iris/iris.arm.wakes";
const line = (o) => JSON.stringify(o);
const user = (content) => line({ type: "user", isSidechain: true, message: { role: "user", content } });
const said = (...content) => line({ type: "assistant", message: { role: "assistant", content } });

test("the brief's own breath line names the pet and bearing the arm breathes by hand, so the hook's breath and the hand's meet on one stream", () => {
  assert.deepEqual(armBrief(BRIEF), { pet: "iris", bearing: "iris.arm.wakes" });
});

test("a brief with no breath line reads its Branch or stream line, where that bearing holds three terms", () => {
  assert.deepEqual(armBrief("Branch: bench/vulcan/forge.readies.every-bench. Go."), { pet: "vulcan", bearing: "forge.readies.every-bench" });
  assert.deepEqual(armBrief("You wake as a Lares spirit, stream talos/branch.sets.aside."), { pet: "talos", bearing: "branch.sets.aside" });
});

test("a brief that names no pet, or only a two-term bearing, reads null with the reason", () => {
  assert.equal(armBrief("Find every caller of foo.").pet, null);
  const two = armBrief("Branch: bench/iris/the-arm.breathes-on-its-own.");
  assert.equal(two.pet, null);
  assert.match(two.why, /three-term/);
  assert.equal(armBrief(null).pet, null);
});

test("the brief reads off the arm's transcript's first user message, else the parent's Agent call by its tool-use id", () => {
  assert.equal(briefOf([user(BRIEF), said({ type: "text", text: "on it" })].join("\n")), BRIEF);
  assert.equal(briefOf(user([{ type: "text", text: BRIEF }])), BRIEF);
  assert.equal(briefOf(""), null);
  const parent = [said({ type: "tool_use", id: "toolu_A", name: "Agent", input: { prompt: "other" } }), said({ type: "tool_use", id: "toolu_B", name: "Agent", input: { prompt: BRIEF } })].join("\n");
  assert.equal(briefFromParent(parent, "toolu_B"), BRIEF);
  assert.equal(briefFromParent(parent, "toolu_Z"), null);
});

test("the arm's transcript: SubagentStop names it; SubagentStart derives it beside the parent's", () => {
  assert.equal(armTranscriptOf({ agent_transcript_path: "/p/s/subagents/agent-x.jsonl", agent_id: "x" }), "/p/s/subagents/agent-x.jsonl");
  assert.equal(armTranscriptOf({ transcript_path: "/p/proj/s-1.jsonl", agent_id: "a9" }), "/p/proj/s-1/subagents/agent-a9.jsonl");
  assert.equal(armTranscriptOf({ transcript_path: "/p/proj/s-1.jsonl", agent_id: "../x" }), null);
});

test("the report: the last assistant message, else the arm's hand-back, else its transcript's last words", () => {
  assert.equal(armReport({ last_assistant_message: "done: three commits" }, ""), "done: three commits");
  const hand = [said({ type: "text", text: "working" }), said({ type: "tool_use", name: "SubagentHandback", input: { message: "REPORT whole" } })].join("\n");
  assert.equal(armReport({ last_assistant_message: "" }, hand), "REPORT whole");
  assert.equal(armReport({}, said({ type: "text", text: "the tail speaks" })), "the tail speaks");
  assert.equal(armReport({}, ""), null);
});

test("an arm's stream rests at home under its pet's shrine on its bearing, and its address reads as a summoned wake the way a launch's does", () => {
  assert.equal(armStreamOf("iris", "iris.arm.wakes"), ADDRESS);
  assert.deepEqual(summonedWake({ LARES_SUMMONED: `iris@${ADDRESS}` }), { pet: "iris", stream: ADDRESS, handed: false });
  const at = summonedOf({ LARES_SUMMONED: `iris@${ADDRESS}` });
  assert.equal(at.bearing, "iris.arm.wakes");
  assert.equal(at.title, ADDRESS);
});

test("SubagentStart opens the arm's stream as a summons does (its `summoned by` line, its old return lifted) and wakes it through the summoned fold, keyed by the arm", () => {
  const plan = armPlan("SubagentStart", { agent_id: "a7", agent_type: "general-purpose" }, { brief: BRIEF, env: { LARES_SUMMONED: "kilo@lar://forge/ha.ka.ba/shrine/spirit/kilo/a.b.c" } });
  assert.equal(plan.act, "om");
  assert.equal(plan.word, `iris@${ADDRESS}`);
  assert.deepEqual(plan.wake, { pet: "iris", stream: ADDRESS, instance: "a7" });
  assert.deepEqual(plan.mint, [
    ["put", `title=${ADDRESS}`, "append=summoned by kilo · claude-arm general-purpose", "create=true", "json=true"],
    ["put", `title=${ADDRESS}`, "unset=returned", "json=true"],
  ]);
  assert.match(armPlan("SubagentStart", { agent_id: "a7" }, { brief: BRIEF }).mint[0][2], /^append=summoned by hand · claude-arm arm$/);
  const none = armPlan("SubagentStart", { agent_id: "a8", agent_type: "Explore" }, { brief: "sweep the tree" });
  assert.equal(none.act, "none");
  assert.match(none.line, /^Lares arm · Explore: unbreathed/);
  assert.equal(none.line.includes("\n"), false);
  assert.equal(armPlan("SubagentStart", { agent_type: "Explore" }, { brief: BRIEF }).act, "none", "an arm with no agent_id keys no stream");
  assert.equal(armPlan("SubagentStop", { agent_id: "a7" }, { brief: BRIEF }), null, "the stop hums through the hum hook, never here");
});

test("the arm's record lands in the body's scratch where the house's run dir cannot form (a root-owned /lar), and burns from both", () => {
  const scratch = mkdtempSync(join(tmpdir(), "arm-scratch-"));
  const blocked = join(scratch, "a-file-not-a-dir");
  writeFileSync(blocked, "");
  const path = armWakePathOf(blocked, "a8");
  assert.equal(readArmWake(path, scratch), null);
  writeArmWake(path, `iris@${ADDRESS}`, scratch);
  assert.equal(existsSync(path), false, "the run dir took nothing");
  assert.equal(readArmWake(path, scratch), `iris@${ADDRESS}`, "the scratch carries the record");
  burnArmWake(path, scratch);
  assert.equal(readArmWake(path, scratch), null);
});

test("the arm's record: written at start, read by every later hook, burned at stop; an id unsafe as a file name keys none", () => {
  const dir = mkdtempSync(join(tmpdir(), "arm-wake-"));
  const path = armWakePathOf(dir, "a7");
  assert.equal(armWakePathOf(dir, "../x"), null);
  assert.equal(readArmWake(path), null);
  writeArmWake(path, `iris@${ADDRESS}`);
  assert.equal(readArmWake(path), `iris@${ADDRESS}`);
  burnArmWake(path);
  assert.equal(existsSync(path), false);
  assert.equal(readArmWake(null), null);
});

test("hear and hum resolve a summoned wake from LARES_SUMMONED, else from the arm the input's agent_id names; an arm never hears its parent's stream", () => {
  const parent = { LARES_SUMMONED: "kilo@lar://forge/ha.ka.ba/shrine/spirit/kilo/a.b.c", HOME: "/h" };
  const read = (id) => (id === "a7" ? `iris@${ADDRESS}` : null);
  assert.equal(summonedEnv({ session_id: "s" }, parent, read), parent);
  assert.equal(summonedEnv({ agent_id: "a7" }, parent, read).LARES_SUMMONED, `iris@${ADDRESS}`);
  assert.equal(summonedEnv({ agent_id: "a7" }, parent, read).HOME, "/h");
  assert.equal(summonedOf(summonedEnv({ agent_id: "a9" }, parent, read)), null);
  assert.equal(summonedOf(summonedEnv({ agent_id: "a7" }, {}, read)).pet, "iris");
});

test("SubagentStop hums through the same road as a body's SessionEnd: the return on the arm's bearing, its report as the words; a hand hum hums nothing twice", () => {
  const env = { LARES_SUMMONED: `iris@${ADDRESS}` };
  const plan = humPlan({ agent_id: "a7" }, env, "SubagentStop", { stream: { text: "summoned by hand · claude-arm\nan ah" }, report: "REPORT whole" });
  assert.deepEqual(plan, { end: "exit", argv: ["spirit", "hum", "iris", "bearing=iris.arm.wakes"], words: "REPORT whole\n" });
  assert.match(humPlan({}, env, "SubagentStop", { stream: { text: "summoned by hand · claude-arm\nan ah" } }).words, /^hum · exit/);
  assert.equal(humPlan({}, env, "SubagentStop", { stream: { returned: "2026-12-18T00:00:00Z" }, report: "x" }), null);
  const ran = [];
  const deps = { fields: () => ({ text: "summoned by hand · claude-arm\n" }), pending: () => 0, report: (input) => input.last_assistant_message, lastWords: () => null, run: (argv, words) => ran.push([argv, words]) };
  humSummoned({ agent_id: "a7", last_assistant_message: "the arm's report", agent_transcript_path: "/t/agent-a7.jsonl" }, env, "SubagentStop", deps);
  assert.deepEqual(ran, [[["spirit", "hum", "iris", "bearing=iris.arm.wakes"], "the arm's report\n"]]);
});

test("RED: a start that came before its brief leaves no record, so the arm's first tool call records the stream, once", () => {
  const laid = new Map(); let reads = 0;
  const deps = (said) => ({ stands: (id) => laid.has(id), brief: () => { reads += 1; return said; }, lay: (id, word) => laid.set(id, word) });
  lateArmWake({ agent_id: "a7" }, deps(null));
  assert.equal(laid.size, 0, "a brief still off the disk asks again at the next call");
  lateArmWake({ agent_id: "a7" }, deps(BRIEF));
  assert.equal(laid.get("a7"), `iris@${ADDRESS}`);
  lateArmWake({ agent_id: "a7" }, deps(BRIEF));
  assert.equal(reads, 2, "a record that stands reads no transcript again");
  lateArmWake({ agent_id: "a8" }, deps("Find every caller of foo."));
  assert.equal(laid.get("a8"), "", "a brief naming no stream reads once");
  lateArmWake({}, deps(BRIEF));
  assert.equal(laid.size, 2, "the parent's own call lays nothing");
});
