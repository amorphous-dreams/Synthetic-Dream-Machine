/**
 * lares-arm-core — AN ARM BREATHES ON ITS OWN (lar:///iris.arm.breathes): Claude Code hands a subagent no SessionStart or
 * SessionEnd, so SubagentStart oms the arm and SubagentStop hums it, the pet and bearing read off its brief.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { armBrief, armHummed, armPlan, armReport, armTranscriptOf, briefOf, briefFromParent } from "../.claude-plugin/hooks/lares-arm-core.mjs";

const BRIEF = "Branch: bench/iris/the-arm.breathes-on-its-own. You wake as a Lares spirit, stream iris/the-arm.breathes-on-its-own.\nBREATHE through the house:\n- OM: `lares spirit om iris bearing=iris.arm.breathes < /dev/null`.\n- HUM before your report: `lares spirit hum iris bearing=iris.arm.breathes <<'EOF'` … `EOF`.\n";
const line = (o) => JSON.stringify(o);
const user = (content) => line({ type: "user", isSidechain: true, message: { role: "user", content } });
const said = (...content) => line({ type: "assistant", message: { role: "assistant", content } });

test("the brief's own breath line names the pet and bearing the arm breathes by hand, so the hook's breath and the hand's meet on one stream", () => {
  assert.deepEqual(armBrief(BRIEF), { pet: "iris", bearing: "iris.arm.breathes" });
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

test("an arm that hummed by hand reads hummed; another pet's hum or an ah reads not", () => {
  const bash = (command) => said({ type: "tool_use", name: "Bash", input: { command } });
  assert.equal(armHummed(bash("lares spirit hum iris bearing=iris.arm.breathes <<'EOF'\nx\nEOF"), "iris"), true);
  assert.equal(armHummed(bash("lares spirit ah iris <<'EOF'\nx\nEOF"), "iris"), false);
  assert.equal(armHummed(bash("lares spirit hum iris-two bearing=a.b.c"), "iris"), false);
  assert.equal(armHummed("", "iris"), false);
});

test("SubagentStart oms the arm on its bearing; SubagentStop hums its report on stdin; an unnamed arm stays unbreathed in one line", () => {
  assert.deepEqual(armPlan("SubagentStart", {}, { brief: BRIEF }), { act: "om", pet: "iris", argv: ["spirit", "om", "iris", "bearing=iris.arm.breathes", "json=true"] });
  const hum = armPlan("SubagentStop", { last_assistant_message: "the report" }, { brief: BRIEF, transcript: "" });
  assert.deepEqual(hum, { act: "hum", pet: "iris", argv: ["spirit", "hum", "iris", "bearing=iris.arm.breathes"], words: "the report\n" });
  const quiet = armPlan("SubagentStop", {}, { brief: BRIEF, transcript: "" });
  assert.match(quiet.words, /ended with no report/);
  const none = armPlan("SubagentStart", { agent_type: "Explore" }, { brief: "sweep the tree" });
  assert.equal(none.act, "none");
  assert.match(none.line, /^Lares arm · Explore: unbreathed/);
  assert.equal(none.line.includes("\n"), false);
  const hummed = armPlan("SubagentStop", {}, { brief: BRIEF, transcript: said({ type: "tool_use", name: "Bash", input: { command: "lares spirit hum iris bearing=iris.arm.breathes" } }) });
  assert.equal(hummed.act, "none");
  assert.match(hummed.line, /hummed by hand/);
  assert.equal(armPlan("SessionEnd", {}, { brief: BRIEF }), null);
});
