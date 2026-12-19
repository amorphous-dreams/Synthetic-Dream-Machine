/**
 * address-fold.test.ts — A SHORE SPEAKS THE ADDRESS, THE VESSEL FOLDS IT ONCE
 * (lar:///ha.ka.ba/memory/rulings/shores-speak-the-address), THROUGH THE ISLAND BOOK ALONE.
 * `lar://<wiki>/<path>` reads as `lar:///<path>` under the wiki's recipe; a path-less authority names the wiki whole; no
 * authority-bearing title lands as a literal title.
 */
import { describe, expect, test } from "vitest";
import { foldAddressParams } from "../src/address-fold.js";
import { readQualifiedLar } from "../src/realm-prefix.js";
import { islandBookOf, islandBookOfRecords, islandLabelTitle } from "../src/spirit-summons.js";

const STREAM = "ha.ka.ba/shrine/spirit/talos-sprite-awakens/talos.crest.hears-ci";
const HOSTLESS = `lar:///${STREAM}`;
const BOOK = islandBookOfRecords([{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("forge", "forge") }]);
const refusal = (params: Record<string, unknown>, book = BOOK) => foldAddressParams(params, book).refusal?.reason;

describe("an absolute title reads in the space its island word binds", () => {
  test("the wiki's word names its recipe; `default` the worn face's wiki", () => {
    expect(foldAddressParams({ title: `lar://forge/${STREAM}` }, BOOK)).toEqual({ params: { title: HOSTLESS, recipe: "forge" } });
    expect(foldAddressParams({ title: `lar://default/${STREAM}`, append: "a line" }, BOOK)).toEqual({ params: { title: HOSTLESS, recipe: "default", append: "a line" } });
    expect(foldAddressParams({ title: `lar://forge/${STREAM}#/intent` }, BOOK)).toEqual({ params: { title: `${HOSTLESS}#/intent`, recipe: "forge" } });
  });

  test("a recipe naming another space refuses as crossed; an unbound word refuses as out of reach", () => {
    expect(refusal({ title: `lar://forge/${STREAM}`, recipe: "default" })).toBe("island-recipe-crossed");
    expect(foldAddressParams({ title: `lar://forge/${STREAM}`, recipe: "forge" }, BOOK).params).toEqual({ title: HOSTLESS, recipe: "forge" });
    expect(refusal({ title: "lar://elsewhere/ha.ka.ba/x" })).toBe("address-out-of-reach");
    expect(foldAddressParams({ title: "lar://elsewhere/ha.ka.ba/x" }, islandBookOf({ labels: { elsewhere: "far-wiki" } }))).toEqual({ params: { title: "lar:///ha.ka.ba/x", recipe: "far-wiki" } });
  });

  test("the handle book reads through who@", () => {
    const book = islandBookOfRecords([{ title: islandLabelTitle("kaimana", "kwln"), owner: "kaimana", slug: "kwln", petname: "kwln-home", who: "kaimana" }]);
    expect(foldAddressParams({ title: `lar://kaimana@kwln/${STREAM}` }, book)).toEqual({ params: { title: HOSTLESS, recipe: "kwln" } });
    expect(refusal({ title: `lar://stranger@kwln/${STREAM}` }, book)).toBe("address-out-of-reach");
  });

  test("a realm prefix rides beside the authority; words the ruling never stands refuse by name; a blank wiki under an owner refuses", () => {
    const book = islandBookOf({ labels: { "kahu:notes": "notes" } });
    expect(foldAddressParams({ title: `kahu:lar://notes/${STREAM}` }, book)).toEqual({ params: { title: HOSTLESS, recipe: "notes" } });
    expect(refusal({ title: `kahu:lar://notes/${STREAM}` })).toBe("address-out-of-reach");
    for (const word of [`lar:lar://forge/${STREAM}`, `kahu:forge:lar://notes/${STREAM}`, `lar://notes.kahu/${STREAM}`]) expect(refusal({ title: word }), word).toBe("address-never-stands");
    expect(refusal({ title: `kahu:lar:///${STREAM}` })).toBe("address-owner-needs-wiki");
  });

  test("no authority-bearing title lands as a literal title: a path off the bearing root, a malformed slug refuse", () => {
    expect(refusal({ title: "lar://forge/not-a-root" })).toBe("address-malformed");
    expect(refusal({ title: "lar://Forge/ha.ka.ba/x" })).toBe("address-malformed");
    expect(refusal({ title: "lar://forge/ha.ka/x" })).toBe("address-malformed");
  });

  test("CONTROL: hostless, plain, session-form and non-string titles pass untouched", () => {
    for (const title of [HOSTLESS, "Room 4", "$:/config/x", "see lar://forge/x for this", "lar://mara:operator@crossroads/operator.weighs.deps"]) {
      expect(foldAddressParams({ title, recipe: "forge" }, BOOK), title).toEqual({ params: { title, recipe: "forge" } });
    }
    expect(foldAddressParams({ title: 3, filter: "[all[]]" }, BOOK)).toEqual({ params: { title: 3, filter: "[all[]]" } });
  });
});

describe("a path-less authority names the wiki whole (the bearing root governs the first path segment, never the authority)", () => {
  test("the reader accepts an empty path and reports the wiki itself; a path with segments still opens on a three-term root", () => {
    expect(readQualifiedLar("lar://forge/")).toMatchObject({ ok: true, lar: { slug: "forge", root: "", path: "" } });
    expect(readQualifiedLar("lar:///")).toMatchObject({ ok: true, lar: { slug: null, root: "", path: "" } });
    expect(readQualifiedLar("kahu:lar://notes/")).toMatchObject({ ok: true, lar: { owner: "kahu", slug: "notes", root: "" } });
    expect(readQualifiedLar("lar://forge/x")).toEqual({ ok: false, refusal: "no-bearing-root" });
    expect(readQualifiedLar("lar://forge")).toEqual({ ok: false, refusal: "no-bearing-root" });
  });

  test("beside filter= it picks the wiki and the title leaves the call; alone it refuses by name", () => {
    expect(foldAddressParams({ title: "lar://forge/", filter: "[tag[x]]" }, BOOK)).toEqual({ params: { filter: "[tag[x]]", recipe: "forge" } });
    expect(foldAddressParams({ title: "lar:///", filter: "[tag[x]]" }, BOOK)).toEqual({ params: { filter: "[tag[x]]" } });
    expect(refusal({ title: "lar://forge/" })).toBe("address-names-a-wiki");
    expect(refusal({ title: "lar:///" })).toBe("address-names-a-wiki");
    expect(refusal({ title: "lar://forge/", filter: "[x]", recipe: "default" })).toBe("island-recipe-crossed");
    expect(refusal({ title: "lar://nowhere/", filter: "[x]" })).toBe("address-out-of-reach");
  });
});
