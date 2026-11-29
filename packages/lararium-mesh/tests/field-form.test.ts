/**
 * field-form — each field's form reads off TW5's own field modules (instant · members · register), and characters off
 * `isDraft` (the record holds `draft.of`); never off a value's shape. The engine-free stand-in (`BOOT_FIELD_FORMS`) answers
 * where no engine runs; `lararium-tw5/tests/field-form-agreement.test.ts` pins it to a booted `$tw.Tiddler.fieldModules`.
 *
 * Research: lar:///ha.ka.ba/kahua/memory/research/tw5-field-forms-crdt-bindings
 */
import { describe, test, expect } from "vitest";
import { BOOT_FIELD_FORMS, fieldString, formOf, formOfModule, formsOfModules, moduleParse, parseTitleList, readValue, spliceMembers, stringifyList, type MemberList } from "../src/field-form.js";

/** A plain array that records the ops a change proxy would take. */
function recorded(start: string[]): { list: MemberList & string[]; ops: string[] } {
  const ops: string[] = [];
  const list = [...start] as unknown as MemberList & string[];
  Object.assign(list, {
    insertAt(i: number, ...v: unknown[]) { ops.push(`+${i}:${v.join(",")}`); (list as string[]).splice(i, 0, ...(v as string[])); },
    deleteAt(i: number, c = 1) { ops.push(`-${i}`); (list as string[]).splice(i, c); },
  });
  return { list, ops };
}

describe("field-form", () => {
  test("RED: the boot fields take their module's form; every other field rides a register", () => {
    const fields = { title: "T", text: "{\"a\":1}", type: "application/json" };
    expect(formOf(fields, "created")).toBe("instant");
    expect(formOf(fields, "modified")).toBe("instant");
    expect(formOf(fields, "tags")).toBe("members");
    expect(formOf(fields, "list")).toBe("members");
    for (const name of ["color", "caption", "text", "title", "type", "modifier", "draft.of"]) expect(formOf(fields, name), name).toBe("register");
  });

  test("RED: a draft's text takes characters (TW5's isDraft: the record holds draft.of); its other fields keep their forms", () => {
    const draft = { title: "Draft of 'X'", "draft.of": "X", "draft.title": "X", text: "typing" };
    expect(formOf(draft, "text")).toBe("characters");
    expect(formOf(draft, "tags")).toBe("members");
    expect(formOf(draft, "caption")).toBe("register");
  });

  test("RED: a module's form reads off what its parse answers; a module that parses nothing rides a register", () => {
    expect(formOfModule({ parse: (v) => parseTitleList(v) })).toBe("members");
    expect(formOfModule({ parse: (v) => moduleParse("created", v) })).toBe("instant");
    expect(formOfModule({})).toBe("register");
    expect(formOfModule(undefined)).toBe("register");
    expect(formsOfModules({ shelf: { parse: (v) => parseTitleList(v) }, color: {}, modified: { parse: (v) => moduleParse("modified", v) } }))
      .toEqual({ shelf: "members", modified: "instant" });
  });

  test("the port's forms match the port's own parse (one table, one port)", () => {
    expect(formsOfModules(Object.fromEntries(Object.keys(BOOT_FIELD_FORMS).map((name) => [name, { parse: (v: unknown) => moduleParse(name, v) }]))))
      .toEqual({ ...BOOT_FIELD_FORMS });
  });

  test("the shore form: a Date and a list stringify as TW5 writes them; U+00A0 stays unbracketed", () => {
    expect(fieldString("modified", new Date(Date.UTC(2026, 10, 28, 1, 2, 3, 4)))).toBe("20261128010203004");
    expect(fieldString("tags", ["a b", "c d", "e"])).toBe("[[a b]] c d e");
    expect(stringifyList(["x y"])).toBe("[[x y]]");
    expect(fieldString("caption", "plain")).toBe("plain");
  });

  test("the members write op: spliceMembers reaches the next value and keeps the common run untouched", () => {
    const { list, ops } = recorded(["A", "B", "C"]);
    spliceMembers(list, ["X", "A", "C", "Y"], (v) => v, (m) => m);
    expect([...list]).toEqual(["X", "A", "C", "Y"]);
    expect(ops).toEqual(["+0:X", "-2", "+3:Y"]);   // A and C never move
    const moved = recorded(["A", "B"]);
    spliceMembers(moved.list, ["B", "A"], (v) => v, (m) => m);
    expect([...moved.list]).toEqual(["B", "A"]);
  });

  test("the members read: TW5's own list invariant, parse(stringify(x)), keeps each member at its first place", () => {
    expect(readValue("tags", ["X", "A", "X", "B", "A"])).toEqual(["X", "A", "B"]);
    expect(readValue("list", ["a b", "c", "a b"])).toEqual(["a b", "c"]);
    expect(readValue("tags", "[[a b]] c")).toEqual(["a b", "c"]);       // a string an older write rested
    expect(readValue("caption", ["kept", "kept"])).toEqual(["kept", "kept"]);   // a register reads as it rests
  });
});
