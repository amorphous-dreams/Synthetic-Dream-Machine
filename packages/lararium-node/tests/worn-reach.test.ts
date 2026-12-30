/**
 * worn-reach: which hat carries a call that names no face, while the worn face stands beside the seat.
 * A call the rule cannot place takes the seat, so no face's words land in another's wiki.
 */
import { describe, expect, test } from "vitest";
import { bindsAlone, wornReachOf } from "../src/worn-reach.js";
import { callInnerVerbOf } from "@lararium/mesh/call-inner-verb";
import { FACE_LANE_CHORES } from "../src/chore-face.js";

const call = (verb: string, params: Record<string, unknown> = {}, more: Record<string, unknown> = {}) => wornReachOf("call", { verb, params, ...more });

describe("the reach of a call that names no face", () => {
  test("a page under a blank wiki, the daemon wiki or a shared place stays with the worn hat", () => {
    for (const title of ["lar:///ha.ka.ba/memory/x", "lar://daemon/ha.ka.ba/memory/x", "lar://herm/ha.ka.ba/herm/x", "Plain Title"]) {
      for (const verb of ["get", "put", "delete"]) expect([verb, title, call(verb, { title })]).toEqual([verb, title, "own"]);
    }
    expect(call("get", { filter: "[tag[x]]" })).toBe("own");
    expect(call("oracle cast")).toBe("own");
    expect(call("rename", { title: "a", to: "b" })).toBe("own");
    expect(call("msg", { to: "moku", note: "aloha" })).toBe("own");
  });
  test("a named wiki, a named realm and a named layer need the seat", () => {
    expect(call("put", { title: "lar://forge/ha.ka.ba/x", text: "w" })).toBe("seat");
    expect(call("put", { title: "elyncia:lar:///ha.ka.ba/x", text: "w" })).toBe("seat");
    expect(call("get", { title: "x", realm: "elyncia" })).toBe("seat");
    expect(call("put", { title: "x", bag: "personal" })).toBe("seat");
    expect(call("get", { title: "x", recipe: "forge" })).toBe("seat");
    expect(call("rename", { title: "a", to: "lar://forge/ha.ka.ba/b" })).toBe("seat");
  });
  test("a wiki the vessel says the hat carries stays with the worn hat; its realm's acts still take the seat", () => {
    const carries = (slug: string): boolean => slug === "forge";
    const at = (verb: string, params: Record<string, unknown>) => wornReachOf("call", { verb, params }, carries);
    for (const params of [{ title: "lar://forge/ha.ka.ba/x", text: "w" }, { title: "x", recipe: "forge" }]) expect(at("put", params)).toBe("own");
    expect(at("put", { title: "lar://kahu/ha.ka.ba/x" })).toBe("seat");
    expect(at("put", { title: "elyncia:lar://forge/ha.ka.ba/x" })).toBe("seat");
    expect([wornReachOf("init-wiki", { slug: "forge" }, carries), wornReachOf("init-wiki", { slug: "kahu" }, carries), wornReachOf("retire-wiki", { slug: "forge" }, carries), wornReachOf("retire-wiki", { slug: "kahu" }, carries)]).toEqual(["own", "seat", "own", "seat"]);
    for (const verb of ["list-wikis", "share-list", "share-set", "share-apply"]) expect(wornReachOf(verb, {}, carries), verb).toBe("own");
  });
  test("RED: a read of another face's page keeps the seat still however its address spells the face; a write there takes the seat", () => {
    const carries = (slug: string): boolean => slug === "notes";
    for (const title of ["ben:lar:///ha.ka.ba/x", "lar://ben@/ha.ka.ba/x", "ben:lar://notes/ha.ka.ba/x", "lar://ben@notes/ha.ka.ba/x"]) {
      expect([title, ...["get", "put", "delete"].map((verb) => wornReachOf("call", { verb, params: { title } }, carries))]).toEqual([title, "own", "seat", "seat"]);
    }
    expect(call("get", { title: "ben:lar://workbench/ha.ka.ba/x" }), "a wiki the seat's island alone runs").toBe("seat");
  });
  test("a guest leaves a wiki on its own lane, by the bare act and by every spelling of its card", () => {
    expect([wornReachOf("leave-wiki", { slug: "garden" }), FACE_LANE_CHORES.has(callInnerVerbOf("leave-wiki", {}))]).toEqual(["own", true]);
    for (const word of ["wiki leave", "lares wiki leave", "lar:///engine.wiki.leaves", "engine.wiki.leaves"]) {
      expect(call(word, { slug: "garden" }), word).toBe("own");
      expect(FACE_LANE_CHORES.has(callInnerVerbOf("call", { verb: word })), word).toBe(true);
    }
    expect(call("wiki hold", { slug: "garden" })).toBe("seat");
  });
  test("an unknown word takes the seat, and a bind of that word runs nothing", () => {
    expect(call("wiki seat", { name: "x" })).toBe("seat");
    expect(wornReachOf("persona-list", {})).toBe("seat");
    expect(wornReachOf("call", undefined)).toBe("seat");
    expect(call("wiki seat", {}, { bind: true })).toBe("own");
    expect([bindsAlone("call", { bind: true }), bindsAlone("call", { bind: "true" }), bindsAlone("wiki-seat", { bind: true })]).toEqual([true, false, false]);
  });
  test("the calendar and the vessel's own readings answer alike under any hat", () => {
    for (const verb of ["ddate", "realm-clock", "status"]) expect([verb, wornReachOf(verb, {})]).toEqual([verb, "place"]);
  });
});
