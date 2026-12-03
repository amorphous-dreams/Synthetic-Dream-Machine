import { test } from "node:test";
import assert from "node:assert/strict";
import { ancestryGate, laneFact, twStamp, LANE_HEAD } from "./lane-ancestry.mjs";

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

import { landedFact, landingMerge } from "./lane-ancestry.mjs";
test("gate: a lane with no branch states its head from develop's landing merge, never invents one", () => {
  const store = new Map();
  const wrote = ancestryGate({ lanes: () => ["gone", "nowhere"], head: () => "", isAncestor: () => true, landed: (l) => (l === "gone" ? "m".repeat(40) : ""), known: (t) => store.get(t), put: (f) => store.set(f.title, f) });
  assert.deepEqual(wrote, ["gone"]);
  assert.deepEqual(store.get(`${LANE_HEAD}gone`), landedFact("gone", "m".repeat(40)));
  assert.equal(store.get(`${LANE_HEAD}gone`).about, `develop@${"m".repeat(40)}`);
  assert.equal(store.has(`${LANE_HEAD}nowhere`), false);
});
test("landingMerge: the merge before the Regenerate commit, else a merge naming the lane", () => {
  const git = (...a) => {
    if (a.includes("--merges") && a.includes("--format=%H %P|%s")) return "m2 a b|Merge wave/other\nm1 c d|Merge wave/ferry-x into develop\n";
    if (a.some((x) => x.startsWith("--grep=") && x.endsWith("over gone"))) return "r1\n";
    if (a.some((x) => x.startsWith("--grep="))) return "";
    if (a.includes("r1^")) return "mg\n";
    return "";
  };
  assert.equal(landingMerge("gone", git), "mg");
  assert.equal(landingMerge("ferry-x", git), "m1");
  assert.equal(landingMerge("none", git), "");
});

test("the fact carries the head commit's stamp in TW5 form where the gate reads one", () => {
  assert.equal(twStamp("2026-12-02T10:15:00-08:00"), "20261202181500000");
  assert.equal(twStamp(""), "");
  assert.equal(laneFact("ferry", "a".repeat(40), true, "20261202181500000").created, "20261202181500000");
  assert.equal("created" in laneFact("ferry", "a".repeat(40), true), false);
});
