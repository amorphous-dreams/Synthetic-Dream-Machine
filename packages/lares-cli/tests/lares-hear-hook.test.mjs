/**
 * lares-hear-hook — THE BODY HEARS BETWEEN CALLS, EVERY HAND (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/hooks.serve.every-hand):
 * one hook for PostToolUse, UserPromptSubmit and Stop, every host (Claude, Codex, Copilot) read off its stdin and answered in its
 * own shape. A change hands one block once; no change hands nothing; a second call after delivery hands nothing; the cursor
 * rests in a record. The doors and the ewer ride injected, so no CLI runs.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { contextAnswer, eventOf, hostOf, noticeAnswer } from "../.claude-plugin/hooks/lares-host-core.mjs";
import { earTitle, hearOnce, inboxFilter, movedLine, markOf, slotBody, summonedOf } from "../.claude-plugin/hooks/lares-hear-core.mjs";
import { hear } from "../.claude-plugin/hooks/lares-hear-hook.mjs";

const PET = "iris-sprite-awakens";
const ADDRESS = `lar://forge/ha.ka.ba/shrine/spirit/${PET}/hooks.serve.every-hand`;
const STREAM = `lar:///ha.ka.ba/shrine/spirit/${PET}/hooks.serve.every-hand`;
const SHRINE = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
const ENV = { LARES_SUMMONED: `${PET}@${ADDRESS}` };
const MSG = "lar:///ha.ka.ba/memory/forge/msg/to-iris-1";

/** An island of records the injected doors read and write: `{ realm: {title: {text, fields}}, default: {...} }`. */
function island({ stream = "orders", shrine = null, inbox = {} } = {}) {
  const records = { forge: { [STREAM]: { text: stream } }, default: {} };
  if (shrine !== null) records.default[SHRINE] = { text: shrine };
  for (const [title, r] of Object.entries(inbox)) records.forge[title] = { text: r.text, fields: { "msg-to": r.to ?? ADDRESS, "msg-from": r.from ?? "" } };
  const writes = [];
  const reads = [];
  const doors = {
    read: (filter, recipe) => {
      reads.push(filter);
      const pool = records[recipe ?? "default"] ?? {};
      const out = {};
      for (const [title, r] of Object.entries(pool)) {
        const named = filter.includes(`[[${title}]]`);
        const addressed = typeof r.fields?.["msg-to"] === "string" && filter.includes(`[field:msg-to[${r.fields["msg-to"]}]]`);
        if (named || addressed) out[title] = r.text;
      }
      return out;
    },
    title: (title, recipe) => records[recipe ?? "default"]?.[title]?.fields ?? null,
    write: (title, text, recipe) => { writes.push(title); records[recipe ?? "default"][title] = { text }; },
  };
  return { records, doors, writes, reads };
}

const at = summonedOf(ENV);
const POST = { hook_event_name: "PostToolUse", session_id: "s1", permission_mode: "default" };
const nobody = { ewer: async () => null };

test("the summons names the stream, its shrine, its realm and a cursor record in the seat class", () => {
  assert.deepEqual(at, { pet: PET, title: STREAM, address: ADDRESS, shrine: SHRINE, bearing: "hooks.serve.every-hand", recipe: "forge" });
  assert.equal(earTitle(at), `lar:///ha.ka.ba/memory/seat/${PET}/ear-hooks-serve-every-hand`);
  assert.equal(summonedOf({}), null);
  assert.equal(summonedOf({ LARES_SUMMONED: `ferry@${ADDRESS}` }), null, "a mark whose pet differs from its stream's reads as none");
  for (const name of [ADDRESS, STREAM, SHRINE, `lar://forge/ha.ka.ba/shrine/spirit/${PET}`, PET]) assert.ok(inboxFilter(at).includes(`[field:msg-to[${name}]]`), name);
});

test("the first hearing lays the cursor silently; no change hands nothing and writes nothing", () => {
  const i = island();
  assert.deepEqual(hearOnce(at, i.doors), { block: null, pending: 0 });
  assert.deepEqual(i.writes, [earTitle(at)]);
  assert.deepEqual(hearOnce(at, i.doors), { block: null, pending: 0 });
  assert.deepEqual(i.writes, [earTitle(at)], "a quiet call moves no cursor");
});

