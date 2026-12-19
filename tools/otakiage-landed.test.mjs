// The host's hand for `otakiage scope=landed`: git's verdict reads here, on the host, and rides to the vessel as data.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dryOf, handLanded, riteLineOf } from "./otakiage-landed.mjs";

const M = "lar:///ha.ka.ba/memory/";
const A = "a".repeat(40);
const listed = async () => [
  { title: `${M}lane-head/ferry`, fields: { about: `spirit/ferry@${A}` } },
  { title: `${M}seat/oar/1`, fields: {} },
  { title: `${M}work/design-only`, fields: {} },
];

test("RED the hand reads the candidates, judges them by git on the host, and hands the landed set to the rite as data", async () => {
  const asked = [], rites = [];
  const out = await handLanded(["dry=true", "pool=/p"], {
    listed,
    read: async (c, o) => { asked.push([c, o]); return { lanes: ["ferry"], staleness: "origin/develop reads test" }; },
    rite: async (argv) => { rites.push(argv); return 0; },
    say: () => {},
  });
  assert.deepEqual(asked[0][0], [{ lane: "ferry", about: A }, { lane: "oar", about: null }], "a work/ record names no lane");
  assert.deepEqual(asked[0][1], { fetch: false }, "a dry run never fetches");
  assert.deepEqual(rites, [["spirit", "otakiage", "scope=landed", "landed=ferry", "dry=true", "pool=/p"]]);
  assert.equal(out.exit, 0);
});

test("RED no lane landed runs no rite; a real run fetches; the rite's exit answers", async () => {
  const rites = [];
  const none = await handLanded([], { listed, read: async (_c, o) => { assert.equal(o.fetch, true); return { lanes: [], staleness: "s" }; }, rite: async (a) => { rites.push(a); return 0; }, say: () => {} });
  assert.deepEqual([none.exit, rites], [0, []]);
  const red = await handLanded([], { listed, read: async () => ({ lanes: ["oar", "ferry"], staleness: "s" }), rite: async () => 4, say: () => {} });
  assert.equal(red.exit, 4);
});

test("the rite line keeps the scope and the set its own, every other word riding after", () => {
  assert.equal(riteLineOf([], ["dry=true"]), null);
  assert.deepEqual(riteLineOf(["a", "b"], ["scope=lane:x", "landed=z", "day=2026-12-19"]), ["spirit", "otakiage", "scope=landed", "landed=a,b", "day=2026-12-19"]);
  assert.equal(dryOf(["dry=true"]), true);
  assert.equal(dryOf(["pool=/p"]), false);
});
