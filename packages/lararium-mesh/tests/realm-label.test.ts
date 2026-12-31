import { describe, expect, test } from "vitest";
import { renamedRealm, startingPlaceOf, wordsPastRename, type RealmNames } from "../src/realm-label.js";

const realm = (petName: string, ...slugs: string[]): RealmNames => ({ petName, realms: slugs.map((slug) => ({ slug })) });

describe("a realm keeps its starting place", () => {
  test("a label naming none starts at the wiki wearing its pet name; a realm without one starts nowhere", () => {
    expect(startingPlaceOf(realm("cooking", "bread", "cooking"))).toBe("cooking");
    expect(startingPlaceOf(realm("Works", "garden"))).toBeNull();
  });

  test("a renamed realm still starts at its own pages, through two renames and back", () => {
    const kitchen = renamedRealm(realm("cooking", "cooking"), "kitchen");
    expect([kitchen.petName, startingPlaceOf(kitchen)]).toEqual(["kitchen", "cooking"]);
    const galley = renamedRealm(kitchen, "galley");
    expect([startingPlaceOf(galley), galley.wore]).toEqual(["cooking", ["cooking", "kitchen"]]);
    const home = renamedRealm(galley, "cooking");
    expect([startingPlaceOf(home), home.wore]).toEqual(["cooking", ["kitchen", "galley"]]);
  });

  test("a starting place that left the realm no longer answers for it", () => {
    const kitchen = renamedRealm(realm("cooking", "cooking"), "kitchen");
    expect(startingPlaceOf({ ...kitchen, realms: [{ slug: "bread" }] })).toBeNull();
  });
});

describe("the words a rename leaves standing", () => {
  const kitchen = renamedRealm(realm("cooking", "cooking", "bread"), "kitchen");
  const words = (...labels: RealmNames[]): string[] =>
    wordsPastRename(labels, labels.flatMap((l) => l.realms.map((r) => ({ owner: l.petName, slug: r.slug })))).map((w) => `${w.owner}:${w.slug} -> ${w.space}`);
  test("the realm's own word opens its starting place, and its earlier name opens every wiki it holds", () => {
    expect(words(kitchen)).toEqual(["kitchen:kitchen -> cooking", "cooking:cooking -> cooking", "cooking:bread -> bread"]);
    expect(words(realm("cooking", "cooking", "bread"))).toEqual([]);
  });
  test("an earlier name some realm wears, or two realms wore, adds no word", () => {
    expect(words(kitchen, realm("cooking", "stew"))).toEqual(["kitchen:kitchen -> cooking"]);
    expect(words(kitchen, renamedRealm(realm("cooking", "stew"), "galley"))).toEqual(["kitchen:kitchen -> cooking"]);
  });
  test("a wiki running under another slug for this face keeps that slug", () => {
    expect(wordsPastRename([kitchen], [{ owner: "kitchen", slug: "cooking", space: "cooking-af8a364899" }])[0]).toEqual({ owner: "kitchen", slug: "kitchen", space: "cooking-af8a364899" });
  });
});
