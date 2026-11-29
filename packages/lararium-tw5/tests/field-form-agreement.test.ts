/**
 * field-form-agreement — the engine-free form table (`@lararium/mesh/field-form`, `BOOT_FIELD_FORMS`) equals the forms a
 * booted `$tw.Tiddler.fieldModules` declares, and a plugin's list-parsing field module brings its field into members by
 * TW5's own registry, with no house table to edit. The port's parse agrees with the engine's `new $tw.Tiddler`.
 *
 * Research: lar:///ha.ka.ba/kahua/memory/research/tw5-field-forms-crdt-bindings
 */
import { describe, expect, test, beforeAll } from "vitest";
import { BOOT_FIELD_FORMS, fieldString, formOf, formsOfModules, moduleParse, type FieldModule } from "@lararium/mesh/field-form";

import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";

type Modules = Record<string, FieldModule & { name?: string; stringify?: (v: unknown) => string }>;
type BootedTw = {
  Tiddler: (new (fields: Record<string, unknown>) => { fields: Record<string, unknown>; getFieldString(name: string): string; isDraft(): boolean }) & { fieldModules: Modules };
  utils: { parseStringArray(v: unknown): unknown; stringifyList(v: unknown): string };
};

describe.skipIf(wikiSkip)(`the field forms derive from the booted engine's field modules${skipNote}`, () => {
  let engine: TW5Engine;
  let $tw: BootedTw;

  beforeAll(async () => {
    engine = await bootTestWiki({ tiddlers: [] });
    $tw = engine.$tw as unknown as BootedTw;
  }, 120_000);

  test("RED: the port's form table equals the forms the live registry declares", () => {
    expect(formsOfModules($tw.Tiddler.fieldModules)).toEqual({ ...BOOT_FIELD_FORMS });
  });

  test("RED: instant for created/modified, members for tags/list, register for color/caption/JSON text, characters for a draft's text", () => {
    const forms = formsOfModules($tw.Tiddler.fieldModules);
    const json = { title: "J", type: "application/json", text: "{\"a\":1}" };
    expect(formOf(json, "created", forms)).toBe("instant");
    expect(formOf(json, "modified", forms)).toBe("instant");
    expect(formOf(json, "tags", forms)).toBe("members");
    expect(formOf(json, "list", forms)).toBe("members");
    for (const name of ["color", "caption", "text"]) expect(formOf(json, name, forms), name).toBe("register");
    const draft = { title: "Draft of 'X'", "draft.of": "X", text: "t" };
    expect(new $tw.Tiddler(draft).isDraft()).toBe(true);
    expect(formOf(draft, "text", forms)).toBe("characters");
  });

  test("RED: a plugin field module whose parse answers an array derives members in the live registry", () => {
    const modules = $tw.Tiddler.fieldModules;
    modules["shelf"] = { name: "shelf", parse: (v) => $tw.utils.parseStringArray(v), stringify: (v) => $tw.utils.stringifyList(v) };
    try {
      expect(formOf({ title: "S" }, "shelf", formsOfModules(modules))).toBe("members");
    } finally { delete modules["shelf"]; }
    expect(formOf({ title: "S" }, "shelf", formsOfModules(modules))).toBe("register");
  });

  test("the port's parse and stringify agree with the engine's Tiddler, field by field", () => {
    const fields = { title: "A", created: "20261128010203004", modified: new Date(Date.UTC(2026, 10, 28, 1, 2, 3, 4)), tags: "[[a b]] c c", list: ["x", "y z", "w v"], color: "#fff" };
    const tiddler = new $tw.Tiddler(fields);
    for (const name of Object.keys(fields)) {
      expect(fieldString(name, moduleParse(name, (fields as Record<string, unknown>)[name])), name).toBe(tiddler.getFieldString(name));
    }
  });
});
