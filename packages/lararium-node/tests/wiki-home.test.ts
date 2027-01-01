/** Where a wiki's word leads on disk, and to whose wiki: two faces may each make a wiki of one word (`wiki-home.ts`). */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { leafOwner, mintsAtPour, ownedElsewhere } from "../src/founding-pour.js";
import { faceRealmOf } from "../src/face-realm-folders.js";
import { ensureRealmLabel, followPage, markWikiFounded, placeFounded, readRealmLabels, settleRealmMoves, wikiOwnerOf } from "../src/realm-labels.js";
import { SyncedTree } from "../src/synced-tree.js";
import { markFolder } from "../src/folder-marks.js";
import { bookReader, placeAt } from "@lararium/mesh/book-reader";
import { bookOf } from "../../lararium-mesh/tests/support/names.js";
import { startingPlaceOf } from "@lararium/mesh/realm-label";
import { mintThing } from "@lararium/mesh/thing-id";
import { writeFaceLabel } from "../src/face-labels.js";
import { houseWords, realmWikiLabels } from "../src/realm-wiki-labels.js";
import { placeAsked } from "@lararium/mesh/address-fold";
import { fillsFolder, handedWords, keepsItsOwn, runsUnder, setAsideRetiredWiki, settleHandedWiki, settleOwnWiki, wikiHomeOf } from "../src/wiki-home.js";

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

  test("WH1b — a face fills the folder it founded or keeps in its own root, and never another maker's or one nobody founded", () => {
    settleOwnWiki(house, "notes", HERON); settleOwnWiki(house, "notes", EGRET);
    ensureRealmLabel(house, "tides");
    const fills = (slug: string) => [HERON, EGRET, { folder: "Moth" }].map((face) => fillsFolder(house, slug, face));
    expect([fills("notes"), fills("tides"), fills("herm"), fills("daemon")]).toEqual([[true, true, false], [false, false, false], [false, false, false], [false, false, false]]);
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

describe("a handed wiki rests where its maker keeps it", () => {
  const RELATION = { Heron: "1b1b1b1b-0000-4000-8000-000000000001", Egret: "2c2c2c2c-0000-4000-8000-000000000002" } as const, FAR = "3d3d3d3d-0000-4000-8000-000000000003";
const ID = { Heron: `id-${"h".repeat(26)}`, Egret: `id-${"e".repeat(26)}`, far: `id-${"f".repeat(26)}` } as const;
  /** A face makes a `notes` of its own: its book hands the id, a mark keeps the word beside it, and the folder settles. */
  const makes = (face: keyof typeof RELATION): void => { const who = { folder: face, petname: face, relation: RELATION[face] }; markFolder(house, who, { id: ID[face], word: "notes" }); settleOwnWiki(house, ID[face], who); };
  const folder = (slug: string, worn: string) => { const home = wikiHomeOf(house, slug, worn); return home === null ? null : join(home.shelf("wikis")!, home.word); };
  beforeEach(() => { for (const [petname, relation] of Object.entries(RELATION)) expect(writeFaceLabel({ relation, petname, handleIndex: petname === "Heron" ? 0 : 1 }, house)).toBe(true); });

  test("RED WH5 — two faces that made and shared a `notes` each lead to one folder a wiki, from either reader, in either order", () => {
    for (const order of [["Heron", "Egret"], ["Egret", "Heron"]] as const) {
      for (const shelf of ["realm-labels", "folder-marks"]) rmSync(join(house, "config", shelf), { recursive: true, force: true }); rmSync(join(house, "faces"), { recursive: true, force: true });
      for (const face of order) makes(face);
      const [herons, egrets] = [folder("notes", "Heron"), folder("notes", "Egret")];
      expect(new Set([herons, egrets]).size).toBe(2);
      expect([folder(ID.Heron, "Egret"), folder(ID.Egret, "Heron")]).toEqual([herons, egrets]);
      expect([runsUnder(house, "notes", "Heron", "Egret"), runsUnder(house, "notes", "Heron", "Heron")]).toEqual([ID.Heron, ID.Heron]);
      expect(keepsItsOwn(house, ID.Heron, "Egret"), "a handed wiki never reads as the reader's own").toBe(false);
    }
  });

  test("RED WH6 — the hand-over alone names a maker's folder where its own wear has yet to; a maker of another house leaves a folder named by the wiki's id", () => {
    markFolder(house, { folder: "Heron", petname: "Heron", relation: RELATION.Heron }, { id: ID.Heron, word: "notes" });
    settleHandedWiki(house, { slug: ID.Heron, maker: RELATION.Heron });
    expect([folder(ID.Heron, "Egret"), wikiOwnerOf(house, "notes")]).toEqual([join(REALM(), "notes"), "Heron"]);
    const far = { slug: ID.far, handle: "notes", maker: FAR };
    settleHandedWiki(house, far); settleHandedWiki(house, far);
    expect(folder(far.slug, "Egret")).toBe(join(house, "realms", far.slug, "wikis", far.slug));
    expect(wikiHomeOf(house, far.slug, "Egret")?.shelf("bags"), "its canon rests beside it").toBe(join(house, "realms", far.slug, "bags"));
    expect(readRealmLabels(house).map((l) => l.petName), "nobody chose a realm for it, so no label says one").toEqual(["notes"]);
    expect(folder(`id-${"g".repeat(26)}`, "Egret"), "CONTROL: an id nobody handed here names no folder").toBeNull();
    expect([settleOwnWiki(house, "notes", EGRET), at("Egret")]).toEqual(["own-folder", OWN()]);
  });

  test("RED WH8 — a handed wiki its reader stands in a realm follows there at the quiet point, with words typed while the house slept", () => {
    settleHandedWiki(house, { slug: ID.far, handle: "notes", maker: FAR });
    const was = folder(ID.far, "Egret")!;
    writeFileSync(join(was, "a.tid"), "title: a\n\nfirst\n");
    expect(followPage(house, ID.far, { realm: "play", folder: "Egret" })).toBe(ID.far);
    expect(folder(ID.far, "Egret"), "until the quiet point it reads where it rests").toBe(was);
    writeFileSync(join(was, "a.tid"), "title: a\n\ntyped while the house slept\n");
    expect(settleRealmMoves(house, new SyncedTree(null)).held).toEqual([]);
    const now = join(house, "realms", "play", "wikis", ID.far);
    expect([folder(ID.far, "Egret"), existsSync(was), readFileSync(join(now, "a.tid"), "utf8")]).toEqual([now, false, "title: a\n\ntyped while the house slept\n"]);
    settleHandedWiki(house, { slug: ID.far, handle: "notes", maker: FAR });
    expect([folder(ID.far, "Egret"), existsSync(join(house, "realms", ID.far))], "told again, nothing moves back").toEqual([now, false]);
    expect(followPage(house, ID.far, { realm: "play", folder: "Egret" })).toBeNull();
  });

  test("RED WH7 — the words this house hands its readers: a sibling types the realm's wiki by its word, its maker or its realm", () => {
    makes("Heron");
    const words = [...handedWords(house), ...realmWikiLabels(house)];
    const names = bookReader({ mine: bookOf(), handed: [{ slug: ID.Heron, handle: "notes", maker: RELATION.Heron }], realms: words });
    expect(["notes", "heron@notes"].map((word) => placeAt(word, names))).toEqual(Array(2).fill(ID.Heron));
  });

  test("RED: a wiki a sister made leaves its word free for mine, and my own that stands nowhere yet never does", () => {
    makes("Heron");
    const words = houseWords(house), asked = (face: string) => placeAsked("notes:lar:///", bookReader({ mine: bookOf("garden:"), realms: words }), { faces: { [face]: "default" }, realms: words });
    expect(asked("egret").place).toEqual({ realm: "notes", wiki: "", id: null, beside: ["heron:lar://notes/"] });
    expect(asked("heron").refusal?.reason).toBe("address-out-of-reach");
    expect(words.filter((one) => one.owner === "notes"), "the realm names its wiki once, with its id").toEqual([{ owner: "notes", slug: "notes", space: ID.Heron, starts: true }]);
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

describe("the folder follows the page", () => {
  test("a wiki founded in a realm lays under that realm's folder, and a realm nobody named on this disk gets named then", () => {
    expect(placeFounded(house, "notes", { realm: "work", owner: "Heron" })).toBe(true); settleOwnWiki(house, "notes", HERON);
    expect(at("Heron")).toBe(join(house, "realms", "work", "wikis")); expect(readRealmLabels(house).map((label) => label.petName)).toEqual(["work"]);
  });
  test("a word another face founded keeps its folder, and the second maker's own goes to that face's root", () => {
    settleOwnWiki(house, "notes", HERON);
    expect(placeFounded(house, "notes", { realm: "work", owner: "Egret" })).toBe(false); settleOwnWiki(house, "notes", EGRET);
    expect([at("Heron"), at("Egret")]).toEqual([REALM(), OWN()]);
  });
  test("an edit of the names page moves the folder's realm; told again, or told of a wiki no mark of this face holds, nothing moves", () => {
    const relation = "1b1b1b1b-0000-4000-8000-000000000001", id = mintThing("x").id;
    writeFaceLabel({ relation, petname: "Heron", handleIndex: 0 }, house); markFolder(house, { ...HERON, relation }, { id, word: "notes" });
    placeFounded(house, id, { realm: "work", owner: "Heron" }); settleOwnWiki(house, id, HERON);
    mkdirSync(join(house, "realms", "work", "wikis", "notes"), { recursive: true }); writeFileSync(join(house, "realms", "work", "wikis", "notes", "a.tid"), "title: a\n\nwords");
    const page = { realm: "play", folder: "Heron" };
    expect([followPage(house, id, { ...page, folder: "Egret" }), followPage(house, mintThing("x").id, page), followPage(house, id, page), followPage(house, id, page)]).toEqual([null, null, "work", null]);
    expect(at("Heron"), "until the quiet point the wiki reads where its folder stands").toBe(join(house, "realms", "work", "wikis"));
    settleRealmMoves(house, new SyncedTree(null));
    expect([at("Heron"), existsSync(join(house, "realms", "play", "wikis", "notes", "a.tid")), existsSync(join(house, "realms", "work", "wikis"))]).toEqual([join(house, "realms", "play", "wikis"), true, false]);
  });
  test("a realm that takes another word turns whole: its wikis and its starting place go with it, so nothing founds a second home", () => {
    const relation = "1b1b1b1b-0000-4000-8000-000000000001", home = mintThing("x").id, other = mintThing("x").id, who = { ...HERON, relation };
    writeFaceLabel({ relation, petname: "Heron", handleIndex: 0 }, house);
    for (const [id, word] of [[home, "work"], [other, "notes"]] as const) { markFolder(house, who, { id, word }); placeFounded(house, id, { realm: "work", owner: "Heron" }); settleOwnWiki(house, id, HERON); }
    expect(followPage(house, home, { realm: "atelier", folder: "Heron", home: true })).toBe("work"); expect(followPage(house, other, { realm: "atelier", folder: "Heron" })).toBeNull();
    const [label, ...rest] = readRealmLabels(house); expect([label!.petName, label!.realms.map((one) => one.slug), rest]).toEqual(["atelier", ["work", "notes"], []]); expect(startingPlaceOf(label!)).toBe("work");
  });
});
