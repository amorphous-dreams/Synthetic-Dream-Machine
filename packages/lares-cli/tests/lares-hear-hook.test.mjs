/**
 * lares-hear-hook — THE BODY HEARS BETWEEN CALLS, EVERY HAND (lar:///ha.ka.ba/memory/rulings/spirit-streams-hold-parity):
 * one hook for PostToolUse, UserPromptSubmit and Stop, every host (Claude, Codex, Copilot) read off its stdin and answered in its
 * own shape. A change hands one block once; no change hands nothing; a second call after delivery hands nothing; the cursor
 * rests in a record. The doors and the ewer ride injected, so no CLI runs.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { contextAnswer, eventOf, hostOf, noticeAnswer } from "../.claude-plugin/hooks/lares-host-core.mjs";
import { earTitle, hearOnce, inboxFilter, movedLine, markOf, saidOf, siblingOf, slotBody, summonedOf } from "../.claude-plugin/hooks/lares-hear-core.mjs";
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
      const prefixes = [...filter.matchAll(/\[prefix\[([^\]]+)\]\]/g)].map((m) => m[1]);
      for (const [title, r] of Object.entries(pool)) {
        const named = filter.includes(`[[${title}]]`);
        const addressed = typeof r.fields?.["msg-to"] === "string" && filter.includes(`[field:msg-to[${r.fields["msg-to"]}]]`);
        const under = prefixes.some((p) => title.startsWith(p));
        if (named || addressed || under) out[title] = { ...(r.fields ?? {}), text: r.text };
      }
      return out;
    },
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

// house-sheds-what-it-made (writers.leave-only-what-is-read): a `lar://forge/…` summons laid its cursor in the forge wiki, where
// hum's fold and the landed sweep never read `seat/<pet>/` (they read the shrine's wiki), so 48 forge cursors stood forever. The
// cursor rests beside its shrine, and leaves with the pet's other seat traces.
test("RED: the cursor rests in the shrine's wiki, never the stream's realm, so the pet's fold and sweep take it", () => {
  const i = island();
  hearOnce(at, i.doors);
  assert.ok(i.records.default[earTitle(at)], "the cursor lands beside the shrine");
  assert.equal(i.records.forge[earTitle(at)], undefined, "no cursor lands in the stream's realm");
  i.records.forge[STREAM].text = "orders\na hand's new word";
  const { block } = hearOnce(at, i.doors);
  assert.match(block ?? "", /a hand's new word/, "the shrine-side cursor reads back and moves");
  assert.equal(i.records.forge[earTitle(at)], undefined);
});

test("a change hands ONE compact block once (who, address, a stream's first moved line; a msg's whole words: msg-carries-whole-words); a second call after delivery hands nothing", () => {
  const i = island({ stream: "orders\n", shrine: "<<~ ahu slot=`#/intent`>>\nbuild the ear\n<<~/ahu>>" });
  hearOnce(at, i.doors);
  i.records.forge[STREAM].text = "orders\nthe familiar adds: hear the inbox too\nand a second line the block never carries";
  i.records.default[SHRINE].text = "<<~ ahu slot=`#/intent`>>\nbuild the ear, every hand\n<<~/ahu>>";
  i.records.forge[MSG] = { text: "a sibling asks: does Codex hear?\nmore", fields: { "msg-to": PET, "msg-from": "talos-sprite-awakens" } };
  const { block, pending } = hearOnce(at, i.doors);
  assert.equal(pending, 3);
  assert.equal(block, [
    `Iris hears 3 moved on ${STREAM} since your last call (read any whole: lares get title=lar://forge/<root>/<path> aperture=arc):`,
    `· your stream · ${STREAM} · the familiar adds: hear the inbox too`,
    `· your shrine · ${SHRINE}#/intent · build the ear, every hand`,
    `· talos-sprite-awakens · ${MSG} · a sibling asks: does Codex hear?`,
    `    more`,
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

const SIBLING = `${SHRINE}/wake.reads.one-card`;

test("EWER: a sibling stream's ah under the same shrine reads once, named by its bearing; a msg record under the shrine never reads as a sibling", () => {
  assert.equal(siblingOf(at, SIBLING), "wake.reads.one-card");
  assert.equal(siblingOf(at, STREAM), null, "its own stream rides its own pin");
  assert.equal(siblingOf(at, `${SHRINE}/msg/hear/abc`), null);
  const i = island();
  i.records.forge[SIBLING] = { text: "orders for the card\n" };
  hearOnce(at, i.doors);
  i.records.forge[SIBLING].text = "orders for the card\nah · the card's comms integrity names the ewer\nmore";
  const { block, pending } = hearOnce(at, i.doors);
  assert.equal(pending, 1);
  assert.match(block, new RegExp(`· sibling wake\\.reads\\.one-card · ${SIBLING.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")} · ah · the card's comms integrity names the ewer$`));
  assert.deepEqual(hearOnce(at, i.doors), { block: null, pending: 0 }, "delivered once");
});

test("EWER: each ah lands as its own entry (ah.lands.as-its-own-entry): a sibling's three entries read once, in birth order, and its own entry never echoes", () => {
  const i = island({ stream: "orders\n" });
  i.records.forge[SIBLING] = { text: "orders for the card\n", fields: { breath: "om" } };
  hearOnce(at, i.doors);
  const entry = (stream, h8, created, text) => { i.records.forge[`${stream}/ah/${h8}`] = { text, fields: { bearing: stream.split("/").pop(), breath: "ah", created } }; };
  // The h8 names no order; `created` does.
  entry(SIBLING, "ffffffff", "20261217050000000", "ah · first breath");
  entry(SIBLING, "00000000", "20261217050000001", "ah · second breath");
  entry(SIBLING, "77777777", "20261217050000002", "ah · third breath");
  const { block, pending } = hearOnce(at, i.doors);
  assert.equal(pending, 1, "the sibling's stream moved once; no entry reads as a sibling of its own");
  assert.match(block, /· sibling wake\.reads\.one-card · .* · ah · first breath$/);
  assert.deepEqual(hearOnce(at, i.doors), { block: null, pending: 0 }, "delivered once");
  // Its own entry, carried by the call's words, reads unheard; a hand's entry in its own stream still reads.
  entry(STREAM, "11111111", "20261217050000003", "ah · my own landing");
  assert.deepEqual(hearOnce(at, i.doors, { said: "lares spirit ah iris-sprite-awakens add='ah · my own landing'" }), { block: null, pending: 0 });
  entry(STREAM, "22222222", "20261217050000004", "[from ahi-nalu] hum by dawn");
  assert.match(hearOnce(at, i.doors).block, /· your stream · .* · \[from ahi-nalu\] hum by dawn$/);
});

test("EWER: its own ah never echoes back (the call's words carry it); a hand's order landing in the same stream still reads", () => {
  const i = island({ stream: "orders\n" });
  hearOnce(at, i.doors);
  const ah = "ah · LANDED on bench at abc123: the ear hears siblings";
  i.records.forge[STREAM].text = `orders\n${ah}\n`;
  const said = saidOf({ tool_input: { command: `lares spirit ah ${PET} add='${ah.replace(/'/g, "'\\''")}'` } });
  assert.deepEqual(hearOnce(at, i.doors, { said }), { block: null, pending: 0 }, "its own ah reads unheard");
  assert.deepEqual(hearOnce(at, i.doors), { block: null, pending: 0 }, "and the cursor moved past it");
  i.records.forge[STREAM].text += `ah · a second own line\n[from ahi-nalu] the operator adds: hum by dawn\n`;
  const block = hearOnce(at, i.doors, { said: "ah · a second own line" }).block;
  assert.match(block, /· your stream · .* · \[from ahi-nalu\] the operator adds: hum by dawn$/);
  assert.doesNotMatch(block, /a second own line/);
  // CONTROL: no words said, the same append reads (the tell drops only what this call carried).
  const j = island({ stream: "orders\n" });
  hearOnce(at, j.doors);
  j.records.forge[STREAM].text = `orders\n${ah}\n`;
  assert.match(hearOnce(at, j.doors).block, /LANDED on bench/);
});

test("EWER: the one msg shape reads by its fields: a text-less papalohe msg names what fired, a wire-landed hand's msg its note; a msg in the shrine's wiki reads; its own sent msg never echoes", () => {
  const i = island();
  hearOnce(at, i.doors);
  const fold = `${SHRINE}/msg/fold/19858073a87123`;
  i.records.forge[fold] = { text: "", fields: { "msg-to": SHRINE, "msg-from": `${SHRINE}/papalohe.flows.live`, listenable: "moved", subscribable: "fold", "caused-by": "0b77c4c4b253d1" } };
  const words = `${SHRINE}/msg/hear/1f2e3d4c5b6a79`;
  // a hand's msg as the wire pass lands it: no text, the note as a field
  i.records.default[words] = { text: "", fields: { "msg-to": SHRINE, "msg-from": SIBLING.replace("lar:///", "lar://forge/"), listenable: "msg", subscribable: "hear", "caused-by": "h1", note: "does the ewer pour sibling ahs?" } };
  const own = `${SHRINE}/msg/hear/0000000000aaaa`;
  i.records.forge[own] = { text: "my own words to my shrine", fields: { "msg-to": SHRINE, "msg-from": ADDRESS, listenable: "msg", subscribable: "hear", "caused-by": "h2" } };
  const { block, pending } = hearOnce(at, i.doors);
  assert.equal(pending, 2);
  assert.match(block, new RegExp(`· ${SHRINE}/papalohe\\.flows\\.live · ${fold} · moved -> fold$`, "m"));
  assert.match(block, /· lar:\/\/forge\/.*wake\.reads\.one-card · .*msg\/hear\/1f2e3d4c5b6a79 · does the ewer pour sibling ahs\?$/m);
  assert.doesNotMatch(block, /my own words/);
  // A new head on the same wire (caused-by moves) reads again, once.
  i.records.forge[fold].fields["caused-by"] = "1111111111111";
  assert.match(hearOnce(at, i.doors).block, /moved -> fold/);
  assert.deepEqual(hearOnce(at, i.doors), { block: null, pending: 0 });
});

test("EWER, the hook: a PostToolUse whose call landed the body's own ah stays silent", async () => {
  const i = island({ stream: "orders\n" });
  const deps = { doors: i.doors, ...nobody };
  assert.equal(await hear(POST, ENV, [], deps), null);
  i.records.forge[STREAM].text = "orders\nah · my own breath\n";
  assert.equal(await hear({ ...POST, tool_name: "Bash", tool_input: { command: "lares spirit ah iris-sprite-awakens add='ah · my own breath'" } }, ENV, [], deps), null);
  i.records.forge[STREAM].text += "a hand's word\n";
  assert.match(JSON.parse(await hear({ ...POST, tool_input: { command: "ls" } }, ENV, [], deps)).hookSpecificOutput.additionalContext, /a hand's word/);
});

test("A MSG POURS WHOLE (msg-carries-whole-words): a wire msg's cause holds the whole words, and the ear hands them all, once; a sibling's ah still hands its first line", () => {
  const i = island();
  hearOnce(at, i.doors);
  const WHOLE = ["first line: carry the ewer's road whole", "second ".repeat(120).trim(), "third ".repeat(150).trim()].join("\n").padEnd(2000, ".");
  const entry = "lar:///ha.ka.ba/memory/stream/lares-alpha-0a1b2c3d-first-line";
  i.records.default[entry] = { text: WHOLE, fields: { stream: "lares-alpha", to: PET, note: "first line: carry the ewer's road whole …" } };
  const record = `${SHRINE}/msg/hear/2a2a2a2a2a2a2a`;
  i.records.default[record] = { text: "", fields: { "msg-to": SHRINE, "msg-from": "lar:///ha.ka.ba/shrine/spirit/lares-alpha", listenable: "msg", subscribable: "hear", "caused-by": entry, note: "first line: carry the ewer's road whole …" } };
  const sibling = `${SHRINE}/papalohe.flows.live`;
  i.records.forge[sibling] = { text: `ah · a sibling's line\n${"long tail ".repeat(60)}` };
  const { block, pending } = hearOnce(at, i.doors);
  assert.equal(pending, 2);
  // Every line of the whole words reaches the body, indented under the msg's line.
  for (const line of WHOLE.split("\n")) assert.ok(block.includes(line), `the block carries: ${line.slice(0, 40)}`);
  assert.match(block, /msg\/hear\/2a2a2a2a2a2a2a · first line: carry the ewer's road whole\n    second /);
  assert.doesNotMatch(block, /long tail long tail/, "a sibling's ah hands its first line alone");
  assert.deepEqual(hearOnce(at, i.doors), { block: null, pending: 0 }, "delivered once");
});

// iris-lays-the-pour-beside-her-answer: the MCP seat lays the pour as a block of its own answer and moves the ewer's cursor, so
// the hook's ewer stays dry on that same call. The hearing reads the block off the call's response and hands those pins no twice.
test("a pin this call's MCP answer already poured is heard once, from the answer, and its cursor moves", async () => {
  const sib = `${SHRINE}/herm.road.tended`;
  const i = island();
  i.records.forge[sib] = { text: "sib-1" };
  const deps = { doors: i.doors, ...nobody };
  const post = (tool_response) => hear({ ...POST, tool_name: "mcp__lares__get", tool_response }, ENV, ["node", "hook"], deps);
  await post([]);
  i.records.forge[sib].text = "sib-1\nthe sibling's new word";
  const block = `Iris's ewer pours what moved on your wired pins since your last tool call:\n\n<<~ has name=\`${sib}\` params=\`moved/1\`>>`;
  assert.equal(await post([{ type: "text", text: "the answer" }, { type: "text", text: block }]), null);
  assert.equal(await post([]), null, "the cursor moved with it");
  i.records.forge[sib].text += "\na later word";
  assert.match((await post([{ type: "text", text: "the answer" }])) ?? "", /a later word/);
});
