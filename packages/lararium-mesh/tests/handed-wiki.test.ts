/**
 * handed-wiki — two wikis of one word both reach a reader, each under a slug its key computes, and the reader's own book turns words.
 *
 *   HW1 — the slug computes from the maker's relation and the word alone, and reads as a wiki word however long the word
 *   HW2 — an own wiki keeps the word; a handed one answers `<maker>-<word>`; both answer whichever arrived first
 *   HW3 — a handed wiki with no own one of its word answers to the word, over a shipped label of it too
 *   HW4 — two makers' wikis of one word and none of the reader's: the bare word refuses and names both
 *   HW5 — a link stored in a shared wiki reads the maker's wiki for both readers
 *   HW6 — a recipe said again under another slug lays the wiki's own bags and keeps the house's
 *   HW7 — every other bag word in a handed recipe goes on meaning its maker's, and a slug a hand-over computed never computes twice
 */
import { describe, expect, it } from "vitest";
import { addressOf, foldAddressParams } from "../src/address-fold.js";
import { roomIdShaped } from "../src/realm-prefix.js";
import { handedBagsMeant, handedSlugOf, handedWikisOf, stackedUnder, wikiEntryUnder, type HandedWiki } from "../src/handed-wiki.js";
import { seatHouseCanon } from "../src/house-canon.js";
import { derivedIslandLabels, islandBookOfRecords, islandLabelTitle, type RealmWord } from "../src/island.js";
import { bagUri, recipeUri } from "../src/lar-uris.js";
import { WIKI_WORD } from "../src/realm-prefix.js";
import { expandRecipe, recipeFromRecord, recipeRecordFields, unnamedFloorPlugins } from "../src/wiki-recipe.js";

const MARA = "1b1b1b1b-0000-4000-8000-000000000001", BRAM = "2c2c2c2c-0000-4000-8000-000000000002";
const given = (maker: string, word = "notes"): HandedWiki => ({ slug: handedSlugOf(maker, word), word, maker });
const SHIPPED = [["worn", "default"], ["forge", "forge"]].map(([owner, slug]) => ({ title: islandLabelTitle(owner!, slug!), owner: owner!, slug: slug!, petname: slug!, space: slug! }));
const bookOf = (own: string[], handed: HandedWiki[], opts: { within?: string; realms?: RealmWord[]; hand?: Record<string, string>[] } = {}) => {
  const standing = [...SHIPPED, ...opts.hand ?? []];
  return islandBookOfRecords([...standing, ...derivedIslandLabels([...own, ...handed.map((h) => h.slug)], standing, handed, opts.within ?? null)], { realms: opts.realms ?? [] });
};
const reads = (book: ReturnType<typeof bookOf>, title: string) => { const folded = foldAddressParams({ title }, book); return folded.refusal?.reason ?? folded.params?.["recipe"]; };
const PAGE = "ha.ka.ba/page", mara = given(MARA), bram = given(BRAM);

seatHouseCanon(["sdm"]);

