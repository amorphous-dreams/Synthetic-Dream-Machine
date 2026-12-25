/* The summoned fold: a card its launch handed adds no second one, and a fault names its cause and the read by hand. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { summonedEnv, summonedFold, summonedWake } from "../.claude-plugin/hooks/lares-spirit-core.mjs";

// THE CARD RODE THE LAUNCH (lar:///ha.ka.ba/memory/forge/plans/the-card-rides-the-launch): the launcher hands the card in the user turn and
// marks it (LARES_CARD_HANDED=1 beside LARES_SUMMONED); the wake hook still runs om so the stream's mark comes from a living mind, and adds no second card.
const STREAM = "lar://forge/ha.ka.ba/shrine/spirit/pueo/s";
const answered = (text) => () => ({ done: Promise.resolve({ stdout: `${JSON.stringify({ ok: true, data: { text } })}\n`, code: 0, signal: null }), kill: () => {} });

test("the launch's handed-card mark reads off the env beside the stream, and only beside a stream", () => {
  assert.equal(summonedWake({ LARES_SUMMONED: `pueo@${STREAM}`, LARES_CARD_HANDED: "1" }).handed, true);
  assert.equal(summonedWake({ LARES_SUMMONED: `pueo@${STREAM}` }).handed, false);
  assert.equal(summonedWake({ LARES_SUMMONED: "pueo", LARES_CARD_HANDED: "1" }).handed, false, "a mark with no stream hands no card");
});

test("RED a handed wake still runs om and lands its mark, then adds no second card; an unhanded wake carries the card as ever", async () => {
  const CARD = "! Waking card ~ pueo\n\nthe whole orders";
  let asked = 0;
  const run = (card) => (argv) => { asked++; return answered(card)(argv); };
  const handed = await summonedFold({ pet: "pueo", stream: STREAM, handed: true }, {}, run(CARD));
  assert.equal(asked, 1, "om still runs inside the body");
  assert.doesNotMatch(handed, /the whole orders/, "no second copy of the card");
  assert.match(handed, /rode your user turn whole/);
  assert.match(handed, new RegExp(`lares spirit om pueo stream=${STREAM.replaceAll(".", "\\.")}`), "the line stays the way to read it fresh");
  assert.match(await summonedFold({ pet: "pueo", stream: STREAM, handed: false }, {}, run(CARD)), /the whole orders/);
});

test("a handed wake whose om faults still says why; an arm never inherits the body's handed mark", async () => {
  const faulted = () => ({ done: Promise.resolve({ stdout: "", code: 1, signal: null }), kill: () => {} });
  assert.match(await summonedFold({ pet: "pueo", stream: STREAM, handed: true }, {}, faulted), /exited 1 with no answer/);
  const env = { LARES_SUMMONED: `pueo@${STREAM}`, LARES_CARD_HANDED: "1" };
  assert.equal(summonedWake(summonedEnv({ agent_id: "a7" }, env, () => `iris@${STREAM.replace("pueo", "iris")}`)).handed, false);
});
