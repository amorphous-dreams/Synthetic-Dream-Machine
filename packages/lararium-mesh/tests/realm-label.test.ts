import { describe, expect, test } from "vitest";
import { renamedRealm, startingPlaceOf, type RealmNames } from "../src/realm-label.js";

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
