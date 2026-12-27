/**
 * lares-ewer-seat — THE EWER ON THE SEAT FORWARDS (lar:///ha.ka.ba/course/the-ewer-pours-in-wikitext): it holds one watch per hearing and
 * pours behind it, so an ask answers at once from what it already holds; the marks rest in the wiki. The door rides injected: a fake
 * wiki whose marks outlive any seat, as `$:/state/lares/ewer/…` does (the act itself runs in `lararium-tw5/tests/ewer-pour.test.ts`).
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { createConnection } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { hearingsOf, summonedOf } from "../.claude-plugin/hooks/lares-hear-core.mjs";
import { ancestorsOf, askAbove, askSeat, listening, receipted, seatPath, standSeat } from "../.claude-plugin/hooks/lares-ewer-seat.mjs";

const PET = "lamplighter";
const ADDRESS = `lar://forge/ha.ka.ba/shrine/spirit/${PET}/ewer.asks-the.seat`;
const STREAM = `lar:///ha.ka.ba/shrine/spirit/${PET}/ewer.asks-the.seat`;
const SHRINE = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
const at = summonedOf({ LARES_SUMMONED: `${PET}@${ADDRESS}` });

const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
const DIRECT = `${SHRINE}/ewer.asks-the.seat/msg/hear/1`;
const LINE = `· ahi · ${DIRECT} · stop, the file reads wrong`;

/** A house whose door offers each unreceived line, and whose watches the test moves. */
function house() {
  const h = { asks: [], lines: { direct: [], wide: [] }, watches: [], sleeps: false };
  const marks = { direct: 0, wide: 0 };
  h.door = async ({ recipe, direct, params }) => {
    h.asks.push({ recipe, direct });
    if (h.sleeps) return new Promise(() => {});
    if (recipe !== "forge") return { heard: null, pending: 0 };
    const kind = direct ? "direct" : "wide";
    if (params["ewer-got"] !== "") marks[kind] = Number(params["ewer-got"]);
    const now = h.lines[kind].slice(marks[kind]);
    return now.length === 0 ? { heard: null, pending: 0 } : { heard: now.join("\n"), pending: now.length, offer: String(h.lines[kind].length) };
  };
  h.hold = ({ recipe, filter, moved }) => new Promise((end) => { h.watches.push({ recipe, filter, moved, end }); moved(); });
  h.move = () => { for (const w of h.watches) w.moved(); };
  h.pour = () => listening(receipted(h.door), h.hold);
  return h;
}
const heard = async (pour, event = "PostToolUse", took) => (await pour(at, { event, took })).block;

test("two hearings per wiki: msgs to the stream itself, and the rest, each with its own marks", () => {
  const [direct, wide] = hearingsOf(at);
  assert.deepEqual([direct.recipe, direct.key, wide.key], ["forge", `${PET}/ewer.asks-the.seat/forge/direct`, `${PET}/ewer.asks-the.seat/forge`]);
  assert.deepEqual(hearingsOf(at).map((h) => h.recipe), ["forge", "forge", null, null, "herm", "herm"]);
  assert.match(direct.params["ewer-pins"], /^\[field:msg-to\[lar:.*ewer\.asks-the\.seat\]\]$/);
  assert.ok(!direct.params["ewer-to"].includes(`[[${SHRINE}]]`), "a msg to the shrine waits for a turn");
  assert.ok(!wide.params["ewer-to"].includes(`[[${STREAM}]]`), "a msg to the stream pours once, direct");
});

test("no news gives nothing, and a dry call asks the house nothing", async () => {
  const h = house(), pour = h.pour();
  assert.equal(await heard(pour), null);
  await settle();
  assert.equal(h.watches.length, 3, "one watch a wiki");
  const was = h.asks.length;
  for (let i = 0; i < 3; i++) assert.equal(await heard(pour), null);
  await settle();
  assert.equal(h.asks.length, was);
});

test("a house asleep returns at once", async () => {
  const h = house();
  h.sleeps = true;
  const pour = h.pour();
  assert.equal(await heard(pour), null);
  assert.equal(await heard(pour, "UserPromptSubmit"), null);
});

test("one msg gives one line, once, a sibling's ah waits for the turn", async () => {
  const h = house(), pour = h.pour();
  await heard(pour); await settle();
  h.lines.direct.push(LINE); h.lines.wide.push("· sibling a.b.c · x · landed"); h.move(); await settle();
  assert.equal(await heard(pour), `· ahi · lar://forge/${DIRECT.slice("lar:///".length)} · stop, the file reads wrong`);
  await settle();
  assert.equal(await heard(pour), null);
  assert.equal(await heard(pour, "UserPromptSubmit"), "· sibling a.b.c · x · landed");
  await settle();
  assert.equal(await heard(pour, "UserPromptSubmit"), null);
});

