/**
 * realm-prefix.test.ts — a realm prefixes the crossing (lar:///ha.ka.ba/memory/rulings/realm-prefixes-the-crossing): one read of
 * `[<owner>:]lar://[<who>@][<slug>]/…`, the carriage prefixing a reference that leaves its realm, the reader stripping only its own.
 */
import { describe, expect, test } from "vitest";
import {
  carriedRef, ownerPetnameRefusal, qualifiedLarOf, qualifiedLarText, placelessTitle, readQualifiedLar, realmOfRecord,
} from "../src/realm-prefix.js";
import * as mesh from "../src/index.js";

import { titleUnder, wikiTitle } from "../src/wiki-title.js";

describe("readQualifiedLar", () => {
  test("an owner prefix wraps the untouched inner URI", () => {
    const lar = qualifiedLarOf("kahu:lar://notes/ha.ka.ba/memory/state#/now");
    expect(lar).toEqual({ owner: "kahu", shore: false, who: null, grant: null, pin: null, slug: "notes", root: "ha.ka.ba", rung: "bearing", path: "ha.ka.ba/memory/state",
      fragment: "/now", inner: "lar://notes/ha.ka.ba/memory/state#/now" });
  });
  test("an unprefixed URI reads in the reader's realm; hostless reads here", () => {
    expect(qualifiedLarOf("lar://forge/ha.ka.ba/x")).toMatchObject({ owner: null, slug: "forge", path: "ha.ka.ba/x" });
    expect(qualifiedLarOf("lar:///ha.ka.ba/x")).toMatchObject({ owner: null, slug: null, who: null });
  });
  test("a speaker rides inside the inner URI", () => {
    expect(qualifiedLarOf("kahu:lar://mara@notes/operator.weighs.deps")).toMatchObject({ owner: "kahu", who: "mara", slug: "notes" });
  });
  test("a scheme-named owner reads as a shore", () => {
    expect(qualifiedLarOf("https:lar://web/ha.ka.ba/x")).toMatchObject({ owner: "https", shore: true });
    expect(qualifiedLarOf("did:lar://keys/ha.ka.ba/x")?.shore).toBe(true);
  });
  test.each([
    ["lar:lar://forge/ha.ka.ba/x", "owner-lar"],
    ["kahu:forge:lar://notes/ha.ka.ba/x", "stacked-prefix"],
    ["lar://notes.kahu/ha.ka.ba/x", "dotted-slug"],
    ["kahu:lar://notes.kahu/ha.ka.ba/x", "dotted-slug"],
    ["Ka_hu:lar://notes/ha.ka.ba/x", "owner-malformed"],
    ["k:lar://notes/ha.ka.ba/x", "owner-malformed"],
    ["lar://notes/ha..ba/x", "no-bearing-root"],
    ["lar:///.ka.ba/x", "no-bearing-root"],
    ["lar:///Notes/x", "no-bearing-root"],
    ["lar:///a_b/x", "no-bearing-root"],
    ["lar:///a--b/x", "no-bearing-root"],
    ["lar://@notes/ha.ka.ba/x", "who-malformed"],
    ["lar://No+tes/ha.ka.ba/x", "slug-malformed"],
    ["https://example.org/x", "not-lar"],
    ["kahu lar://notes/ha.ka.ba/x", "not-lar"],
  ])("%s refuses %s", (word, refusal) => {
    expect(readQualifiedLar(word)).toEqual({ ok: false, refusal });
  });
  test.each([
    ["lar://notes/ha.ka.ba/x", "bearing"], ["lar:///breach.watch.fires", "bearing"],
    ["lar://notes/ha.ka/x", "partial"], ["kahu:lar://mara@notes/ha.ka.ba.x/y#/z", "partial"],
    ["lar:///notes/x", "word"], ["lar://kahu/elyncia/ha.ka.ba/x", "word"],
    ["lar://notes/", null], ["lar:///#Room%204", null],
  ])("RED: any root reads and says how: %s reads %s", (word, rung) => {
    const lar = qualifiedLarOf(word)!;
    expect(lar.rung).toBe(rung);
    expect(qualifiedLarText(lar)).toBe(word);
  });

  test("RED: the address spelling rides a title on its path exactly where the parser reads that title's root", () => {
    for (const root of ["ha.ka.ba", "a-b.c.d", "ha.ka", "a.b.c.d", "notes", "4", "a..b", ".a.b", "a.b.", "Notes", "a_b", "a--b", "-a", "a b", "é", "@lares", "a%20b", "$"]) {
      const onPath = wikiTitle("forge", `lar:///${root}/x`) === `lar://forge/${root}/x`;
      expect(onPath, root).toBe(qualifiedLarOf(`lar://forge/${root}/x`) !== null);
    }
  });

  test("text round-trips", () => {
    for (const w of ["kahu:lar://mara@notes/ha.ka.ba/x#/y", "lar:///ha.ka.ba/x", "lar://forge/a.b.c"]) {
      expect(qualifiedLarText(qualifiedLarOf(w)!)).toBe(w);
    }
  });
});

