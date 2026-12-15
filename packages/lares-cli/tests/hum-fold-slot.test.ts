import { describe, expect, test } from "vitest";
import { laneFoldSlot } from "../src/commands/spirit/hum.js";

describe("the lane fold lands talk where the record holds a slot", () => {
  test("a record holding #/open folds its talk there", () => {
    expect(laneFoldSlot(["#/entry", "#/open", "#/work-drives"], null)).toBe("#/open");
  });

  test("a shrine founded without #/open folds its talk into #/work-drives, never refusing on the slot it never had", () => {
    expect(laneFoldSlot(["#/entry", "#/kulana", "#/work-drives"], null)).toBe("#/work-drives");
  });

  test("an asked slot rides as asked", () => {
    expect(laneFoldSlot(["#/entry", "#/kulana", "#/work-drives"], "#/kulana")).toBe("#/kulana");
  });
});
