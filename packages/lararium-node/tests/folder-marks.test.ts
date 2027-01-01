/** A folder wears the word a person reads, and its face's mark says which wiki it holds (`folder-marks.ts`, `wiki-home.ts`). */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handedSlugOf } from "@lararium/mesh/handed-wiki";
import { writeFaceLabel } from "../src/face-labels.js";
import { folderWordOf, markFolder, markedFolders, marksTorn } from "../src/folder-marks.js";
import { readRealmLabels, wikiOwnerOf } from "../src/realm-labels.js";
import { faceRealmOf } from "../src/face-realm-folders.js";
import { fillsFolder, keepsItsOwn, runsUnder, setAsideRetiredWiki, settleHandedWiki, settleOwnWiki, wikiHomeOf } from "../src/wiki-home.js";

const ANA = { folder: "ana", petname: "ana", relation: "1b1b1b1b-0000-4000-8000-000000000001" }, BEN = { folder: "ben", petname: "ben", relation: "2c2c2c2c-0000-4000-8000-000000000002" };
const A = `id-${"a".repeat(26)}`, B = `id-${"b".repeat(26)}`, C = `id-${"c".repeat(26)}`;
let house: string;
const folder = (slug: string, worn: string): string | null => { const home = wikiHomeOf(house, slug, worn), shelf = home?.shelf("wikis"); return home && shelf ? join(shelf, home.word) : null; };
beforeEach(() => {
  house = mkdtempSync(join(tmpdir(), "folder-marks-"));
  for (const [handleIndex, { petname, relation }] of [ANA, BEN].entries()) writeFaceLabel({ relation, petname, handleIndex }, house);
});
afterEach(() => { rmSync(house, { recursive: true, force: true }); });