describe("owner petnames", () => {
  test("lar and every scheme name stay out of the ordinary table", () => {
    expect(ownerPetnameRefusal("lar")).toBe("owner-lar");
    expect(ownerPetnameRefusal("https")).toBe("owner-shore");
    expect(ownerPetnameRefusal("tag")).toBe("owner-shore");
    expect(ownerPetnameRefusal("x")).toBe("owner-malformed");
    expect(ownerPetnameRefusal("kahu")).toBeNull();
  });
  test("a record's realm reads from its namespace field; glyph namespaces name none", () => {
    expect(realmOfRecord({ namespace: "kahu" })).toBe("kahu");
    expect(realmOfRecord({ namespace: "ॐ ँ" })).toBeNull();
    expect(realmOfRecord({ namespace: "https" })).toBeNull();
    expect(realmOfRecord({})).toBeNull();
  });
});

describe("a shrine drops the island", () => {
  test("RED: a seat ahead of the wiki drops with it; CONTROL: another realm, another face's own wiki, a session form and a plain word stay as written", () => {
    const at = "lar:///ha.ka.ba/shrine/spirit/iris/a.b.c#/intent";
    for (const word of ["lar://iris@forge", "lar://forge", "lar://my_wiki", "lar://"]) expect(placelessTitle(`${word}/ha.ka.ba/shrine/spirit/iris/a.b.c#/intent`)).toBe(at);
    for (const word of ["mara:lar:///ha.ka.ba/x", "forge:lar://forge/ha.ka.ba/x", "lar://mara@/ha.ka.ba/x", "lar://mara@default/ha.ka.ba/x", "lar://a:b@host/ha.ka.ba/x", "iris"]) expect(placelessTitle(word)).toBe(word);
  });
});

describe("the carriage", () => {
  const forge = { realm: "forge", wiki: "forge" };
  test("crossing a realm prefixes the untouched URI, absolutizing a hostless one first", () => {
    expect(carriedRef("lar:///ha.ka.ba/x", forge, { realm: "kahu", wiki: "notes" })).toBe("forge:lar://forge/ha.ka.ba/x");
    expect(carriedRef("lar://mara@/ha.ka.ba/x", forge, { realm: "kahu", wiki: "notes" }), "a seat's blank wiki names its own").toBe("lar://mara@/ha.ka.ba/x");
    expect(carriedRef("lar://herm/ha.ka.ba/x", forge, { realm: "kahu", wiki: "notes" })).toBe("forge:lar://herm/ha.ka.ba/x");
  });
  test("crossing a wiki within one realm absolutizes and prefixes nothing", () => {
    expect(carriedRef("lar:///ha.ka.ba/x", { realm: "kahu", wiki: "kahu" }, { realm: "kahu", wiki: "notes" })).toBe("lar://kahu/ha.ka.ba/x");
  });
  test("a prefixed reference, a here-to-here reference and a non-lar word ride as written", () => {
    expect(carriedRef("kahu:lar://notes/ha.ka.ba/x", forge, { realm: "vulcan", wiki: "v" })).toBe("kahu:lar://notes/ha.ka.ba/x");
    expect(carriedRef("lar:///ha.ka.ba/x", forge, forge)).toBe("lar:///ha.ka.ba/x");
    expect(carriedRef("https://example.org", forge, { realm: "kahu", wiki: null })).toBe("https://example.org");
  });
});

test("the mesh index carries the parser (the wiki VM and Node share one read)", () => {
  expect(mesh.readQualifiedLar).toBe(readQualifiedLar);
  expect(mesh.carriedRef).toBe(carriedRef);
});

describe("a title under a wiki's whole address", () => {
  test("RED a rooted title rides the path under any place, a plain one the fragment, and each reads back as the door spells it", () => {
    expect(titleUnder("lar://garden/", "lar:///two.faces.visit/named")).toBe("lar://garden/two.faces.visit/named");
    expect(titleUnder("birch:lar:///", "lar:///two.faces.visit/own")).toBe("birch:lar:///two.faces.visit/own");
    expect(titleUnder("birch:lar:///", "Room 4/b")).toBe("birch:lar:///#Room%204/b");
    for (const title of ["lar:///two.faces.visit/named", "Room 4", ""]) expect(titleUnder("lar://garden/", title)).toBe(wikiTitle("garden", title));
  });
});
