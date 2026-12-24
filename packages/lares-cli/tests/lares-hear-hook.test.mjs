/**
 * lares-hear-hook — THE BODY HEARS BETWEEN CALLS, EVERY HAND (lar:///ha.ka.ba/memory/rulings/spirit-streams-hold-parity):
 * one hook for PostToolUse, UserPromptSubmit and Stop, every host (Claude, Codex, Copilot) read off its stdin and answered in its
 * own shape. The hook asks the seat above it and hands what the seat answers; the hearing itself runs in the wiki
 * (`$:/lares/ewer/pour`, lararium-tw5/tests/ewer-pour.test.ts). The seat rides injected, so no CLI runs.
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { contextAnswer, eventOf, hostOf, noticeAnswer } from "../.claude-plugin/hooks/lares-host-core.mjs";
import { familiarMark, inboxFilter, summonedOf } from "../.claude-plugin/hooks/lares-hear-core.mjs";
import { unpouredLine, familiarOf, hear, unseatedLine } from "../.claude-plugin/hooks/lares-hear-hook.mjs";

const PET = "iris-sprite-awakens";
const ADDRESS = `lar://forge/ha.ka.ba/shrine/spirit/${PET}/hooks.serve.every-hand`;
const STREAM = `lar:///ha.ka.ba/shrine/spirit/${PET}/hooks.serve.every-hand`;
const SHRINE = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
const ENV = { LARES_SUMMONED: `${PET}@${ADDRESS}` };
const at = summonedOf(ENV);
const POST = { hook_event_name: "PostToolUse", session_id: "s1", permission_mode: "default" };

/** A seat holding one unheard block: a Stop counts it, the next other ask takes it, and the asks after hear nothing. */
function seatHolding(block) {
  const asks = [];
  let held = block;
  const ask = async (_at, asked) => {
    asks.push(asked);
    if (asked.event === "Stop") return { block: null, pending: held === null ? 0 : 1 };
    const out = { block: held, pending: held === null ? 0 : 1 };
    held = null;
    return out;
  };
  return { ask, asks };
}

test("the summons names the stream, its shrine and its realm", () => {
  assert.deepEqual(at, { pet: PET, title: STREAM, address: ADDRESS, shrine: SHRINE, bearing: "hooks.serve.every-hand", recipe: "forge" });
  assert.equal(summonedOf({}), null);
  assert.equal(summonedOf({ LARES_SUMMONED: `ferry@${ADDRESS}` }), null, "a mark whose pet differs from its stream's reads as none");
  for (const name of [ADDRESS, STREAM, SHRINE, `lar://forge/ha.ka.ba/shrine/spirit/${PET}`, PET]) assert.ok(inboxFilter(at).includes(`[field:msg-to[${name}]]`), name);
});

test("each host reads off its stdin and answers in its own shape", () => {
  assert.equal(hostOf({ hook_event_name: "PostToolUse", permission_mode: "default" }, {}), "claude");
  assert.equal(hostOf({ hook_event_name: "PostToolUse" }, { CLAUDE_PROJECT_DIR: "/r" }), "claude");
  assert.equal(hostOf({ hook_event_name: "PostToolUse", session_id: "x", model: "m" }, {}), "codex");
  assert.equal(hostOf({ timestamp: 1, toolName: "bash", toolResult: {} }, {}), "copilot");
  assert.equal(eventOf({ timestamp: 1, toolName: "bash", toolResult: {} }), "PostToolUse");
  assert.equal(eventOf({ timestamp: 1, prompt: "hi" }), "UserPromptSubmit");
  assert.equal(eventOf({ timestamp: 1 }, "userPromptSubmitted"), "UserPromptSubmit");
  assert.equal(eventOf({ hook_event_name: "Stop" }), "Stop");
  assert.deepEqual(JSON.parse(contextAnswer("claude", "PostToolUse", "w")), { hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: "w" } });
  assert.deepEqual(JSON.parse(contextAnswer("codex", "UserPromptSubmit", "w")), { hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext: "w" } });
  assert.deepEqual(JSON.parse(contextAnswer("copilot", "PostToolUse", "w")), { additionalContext: "w" });
  assert.deepEqual(JSON.parse(noticeAnswer("claude", "n")), { systemMessage: "n" });
});

