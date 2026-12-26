import { describe, expect, test } from "vitest";
import { readCapturedMarks } from "../src/captured-marks.js";

describe("captured session marks", () => {
  test("keeps typed spans and distinguishes modern and historical frames", () => {
    const text = '<<~ set lares=`aim` from=`lar:///a.b.c`>>\nInk-Clerk (Lorekeeper): ->✶ A pebble.\n<<~ set hud="yield">>\n<<~ oracle throw=`↯1 ✲ ⚀(1) ⁂:◇`>>';
    const result = readCapturedMarks(text);
    expect(result.marks.map(m => [m.kind, m.grade, m.grammar])).toEqual([
      ["frame", "clean", "set-lares"], ["persona", "clean", "persona-role"],
      ["phase", "clean", "ooda-ha"], ["frame", "clean", "set-hud"],
      ["oracle", "clean", "oracle-throw"],
    ]);
    for (const mark of result.marks) expect(text.slice(mark.start, mark.end)).toBe(mark.raw);
  });
  test("keeps unclosed calls as water and resumes at the next mark", () => {
    const text = '<<~ set lares=`aim`\n\nA pebble rolls.\n<<~ set lares=`yield`>>';
    const result = readCapturedMarks(text);
    expect(result.marks.some(m => m.grade === "water" && m.raw.includes('<<~ set'))).toBe(true);
    expect(result.marks.some(m => m.kind === "frame" && m.raw.includes('yield') && m.grade === "clean")).toBe(true);
  });
  test("ignores quoted marks and counts ordinary water without assigning a sender", () => {
    const text = '```\n<<~ set lares=`aim`>>\n->↺\n```\nA stone.';
    const result = readCapturedMarks(text);
    expect(result.marks).toEqual([]);
    expect(result.water).toBeGreaterThan(0);
    expect(result).not.toHaveProperty("sender");
  });
  test("reads historical vector calls and marks noncanonical spelling as repaired", () => {
    const text = '<<~ aim lar:///a.b.c -> lar:///d.e.f >>\n<<~ lares yield lar:///a.b.c -> ? >>\n<<~ set lares="aim">>';
    expect(readCapturedMarks(text).marks.map(m => [m.grammar, m.grade, m.value])).toEqual([
      ["bare-vector", "clean", "aim"], ["lares-vector", "clean", "yield"], ["set-lares", "repaired", "aim"],
    ]);
  });
  test("never reads phases from sigil attributes or code and preserves malformed bytes", () => {
    const text = '<<~ set lares=`aim` note=`->↺`>>\n`->✶`\n<<~ oracle throw=`bad`';
    const result = readCapturedMarks(text);
    expect(result.marks.filter(m => m.kind === "phase")).toEqual([]);
    expect(result.marks.at(-1)?.grade).toBe("water");
    expect(result.marks.at(-1)?.raw).toBe('<<~ oracle throw=`bad`');
  });

  test("recognizes bare known names as partial and keeps arbitrary notes as prose", () => {
    const result = readCapturedMarks('Lares: A grain.\nNote: A cloud.');
    expect(result.marks.map(m => [m.raw, m.grade, m.grammar])).toEqual([["Lares:", "repaired", "persona-name"]]);
  });
  test("resumes after a broken tick and does not grade the swallowed prose clean", () => {
    const text = '<<~ set lares=`aim\n\nA red leaf.\n<<~ set lares=`yield`>>';
    const result = readCapturedMarks(text);
    expect(result.marks[0]?.grade).toBe("water");
    expect(result.marks.at(-1)?.value).toBe("yield");
    expect(result.water).toBeGreaterThanOrEqual('A red leaf.'.length);
  });

  test("grades a malformed oracle throw as a partial reading", () => {
    const mark = readCapturedMarks('<<~ oracle throw="not a throw">>').marks[0];
    expect([mark?.kind, mark?.grade, mark?.raw]).toEqual(["oracle", "repaired", '<<~ oracle throw="not a throw">>']);
  });

  test("leaves a parenthetical sentence as prose", () => {
    const result = readCapturedMarks('We packed two crates (both damp):\nThe lid sticks (again):');
    expect(result.marks).toEqual([]);
  });

  test("grades role headers by how well they fit the house", () => {
    const result = readCapturedMarks('Lares (Ferryman):\nBrine (Scryer):\nBrine (Cook):\n**Lares:** A shell.');
    expect(result.marks.map(m => [m.value, m.grade, m.grammar])).toEqual([
      ["Lares", "clean", "persona-role"], ["Brine", "clean", "persona-role"],
      ["Brine", "repaired", "persona-role"], ["Lares", "repaired", "persona-name"],
    ]);
  });
});
