/**
 * worn-reach: whose act a call speaks. A short list runs as the house; every other act runs as a face, so a verb nobody listed lands
 * on its caller's own face and never on a face that happens to stand first.
 */
import { describe, expect, test } from "vitest";
import { bindsAlone, readsByName, runsAsHouse } from "../src/worn-reach.js";
import { callInnerVerbOf } from "@lararium/mesh/call-inner-verb";
import { FACE_LANE_CHORES } from "../src/chore-face.js";

describe("whose act a call speaks", () => {
  test("the vessel's readings and the entries of the place run as the house", () => {
    for (const verb of ["ddate", "realm-clock", "status", "residency", "floor-status", "floor-cut", "persona-new", "nexus-posture"]) expect([verb, runsAsHouse(verb, {})]).toEqual([verb, true]);
  });
  test("RED: every other act runs as a face, and so does a word nobody listed", () => {
    for (const verb of ["tiddler-put", "tiddler-get", "init-wiki", "retire-wiki", "sweep", "promote", "promote-commit", "share-apply", "a-verb-of-tomorrow"]) expect([verb, runsAsHouse(verb, {})]).toEqual([verb, false]);
    for (const word of ["put", "wiki seat", "wiki leave"]) expect([word, runsAsHouse("call", { verb: word, params: { title: "lar://forge/ha.ka.ba/x", realm: "elyncia" } })]).toEqual([word, false]);
    expect(runsAsHouse("call", undefined)).toBe(false);
  });
  test("a read under another face's or realm's name moves nothing; a write there never reads so", () => {
    for (const title of ["ben:lar:///ha.ka.ba/x", "lar://ben@/ha.ka.ba/x", "lar://ben@notes/ha.ka.ba/x"]) {
      expect([title, ...["get", "put", "delete"].map((verb) => readsByName("call", { verb, params: { title } }))]).toEqual([title, true, false, false]);
    }
  });
  test("a guest leaves a wiki by the bare act and by every spelling of its card", () => {
    for (const word of ["wiki leave", "lares wiki leave", "lar:///engine.wiki.leaves", "engine.wiki.leaves"]) expect(FACE_LANE_CHORES.has(callInnerVerbOf("call", { verb: word })), word).toBe(true);
  });
  test("a bind of a word runs nothing", () => {
    expect([bindsAlone("call", { bind: true }), bindsAlone("call", { bind: "true" }), bindsAlone("wiki-seat", { bind: true })]).toEqual([true, false, false]);
  });
});
