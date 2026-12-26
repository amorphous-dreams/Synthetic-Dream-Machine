import { describe, expect, test } from "vitest";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { expandMemeRefs } from "../src/deserializer.js";

const PAGE = "lar:///t/page";
const call = (slot: string): string => `<<~ kahea ahu slot=\`${PAGE}${slot}\`>>`;
/** The file a small family draws: the root's text, then each section's. */
const drawn = (root: string, sections: Record<string, string>): string => {
  const records = new Map([[PAGE, { title: PAGE, type: CARRIER_TYPE, text: root }],
    ...Object.entries(sections).map(([slot, text]) => [PAGE + slot, { title: PAGE + slot, type: CARRIER_TYPE, text }] as const)]);
  return expandMemeRefs((title) => records.get(title) as never, PAGE)!;
};
const times = (text: string, part: string): number => text.split(part).length - 1;

describe("a file draws each section once, where its family holds it", () => {
  test("a section that mentions its neighbour keeps the short call, and the neighbour's body stands once", () => {
    const file = drawn(`${call("#/hall")}\n\n${call("#/hearth")}`, { "#/hall": `the hall opens on ${call("#/hearth")}`, "#/hearth": "a small fire" });
    expect(file).toContain("the hall opens on <<~ kahea ahu slot=`#/hearth`>>");
    expect(times(file, "a small fire")).toBe(1);
  });

  test("two sections that mention each other still draw, each once", () => {
    const file = drawn(`${call("#/hall")}\n\n${call("#/hearth")}`, { "#/hall": `one ${call("#/hearth")}`, "#/hearth": `two ${call("#/hall")}` });
    expect([times(file, "one "), times(file, "two ")]).toEqual([1, 1]);
  });

  test("a section called twice by its own parent stands once, and a call after it stays a call", () => {
    const file = drawn(`${call("#/hall")}\n\nagain: ${call("#/hall")}`, { "#/hall": "the hall" });
    expect(times(file, "the hall")).toBe(1);
    expect(file).toContain("again: <<~ kahea ahu slot=`#/hall`>>");
  });

  test("a section only a neighbour calls draws where that neighbour calls it", () => {
    const file = drawn(call("#/hall"), { "#/hall": `in here: ${call("#/hearth")}`, "#/hearth": "a small fire" });
    expect(times(file, "a small fire")).toBe(1);
  });

  test("a section calling itself keeps its call", () => {
    const file = drawn(call("#/hall"), { "#/hall": `round ${call("#/hall")}` });
    expect(times(file, "round ")).toBe(1);
  });
});
