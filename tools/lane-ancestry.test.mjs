import { test } from "node:test";
import assert from "node:assert/strict";
import { ancestryGate, laneFact, LANE_HEAD } from "./lane-ancestry.mjs";

const sha = "c".repeat(40);
function run(over = {}) {
  const store = new Map();
  const base = { lanes: () => ["ferry", "ghost"], head: (l) => (l === "ferry" ? sha : ""), isAncestor: () => true, known: (t) => store.get(t), put: (f) => store.set(f.title, f) };
  return { store, wrote: ancestryGate({ ...base, ...over }) };
}
  test("gate: states a head's ancestry once, skips a lane with no head", () => {
    const first = run();
    assert.deepEqual(first.wrote, ["ferry"]);
    assert.deepEqual(first.store.get(`${LANE_HEAD}ferry`), { title: `${LANE_HEAD}ferry`, about: `spirit/ferry@${sha}`, ancestry: "in-develop" });
    assert.equal(first.store.has(`${LANE_HEAD}ghost`), false);
  });
  test("gate: a second run over the same facts writes nothing; a moved ancestry writes", () => {
    const store = new Map([[`${LANE_HEAD}ferry`, laneFact("ferry", sha, true)]]);
    assert.deepEqual(ancestryGate({ lanes: () => ["ferry"], head: () => sha, isAncestor: () => true, known: (t) => store.get(t), put: () => { throw new Error("wrote"); } }), []);
    const put = [];
    assert.deepEqual(ancestryGate({ lanes: () => ["ferry"], head: () => sha, isAncestor: () => false, known: (t) => store.get(t), put: (f) => put.push(f.ancestry) }), ["ferry"]);
    assert.deepEqual(put, ["ahead"]);
  });
