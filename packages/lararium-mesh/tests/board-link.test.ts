/** Which Nexuses each end of a link names, so the right public boards ride it. */
import { expect, test } from "vitest";
import { nexusesOnLink } from "../src/board-link.js";

const ours = "nexus-aaaa", theirs = "nexus-bbbb", key = "ab".repeat(32);
const pin = (name: string) => ({ nexus: Buffer.from(name, "utf8").toString("hex") });

test("a device that joined a chartered Nexus names it when it calls, though it carries the charter", () => {
  expect(nexusesOnLink("caller", { scope: ours, kind: "charter" }, key, pin(ours))).toEqual([ours]);
  expect(nexusesOnLink("caller", { scope: ours, kind: "anchor" }, key, pin(ours))).toEqual([ours]);
});
test("a founder or a lone vessel that calls another Nexus names that one, never its own", () => {
  expect(nexusesOnLink("caller", { scope: ours, kind: "charter" }, key, pin(theirs))).toEqual([theirs]);
  expect(nexusesOnLink("caller", { scope: key, kind: "own" }, key, pin(theirs))).toEqual([theirs]);
  expect(nexusesOnLink("caller", { scope: ours, kind: "charter" }, key, null)).toEqual([]);
});
test("the end that answers names the Nexus it stands in", () => {
  expect(nexusesOnLink("answerer", { scope: ours, kind: "charter" }, key, pin(theirs))).toEqual([ours]);
});
