/**
 * realm-wiki-labels — THE REALM LABELS FEED THE ADDRESS FOLD (lar:///ha.ka.ba/memory/rulings/a-realm-always-holds-its-own-wiki).
 * The live house holds four realms (forge, herm, kahu, library), one wiki each, a bag of the same name.
 *
 *   RW1 the four labels name four (realm, wiki) pairs, and the one function answers each wiki's realm
 *   RW2 a label added or renamed reads at the next call, with no restart; a name no label holds answers null
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ensureRealmLabel, nameRealm, placeInRealm } from "../src/realm-labels.js";
import { foldAddressParams } from "@lararium/mesh/address-fold";
import { islandBookOfRecords, derivedIslandLabels } from "@lararium/mesh/island";
import { houseWords, realmWikiLabels, realmWikiOwner } from "../src/realm-wiki-labels.js";

let p: string;
beforeEach(() => { p = mkdtempSync(join(tmpdir(), "realm-wiki-labels-")); });
afterEach(() => { rmSync(p, { recursive: true, force: true }); });

describe("the labels name the wikis the fold reaches", () => {
  test("RW1 four realms, one wiki each: every wiki answers its realm", () => {
    for (const slug of ["forge", "herm", "kahu", "library"]) ensureRealmLabel(p, slug);
    expect(realmWikiLabels(p)).toEqual([
      { owner: "forge", slug: "forge" }, { owner: "herm", slug: "herm" }, { owner: "kahu", slug: "kahu" }, { owner: "library", slug: "library" },
    ]);
    for (const slug of ["forge", "herm", "kahu", "library"]) expect(realmWikiOwner(p, slug)).toBe(slug);
    expect(realmWikiOwner(p, "ghost")).toBeNull();
  });

  test("RW2 a rename reads at the next call", () => {
    ensureRealmLabel(p, "herm");
    expect(realmWikiOwner(p, "herm")).toBe("herm");
    nameRealm(p, "hermes", { from: "herm" });
    expect(realmWikiLabels(p)).toEqual([{ owner: "hermes", slug: "herm" }]);
    expect(realmWikiOwner(p, "herm")).toBe("hermes");
  });

  test("RW3 a renamed realm opens its own pages by its pet name and by the name it wore; CONTROL: a realm taking that name wins it", () => {
    const opens = (title: string): unknown => {
      const read = foldAddressParams({ title }, islandBookOfRecords(derivedIslandLabels(["cooking", "bread", "stew"], []), { realms: houseWords(p) }), { realms: houseWords(p) });
      return read.refusal !== undefined ? read.refusal.reason : [read.params["recipe"], read.params["title"]];
    };
    ensureRealmLabel(p, "cooking"); placeInRealm(p, "cooking", { slug: "bread" });
    nameRealm(p, "kitchen", { from: "cooking" });
    const page = "ha.ka.ba/soup", bread = ["bread", `lar:///${page}`], starts = ["cooking", `lar:///${page}`];
    for (const title of [`kitchen:lar:///${page}`, `kitchen:lar://kitchen/${page}`, `kitchen:lar://cooking/${page}`, `cooking:lar:///${page}`]) expect(opens(title), title).toEqual(starts);
    expect(opens(`cooking:lar://bread/${page}`)).toEqual(bread);
    expect(realmWikiOwner(p, "cooking")).toBe("kitchen");
    nameRealm(p, "cooking"); placeInRealm(p, "cooking", { slug: "stew" });
    expect(opens(`cooking:lar://bread/${page}`)).toBe("address-out-of-reach");
    expect(opens(`kitchen:lar:///${page}`)).toEqual(starts);
  });

  test("RED: RW4 a realm named with capitals opens in any letters, and one named past an address's letters still opens by the names it wore", () => {
    const opens = (title: string): unknown => {
      const read = foldAddressParams({ title }, islandBookOfRecords(derivedIslandLabels(["cooking"], []), { realms: houseWords(p) }), { realms: houseWords(p) });
      return read.refusal !== undefined ? read.refusal.reason : [read.params["recipe"], read.params["title"]];
    };
    const starts = ["cooking", "lar:///ha.ka.ba/soup"];
    ensureRealmLabel(p, "cooking");
    nameRealm(p, "Galley", { from: "cooking" });
    for (const said of ["Galley", "galley", "cooking"]) expect(opens(`${said}:lar:///ha.ka.ba/soup`), said).toEqual(starts);
    expect(realmWikiOwner(p, "cooking"), "the label keeps the name as given").toBe("Galley");
    nameRealm(p, "Ana's Kitchen", { from: "Galley" });
    for (const said of ["galley", "cooking"]) expect(opens(`${said}:lar:///ha.ka.ba/soup`), said).toEqual(starts);
  });
});
