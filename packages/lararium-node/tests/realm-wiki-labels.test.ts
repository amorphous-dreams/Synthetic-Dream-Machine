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
import { ensureRealmLabel, nameRealm } from "../src/realm-labels.js";
import { realmWikiLabels, realmWikiOwner } from "../src/realm-wiki-labels.js";

let p: string;
beforeEach(() => { p = mkdtempSync(join(tmpdir(), "realm-wiki-labels-")); });
afterEach(() => { rmSync(p, { recursive: true, force: true }); });

describe("the labels name the wikis the fold reaches", () => {
  test("RW1 four realms, one wiki each: every wiki answers its realm", () => {
    for (const slug of ["forge", "herm", "kahu", "library"]) ensureRealmLabel(p, slug, null);
    expect(realmWikiLabels(p)).toEqual([
      { owner: "forge", slug: "forge" }, { owner: "herm", slug: "herm" }, { owner: "kahu", slug: "kahu" }, { owner: "library", slug: "library" },
    ]);
    for (const slug of ["forge", "herm", "kahu", "library"]) expect(realmWikiOwner(p, slug)).toBe(slug);
    expect(realmWikiOwner(p, "ghost")).toBeNull();
  });

  test("RW2 a rename reads at the next call", () => {
    ensureRealmLabel(p, "herm", null);
    expect(realmWikiOwner(p, "herm")).toBe("herm");
    nameRealm(p, "hermes", { from: "herm" });
    expect(realmWikiLabels(p)).toEqual([{ owner: "hermes", slug: "herm" }]);
    expect(realmWikiOwner(p, "herm")).toBe("hermes");
  });
});