describe("a wiki runs under its id and rests in a folder of its word", () => {
  test("RED: the folder, its label and its founder all read by the word, whichever of the two names asks", () => {
    expect(markFolder(house, ANA, { id: A, word: "garden" })).toBe("garden");
    expect(settleOwnWiki(house, A, ANA)).toBe("founder");
    expect(wikiOwnerOf(house, "garden")).toBe("ana");
    expect(wikiOwnerOf(house, A)).toBe("ana");
    expect(JSON.stringify(readRealmLabels(house)), "no label spells an id").not.toContain(A);
    const at = join(house, "realms", "garden", "wikis", "garden");
    expect([folder(A, "ana"), folder("garden", "ana")]).toEqual([at, at]);
    expect(runsUnder(house, "garden", "ana", "ana")).toBe(A);
    expect(faceRealmOf(house, A, "ana")).toBe("garden");
    expect([fillsFolder(house, A, ANA), fillsFolder(house, A, BEN)]).toEqual([true, false]);
    expect(settleOwnWiki(house, A, ANA), "told again, nothing moves").toBe("stands");
  });

  test("RED: a reader runs it under the handed name and both lead to the maker's one folder", () => {
    markFolder(house, ANA, { id: A, word: "garden" }); settleOwnWiki(house, A, ANA);
    const handed = handedSlugOf(ANA.relation, A);
    expect(runsUnder(house, "garden", "ana", "ben")).toBe(handed);
    expect(folder(handed, "ben")).toBe(folder(A, "ana"));
    settleHandedWiki(house, { slug: handed, word: A, maker: ANA.relation });
    expect([keepsItsOwn(house, handed, "ben"), fillsFolder(house, handed, BEN)]).toEqual([false, false]);
  });

  test("RED: two people each make a garden, and each id leads to its own maker's folder", () => {
    markFolder(house, ANA, { id: A, word: "garden" }); settleOwnWiki(house, A, ANA);
    markFolder(house, BEN, { id: B, word: "garden" });
    expect(settleOwnWiki(house, B, BEN)).toBe("own-folder");
    expect(folder(B, "ben")).toBe(join(house, "faces", "ben", "wikis", "garden"));
    expect(folder(A, "ana")).toBe(join(house, "realms", "garden", "wikis", "garden"));
    expect([keepsItsOwn(house, B, "ben"), fillsFolder(house, B, BEN)]).toEqual([true, true]);
    expect([runsUnder(house, "garden", "ana", "ben"), runsUnder(house, "garden", "ben", "ben")]).toEqual([handedSlugOf(ANA.relation, A), B]);
  });

  test("RED: a folder holds one wiki, and a wiki keeps the folder it first took", () => {
    markFolder(house, ANA, { id: A, word: "garden" });
    expect(markFolder(house, ANA, { id: A, word: "orchard" }), "a rename leaves the folder where it stands").toBe("garden");
    expect(markFolder(house, ANA, { id: C, word: "garden" }), "a second wiki of the word takes a folder apart").toBe("garden-2");
    expect(markedFolders(house, ANA.relation)).toEqual([{ id: A, word: "garden" }, { id: C, word: "garden-2" }]);
    expect([folderWordOf(house, A), folderWordOf(house, "garden"), folderWordOf(house, B)]).toEqual(["garden", "garden", B]);
  });

  test("RED: a card made afresh takes the folder over, and a take-over cut short ends at the next ask", () => {
    const again = { ...ANA, relation: "3d3d3d3d-0000-4000-8000-000000000003" };
    markFolder(house, ANA, { id: A, word: "garden" });
    writeFaceLabel({ relation: again.relation, petname: again.petname, handleIndex: 2 }, house);
    const shelf = join(house, "config", "folder-marks"), before = readFileSync(join(shelf, `${ANA.relation}.json`));
    expect(markFolder(house, again, { id: B, word: "garden" })).toBe("garden");
    expect([markedFolders(house, ANA.relation), markedFolders(house, again.relation)]).toEqual([[], [{ id: B, word: "garden" }]]);
    // The power went between the two writes: the earlier card's mark still stands beside the one that took its place.
    writeFileSync(join(shelf, `${ANA.relation}.json`), before);
    expect(markFolder(house, again, { id: B, word: "garden" })).toBe("garden");
    expect([markedFolders(house, ANA.relation), folderWordOf(house, B)]).toEqual([[], "garden"]);
  });

  test("RED: a retire sets the folder aside and frees its word", () => {
    markFolder(house, ANA, { id: A, word: "garden" }); settleOwnWiki(house, A, ANA);
    mkdirSync(join(folder(A, "ana")!, "x"), { recursive: true });
    expect(setAsideRetiredWiki(house, A, "ana", "aa")?.to).toBe(join(house, "realms", "garden", "wikis", "garden.retired-aa"));
    expect(markedFolders(house, ANA.relation)).toEqual([]);
    expect(wikiOwnerOf(house, "garden")).toBeUndefined();
    expect(markFolder(house, ANA, { id: C, word: "garden" })).toBe("garden");
  });

  test("RED: marks nobody can read name no folder, and nothing writes over them", () => {
    markFolder(house, ANA, { id: A, word: "garden" });
    const file = join(house, "config", "folder-marks", `${ANA.relation}.json`);
    expect([marksTorn(house, ANA.relation), marksTorn(house, BEN.relation)], "a file that stands whole, and one that never stood").toEqual([false, false]);
    writeFileSync(file, "{ torn");
    expect(marksTorn(house, ANA.relation)).toBe(true);
    expect(markFolder(house, ANA, { id: C, word: "garden" })).toBe(C);
    expect(readFileSync(file, "utf8")).toBe("{ torn");
  });

  test("CONTROL: a house with no mark reads every word as it stands", () => {
    settleOwnWiki(house, "notes", ANA);
    expect(runsUnder(house, "notes", "ana", "ana")).toBe("notes");
    expect(existsSync(join(house, "config", "folder-marks"))).toBe(false);
  });
});
