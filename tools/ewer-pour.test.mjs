/**
 * ewer-pour — IRIS'S EWER, ITS SEAT IN A BODY: the hook reads the wired pins through an injected door, keeps its cursor in its own
 * scratch, takes only a reading on its first call, pours what moved after, and stays dry where nothing moved or no wire stands.
 * The pass comes from the tw5 dist (`kilo-pour.js`), as the hook imports it.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as pass from "../packages/lararium-tw5/dist/kilo-pour.js";
import { cursorPath, hookAnswer, pourOnce, readDoor, summonedOf } from "./ewer-pour.mjs";

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens";
const STREAM = `${SHRINE}/ewer.pours.by-aperture`;
const SIB = `${SHRINE}/island.names.the-space`;
const env = { LARES_SUMMONED: `iris-sprite-awakens@lar://forge/ha.ka.ba/shrine/spirit/iris-sprite-awakens/ewer.pours.by-aperture` };
const wires = pass.wiresField(pass.wiresOf(STREAM, SHRINE, [STREAM, SIB]));

/** A body's island in miniature: the stream records, the shrine carrier, and one cursor slot. */
function island() {
  const st = {
    streams: { [STREAM]: { text: "orders", wires }, [SIB]: { text: "sib-1" } },
    shrine: { text: "<<~ ahu slot=`#/intent`>>\nwants\n<<~/ahu>>\n<<~ ahu slot=`#/kulana`>>\nhere\n<<~/ahu>>" },
    slots: {}, cursor: null, reads: [],
  };
  const deps = {
    pass,
    read: (filter, recipe) => { st.reads.push([filter, recipe]); return filter.startsWith(`[[${SHRINE}]]`) ? { [SHRINE]: st.shrine, ...st.slots } : structuredClone(st.streams); },
    load: () => st.cursor,
    save: (now) => { st.cursor = now; },
  };
  return { st, deps };
}

test("a body no summons names stays dry and reads nothing", () => {
  const { st, deps } = island();
  assert.equal(pourOnce({ env: {}, session: "s" }, deps), null);
  assert.equal(st.reads.length, 0);
  assert.equal(summonedOf({ LARES_SUMMONED: "pet@not-an-address" }), null);
});

test("names the summoned stream's title, shrine and recipe", () => {
  assert.deepEqual(summonedOf(env), { title: STREAM, shrine: SHRINE, recipe: "forge" });
});

test("the first call takes the reading alone; a quiet call after it pours nothing", () => {
  const { st, deps } = island();
  assert.equal(pourOnce({ env, session: "s" }, deps), null);
  assert.equal(st.cursor[SIB], "sib-1");
  assert.equal(st.cursor[`${SHRINE}#/intent`], "wants");
  assert.equal(pourOnce({ env, session: "s" }, deps), null);
});

