/**
 * memory-profile — one schema binds every memory-stage profile (working-memory-stage#/profiles, wave memory-stage-profile-roots):
 * the face and realm records the house skin ships read through the same fold and differ in values alone; a missing, unbound or
 * invalid profile faults with its runnable cure; a changed value moves the digest and leaves earlier previews stale; the
 * appointments stay visible, and no shipped profile appoints anyone. RED-FIRST: written before the fold, by memory-stage.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test, beforeAll } from "vitest";
import {
  FACE_PROFILE, MEMORY_PROFILE_BINDING, MEMORY_SCHEMA, REALM_PROFILE, profileOf, schemaOf, stageRead, stalePreviews,
} from "../src/memory-profile.js";
import { LARARIUM_MODULES, skinOfModule } from "../plugin-build/skins.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";

const ISLAND = path.join(new URL("..", import.meta.url).pathname, "tiddlers-lararium");

/** A shipped `.tid` record as fields: the header lines, then the text. */
function tidFields(file: string): Record<string, string> {
  const raw = readFileSync(path.join(ISLAND, file), "utf8");
  const cut = raw.indexOf("\n\n");
  const fields: Record<string, string> = {};
  for (const line of raw.slice(0, cut).split("\n")) {
    const at = line.indexOf(":");
    fields[line.slice(0, at)] = line.slice(at + 1).trim();
  }
  fields["text"] = raw.slice(cut + 2);
  return fields;
}

const SCHEMA = tidFields("memory-stage-schema.tid");
const FACE = tidFields("memory-stage-profile-face.tid");
const REALM = tidFields("memory-stage-profile-realm.tid");
const schema = schemaOf(SCHEMA["text"]!);

describe("the schema and the shipped profiles", () => {
  test("RED 1: the schema names three tenses and every logical field of #/profiles, faultless", () => {
    expect(SCHEMA["title"]).toBe(MEMORY_SCHEMA);
    expect([...schema.kinds]).toEqual([["holding", "present"], ["working", "progressive"], ["log", "past"]]);
    expect(schema.faults).toEqual([]);
    expect([...schema.entries]).toContainEqual(["outside", ["name", "field", "filter"]]);
    for (const name of ["memory-profile", "version", "wiki", "kinds", "log-home", "fold-events", "protected-kinds", "scent-mode", "ash-home", "retention-root", "frontier-policy"]) {
      expect(schema.fields.map((rule) => rule.name)).toContain(name);
    }
    for (const name of ["keeper", "familiar", "dissent-route"]) expect(schema.fields.map((rule) => rule.name)).not.toContain(name);
  });

  test("RED 2: the face and the realm read through one fold, faultless, and differ in values alone", () => {
    const face = profileOf(FACE_PROFILE, FACE, schema);
    const realm = profileOf(REALM_PROFILE, REALM, schema);
    expect(FACE["title"]).toBe(FACE_PROFILE);
    expect(REALM["title"]).toBe(REALM_PROFILE);
    expect(face.faults).toEqual([]);
    expect(realm.faults).toEqual([]);
    expect(Object.keys(face.values)).toEqual(Object.keys(realm.values));
    expect(face.values["kinds"]).toBe("holding working log");
    expect(realm.values["kinds"]).toBe("holding working");
    expect(face.values["log-home"]).toBe("wiki");
    expect(realm.values["log-home"]).toBe("git");
    expect(realm.values["fold-events"]).toBe("never");
    expect(face.digest).not.toBe(realm.digest);
  });

  test("RED 3: the appointments burn: the schema carries no appointment role and no profile appoints", () => {
    expect(schema.fields.map((rule) => rule.role)).not.toContain("appointment");
  });
});

