// floor-two-builds-witness — two concurrent `lares floor run` asks read as admitted in order, both admitted beside each
// other, or both dark (no judge on that house); anything else reads broken. RED-FIRST: written by floor-in-the-wiki#3.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bandOf, readingOf } from "./floor-two-builds-witness.mjs";

const run = (start, end, log, code = 0) => ({ start, end, log, code });
const GREEN = (key, band = "") => `floor: GREEN run=${key}${band} wrote=0.00G c-drop=0.00G · exit 0 · sh -c x`;

test("bandOf reads the verdict line's band and key; no verdict line reads none", () => {
  assert.deepEqual(bandOf(GREEN("1-2")), { key: "1-2", band: "admitted", waited: false });
  assert.deepEqual(bandOf(`floor: run 3-4 waits: the load reads 9.00 against 8 cores\n${GREEN("3-4")}`), { key: "3-4", band: "admitted", waited: true });
  assert.deepEqual(bandOf(GREEN("5-6", " [dark]")), { key: "5-6", band: "dark", waited: false });
  assert.equal(bandOf("no line").band, "none");
});

test("readingOf: the second waits and runs after the first: ordered", () => {
  const r = readingOf(run(0, 10, GREEN("a")), run(11, 20, `floor: run b waits: x\n${GREEN("b")}`));
  assert.equal(r.reading, "ordered");
  assert.equal(r.ok, true);
});

test("readingOf: both lit and overlapping with no wait: both-admitted; both dark and overlapping: both-dark", () => {
  assert.equal(readingOf(run(0, 10, GREEN("a")), run(2, 12, GREEN("b"))).reading, "both-admitted");
  const dark = readingOf(run(0, 10, GREEN("a", " [dark]")), run(2, 12, GREEN("b", " [dark]")));
  assert.equal(dark.reading, "both-dark");
  assert.equal(dark.ok, true);
});

test("readingOf: an overlap where one said it waits, a red code, or a missing verdict reads broken", () => {
  assert.equal(readingOf(run(0, 10, GREEN("a")), run(2, 12, `floor: run b waits: x\n${GREEN("b")}`)).ok, false);
  assert.equal(readingOf(run(0, 10, GREEN("a"), 1), run(11, 20, GREEN("b"))).ok, false);
  assert.equal(readingOf(run(0, 10, "nothing"), run(11, 20, GREEN("b"))).ok, false);
});
