/** The phase word an island's fault rides: the wiki and the fault's first line, read back whole. */
import { expect, test } from "vitest";
import { islandFaultPhase, readIslandFaultPhase } from "../src/lararium-vessel.js";

test("the word carries the wiki and the fault's first line, and reads back", () => {
  const word = islandFaultPhase("lar:///ha.ka.ba/wikis/herm", "manifest handler threw: TypeError: x.append is not a function\n    at render");
  expect(word).toBe("island-fault lar:///ha.ka.ba/wikis/herm: manifest handler threw: TypeError: x.append is not a function");
  expect(readIslandFaultPhase(word)).toEqual({ wiki: "lar:///ha.ka.ba/wikis/herm", error: "manifest handler threw: TypeError: x.append is not a function" });
});

test("CONTROL: an ordinary phase reads as no fault", () => {
  for (const phase of ["live", "corpus-ready", "island-ready"]) expect(readIslandFaultPhase(phase)).toBeNull();
});
