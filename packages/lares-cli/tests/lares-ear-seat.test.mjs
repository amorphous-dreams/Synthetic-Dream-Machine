/**
 * lares-ear-seat — THE EAR ON THE SEAT: one standing watch gathers what moved, the seat keeps the one cursor, and an asker over the
 * local socket hears each move once, at once. No seat standing, the asker hears null. The door rides injected, so no house runs.
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { summonedOf } from "../.claude-plugin/hooks/lares-hear-core.mjs";
import { askSeat, earSocketPath, standEar, watchesOf } from "../.claude-plugin/hooks/lares-ear-seat.mjs";

const PET = "lamplighter";
const ADDRESS = `lar://forge/ha.ka.ba/shrine/spirit/${PET}/ear.asks-the.seat`;
const STREAM = `lar:///ha.ka.ba/shrine/spirit/${PET}/ear.asks-the.seat`;
const SHRINE = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
const at = summonedOf({ LARES_SUMMONED: `${PET}@${ADDRESS}` });

/** A house of records and a watch the test moves: each held watch answers when `move()` lands a word. */
function house() {
  const records = { forge: { [STREAM]: { text: "orders" } }, default: { [SHRINE]: { text: "the shrine" } } };
  const held = [];
  const door = {
    watch: () => new Promise((resolve) => held.push(resolve)),
    read: async (filter, recipe) => Object.fromEntries(Object.entries(records[recipe ?? "default"]).filter(([t, r]) => filter.includes(`[[${t}]]`) || filter.includes(`[field:msg-to[${r["msg-to"]}]]`))),
  };
  const move = (mutate) => { mutate(records); for (const resolve of held.splice(0)) resolve({ band: "changed", id: "w1", asOf: "d2" }); };
  return { door, move };
}

test("the seat stands one watch per wiki its hearing reads: the stream's realm, and the shrine's home where it differs", () => {
  assert.deepEqual(watchesOf(at).map((w) => w.recipe), ["forge", null]);
  assert.deepEqual(watchesOf({ ...at, recipe: null }).map((w) => w.recipe), [null]);
});

test("one hearing through a scratch seat: the first gather lays the cursor, a move hands once over the socket, Stop only counts", async () => {
  const root = mkdtempSync(join(tmpdir(), "ear-"));
  const path = earSocketPath(root, ADDRESS);
  const h = house();
  const seat = standEar(at, path, h.door);
  try {
    await seat.ready;
    await seat.gathered();
    assert.deepEqual(await askSeat(path, { event: "PostToolUse" }), { block: null, pending: 0 }, "the wake already read the stream whole");
    h.move((r) => { r.forge[STREAM].text = "orders\na hand's new word"; r.default[`${SHRINE}/msg/hear/1`] = { text: "a sibling asks", "msg-to": SHRINE, "msg-from": "lar:///ha.ka.ba/shrine/spirit/ahi-nalu" }; });
    await new Promise((resolve) => setImmediate(resolve));
    await seat.gathered();
    assert.deepEqual(await askSeat(path, { event: "Stop" }), { block: null, pending: 2 }, "a Stop counts and moves nothing");
    const { block, pending } = await askSeat(path, { event: "PostToolUse", said: "ls" });
    assert.equal(pending, 2);
    assert.match(block, /· your stream · .* · a hand's new word/);
    assert.match(block, /· lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/ahi-nalu · .*msg\/hear\/1 · a sibling asks/);
    assert.deepEqual(await askSeat(path, { event: "UserPromptSubmit" }), { block: null, pending: 0 }, "the one cursor moved: nothing replays");
  } finally {
    seat.close();
    rmSync(root, { recursive: true, force: true });
  }
  assert.equal(await askSeat(path, { event: "PostToolUse" }), null, "no seat standing: the asker hears null");
});

test("a watch that ends leaves no deaf seat behind: the socket closes, and the asker hears none", async () => {
  const root = mkdtempSync(join(tmpdir(), "ear-"));
  const path = earSocketPath(root, ADDRESS);
  const h = house();
  const seat = standEar(at, path, h.door);
  try {
    await seat.ready;
    assert.notEqual(await askSeat(path, { event: "Stop" }), null);
    h.door.watch = async () => ({ band: "removed" });
    h.move(() => {});
    for (let turn = 0; turn < 4; turn++) await new Promise((resolve) => setImmediate(resolve));
    assert.equal(await askSeat(path, { event: "PostToolUse" }), null);
  } finally {
    seat.close();
    rmSync(root, { recursive: true, force: true });
  }
});
