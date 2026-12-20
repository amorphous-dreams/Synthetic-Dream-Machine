/**
 * lares-ear-seat — THE EAR ON THE SEAT: the body's seat stands an ear for each stream an ask names; one standing watch gathers what
 * moved, the ear keeps the one cursor, and an asker over the local socket hears each move once, at once. No seat standing, the
 * asker hears null. The door rides injected, so no house runs.
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { summonedOf } from "../.claude-plugin/hooks/lares-hear-core.mjs";
import { ancestorsOf, askAbove, askSeat, seatPath, standEar, standSeat, watchesOf } from "../.claude-plugin/hooks/lares-ear-seat.mjs";

const PET = "lamplighter";
const ADDRESS = `lar://forge/ha.ka.ba/shrine/spirit/${PET}/ear.asks-the.seat`;
const STREAM = `lar:///ha.ka.ba/shrine/spirit/${PET}/ear.asks-the.seat`;
const SHRINE = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
const AHI = "lar:///ha.ka.ba/shrine/spirit/ahi-nalu";
const at = summonedOf({ LARES_SUMMONED: `${PET}@${ADDRESS}` });

/** A house of records and a watch the test moves: each held watch answers when `move()` lands a word; `refuse` home reads fail. */
function house() {
  const records = { forge: { [STREAM]: { text: "orders" } }, default: { [SHRINE]: { text: "the shrine" }, [`${SHRINE}/msg/hear/0`]: { text: "an old word", "msg-to": SHRINE, "msg-from": AHI } } };
  const held = [];
  const matches = (filter, t, r) => filter.includes(`[[${t}]]`) || filter.includes(`[field:msg-to[${r["msg-to"]}]]`);
  const door = {
    refuse: 0,
    watch: () => new Promise((resolve) => held.push(resolve)),
    read: async (filter, recipe) => {
      if (recipe === null && door.refuse > 0) { door.refuse -= 1; return null; }
      return Object.fromEntries(Object.entries(records[recipe ?? "default"]).filter(([t, r]) => matches(filter, t, r)));
    },
  };
  const move = (mutate) => { mutate(records); for (const resolve of held.splice(0)) resolve({ band: "changed", id: "w1", asOf: "d2" }); };
  return { door, move };
}

const turns = async () => { for (let turn = 0; turn < 4; turn++) await new Promise((resolve) => setImmediate(resolve)); };
const settle = async (seat) => { await turns(); await seat.ear(at).gathered(); };
const ask = (path, asked) => askSeat(path, { stream: `${PET}@${ADDRESS}`, ...asked });

/** A scratch seat over a test house: `run(seat, path, h)` inside, the seat closed and its root cleared after. */
async function withSeat(run, pid = 42) {
  const root = mkdtempSync(join(tmpdir(), "ear-"));
  const path = seatPath(root, "host", pid);
  const h = house();
  let stood = 0;
  const seat = standSeat(path, (a, ended) => { stood += 1; return standEar(a, h.door, { ended }); });
  try {
    await seat.ready;
    await run({ seat, path, h, root, stood: () => stood });
  } finally {
    seat.close();
    rmSync(root, { recursive: true, force: true });
  }
  return path;
}

test("the seat stands one watch per wiki its hearing reads: the stream's realm, and the shrine's home where it differs", () => {
  assert.deepEqual(watchesOf(at).map((w) => w.recipe), ["forge", null]);
  assert.deepEqual(watchesOf({ ...at, recipe: null }).map((w) => w.recipe), [null]);
});

test("the seat stands an ear for the stream an ask names: a move hands once, a second ask hears nothing, Stop only counts", async () => {
  const path = await withSeat(async ({ seat, path, h }) => {
    seat.ear(at);
    await settle(seat);
    assert.deepEqual(await ask(path, { event: "PostToolUse" }), { block: null, pending: 0 }, "the wake already read the stream whole");
    h.move((r) => { r.forge[STREAM].text = "orders\na hand's new word"; r.default[`${SHRINE}/msg/hear/1`] = { text: "a sibling asks", "msg-to": SHRINE, "msg-from": AHI }; });
    await settle(seat);
    assert.deepEqual(await ask(path, { event: "Stop" }), { block: null, pending: 2 }, "a Stop counts and moves nothing");
    const { block, pending } = await ask(path, { event: "PostToolUse", said: "ls" });
    assert.equal(pending, 2);
    assert.match(block, /· your stream · .* · a hand's new word/);
    assert.match(block, /· lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/ahi-nalu · .*msg\/hear\/1 · a sibling asks/);
    assert.deepEqual(await ask(path, { event: "PostToolUse" }), { block: null, pending: 0 }, "the one cursor moved: a second call hears nothing new");
    assert.deepEqual(await ask(path, { event: "UserPromptSubmit" }), { block: null, pending: 0 });
    assert.deepEqual(await askSeat(path, { stream: "no stream", event: "PostToolUse" }), { block: null, pending: 0 }, "an ask naming no stream hears nothing");
  });
  assert.equal(await ask(path, { event: "PostToolUse" }), null, "no seat standing: the asker hears null");
});

test("a home read the house refuses hears nothing and moves nothing: the next whole read replays no old msg", async () => {
  await withSeat(async ({ seat, path, h }) => {
    seat.ear(at);
    await settle(seat);
    h.door.refuse = 2; // both watches move, so both gathers read the home once
    h.move((r) => { r.forge[STREAM].text = "orders\nmore"; });
    await settle(seat);
    assert.deepEqual(await ask(path, { event: "PostToolUse" }), { block: null, pending: 0 }, "a refused read hands nothing");
    h.move(() => {});
    await settle(seat);
    const { block } = await ask(path, { event: "PostToolUse" });
    assert.match(block, /· your stream · .* · more/);
    assert.doesNotMatch(block, /an old word/, "the old msg, heard at the wake, never replays");
    assert.deepEqual(await ask(path, { event: "PostToolUse" }), { block: null, pending: 0 });
  });
});

test("a watch that ends drops its ear, the next ask stands it afresh; a hook finds the seat of the body above it", async () => {
  await withSeat(async ({ path, h, root, stood }) => {
    assert.ok(ancestorsOf(process.pid).includes(process.pid));
    assert.deepEqual(await askAbove(root, "host", process.pid, { stream: `${PET}@${ADDRESS}`, event: "Stop" }), { block: null, pending: 0 });
    assert.equal(stood(), 1);
    h.door.watch = async () => ({ band: "removed" });
    h.move(() => {});
    await turns();
    await ask(path, { event: "Stop" });
    assert.equal(stood(), 2, "the ended ear stood afresh");
    assert.equal(await askAbove(root, "elsewhere", process.pid, { event: "Stop" }), null, "no seat above: null");
  }, process.pid);
});