describe("fail closed", () => {
  test("RED 4: an absent profile, an absent schema and an unbound wiki each fault with a cure", () => {
    expect(profileOf(FACE_PROFILE, undefined, schema).faults.map((f) => f.code)).toEqual(["profile-absent"]);
    expect(schemaOf(null).faults.map((f) => f.code)).toEqual(["schema-absent"]);
    expect(profileOf(FACE_PROFILE, FACE, schemaOf(null)).faults.map((f) => f.code)).toContain("schema-absent");
    const unbound = stageRead((title) => (title === MEMORY_SCHEMA ? SCHEMA : undefined), "");
    expect(unbound.profile.faults.map((f) => f.code)).toEqual(["profile-unbound"]);
    expect(unbound.profile.faults[0]!.cure).toContain(`lares put title=${MEMORY_PROFILE_BINDING}`);
    const bound = stageRead((title) => (title === MEMORY_SCHEMA ? SCHEMA : title === MEMORY_PROFILE_BINDING ? { text: FACE_PROFILE } : title === FACE_PROFILE ? FACE : undefined), "");
    expect(bound.profile.title).toBe(FACE_PROFILE);
    expect(bound.profile.faults).toEqual([]);
  });

  test("RED 5: a blank required field, a value outside its set, an unknown kind and a stray line each fault", () => {
    const codes = (fields: Record<string, string>): string[] => profileOf(FACE_PROFILE, fields, schema).faults.map((f) => `${f.code}:${f.detail.split(" ").slice(1, 2).join("")}`);
    expect(codes({ ...FACE, "scent-mode": "" })).toEqual(["field-missing:carries"]);
    expect(profileOf(FACE_PROFILE, { ...FACE, "scent-mode": "always" }, schema).faults[0]!.code).toBe("field-invalid");
    expect(profileOf(FACE_PROFILE, { ...FACE, kinds: "holding dream" }, schema).faults[0]!.detail).toContain(`"dream"`);
    expect(profileOf(FACE_PROFILE, { ...FACE, text: `${FACE["text"]}\nPIN everything\n` }, schema).faults[0]!.code).toBe("profile-line-invalid");
    const bare = profileOf(FACE_PROFILE, { ...FACE, text: "" }, schema).faults.map((f) => f.code);
    expect(bare).toEqual(["roots-absent", "reach-absent"]);
    for (const fault of profileOf(FACE_PROFILE, { ...FACE, "scent-mode": "" }, schema).faults) expect(fault.cure).toMatch(/^lares (put|get) /);
  });

  test("RED 6: a changed value moves the digest and leaves an earlier preview stale; comments and blank lines move nothing", () => {
    const face = profileOf(FACE_PROFILE, FACE, schema);
    const preview = { title: "lar:///ha.ka.ba/memory/work/x#/preview", fields: { profile: FACE_PROFILE, "profile-digest": face.digest } };
    expect(stalePreviews(face, [preview])).toEqual([]);
    const moved = profileOf(FACE_PROFILE, { ...FACE, "scent-mode": "observe" }, schema);
    expect(moved.digest).not.toBe(face.digest);
    expect(stalePreviews(moved, [preview])).toEqual([preview.title]);
    expect(stalePreviews(face, [{ title: "other", fields: { profile: REALM_PROFILE, "profile-digest": face.digest } }, { title: "bare", fields: undefined }])).toEqual(["other", "bare"]);
    expect(profileOf(FACE_PROFILE, { ...FACE, text: `# a note\n\n${FACE["text"]}` }, schema).digest).toBe(face.digest);
  });
});

describe("the house skin classes the operator", () => {
  test("RED 7: filters/memory-stage rides the house skin", () => {
    const title = "lar:///ha.ka.ba/lararium/tw5/filters/memory-stage";
    expect(LARARIUM_MODULES).toContain(title);
    expect(skinOfModule(title).name).toBe("lararium");
  });
});

