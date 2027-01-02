/**
 * field-form-agreement — the engine-free form table (`@lararium/mesh/field-form`, `BOOT_FIELD_FORMS`) equals the forms a
 * booted `$tw.Tiddler.fieldModules` declares, and a plugin's list-parsing field module brings its field into members by
 * TW5's own registry, with no house table to edit. The port's parse agrees with the engine's `new $tw.Tiddler`.
 *
 * Research: lar:///ha.ka.ba/memory/research/tw5-field-forms-crdt-bindings
 */
import { describe, expect, test, beforeAll } from "vitest";
import { BOOT_FIELD_FORMS, STAMP_FIELDS, fieldString, formOf, formsOfModules, moduleParse, parseStructure, type FieldModule } from "@lararium/mesh/field-form";

import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";


type Modules = Record<string, FieldModule & { name?: string; stringify?: (v: unknown) => string }>;
type BootedTw = {
  Tiddler: (new (fields: Record<string, unknown>) => { fields: Record<string, unknown>; getFieldString(name: string): string; isDraft(): boolean }) & { fieldModules: Modules };
  utils: { parseStringArray(v: unknown): unknown; stringifyList(v: unknown): string; parseFields(text: string, fields?: Record<string, string>): Record<string, string> };
};
type BootedWiki = { addTiddler(fields: Record<string, unknown>): void; getModificationFields(): Record<string, unknown>; getCreationFields(): Record<string, unknown> };

describe.skipIf(wikiSkip)(`the field forms derive from the booted engine's field modules${skipNote}`, () => {
  let engine: TW5Engine;
  let $tw: BootedTw;

  beforeAll(async () => {
    engine = await bootTestWiki({ tiddlers: [] });
    $tw = engine.$tw as unknown as BootedTw;
  });

  test("RED: the port's form table equals the forms the live registry declares", () => {
    expect(formsOfModules($tw.Tiddler.fieldModules)).toEqual({ ...BOOT_FIELD_FORMS });
  });

  test("RED: instant for created/modified, members for tags/list, structure for JSON text, lines for color/caption and a draft's text, whole for bytes", () => {
    const forms = formsOfModules($tw.Tiddler.fieldModules);
    const json = { title: "J", type: "application/json", text: "{\"a\":1}" };
    expect(formOf(json, "created", forms)).toBe("instant");
    expect(formOf(json, "modified", forms)).toBe("instant");
    expect(formOf(json, "tags", forms)).toBe("members");
    expect(formOf(json, "list", forms)).toBe("members");
    for (const name of ["color", "caption"]) expect(formOf(json, name, forms), name).toBe("lines");
    for (const type of ["text/css", "text/html", "application/javascript", "image/svg+xml", "text/csv", "text/markdown", "text/x-unheard-of"]) expect(formOf({ title: "T", type }, "text", forms), type).toBe("lines");
    for (const type of ["image/png", "application/pdf", "font/woff2"]) expect(formOf({ title: "T", type }, "text", forms), type).toBe("register");
    expect(formOf(json, "text", forms)).toBe("structure");
    const draft = { title: "Draft of 'X'", "draft.of": "X", text: "t" };
    expect(new $tw.Tiddler(draft).isDraft()).toBe(true);
    expect(formOf(draft, "text", forms)).toBe("lines");
  });

  test("RED: the stamp set equals the fields TW5's getModificationFields and getCreationFields write", () => {
    const wiki = (engine.$tw as unknown as { wiki: BootedWiki }).wiki;
    wiki.addTiddler({ title: "$:/status/UserName", text: "operator" });
    const live = [...Object.keys(wiki.getModificationFields()), ...Object.keys(wiki.getCreationFields())].sort();
    expect(live).toEqual([...STAMP_FIELDS].sort());
  });

  test("the structure parse of a dictionary agrees with TW5's own parseFields", () => {
    const text = "a: 1\nb:  two \nc: x: y";
    expect(parseStructure("dictionary", text)).toEqual({ ...$tw.utils.parseFields(text) });
  });

  test("RED: a plugin field module whose parse answers an array derives members in the live registry", () => {
    const modules = $tw.Tiddler.fieldModules;
    modules["shelf"] = { name: "shelf", parse: (v) => $tw.utils.parseStringArray(v), stringify: (v) => $tw.utils.stringifyList(v) };
    try {
      expect(formOf({ title: "S" }, "shelf", formsOfModules(modules))).toBe("members");
    } finally { delete modules["shelf"]; }
    expect(formOf({ title: "S" }, "shelf", formsOfModules(modules))).toBe("lines");
  });

  test("the port's parse and stringify agree with the engine's Tiddler, field by field", () => {
    const fields = { title: "A", created: "20261128010203004", modified: new Date(Date.UTC(2026, 10, 28, 1, 2, 3, 4)), tags: "[[a b]] c c", list: ["x", "y z", "w v"], color: "#fff" };
    const tiddler = new $tw.Tiddler(fields);
    for (const name of Object.keys(fields)) {
      expect(fieldString(name, moduleParse(name, (fields as Record<string, unknown>)[name])), name).toBe(tiddler.getFieldString(name));
    }
  });

  test("RED: a date before the year 1000 writes four year digits as the engine's does, so it reads back as the year it names", () => {
    for (const created of ["00000101000000000", "00450607080910011", "-00450607080910011", "09991231235959999"]) {
      const ours = fieldString("created", moduleParse("created", created));
      expect(ours, created).toBe(new $tw.Tiddler({ title: "A", created }).getFieldString("created"));
      expect(ours, created).toBe(created);
    }
  });

  test("RED: a door's Date and an island's TW5 string, rested in the store, wave into the VM as one valid Date", async () => {
    const handle = await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc());
    const store = new AutomergeDocStore(handle, "working");
    const instant = new Date(Date.UTC(2026, 10, 28, 10, 0, 0, 7));
    await store.put({ tiddler: { title: "By Door", modified: instant } }, { kind: "lares-verb", requestId: "door" });
    await store.put({ tiddler: { title: "By Island", modified: "20261128100000007" } }, { kind: "tw-local", instanceId: "island" });
    for (const title of ["By Door", "By Island"]) {
      const tiddler = new $tw.Tiddler({ ...(await store.get(title))!.tiddler });
      expect((tiddler.fields["modified"] as Date).getTime(), title).toBe(instant.getTime());
      expect(tiddler.getFieldString("modified"), title).toBe("20261128100000007");
    }
  });
});
