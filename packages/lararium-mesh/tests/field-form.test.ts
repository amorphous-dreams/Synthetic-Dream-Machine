/**
 * field-form — each field's form reads off TW5's own field modules (instant · members · register), and characters off
 * `isDraft` (the record holds `draft.of`); never off a value's shape. The engine-free stand-in (`BOOT_FIELD_FORMS`) answers
 * where no engine runs; `lararium-tw5/tests/field-form-agreement.test.ts` pins it to a booted `$tw.Tiddler.fieldModules`.
 *
 */
import { describe, test, expect } from "vitest";
import { BOOT_FIELD_FORMS, STAMP_FIELDS, fieldString, formOf, formOfModule, formsOfModules, moduleParse, parseStructure, parseTitleList, readFields, readValue, spliceItems, spliceMembers, stringifyList, structureText, type MemberList } from "../src/field-form.js";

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
  test("RED: the boot fields take their module's form; every other field rests as its lines", () => {
    const fields = { title: "T", text: "{\"a\":1}", type: "application/json" };
    expect(formOf(fields, "created")).toBe("instant");
    expect(formOf(fields, "modified")).toBe("instant");
    expect(formOf(fields, "tags")).toBe("members");
    expect(formOf(fields, "list")).toBe("members");
    for (const name of ["color", "caption", "title", "type", "modifier", "draft.of"]) expect(formOf(fields, name), name).toBe("lines");
    expect(formOf(fields, "text")).toBe("structure");                                       // a json tiddler's text
    expect(formOf({ title: "T", type: "application/x-tiddler-dictionary" }, "text")).toBe("structure");
    expect(formOf({ title: "T", type: "text/vnd.tiddlywiki" }, "text")).toBe("lines");
    expect(formOf({ title: "T", type: "image/png" }, "text"), "bytes rest whole").toBe("register");
    expect(formOf({ title: "T", type: "application/json", "plugin-type": "plugin" }, "text")).toBe("register");
  });

  test("RED: a draft's text rests as its lines, a structure's draft too (TW5's isDraft: the record holds draft.of); its other fields keep their forms", () => {
    const draft = { title: "Draft of 'X'", "draft.of": "X", "draft.title": "X", text: "typing" };
    expect(formOf(draft, "text")).toBe("lines");
    expect(formOf({ ...draft, type: "application/json" }, "text")).toBe("lines");
    expect(formOf(draft, "tags")).toBe("members");
    expect(formOf(draft, "caption")).toBe("lines");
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

  test("the structure form: json text parses to its container, a dictionary to its keys; text TW5's parser would lose rests a register", () => {
    expect(parseStructure("json", '[{"title":"A"}]')).toEqual([{ title: "A" }]);
    expect(parseStructure("json", '{"a":1}')).toEqual({ a: 1 });
    for (const bad of ["{not json", "3", '"x"', "null", '{"__proto__":{"x":1}}', ""]) expect(parseStructure("json", bad), bad).toBeUndefined();
    expect(parseStructure("dictionary", "a: 1\nb:  two ")).toEqual({ a: "1", b: "two" });
    for (const bad of ["a: 1\n# note\nb: 2", "no colon here", "a: 1\na: 2", ""]) expect(parseStructure("dictionary", bad), bad).toBeUndefined();
  });

  test("the structure render: one canonical text (keys sorted, json compact), so a read and a send compare as one", () => {
    const json = { title: "T", type: "application/json" };
    expect(structureText(json, '[ { "title" : "A", "b": 1 } ]')).toBe('[{"b":1,"title":"A"}]');
    expect(structureText(json, { z: 1, a: [2] })).toBe('{"a":[2],"z":1}');
    expect(structureText(json, "{not json")).toBe("{not json");
    expect(structureText({ type: "application/x-tiddler-dictionary" }, { b: "2", a: "1" })).toBe("a: 1\nb: 2");
    expect(readFields({ title: "H", type: "application/json", text: [{ title: "A" }], tags: ["x", "x"] })).toEqual({ title: "H", type: "application/json", text: '[{"title":"A"}]', tags: ["x"] });
  });

  test("spliceItems compares items whole by their key; the stamp set names TW5's modification and creation fields", () => {
    const { list, ops } = recorded(['{"t":"A"}', '{"t":"B"}']);
    spliceItems(list, [{ t: "A" }, { t: "C" }], (v) => (typeof v === "string" ? v : JSON.stringify(v)), (v) => v, (v) => JSON.stringify(v));
    expect([...list]).toEqual(['{"t":"A"}', '{"t":"C"}']);
    expect(ops).toEqual(['+1:{"t":"C"}', "-2"]);
    expect([...STAMP_FIELDS].sort()).toEqual(["created", "creator", "modified", "modifier"]);
  });
});
