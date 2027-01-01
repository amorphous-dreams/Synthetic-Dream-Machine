/** One reader of names serves every door; each door says only where its pages come from. Canon: lar:///ha.ka.ba/lararium/mesh/place-book */
import { describe, expect, test } from "vitest";
import { bookReader, twinsSaid } from "../src/book-reader.js";
import { nameThing, renameThing, type PageToSave, type PlaceBook, type ThingKind } from "../src/place-book.js";
import { realmTag } from "../src/stands-in.js";
import { MY_BOOK } from "../src/thing-at.js";
import { mintFace, mintThing } from "../src/thing-id.js";

const shelf = (...pages: PageToSave[]): PlaceBook => { const held = new Map(pages.map((page) => [page.title, page])); return { titles: () => held.keys(), page: (title) => held.get(title) }; };
const me = mintFace(), sister = mintFace(), face = nameThing({ ...me, word: "engineer", names: "face" });
const thing = (word: string, names: ThingKind = "wiki", realm?: string) => { const made = mintThing(me.id); return { id: made.id, page: { ...nameThing({ ...made, word, names }), ...(realm ? { tags: realmTag(realm) } : {}) } as PageToSave }; };
const given = (handle: string, maker = "1b1b1b1b", wore?: string[]) => ({ slug: mintThing(sister.id).id, maker, handle, ...(wore ? { wore } : {}) });
const lands = (...ids: string[]) => ({ route: [MY_BOOK, ...ids] });

describe("a wiki somebody handed me", () => {
  const notes = given("notes"), mine = thing("notes");
  test("RED: my own other face's wiki counts as handed, so each face's own word opens its own", () => {
    const both = bookReader({ mine: shelf(face, mine.page), handed: [notes] });
    expect(both.lead({ wiki: "notes" })).toEqual(lands(mine.id));
    expect(both.wordOf(mine.id)).toEqual({ owner: null, slug: "notes" }); expect(both.wordOf(notes.slug)).toEqual({ owner: null, slug: notes.slug });
    expect(bookReader({ mine: shelf(face), handed: [notes] }).lead({ wiki: "Notes" })).toEqual(lands(notes.slug));
  });
  test("two people's of one word answer both, and a page of mine for one of them wins over the word it came with", () => {
    const other = given("notes", "2c2c2c2c"), mineOf = renameThing(shelf(nameThing({ id: notes.slug, seed: "", word: "notes", names: "wiki" } as never)), notes.slug, "anas")!;
    expect(bookReader({ mine: shelf(face), handed: [notes, other] }).lead({ wiki: "notes" })).toMatchObject({ stopped: "several", ids: [notes.slug, other.slug].sort() });
    const called = bookReader({ mine: shelf(face, mineOf), handed: [notes, other] });
    expect(called.lead({ wiki: "anas" })).toEqual(lands(notes.slug));
    // An old link of mine may mean the one I renamed, so the word asks until I give the other a name of my own.
    expect(called.lead({ wiki: "notes" })).toMatchObject({ stopped: "several" });
    const otherOf = nameThing({ id: other.slug, seed: "", word: "notes", names: "wiki" } as never);
    expect(bookReader({ mine: shelf(face, mineOf, otherOf), handed: [notes, other] }).lead({ wiki: "notes" })).toEqual(lands(other.slug));
  });
  test("an earlier word of theirs leads there last, and a page they wrote means theirs", () => {
    const turned = given("garden", "1b1b1b1b", ["yard"]), yard = thing("yard");
    expect(bookReader({ mine: shelf(face), handed: [turned] }).lead({ wiki: "yard" })).toEqual(lands(turned.slug));
    const from = { mine: shelf(face, yard.page), handed: [turned] };
    expect(bookReader(from).lead({ wiki: "yard" })).toEqual(lands(yard.id)); expect(bookReader({ ...from, within: "1b1b1b1b" }).lead({ wiki: "yard" })).toEqual(lands(turned.slug));
  });
});

describe("the house's own wikis", () => {
  const house = ["herm", "yard"];
  test("answer by their word with no face here, as a wiki and as the realm of that name", () => {
    const bare = bookReader({ mine: null, house });
    for (const wiki of house) expect(bare.lead({ wiki })).toEqual(lands(wiki));
    expect(bare.lead({ realm: "yard" })).toEqual(lands("yard")); expect(bare.lead({ realm: "yard", wiki: "yard" })).toEqual(lands("yard"));
    expect(bare.lead({ realm: "yard", wiki: "herb" })).toMatchObject({ stopped: "not-here-yet" }); expect(bare.near()).toEqual(house);
  });
  test("step back for a wiki of mine that wears the word", () => {
    const yard = thing("yard"), reader = bookReader({ mine: shelf(face, yard.page), house });
    expect(reader.lead({ wiki: "yard" })).toEqual(lands(yard.id)); expect(reader.lead({ wiki: "herm" })).toEqual(lands("herm"));
  });
});