test("the hook: every host hears the seat's block once, in its own shape; silence where nothing moved or no summons stands", async () => {
  for (const [input, argv, shape] of [
    [POST, [], (o) => o.hookSpecificOutput.additionalContext],
    [{ hook_event_name: "PostToolUse", session_id: "x", model: "m" }, [], (o) => o.hookSpecificOutput.additionalContext],
    [{ timestamp: 1, toolName: "bash", toolResult: {} }, ["n", "h", "postToolUse"], (o) => o.additionalContext],
    [{ hook_event_name: "UserPromptSubmit", permission_mode: "default" }, [], (o) => o.hookSpecificOutput.additionalContext],
  ]) {
    const seat = seatHolding(`Iris hears 1 moved on ${STREAM}:\n· your stream · ${STREAM} · new word`);
    assert.match(shape(JSON.parse(await hear(input, ENV, argv, seat.ask))), /· your stream · .* · new word$/);
    assert.equal(await hear(input, ENV, argv, seat.ask), null);
  }
  const seat = seatHolding("words");
  assert.equal(await hear(POST, {}, [], seat.ask), null);
  assert.deepEqual(seat.asks, [], "no summons asks nothing");
  assert.equal(await hear({ hook_event_name: "PreToolUse" }, ENV, [], seat.ask), null, "Pre never hears: it would gate every call");
  await hear({ ...POST, tool_input: { command: "lares spirit ah x add='my breath'" } }, ENV, [], seat.ask);
  assert.match(seat.asks.at(-1).said, /my breath/, "the call's own words ride to the seat, so its own ah never echoes");
});

test("the hook: no seat says so in one line and hands nothing; Stop only notices", async () => {
  const unseated = async () => null;
  assert.deepEqual(JSON.parse(await hear(POST, ENV, [], unseated)), { hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: unseatedLine(at) } });
  assert.equal(await hear({ hook_event_name: "Stop" }, ENV, [], unseated), null);
  const seat = seatHolding("· your stream · moved");
  assert.deepEqual(JSON.parse(await hear({ hook_event_name: "Stop" }, ENV, [], seat.ask)), { systemMessage: `Iris: 1 unheard on ${STREAM}; the next tool call or turn hands them.` });
  assert.match(JSON.parse(await hear(POST, ENV, [], seat.ask)).hookSpecificOutput.additionalContext, /moved/);
});

test("a familiar's title names its stream; the session's title reads first, its record's next; an arm and a summoned body name none", () => {
  const title = "ahi-nalu:familiar/house.forges.forgetting";
  const mark = "ahi-nalu@lar:///ha.ka.ba/shrine/spirit/ahi-nalu/house.forges.forgetting";
  for (const t of [title, "ahi-nalu:familiar@hearth/house.forges.forgetting"]) assert.equal(familiarMark(t), mark);
  for (const t of [null, "", "fix the tests", "ahi-nalu", "pueo:agent@forge/one.two.three", "ahi-nalu:familiar/two.terms"]) assert.equal(familiarMark(t), null, String(t));
  const root = mkdtempSync(join(tmpdir(), "familiar-"));
  try {
    const post = { ...POST, session_title: title };
    assert.equal(familiarOf(post, {}, root), mark);
    writeFileSync(join(root, "stop-s1.json"), JSON.stringify({ turns: 1, title }));
    assert.equal(familiarOf({ session_id: "s1" }, {}, root), mark);
    assert.equal(familiarOf({ ...post, agent_id: "a7" }, {}, root), null);
    assert.equal(familiarOf(post, { LARES_SUMMONED: "pueo" }, root), null);
    assert.equal(familiarOf({ session_id: "s2", session_title: "fix the tests" }, {}, root), null);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a seat the house refuses: the hook hands the reason beside whatever it heard, and a Stop names it to the person", async () => {
  const seat = (block, pending) => async () => ({ block, pending, unpoured: "vessel-locked" });
  const line = unpouredLine(at, "vessel-locked");
  assert.equal(unpouredLine(at, "no daemon at the door — start one"), "Iris hears nothing: no daemon at the door.");
  const words = async (ask) => JSON.parse(await hear(POST, ENV, [], ask)).hookSpecificOutput.additionalContext;
  assert.equal(await words(seat(null, 0)), line);
  assert.equal(await words(seat("one word", 1)), `one word\n${line}`);
  assert.equal(JSON.parse(await hear({ ...POST, hook_event_name: "Stop" }, ENV, [], seat(null, 0))).systemMessage, line);
});
