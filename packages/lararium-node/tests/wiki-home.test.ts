/** Where a wiki's word leads on disk, and to whose wiki: two faces may each make a wiki of one word (`wiki-home.ts`). */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { leafOwner, mintsAtPour, ownedElsewhere } from "../src/founding-pour.js";
import { faceRealmOf } from "../src/face-realm-folders.js";
import { ensureRealmLabel, markWikiFounded, readRealmLabels, wikiOwnerOf } from "../src/realm-labels.js";
import { keepsItsOwn, setAsideRetiredWiki, settleOwnWiki, wikiHomeOf } from "../src/wiki-home.js";

let house: string;
beforeEach(() => { house = mkdtempSync(join(tmpdir(), "wiki-home-")); });
afterEach(() => { rmSync(house, { recursive: true, force: true }); });

const HERON = { folder: "Heron", petname: "Heron" }, EGRET = { folder: "Egret", petname: "Egret" };
const at = (face: string | null, plane: "wikis" | "bags" = "wikis"): string | null => wikiHomeOf(house, "notes", face)?.shelf(plane) ?? null;
const REALM = (): string => join(house, "realms", "notes", "wikis"), OWN = (): string => resolve(house, "faces", "Egret", "wikis");

describe("two faces of one house each make a `notes`", () => {
  test("RED WH1 — the second maker's files take a folder of its own, the first keeps the realm's, and a face that made neither reads the founder's", () => {
    expect(settleOwnWiki(house, "notes", HERON)).toBe("founder");
    expect(settleOwnWiki(house, "notes", EGRET)).toBe("own-folder");
    expect([at("Heron"), at("Egret"), at("Moth"), at(null)]).toEqual([REALM(), OWN(), REALM(), REALM()]);
    expect(at("Egret", "bags")).toBe(resolve(house, "faces", "Egret", "bags"));
    expect(wikiOwnerOf(house, "notes"), "the label keeps its founder").toBe("Heron");
    expect(["Heron", "Egret"].map((face) => faceRealmOf(house, "notes", face)), "each face's private folders follow").toEqual(["notes", "daemon"]);
    expect([settleOwnWiki(house, "notes", HERON), settleOwnWiki(house, "notes", EGRET)], "told again, nothing moves").toEqual(["stands", "stands"]);
    expect(keepsItsOwn(house, "notes", "Heron")).toBe(false);
  });

  test("WH2 — a founder whose own root declares the wiki keeps it there, beside a second maker's", () => {
    mkdirSync(join(house, "faces", "Heron", "wikis", "notes"), { recursive: true });
    settleOwnWiki(house, "notes", HERON); settleOwnWiki(house, "notes", EGRET);
    const heron = resolve(house, "faces", "Heron", "wikis");
    expect([at("Heron"), at("Egret"), at("Moth")]).toEqual([heron, OWN(), heron]);
  });

  test("WH3 — a word one face alone makes stays in the realm; a place wiki and a face's daemon wiki take no founder", () => {
    settleOwnWiki(house, "notes", EGRET);
    expect(at("Egret")).toBe(REALM());
    expect([settleOwnWiki(house, "herm", EGRET), settleOwnWiki(house, "daemon", EGRET)]).toEqual(["stands", "stands"]);
    expect(existsSync(join(house, "faces"))).toBe(false);
  });

  test("RED WH4 — a retire sets aside the folder of the wiki the worn face meant, and the founder's name leaves with the founder's own", () => {
    settleOwnWiki(house, "notes", HERON); settleOwnWiki(house, "notes", EGRET);
    for (const shelf of [REALM(), OWN()]) { mkdirSync(join(shelf, "notes"), { recursive: true }); writeFileSync(join(shelf, "notes", "a.tid"), "title: a\n\nx\n"); }
    expect(dirname(setAsideRetiredWiki(house, "notes", "Egret", "aa")!.from)).toBe(OWN());
    expect([existsSync(join(REALM(), "notes", "a.tid")), wikiOwnerOf(house, "notes")]).toEqual([true, "Heron"]);
    expect(at("Egret"), "with its own gone, the word means the founder's again").toBe(REALM());
    expect(basename(setAsideRetiredWiki(house, "notes", "Heron", "bb")!.to)).toBe("notes.retired-bb");
    expect(wikiOwnerOf(house, "notes")).toBeUndefined();
    expect(settleOwnWiki(house, "notes", EGRET), "the next maker founds the word").toBe("founder");
  });
});

describe("a founding: does a sibling mint a twin of a realm wiki before the share lands?", () => {
  /** What the pour asks for a realm leaf `realms/notes/wikis/notes` as `worn` wears, its catalog naming the wiki or not. */
  const mints = (worn: string, listed = false): boolean => mintsAtPour({
    owner: "realm", pet: "notes", slug: "notes", listed, label: readRealmLabels(house).find((l) => l.realms.some((r) => r.slug === "notes")) ?? null,
    ownedElsewhere: ownedElsewhere(leafOwner(undefined, wikiOwnerOf(house, "notes")), worn),
  });

  test("TW1 — no: the first face to mint names itself on the label, so the sibling's first wear waits for the founder's document", () => {
    expect(mints("Heron"), "the first wear mints").toBe(true);
    settleOwnWiki(house, "notes", HERON);
    expect(mints("Egret"), "the sibling's wear, before the household shares land").toBe(false);
    expect(mints("Egret", true), "and after: its catalog names the handed wiki").toBe(false);
  });

  test("RED TW2 — a label that names no founder leaves the sibling free to mint; the maker's next wear names it, and the gap closes", () => {
    ensureRealmLabel(house, "notes");
    expect(mints("Egret"), "the gap").toBe(true);
    expect(settleOwnWiki(house, "notes", HERON)).toBe("founder");
    expect(mints("Egret")).toBe(false);
  });

  test("TW3 — a hand's label for a restored folder names whoever pours it", () => {
    markWikiFounded(house, "notes", "Heron");
    expect(mints("Heron")).toBe(true);
    expect(settleOwnWiki(house, "notes", HERON)).toBe("stands");
    expect(at("Heron")).toBe(REALM());
  });
});