describe("the word an address prints", () => {
  const play = thing("play", "realm"), rest = thing("rest", "realm"), camp = thing("camp", "wiki", play.id), twin = thing("camp", "wiki", rest.id), songs = thing("My Songs"), yard = thing("Yard");
  const reader = bookReader({ mine: shelf(face, play.page, rest.page, camp.page, twin.page, songs.page, yard.page), house: ["herm"] });
  test("leads back to the very thing, every one of them", () => {
    for (const { id } of [play, rest, camp, twin, songs, yard, { id: "herm" }]) { const word = reader.wordOf(id)!; expect(reader.lead({ ...(word.owner ? { realm: word.owner } : {}), wiki: word.slug }), JSON.stringify(word)).toMatchObject({ route: expect.arrayContaining([id]) }); }
  });
  test("names the realm where two share a word, and the id where no address spells the word", () => {
    expect(reader.wordOf(camp.id)).toEqual({ owner: "play", slug: "camp" }); expect(reader.wordOf(play.id)).toEqual({ owner: "play", slug: "play" });
    expect(reader.wordOf(songs.id)).toEqual({ owner: null, slug: songs.id }); expect(reader.wordOf(mintThing(sister.id).id)).toBeNull();
  });
  test("a wiki inside a realm that wears the realm's own word answers ahead of the realm's home", () => {
    const inner = thing("play", "wiki", play.id);
    expect(bookReader({ mine: shelf(face, play.page, inner.page) }).lead({ realm: "play", wiki: "play" })).toEqual(lands(play.id, inner.id)); expect(reader.lead({ realm: "play", wiki: "play" })).toEqual(lands(play.id));
  });
});

describe("what this house's folders say", () => {
  const garden = given("garden"), kahu = given("kahu"), other = given("garden", "2c2c2c2c", ["plot"]);
  const realms = [{ owner: "kahu", slug: "garden", space: garden.slug }, { owner: "steward", slug: "garden", space: garden.slug, maker: true as const }, { owner: "ben", slug: "garden", space: other.slug, maker: true as const }];
  const reader = bookReader({ mine: shelf(face), handed: [garden, kahu, other], realms });
  test("a realm another face made opens its wikis here, and its home goes by its own word", () => {
    expect(reader.lead({ realm: "kahu", wiki: "garden" })).toEqual(lands(garden.slug)); expect(reader.lead({ realm: "kahu" })).toEqual(lands(kahu.slug));
    expect(reader.lead({ realm: "kahu", wiki: "shed" })).toMatchObject({ stopped: "no-such-name" }); expect(reader.lead({ realm: "forge", wiki: "garden" })).toMatchObject({ stopped: "no-such-name" });
  });
  test("RED: a folder's word opens nothing this reader was never handed", () => {
    expect(bookReader({ mine: shelf(face), realms }).lead({ realm: "kahu", wiki: "garden" })).toMatchObject({ stopped: "no-such-name" }); expect(bookReader({ mine: shelf(face), realms }).from("steward", "garden")).toEqual([]);
  });
  test("one word from two people parts by who handed it, and an earlier word leads there too", () => {
    expect(reader.lead({ wiki: "garden" })).toMatchObject({ stopped: "several" });
    expect(reader.from("steward", "Garden")).toEqual([garden.slug]); expect(reader.from("ben", "garden")).toEqual([other.slug]); expect(reader.from("ben", "plot")).toEqual([other.slug]); expect(reader.from("cy", "garden")).toEqual([]);
  });
});

