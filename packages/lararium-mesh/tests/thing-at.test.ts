/**
 * One road leads from an address's words to an id, for a page, a terminal, a verb and a filter alike, and our fork of Onomancy walks it.
 * Canon: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { walkBooks } from "../src/onomancy-walk.js";
import { listThing, nameThing, NAMES_BOOK, renameThing, walk, type PageToSave, type PlaceBook, type ThingKind } from "../src/place-book.js";
import { realmTag } from "../src/stands-in.js";
import { MY_BOOK, thingAt } from "../src/thing-at.js";
import { mintFace, mintThing } from "../src/thing-id.js";
import { makeThing } from "../src/wiki-by-word.js";

const shelf = (...pages: PageToSave[]): PlaceBook => { const held = new Map(pages.map((page) => [page.title, page])); return { titles: () => held.keys(), page: (title) => held.get(title) }; };
const me = mintFace(), ben = mintFace(), cy = mintFace(), face = nameThing({ ...me, word: "ana", names: "face" });
const thing = (word: string, names: ThingKind, by = me.id, realm?: string) => { const made = mintThing(by); return { id: made.id, page: { ...nameThing({ ...made, word, names }), ...(realm ? { tags: realmTag(realm) } : {}) } as PageToSave }; };
const play = thing("play", "realm"), rest = thing("rest", "realm");
const camp = thing("camp", "wiki", me.id, play.id), twin = thing("camp", "wiki", me.id, rest.id), songs = thing("Songs", "wiki", me.id, rest.id);
const book = shelf(face, play.page, rest.page, camp.page, twin.page, songs.page);
const lands = (...ids: string[]) => ({ route: [MY_BOOK, ...ids] });

describe("an address's words lead to one id", () => {
  test("a word alone asks my own book, in any capitals", () => {
    expect(thingAt(book, { wiki: "songs" })).toEqual(lands(songs.id));
    expect(thingAt(book, { wiki: "shed" })).toMatchObject({ stopped: "no-such-name", step: 0 });
  });
  test("two things of one word answer both, and their realm parts them", () => {
    expect(thingAt(book, { wiki: "camp" })).toMatchObject({ stopped: "several", ids: [camp.id, twin.id].sort() });
    expect(thingAt(book, { realm: "play", wiki: "camp" })).toEqual(lands(play.id, camp.id));
    expect(thingAt(book, { realm: "rest", wiki: "camp" })).toEqual(lands(rest.id, twin.id));
    expect(thingAt(book, { realm: "play", wiki: "songs" }), "a wiki of mine that stands elsewhere").toMatchObject({ stopped: "no-such-name", step: 1, route: [MY_BOOK, play.id] });
    expect(thingAt(book, { realm: "work", wiki: "camp" }), "the miss names the realm").toMatchObject({ stopped: "no-such-name", step: 0 });
  });
  test("a realm with no wiki named leads to the realm, whose home wiki goes by its id", () => {
    expect(thingAt(book, { realm: "play" })).toEqual(lands(play.id)); expect(thingAt(book, { wiki: "play" })).toEqual(lands(play.id));
    expect(thingAt(book, {}), "both blank reads here").toEqual(lands());
  });
  test("an id leads to its thing in any slot, through a rename, and where my book holds no page for it", () => {
    const later = shelf(face, play.page, renameThing(shelf(camp.page), camp.id, "beach")! as PageToSave), far = mintThing(ben.id).id;
    for (const asked of [{ wiki: camp.id }, { realm: "play", wiki: camp.id }]) expect(thingAt({ ...later }, asked)).toMatchObject({ route: expect.arrayContaining([camp.id]) });
    expect(thingAt(null, { wiki: far })).toEqual(lands(far)); expect(thingAt(book, { wiki: far })).toEqual(lands(far));
  });
  test("a house word leads to the house's own wiki before any book comes", () => { expect(thingAt(null, { wiki: "daemon" })).toEqual(lands("daemon")); });
  test("a book that has not come says so, and never `no such name`", () => {
    expect(thingAt(null, { wiki: "camp" })).toMatchObject({ stopped: "not-here-yet" });
    expect(thingAt(shelf(camp.page), { wiki: "camp" }), "a page heard ahead of my own face's").toMatchObject({ stopped: "not-here-yet" });
  });
});

describe("a word a thing wore before", () => {
  const called = (from: PageToSave, ...words: string[]) => words.reduce((page, word) => renameThing(shelf(page), page.title.slice(NAMES_BOOK.length), word)!, from);
  test("leads there while nothing wears it, through every rename", () => {
    const now = shelf(face, play.page, called(camp.page, "beach", "my shore"));
    for (const wiki of ["my shore", "beach", "camp"]) { expect(thingAt(now, { wiki })).toEqual(lands(camp.id)); expect(thingAt(now, { realm: "play", wiki })).toEqual(lands(play.id, camp.id)); }
  });
  test("leads through a realm renamed since", () => { expect(thingAt(shelf(face, called(play.page, "arcade"), camp.page), { realm: "play", wiki: "camp" })).toEqual(lands(play.id, camp.id)); });
  test("yields to whatever wears it now, and answers for neither of two that wore it", () => {
    expect(thingAt(shelf(face, called(camp.page, "beach"), twin.page), { wiki: "camp" })).toEqual(lands(twin.id));
    expect(thingAt(shelf(face, called(camp.page, "beach"), called(twin.page, "cove")), { wiki: "camp" })).toMatchObject({ stopped: "no-such-name" });
  });
  test("stands free for a making, and stays off a list others read", () => {
    const now = shelf(face, called(camp.page, "beach")); expect(walk(() => now, MY_BOOK, [{ names: "wiki", word: "camp" }])).toMatchObject({ stopped: "no-such-name" });
    expect(renameThing(shelf(listThing({ id: camp.id, names: "wiki", word: "camp" })), camp.id, "beach")).not.toHaveProperty("wore");
  });
  test("taken up once more, it counts as the thing's own word again", () => { expect(called(camp.page, "beach", "camp")).toMatchObject({ caption: "camp", wore: "beach" }); });
});

describe("a wiki somebody handed me", () => {
  const bens = thing("garden", "wiki", ben.id), cys = thing("garden", "wiki", cy.id), mine = thing("garden", "wiki");
  test("draws no word of mine to itself, and answers by that word where I use it for nothing", () => {
    expect(thingAt(shelf(face, bens.page), { wiki: "garden" })).toEqual(lands(bens.id));
    expect(thingAt(shelf(face, bens.page, mine.page), { wiki: "garden" })).toEqual(lands(mine.id));
    expect(thingAt(shelf(face, bens.page, mine.page), { wiki: bens.id })).toEqual(lands(bens.id));
  });
  test("two of one word from two people answer both, until I call one otherwise", () => {
    expect(thingAt(shelf(face, bens.page, cys.page), { wiki: "garden" })).toMatchObject({ stopped: "several", ids: [bens.id, cys.id].sort() });
    const called = renameThing(shelf(bens.page), bens.id, "bens garden")!;
    expect(thingAt(shelf(face, called, cys.page), { wiki: "garden" })).toEqual(lands(cys.id)); expect(thingAt(shelf(face, called, cys.page), { wiki: "Bens Garden" })).toEqual(lands(bens.id));
  });
  test("a word on a page Ben wrote means Ben's wiki, by the word he publishes, and mine where he has none", () => {
    const here = shelf(face, renameThing(shelf(bens.page), bens.id, "bens garden")!, mine.page, camp.page), within = [{ id: bens.id, words: ["garden", "yard"] }];
    for (const wiki of ["garden", "yard"]) expect(thingAt(here, { wiki }, { within })).toEqual(lands(bens.id));
    expect(thingAt(here, { wiki: "garden" }), "CONTROL: typed by me").toEqual(lands(mine.id)); expect(thingAt(here, { wiki: "camp" }, { within })).toEqual(lands(camp.id));
    expect(thingAt(here, { wiki: "daemon" }, { within: [{ id: bens.id, words: ["daemon"] }] })).toEqual(lands("daemon"));
    const two = [...within, { id: cys.id, words: ["yard"] }]; expect(thingAt(here, { wiki: "yard" }, { within: two }), "what one wears now wins over what another wore").toEqual(lands(cys.id));
  });
  test("inside one realm too, mine answers before one handed to me there", () => {
    const at = (made: { page: PageToSave }) => ({ ...made.page, tags: realmTag(play.id) }) as PageToSave;
    expect(thingAt(shelf(face, play.page, at(bens), at(mine)), { realm: "play", wiki: "garden" })).toEqual(lands(play.id, mine.id));
    expect(thingAt(shelf(face, play.page, at(bens), at(cys)), { realm: "play", wiki: "garden" })).toMatchObject({ stopped: "several", step: 1 });
  });
  test("one named for a house wiki never answers in its place", () => { expect(thingAt(shelf(face, thing("daemon", "wiki", ben.id).page), { wiki: "daemon" })).toEqual(lands("daemon")); });
});

describe("what a realm lists for its members", () => {
  const shed = mintThing(ben.id), list = shelf(listThing({ ...shed, names: "wiki", word: "shed" }));
  test("its words answer inside that realm alone", () => {
    const listed = (realm: string) => (realm === play.id ? list : undefined);
    expect(thingAt(book, { realm: "play", wiki: "shed" }, { listed })).toEqual(lands(play.id, shed.id));
    expect(thingAt(book, { realm: "rest", wiki: "shed" }, { listed })).toMatchObject({ stopped: "no-such-name" }); expect(thingAt(book, { wiki: "shed" }, { listed })).toMatchObject({ stopped: "no-such-name" });
  });
  test("my own word for a listed thing wins over the list's", () => {
    const hut = shelf(face, play.page, nameThing({ ...shed, names: "wiki", word: "hut" }) as PageToSave), listed = () => list;
    expect(thingAt(hut, { realm: "play", wiki: "hut" }, { listed })).toEqual(lands(play.id, shed.id)); expect(thingAt(hut, { realm: "play", wiki: "shed" }, { listed })).toMatchObject({ stopped: "no-such-name" });
  });
  test("a list still on its way says so, and my own pages answer meanwhile", () => {
    expect(thingAt(book, { realm: "play", wiki: "shed" }, { listed: () => null })).toMatchObject({ stopped: "not-here-yet", step: 1 }); expect(thingAt(book, { realm: "play", wiki: "camp" }, { listed: () => null })).toEqual(lands(play.id, camp.id));
  });
});

describe("the walk itself", () => {
  test("a torn page leaves the walk alone, and a fresh thing still gets made", () => {
    const torn = `${NAMES_BOOK}id-${"t".repeat(26)}`;
    expect(walk(() => shelf(face, { title: torn, names: "wiki" }), MY_BOOK, [{ names: "wiki", word: "camp" }])).toEqual({ stopped: "no-such-name", step: 0, route: [MY_BOOK], ids: [] });
    expect(makeThing(shelf(face, { title: torn, names: "wiki" }), "wiki", "camp")).toMatchObject({ page: { caption: "camp", names: "wiki" } });
  });
  test("a book that breaks while it answers breaks the caller too, and the next walk goes on", () => {
    expect(() => walkBooks("here", 1, () => { throw new Error("the book broke"); })).toThrow("the book broke");
    expect(walkBooks("here", 1, () => ["", "there"])).toEqual([["here", "there"]]);
  });
  test("the packed module matches the files it came from", () => {
    expect(execFileSync(process.execPath, [fileURLToPath(new URL("../../../third-party/onomancy-place/pack.mjs", import.meta.url)), "check"], { encoding: "utf8" })).toContain("matches its sources");
  });
});

describe("a word something wore before", () => {
  // Every shape of the rule stands in `book-reader` and `handed-wiki` (HW8, HW9); this one holds the walk itself to it.
  test("RED: a wiki that arrived under its publisher's word never takes an old link of mine, and my own word still wins", () => {
    const face = mintFace(), old = mintThing(face.id), theirs = mintThing(mintFace().id);
    const pages = [nameThing({ ...face, word: "me", names: "face" }), { ...nameThing({ ...old, word: "orchard", names: "wiki" }), wore: "yard" }, nameThing({ ...theirs, word: "yard", names: "wiki" })];
    const book = { titles: () => pages.map((page) => page.title), page: (title: string) => pages.find((page) => page.title === title) };
    expect(thingAt(book, { wiki: "yard" }, { arrived: new Set([theirs.id]) })).toMatchObject({ stopped: "several", ids: [old.id, theirs.id].sort() });
    expect(thingAt(book, { wiki: "yard" }, { arrived: new Set() }), "CONTROL: a page of mine for it settles the word").toEqual({ route: [MY_BOOK, theirs.id] });
  });
});