test("RED: words a body dropped pour again; a lost watch opens at the next ask, a refused one at the next turn", async () => {
  const h = house(), pour = h.pour();
  await heard(pour); await settle();
  h.lines.direct.push(LINE); h.move(); await settle();
  assert.match(await heard(pour, "PostToolUse", Promise.resolve(false)), /file reads wrong/);
  await settle();
  assert.match(await heard(pour), /file reads wrong/);
  await settle();
  assert.equal(await heard(pour), null);
  const count = h.watches.length;
  h.watches[0].end("gone"); h.watches[1].end("refused"); await settle();
  await heard(pour); await settle();
  assert.equal(h.watches.length, count + 1);
  await heard(pour, "UserPromptSubmit"); await settle();
  assert.equal(h.watches.length, count + 2);
});

test("RED: a session's exit counts what waits and takes none of it", async () => {
  const h = house(), pour = h.pour();
  await heard(pour); await settle();
  h.lines.direct.push(LINE); h.lines.wide.push("· sibling a.b.c · x · landed"); h.move(); await settle();
  assert.deepEqual(await pour(at, { event: "Stop" }), { block: null, pending: 2 });
  await settle();
  assert.match(await heard(pour, "UserPromptSubmit"), /file reads wrong\n· sibling/);
});

test("a hearing says where it stands cut off, and says nothing where it hears", async () => {
  const h = house(), pour = h.pour();
  assert.deepEqual(await pour(at, { event: "Hearing" }), { block: null, unheard: [] }, "nothing asked yet: nothing to say");
  await heard(pour); await settle();
  assert.deepEqual((await pour(at, { event: "Hearing" })).unheard, []);
  assert.equal(h.watches.length, 3, "asking about the hearing opens no watch");
  h.watches.find((w) => w.recipe === "herm").end("refused"); await settle();
  assert.deepEqual((await pour(at, { event: "Hearing" })).unheard, ["herm"]);
});

test("a watch wakes on what can be handed on: no sibling's stream record, none of this stream's own ahs", () => {
  const watch = hearingsOf(at).find((h) => !h.direct).watch;
  assert.ok(watch.includes(`[prefix[${SHRINE}/]has[bearing]search:title:literal[/ah/]!prefix[${STREAM}/]]`), watch);
  assert.ok(!watch.includes(`[prefix[${SHRINE}/]has[bearing]]`), watch);
});

test("over its socket a hook finds the seat of the body above it, and words move only by its word", async () => {
  const h = house();
  const root = mkdtempSync(join(tmpdir(), "ewer-"));
  const path = seatPath(root, "host", process.pid);
  const seat = standSeat(path, h.pour());
  const ask = (hands) => askSeat(path, { stream: `${PET}@${ADDRESS}`, event: "PostToolUse", ...(hands ? { hands } : {}) });
  try {
    await seat.ready;
    assert.ok(ancestorsOf(process.pid).includes(process.pid));
    assert.deepEqual(await askAbove(root, "host", process.pid, { stream: `${PET}@${ADDRESS}`, event: "PostToolUse" }), { block: null });
    assert.equal(await askAbove(root, "elsewhere", process.pid, { event: "PostToolUse" }), null, "no seat above: null");
    await settle();
    h.lines.direct.push(LINE); h.move(); await settle();
    // A hook that took the answer and died: its line closes with no word that the body has it.
    await new Promise((resolve) => { const sock = createConnection(path); sock.on("data", () => { sock.destroy(); resolve(); }); sock.write(`${JSON.stringify({ stream: `${PET}@${ADDRESS}`, event: "PostToolUse", hands: true })}\n`); });
    let next = await ask(true);
    while (next.block === null) { await next.handed(); await settle(); next = await ask(true); }
    assert.match(next.block, /file reads wrong/);
    await next.handed();
    await settle();
    assert.equal((await ask(false)).block, null);
  } finally {
    seat.close();
    rmSync(root, { recursive: true, force: true });
  }
  assert.equal(await ask(false), null, "no seat standing: the asker hears null");
});

const ask = (path, asked) => askSeat(path, { stream: `${PET}@${ADDRESS}`, ...asked });

test("a body that reconnects: its last seat ends after the next one stands, and the next one keeps its socket", async () => {
  const root = mkdtempSync(join(tmpdir(), "ewer-"));
  const path = seatPath(root, "host", 9);
  const stand = (block) => standSeat(path, async () => ({ block, pending: 1, unpoured: null }));
  try {
    const last = stand("last"); await last.ready;
    const next = stand("next"); await next.ready;
    last.close();
    await new Promise((r) => setImmediate(r));
    assert.equal((await ask(path, { event: "PostToolUse" }))?.block, "next");
    next.close();
    assert.equal(await ask(path, { event: "PostToolUse" }), null);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