describe("a word nobody takes by publishing it", () => {
  const reads = (handed: ReturnType<typeof given>[], more: Partial<Parameters<typeof bookReader>[0]> = {}) => bookReader({ mine: shelf(face), handed, ...more });
  test("RED: a word the house keeps stays the house's, published now or before, and the wiki answers by its id", () => {
    for (const word of ["herm", "crossroads", "daemon", "default", "Herm"]) for (const one of [given(word), given("rose", "1b1b1b1b", [word])]) {
      const reader = reads([one], { house: ["default"] });
      expect(reader.lead({ wiki: word }), word).not.toMatchObject({ route: [MY_BOOK, one.slug] }); expect(reader.lead({ wiki: one.slug })).toEqual(lands(one.slug));
      expect(reads([one], { house: ["default"], within: "1b1b1b1b" }).lead({ wiki: word }), `${word}, inside their wiki`).not.toMatchObject({ route: [MY_BOOK, one.slug] });
    }
  });
  test("RED: this house's own folder may say a kept word, where no publisher may: my other face's library opens by its name", () => {
    const shelf1 = given("library"), folder = [{ owner: "library", slug: "library", space: shelf1.slug }, { owner: "steward", slug: "library", space: shelf1.slug, maker: true as const }];
    const reader = reads([shelf1], { realms: folder });
    for (const asked of [{ wiki: "library" }, { realm: "library" }, { realm: "library", wiki: "library" }]) expect(reader.lead(asked), JSON.stringify(asked)).toEqual(lands(shelf1.slug));
    expect(reader.wordOf(shelf1.slug)).toEqual({ owner: null, slug: "library" });
    expect(reads([shelf1]).lead({ wiki: "library" }), "CONTROL: with no folder saying so, the word stays shut").toMatchObject({ stopped: "no-such-name" });
  });
  test("RED: a wiki this house stands keeps its word over one handed over", () => {
    const theirs = given("yard"); expect(reads([theirs], { house: ["yard"] }).lead({ wiki: "yard" })).toEqual(lands("yard")); expect(reads([theirs]).lead({ wiki: "yard" })).toEqual(lands(theirs.slug));
  });
  test("RED: a word something wore before counts twice, mine or theirs, so no old link turns to a newer wiki", () => {
    const old = thing("yard"), turned = renameThing(shelf(old.page), old.id, "orchard")!, yard = given("yard"), moved = given("rose", "2c2c2c2c", ["yard"]);
    expect(reads([yard], { mine: shelf(face, turned) }).lead({ wiki: "yard" })).toMatchObject({ stopped: "several", ids: [old.id, yard.slug].sort() });
    expect(reads([yard, moved]).lead({ wiki: "yard" })).toMatchObject({ stopped: "several", ids: [yard.slug, moved.slug].sort() });
    expect(reads([given("lily", "1b1b1b1b", ["yard"]), moved]).lead({ wiki: "yard" })).toMatchObject({ stopped: "several" });
    expect(reads([moved], { mine: shelf(face, turned) }).lead({ wiki: "orchard" })).toEqual(lands(old.id));
  });
  test("each of several gets an address that leads to it alone", () => {
    const ana = given("garden", "1b1b1b1b"), ben = given("garden", "2c2c2c2c"), reader = reads([ana, ben], { realms: [{ owner: "ana", slug: "garden", space: ana.slug, maker: true }] });
    expect(reader.shared({ wiki: "garden" })).toEqual([{ address: `lar://${ana.slug}/`, by: "ana" }, { address: `lar://${ben.slug}/` }].sort((a, b) => (a.address < b.address ? -1 : 1)));
    expect(JSON.stringify(reader.shared({ wiki: "garden" })), "RED: an address somebody may save names no seat").not.toContain("@"); expect(reader.shared({ wiki: "shed" })).toEqual([]);
    const left = thing("play", "realm"), right = thing("play", "realm"), twins = reads([], { mine: shelf(face, left.page, right.page) });
    expect(twins.shared({ realm: "play", wiki: "camp" }).map((one) => one.address).sort()).toEqual([left.id, right.id].sort().map((id) => `${id}:lar://camp/`));
  });
  test("a folder's label names a wiki by word alone, and a realm's name opens the place it starts at", () => {
    const notes = given("notes"), reader = reads([notes], { house: ["cooking"], realms: [{ owner: "lei", slug: "notes" }, { owner: "kitchen", slug: "cooking", starts: true }] });
    expect(reader.lead({ realm: "lei", wiki: "notes" })).toEqual(lands(notes.slug)); for (const asked of [{ realm: "kitchen" }, { wiki: "kitchen" }, { realm: "kitchen", wiki: "kitchen" }]) expect(reader.lead(asked), JSON.stringify(asked)).toEqual(lands("cooking"));
  });

  test("a list marks every wiki whose word another one wears, however the word gets typed", () => {
    const marked = (...words: { called?: string; word?: string }[]): string[] => twinsSaid(words.map((one, at) => ({ slug: `w${at}`, ...one }))).flatMap((one) => (one.twin ? [one.slug] : []));
    expect(marked({ called: "k\u012bn\u0101" }, { word: "Ki\u0304na\u0304" }, { word: "garden" })).toEqual(["w0", "w1"]);
    expect(marked({ called: "notes" }, { called: "maras", word: "notes" })).toEqual([]);
  });
});