describe("a handed wiki rests under a slug its key computes, and the word lives at the shore", () => {
  it("HW1 — the slug reads the maker and the word alone, and says neither", () => {
    expect(roomIdShaped(mara.slug)).toBe(true);
    expect(mara.slug, "this spelling rests in stored records, so it holds still").toBe("r4izcfrvnrrgn5jobmjxp3nrpxf");
    expect(new Set([mara.slug, bram.slug, given(MARA, "garden").slug]).size).toBe(3);
    expect(WIKI_WORD.test(handedSlugOf(MARA, "n".repeat(63)))).toBe(true);
  });

  it("HW2 — my own wiki keeps its word, the handed one answers beside it, and each answer folds back", () => {
    for (const handed of [[mara, bram], [bram, mara]]) {
      const book = bookOf(["notes"], handed, { realms: [{ owner: "mara", slug: "notes", space: mara.slug, maker: true }] });
      expect([reads(book, `lar://notes/${PAGE}`), reads(book, `lar://mara-notes/${PAGE}`), reads(book, `lar://by-2c2c2c2c-notes/${PAGE}`)]).toEqual(["notes", mara.slug, bram.slug]);
      expect(addressOf(`lar:///${PAGE}`, mara.slug, { book })).toBe(`lar://mara-notes/${PAGE}`);
      expect(addressOf(`lar:///${PAGE}`, "notes", { book })).toBe(`lar://notes/${PAGE}`);
    }
  });

  it("HW3 — with none of mine the word means the one handed wiki, and its longer word still answers", () => {
    const book = bookOf([], [mara, given(MARA, "forge")]);
    expect([reads(book, `lar://notes/${PAGE}`), reads(book, `lar://by-1b1b1b1b-notes/${PAGE}`)]).toEqual([mara.slug, mara.slug]);
    expect(addressOf(`lar:///${PAGE}`, mara.slug, { book })).toBe(`lar://notes/${PAGE}`);
    expect([reads(book, `lar://forge/${PAGE}`), reads(book, `forge:lar:///${PAGE}`)], "a shipped label of the word leads to it").toEqual([handedSlugOf(MARA, "forge"), handedSlugOf(MARA, "forge")]);
    expect(reads(bookOf(["forge"], [given(MARA, "forge")]), `lar://forge/${PAGE}`), "CONTROL: my own forge keeps the shipped word").toBe("forge");
    expect(reads(bookOf([], [mara], { realms: [{ owner: "lei", slug: "notes" }] }), `lei:lar://notes/${PAGE}`), "a realm's label reaches the wiki its word means").toBe(mara.slug);
  });

  it("HW4 — two makers and none of mine: the bare word refuses and names both", () => {
    const book = bookOf([], [mara, bram], { realms: [{ owner: "mara", slug: "notes", space: mara.slug, maker: true }, { owner: "bram", slug: "notes", space: bram.slug, maker: true }] });
    const refusal = foldAddressParams({ title: `lar://notes/${PAGE}` }, book).refusal;
    expect(refusal?.reason).toBe("address-word-shared");
    expect(refusal?.detail).toContain("lar://mara-notes/");
    expect(refusal?.detail).toContain("lar://bram-notes/");
    expect([reads(book, `lar://mara-notes/${PAGE}`), reads(book, `lar://bram-notes/${PAGE}`)]).toEqual([mara.slug, bram.slug]);
    expect(reads(bookOf([], [mara, bram], { hand: [{ title: islandLabelTitle("mine", "marasnotes"), petname: "marasnotes", space: mara.slug }] }), `lar://marasnotes/${PAGE}`), "a petname I gave answers").toBe(mara.slug);
  });

  it("HW5 — a link the maker stored reads her wiki in her book and in her reader's, inside the shared wiki", () => {
    expect(reads(bookOf(["notes", "garden"], []), `lar://garden/${PAGE}`)).toBe("garden");
    const reader = bookOf(["notes", "garden"], [mara, given(MARA, "garden"), bram], { within: MARA });
    expect([reads(reader, `lar://garden/${PAGE}`), reads(reader, `lar://notes/${PAGE}`), reads(reader, `lar://worn-notes/${PAGE}`)]).toEqual([handedSlugOf(MARA, "garden"), mara.slug, "notes"]);
    expect(reads(bookOf(["forge"], [given(MARA, "forge")], { within: MARA }), `lar://forge/${PAGE}`)).toBe(handedSlugOf(MARA, "forge"));
  });

  it("HW6 — the recipe names the wiki's own bags under the new slug, keeps its libraries, and says the floor plugins its word took", () => {
    const library = bagUri("sdm"), at = (word: string, slug: string) => recipeFromRecord(
      wikiEntryUnder({ tiddler: { title: recipeUri("catalog", word), ...recipeRecordFields({ wikiSlug: word, libraryBags: [library] }) }, meta: {} } as never, word, slug, stackedUnder(null, MARA)), slug);
    expect(expandRecipe(at("notes", mara.slug))).toEqual(expandRecipe({ wikiSlug: mara.slug, libraryBags: [library] }));
    expect(at("forge", handedSlugOf(MARA, "forge")).floorPlugins).toEqual(unnamedFloorPlugins("forge"));
  });

  it("HW7 — a stacked bag of the maker's goes under its computed slug; a house bag, the public board and a bag the maker holds by a hand-over stay as they stand", () => {
    const lent = handedSlugOf(BRAM, "tools"), odd = `garden-${"a".repeat(20)}`, left = handedSlugOf(BRAM, "seeds");
    const catalog = { tiddlers: {
      [bagUri("cooking")]: { tiddler: { title: bagUri("cooking"), text: "automerge:maras" }, meta: {} },
      [bagUri(odd)]: { tiddler: { title: bagUri(odd), text: "automerge:odd" }, meta: {} },
      [bagUri(lent)]: { tiddler: { title: bagUri(lent), text: "automerge:brams" }, meta: { shareHanded: "{}", shareMaker: BRAM, shareWord: "tools", shareKind: "bag" } },
    } } as never;
    const said = (word: string) => stackedUnder(catalog, MARA)(bagUri(word));
    expect(said("cooking")).toBe(bagUri(handedSlugOf(MARA, "cooking")));
    expect(said(odd), "her own long word stays a word").toBe(bagUri(handedSlugOf(MARA, odd)));
    for (const word of ["lararium", "sdm", "crossroads", "floor", "tw5-docs", lent, left]) expect(said(word), word).toBe(bagUri(word));
    const stack = [bagUri("lararium"), bagUri("cooking"), bagUri("feast")].join(" "), feast = handedSlugOf(MARA, "feast");
    const handed = wikiEntryUnder({ tiddler: { title: recipeUri("catalog", "feast"), "bag-stack": stack }, meta: {} } as never, "feast", feast, stackedUnder(catalog, MARA));
    expect(handed.tiddler["bag-stack"]).toBe([bagUri("lararium"), bagUri(handedSlugOf(MARA, "cooking")), bagUri(feast)].join(" "));
    expect([handedWikisOf(catalog), handedBagsMeant(catalog, "tools"), handedBagsMeant(catalog, "cooking")], "a bag shared alone lists as no wiki, and answers to its word").toEqual([[], [bagUri(lent)], []]);
  });
});
