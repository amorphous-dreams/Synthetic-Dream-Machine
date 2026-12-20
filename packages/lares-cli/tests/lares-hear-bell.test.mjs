/**
 * lares-hear-bell — a familiar's own session asks the house only where its shrine's files moved, and hears by the one road. The
 * title and the msg here come from the live house of 2026-12-20, when neither arm of one familiar heard a word laid for it.
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { familiarMark, rings, shrineDigest } from "../.claude-plugin/hooks/lares-hear-bell.mjs";
import { hearOnce } from "../.claude-plugin/hooks/lares-hear-core.mjs";
import { familiarOf, hearFamiliar, unseatedLine } from "../.claude-plugin/hooks/lares-hear-hook.mjs";

const PET = "lar:///ha.ka.ba/shrine/spirit/ahi-nalu";
const TITLE = "ahi-nalu:familiar/house.forges.forgetting";
const POST = { hook_event_name: "PostToolUse", session_id: "s1", permission_mode: "default", session_title: TITLE };
const PROMPT = { ...POST, hook_event_name: "UserPromptSubmit" };
const STOP = { ...POST, hook_event_name: "Stop" };

/** A scratch house: `land` puts a record in the wiki and its file on disk, as the house projects it; `asks` counts asks of the seat,
 *  which stands over the records (a dark house: no seat answers). */
const house = (act) => async () => {
  const root = mkdtempSync(join(tmpdir(), "bell-"));
  const h = { root, asks: 0, dark: false, records: {} };
  h.file = (path, text) => { const f = join(root, "faces/engineer/wikis/daemon/ha.ka.ba/shrine/spirit", path); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); };
  h.land = (id, note) => { h.records[`${PET}/msg/hear/${id}`] = { text: "", note, "msg-to": PET, "msg-from": "lar:///ha.ka.ba/shrine/sprite/talos" }; h.file(`ahi-nalu/msg/hear/${id}.tid`, note); };
  const doors = {
    read: (filter) => Object.fromEntries(Object.entries(h.records).filter(([t, r]) => filter.includes(`[[${t}]]`) || (r["msg-to"] && filter.includes(`[field:msg-to[${r["msg-to"]}]]`)))),
    write: (title, text) => { h.records[title] = { text }; },
  };
  const seat = async (at, { event, said }) => { h.asks += 1; return h.dark ? null : hearOnce(at, doors, { move: event !== "Stop", said }); };
  h.call = (input = POST) => hearFamiliar(input, {}, [], root, familiarMark(TITLE), seat);
  h.asked = async (input) => { h.asks = 0; const line = await h.call(input); return { line, asked: h.asks > 0 }; };
  h.file("ahi-nalu.mem", "an intent");
  try { await act(h); } finally { rmSync(root, { recursive: true, force: true }); }
};

test("a familiar's title names its stream, with or without a host; any other title names none", () => {
  for (const t of [TITLE, "ahi-nalu:familiar@hearth/house.forges.forgetting"]) assert.equal(familiarMark(t), `ahi-nalu@${PET}/house.forges.forgetting`);
  for (const t of [null, "", "fix the tests", "ahi-nalu", "pueo:agent@forge/one.two.three", "ahi-nalu:familiar/two.terms"]) assert.equal(familiarMark(t), null, String(t));
});

test("the session's title reads first, its record's next; an arm, a summoned body and an unnamed session name no familiar", house(({ root }) => {
  assert.equal(familiarOf(POST, {}, root), familiarMark(TITLE));
  writeFileSync(join(root, "stop-s1.json"), JSON.stringify({ turns: 1, title: TITLE }));
  assert.equal(familiarOf({ session_id: "s1" }, {}, root), familiarMark(TITLE));
  assert.equal(familiarOf({ ...POST, agent_id: "a7" }, {}, root), null);
  assert.equal(familiarOf(POST, { LARES_SUMMONED: "pueo" }, root), null);
  assert.equal(familiarOf({ session_id: "s2", session_title: "fix the tests" }, {}, root), null);
}));

test("the house gets asked once per change and never on a quiet call; a msg's own words reach the ear, once", house(async (h) => {
  assert.deepEqual(await h.asked(), { line: null, asked: true });
  assert.deepEqual(await h.asked(), { line: null, asked: false });
  h.land("m1", "develop reads red at Typecheck");
  const heard = await h.asked();
  assert.match(heard.line, /develop reads red at Typecheck/);
  assert.deepEqual(await h.asked(), { line: null, asked: false });
}));

test("no seat leaves the ring owed and says so once: calls between stay free, and the next prompt hears", house(async (h) => {
  await h.call();
  h.land("m2", "one word before the dark");
  h.dark = true;
  const unseated = await h.asked();
  assert.equal(JSON.parse(unseated.line).hookSpecificOutput.additionalContext, unseatedLine({ title: `${PET}/house.forges.forgetting` }));
  assert.deepEqual(await h.asked(), { line: null, asked: false });
  h.dark = false;
  assert.equal((await h.asked()).asked, false);
  assert.match((await h.asked(PROMPT)).line, /one word before the dark/);
  assert.equal((await h.asked(PROMPT)).asked, false);
}));

test("a Stop tells what waits and leaves the ring for the next call to hand", house(async (h) => {
  await h.call();
  h.land("m3", "a word at the turn's end");
  assert.notEqual(await h.call(STOP), null);
  assert.match(await h.call(), /a word at the turn's end/);
}));

test("a shrine no file holds asks at each prompt and at no call between", house(({ root }) => {
  assert.equal(shrineDigest(root, "ferry"), null);
  const bell = { answered: null, owed: false };
  assert.equal(rings(bell, null, "PostToolUse"), false);
  assert.equal(rings(bell, null, "UserPromptSubmit"), true);
}));
