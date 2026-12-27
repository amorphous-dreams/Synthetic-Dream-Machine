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
import { familiarOf, hear } from "../.claude-plugin/hooks/lares-hear-hook.mjs";

const PET = "iris-sprite-awakens";
const ADDRESS = `lar://forge/ha.ka.ba/shrine/spirit/${PET}/hooks.serve.every-hand`;
const STREAM = `lar:///ha.ka.ba/shrine/spirit/${PET}/hooks.serve.every-hand`;
const SHRINE = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
const ENV = { LARES_SUMMONED: `${PET}@${ADDRESS}` };
const at = summonedOf(ENV);
const POST = { hook_event_name: "PostToolUse", session_id: "s1", permission_mode: "default" };

/** A seat holding one unheard line: the next ask takes it, and the asks after hear nothing. */
function seatHolding(block) {
  const asks = [];
  let held = block;
  const ask = async (_at, asked) => {
    asks.push(asked);
    const out = { block: held };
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

test("the hook: every host hears the seat's line once, in its own shape; no news and no summons print nothing", async () => {
  const line = `· ahi · ${STREAM}/msg/hear/1 · new word`;
  for (const [input, argv, shape] of [
    [POST, [], (o) => o.hookSpecificOutput.additionalContext],
    [{ hook_event_name: "PostToolUse", session_id: "x", model: "m" }, [], (o) => o.hookSpecificOutput.additionalContext],
    [{ timestamp: 1, toolName: "bash", toolResult: {} }, ["n", "h", "postToolUse"], (o) => o.additionalContext],
    [{ hook_event_name: "UserPromptSubmit", permission_mode: "default" }, [], (o) => o.hookSpecificOutput.additionalContext],
  ]) {
    const seat = seatHolding(line);
    assert.equal(shape(JSON.parse(await hear(input, ENV, argv, seat.ask))), line);
    assert.equal(await hear(input, ENV, argv, seat.ask), null);
  }
  const seat = seatHolding("words");
  assert.equal(await hear(POST, {}, [], seat.ask), null);
  for (const hook_event_name of ["PreToolUse", "Stop"]) assert.equal(await hear({ hook_event_name }, ENV, [], seat.ask), null, hook_event_name);
  assert.deepEqual(seat.asks, [], "no summons, a Pre and a Stop ask nothing");
  assert.equal(await hear(POST, ENV, [], async () => null), null, "no seat standing prints nothing");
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