test("pours a sibling's lines as a pulse drop and a kulana move as a beat", () => {
  const { st, deps } = island();
  pourOnce({ env, session: "s" }, deps);
  st.streams[SIB].text = "sib-1\nsib-2\nsib-3";
  st.shrine.text = st.shrine.text.replace("here", "there");
  const text = pourOnce({ env, session: "s" }, deps);
  assert.match(text, /from\/island\.names\.the-space/);
  assert.match(text, /pour\/2\/pulse moved\/2/);
  assert.match(text, /pour\/6\/beat moved\/1 from\/#\/kulana`>>\nthere/);
  assert.match(hookAnswer(text), /"hookEventName":"PostToolUse"/);
});

test("a sibling's three ahs land as three entries, and the ewer pours each once (ah.lands.as-its-own-entry)", () => {
  const { st, deps } = island();
  pourOnce({ env, session: "s" }, deps);
  const ah = (h8, created, text) => { st.streams[`${SIB}/ah/${h8}`] = { bearing: "island.names.the-space", breath: "ah", created, text }; };
  // The h8 names no order: `created` does, so the second entry's title sorts first.
  ah("ffffffff", "20261217050000000", "first breath");
  const one = pourOnce({ env, session: "s" }, deps);
  assert.match(one, /from\/island\.names\.the-space/);
  assert.match(one, /moved\/1/);
  ah("00000000", "20261217050000001", "second breath");
  ah("77777777", "20261217050000002", "third breath");
  const two = pourOnce({ env, session: "s" }, deps);
  assert.match(two, /moved\/2/);
  // Each entry poured once: the next quiet call pours nothing, and no entry pours as a sibling of its own.
  assert.equal(pourOnce({ env, session: "s" }, deps), null);
  assert.equal(st.cursor[SIB], "sib-1\nfirst breath\nsecond breath\nthird breath");
  assert.equal(Object.keys(st.cursor).some((k) => k.includes("/ah/")), false);
});

test("a stream with no wires laid (no om, or the hum unlaid them) pours nothing", () => {
  const { st, deps } = island();
  st.streams[STREAM].wires = "";
  assert.equal(pourOnce({ env, session: "s" }, deps), null);
  assert.equal(st.cursor, null);
});

test("a refused read leaves the ewer dry", () => {
  const { deps } = island();
  assert.equal(pourOnce({ env, session: "s" }, { ...deps, read: () => null }), null);
});

test("the cursor rests one file per stream, in scratch, whoever pours it", () => {
  assert.notEqual(cursorPath(STREAM, "/x"), cursorPath(SIB, "/x"));
  assert.match(cursorPath(STREAM, "/x"), /^\/x\/[0-9a-f]{24}\.json$/);
});

test("the checkout seats the ewer inside the house's one hearing hook (PostToolUse), every bench body reading it; the ewer's own seat burned", () => {
  const settings = JSON.parse(readFileSync(new URL("../.claude/settings.json", import.meta.url), "utf8"));
  const commands = (settings.hooks?.PostToolUse ?? []).flatMap((h) => h.hooks ?? []).map((h) => h.command);
  assert.ok(commands.some((c) => c.includes(".claude-plugin/hooks/lares-hear-hook.mjs")));
  assert.ok(!commands.some((c) => c.includes("tools/ewer-pour.mjs")), "one hook per event: the ewer pours from inside the hearing hook");
  assert.match(readFileSync(new URL("../packages/lares-cli/.claude-plugin/hooks/lares-hear-hook.mjs", import.meta.url), "utf8"), /tools\/ewer-pour\.mjs/);
});

// The house answers a filter read with the text and only the fields it names, one page at a time: a read that names no `wires`
// hears no wire and stays dry for ever, and one that stops at the first page loses the entries past it.
test("the read door names the fields a pour reads and follows every page", () => {
  const asked = [];
  const run = (_bin, argv) => {
    asked.push(argv);
    const after = argv.find((a) => a.startsWith("after="));
    const data = after === undefined ? { entries: [{ title: "a", fields: { text: "1" } }], next: "1.x" } : { entries: [{ title: "b", fields: { text: "2" } }] };
    return { status: 0, stdout: JSON.stringify({ ok: true, data }) };
  };
  assert.deepEqual(readDoor("[[a]] [[b]]", "forge", run), { a: { text: "1" }, b: { text: "2" } });
  assert.equal(asked.length, 2);
  assert.ok(asked[1].includes("after=1.x"));
  const fields = asked[0].find((a) => a.startsWith("fields=")).slice("fields=".length).split(",");
  for (const name of ["wires", "bearing", "breath", "created"]) assert.ok(fields.includes(name), name);
});

test("a shrine slot that rests as its own record pours when it moves", () => {
  const { st, deps } = island();
  st.shrine.text = "<<~ kahea ahu slot=`#/kulana`>>";
  st.slots[`${SHRINE}#/kulana`] = { text: "here" };
  pourOnce({ env }, deps);
  st.slots[`${SHRINE}#/kulana`].text = "here\nand a new line";
  assert.match(pourOnce({ env }, deps), /from\/#\/kulana`>>\nand a new line/);
});