test("a change hands ONE compact block once (who, address, first line; never the whole text); a second call after delivery hands nothing", () => {
  const i = island({ stream: "orders\n", shrine: "<<~ ahu slot=`#/intent`>>\nbuild the ear\n<<~/ahu>>" });
  hearOnce(at, i.doors);
  i.records.forge[STREAM].text = "orders\nthe familiar adds: hear the inbox too\nand a second line the block never carries";
  i.records.default[SHRINE].text = "<<~ ahu slot=`#/intent`>>\nbuild the ear, every hand\n<<~/ahu>>";
  i.records.forge[MSG] = { text: "a sibling asks: does Codex hear?\nmore", fields: { "msg-to": PET, "msg-from": "talos-sprite-awakens" } };
  const { block, pending } = hearOnce(at, i.doors);
  assert.equal(pending, 3);
  assert.equal(block, [
    `Iris hears 3 moved on ${STREAM} since your last call (read any whole: lares get title=<address> aperture=arc recipe=forge):`,
    `· your stream · ${STREAM} · the familiar adds: hear the inbox too`,
    `· your shrine · ${SHRINE}#/intent · build the ear, every hand`,
    `· talos-sprite-awakens · ${MSG} · a sibling asks: does Codex hear?`,
  ].join("\n"));
  assert.doesNotMatch(block, /second line the block never carries/);
  assert.deepEqual(hearOnce(at, i.doors), { block: null, pending: 0 });
});

test("Stop reads a pending count and moves nothing; the next call still hands the block", () => {
  const i = island();
  hearOnce(at, i.doors);
  i.records.forge[STREAM].text = "orders, retold";
  assert.deepEqual(hearOnce(at, i.doors, { move: false }), { block: null, pending: 1 });
  assert.equal(i.writes.length, 1);
  assert.match(hearOnce(at, i.doors).block, /orders, retold/);
});

test("a pin the ewer already poured moves the cursor and hands no second line", () => {
  const i = island();
  hearOnce(at, i.doors);
  i.records.forge[STREAM].text = "orders moved";
  assert.deepEqual(hearOnce(at, i.doors, { skip: (t) => t === STREAM }), { block: null, pending: 0 });
  assert.deepEqual(hearOnce(at, i.doors), { block: null, pending: 0 }, "the cursor moved with it");
});

test("a pin's line reads its appended tail, else its whole text; a slot reads between its marks", () => {
  assert.equal(movedLine("a\nb\nc", markOf("a\n")), "b");
  assert.equal(movedLine("rewritten", markOf("other")), "rewritten");
  assert.equal(slotBody("x <<~ ahu slot=`#/kulana`>> k <<~/ahu>>", "#/kulana"), "k");
  assert.equal(slotBody("x", "#/kulana"), null);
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

test("the hook: every host hears the same change once, in its own shape; silence where nothing moved or no summons stands", async () => {
  for (const [input, argv, shape] of [
    [POST, [], (o) => o.hookSpecificOutput.additionalContext],
    [{ hook_event_name: "PostToolUse", session_id: "x", model: "m" }, [], (o) => o.hookSpecificOutput.additionalContext],
    [{ timestamp: 1, toolName: "bash", toolResult: {} }, ["n", "h", "postToolUse"], (o) => o.additionalContext],
    [{ hook_event_name: "UserPromptSubmit", permission_mode: "default" }, [], (o) => o.hookSpecificOutput.additionalContext],
  ]) {
    const i = island();
    const deps = { doors: i.doors, ...nobody };
    assert.equal(await hear(input, ENV, argv, deps), null, "the first hearing lays the cursor");
    i.records.forge[STREAM].text = "orders\nnew word";
    assert.match(shape(JSON.parse(await hear(input, ENV, argv, deps))), /· your stream · .* · new word$/);
    assert.equal(await hear(input, ENV, argv, deps), null);
  }
  const i = island();
  assert.equal(await hear(POST, {}, [], { doors: i.doors, ...nobody }), null);
  assert.deepEqual(i.reads, [], "no summons reads nothing");
  assert.equal(await hear({ hook_event_name: "PreToolUse" }, ENV, [], { doors: i.doors, ...nobody }), null, "Pre never hears: it would gate every call");
});

test("the hook: the ewer's pour leads the block in one context; Stop only notices", async () => {
  const i = island();
  await hear(POST, ENV, [], { doors: i.doors, ewer: async () => null });
  i.records.forge[STREAM].text = "orders\nmoved";
  const out = JSON.parse(await hear(POST, ENV, [], { doors: i.doors, ewer: async () => "Iris's ewer pours: a sibling breathed" }));
  assert.match(out.hookSpecificOutput.additionalContext, /^Iris's ewer pours: a sibling breathed\n\nIris hears 1 moved/);
  i.records.forge[STREAM].text = "orders\nmoved\nagain";
  assert.deepEqual(JSON.parse(await hear({ hook_event_name: "Stop" }, ENV, [], { doors: i.doors, ...nobody })), { systemMessage: `Iris: 1 unheard on ${STREAM}; the next tool call or turn hands them.` });
  assert.match(JSON.parse(await hear(POST, ENV, [], { doors: i.doors, ...nobody })).hookSpecificOutput.additionalContext, /again/);
});