describe.skipIf(wikiSkip)(`the profile reads in a booted house wiki${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });

  test("RED 8: the skin ships the schema and both profiles; an unbound wiki faults; a binding reads the face faultless", () => {
    expect(e.wiki.getTiddler(MEMORY_SCHEMA)).toBeDefined();
    expect(e.wiki.filterTiddlers(`[lares.profile[faults],[${REALM_PROFILE}]]`)).toEqual([]);
    expect(e.wiki.filterTiddlers("[lares.profile[]]").join("\n")).toContain("FAULT profile-unbound");
    e.setTiddler({ title: MEMORY_PROFILE_BINDING, text: FACE_PROFILE });
    expect(e.wiki.filterTiddlers("[lares.profile[]]")).toEqual([]);
    expect(e.wiki.filterTiddlers("[lares.profile[digest]]")[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(() => e.wiki.filterTiddlers("[lares.profile[appointments]]")).toThrow(/unknown view/);
    expect(() => e.wiki.filterTiddlers("[lares.profile[colour]]")).toThrow(/unknown view/);
  });
});

describe("native profile tiddlers", () => {
  test("ordered tiddlers fold without parsing the profile text, and every field or order change moves the digest", async () => {
    const { profileOfEntries } = await import("../src/memory-profile.js");
    const root = { title: "entry/root", fields: { tags: [FACE_PROFILE], "memory-kind": "root", name: "course", filter: "[[a]] [tag[b]]" } };
    const reach = { title: "entry/reach", fields: { tags: [FACE_PROFILE], "memory-kind": "reach", prefix: "lar:///" } };
    const fields = { ...FACE, text: "A wikitext view, not a line grammar" };
    const p = profileOfEntries(FACE_PROFILE, fields, schema, [root, reach]);
    expect(p.faults).toEqual([]);
    expect(p.roots).toEqual([{ cls: "course", filter: "[[a]] [tag[b]]" }]);
    expect(p.reach).toEqual(["lar:///"]);
    expect(profileOfEntries(FACE_PROFILE, fields, schema, [reach, root]).digest).not.toBe(p.digest);
    expect(profileOfEntries(FACE_PROFILE, fields, schema, [{ ...root, fields: { ...root.fields, filter: "[[c]]" } }, reach]).digest).not.toBe(p.digest);
    expect(profileOfEntries(FACE_PROFILE, fields, schema, [{ ...root, fields: undefined }, reach]).faults.map(f => f.code)).toContain("profile-tiddler-invalid");
    expect(profileOfEntries(FACE_PROFILE, fields, schema, [{ ...root, fields: { ...root.fields, tags: [] } }, reach]).faults.map(f => f.code)).toContain("profile-tiddler-invalid");
  });
});


test("stage reads listed native entries in order and fails closed on a missing entry", () => {
  const root = "entry root", reach = "entry/reach";
  const records: Record<string, Record<string, unknown>> = {
    [MEMORY_SCHEMA]: SCHEMA,
    [FACE_PROFILE]: { ...FACE, text: "A view, not a grammar", list: `[[${root}]] ${reach}` },
    [root]: { tags: [FACE_PROFILE], "memory-kind": "root", name: "course", filter: "[[a]]" },
    [reach]: { tags: [FACE_PROFILE], "memory-kind": "reach", prefix: "lar:///" },
  };
  const read = () => stageRead(title => records[title], FACE_PROFILE).profile;
  const first = read();
  expect(first.faults).toEqual([]);
  expect(first.roots[0]?.filter).toBe("[[a]]");
  records[root] = { ...records[root], filter: "[[b]]" };
  expect(read().digest).not.toBe(first.digest);
  delete records[root];
  expect(read().faults.map(f => f.code)).toContain("profile-tiddler-invalid");
});

test("a listed entry and its profile tag may each hold a single ]", () => {
  const profile = "profile ] one", root = "entry ] root", reach = "entry/reach";
  const records: Record<string, Record<string, unknown>> = {
    [MEMORY_SCHEMA]: SCHEMA,
    [profile]: { ...FACE, title: profile, text: "", list: `[[${root}]] ${reach}` },
    [root]: { tags: `[[${profile}]]`, "memory-kind": "root", name: "course", filter: "[[a]]" },
    [reach]: { tags: `[[${profile}]]`, "memory-kind": "reach", prefix: "lar:///" },
  };
  const read = stageRead(title => records[title], profile).profile;
  expect(read.faults).toEqual([]);
  expect(read.roots).toEqual([{ cls: "course", filter: "[[a]]" }]);
});

describe.skipIf(wikiSkip)(`native profile view in a booted wiki${skipNote}`, () => {
  test("renders ordered entries, faults and the pin count", async () => {
    const e = await bootTestWiki();
    const template = tidFields("memory-stage-profile-view.tid");
    e.setTiddler(template);
    const title = "test/profile", root = "test/root", reach = "test/reach";
    e.setTiddler({ ...FACE, title, text: "", list: `${root} ${reach}` });
    e.setTiddler({ title: root, tags: title, "memory-kind": "root", name: "course", filter: "[[test/pin]]" });
    e.setTiddler({ title: reach, tags: title, "memory-kind": "reach", prefix: "test/" });
    e.setTiddler({ title: "test/pin", text: "" });
    const render = (): string => e.wiki.renderTiddler("text/html", template["title"]!, { variables: { currentTiddler: title } });
    const html = render();
    expect(html.indexOf(root)).toBeLessThan(html.indexOf(reach));
    expect(html).toContain("Pins: 1");
    e.wiki.deleteTiddler(root);
    const faulted = render();
    expect(faulted).toContain("profile-tiddler-invalid");
    expect(faulted).not.toContain("Pins:");
  });
});


test("the schema's native entry requirements fail closed", async () => {
  const { profileOfEntries } = await import("../src/memory-profile.js");
  const root = { title: "root", fields: { tags: [FACE_PROFILE], "memory-kind": "root", name: "course", filter: "[[x]]" } };
  const reach = { title: "reach", fields: { tags: [FACE_PROFILE], "memory-kind": "reach", prefix: "lar:///" } };
  const restricted = schemaOf(SCHEMA["text"]!.replace("ENTRY root name filter", "ENTRY root name filter reason"));
  const invalid = profileOfEntries(FACE_PROFILE, FACE, restricted, [root, reach]);
  expect(invalid.faults.map(f => f.code)).toContain("profile-tiddler-invalid");
  expect(schemaOf(SCHEMA["text"]! + "\nROW root name\n").faults.map(f => f.code)).toContain("schema-line-invalid");
});
