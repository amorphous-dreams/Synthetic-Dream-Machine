/** One reader of names serves every door; each door says only where its pages come from. Canon: lar:///ha.ka.ba/lararium/mesh/place-book */
import { describe, expect, test } from "vitest";
import { namesReader } from "../src/names-reader.js";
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
    const both = namesReader({ mine: shelf(face, mine.page), handed: [notes] });
    expect(both.lead({ wiki: "notes" })).toEqual(lands(mine.id));
    expect(both.wordOf(mine.id)).toEqual({ owner: null, slug: "notes" }); expect(both.wordOf(notes.slug)).toEqual({ owner: null, slug: notes.slug });
    expect(namesReader({ mine: shelf(face), handed: [notes] }).lead({ wiki: "Notes" })).toEqual(lands(notes.slug));
  });
  test("two people's of one word answer both, and a page of mine for one of them wins over the word it came with", () => {
    const other = given("notes", "2c2c2c2c"), mineOf = renameThing(shelf(nameThing({ id: notes.slug, seed: "", word: "notes", names: "wiki" } as never)), notes.slug, "anas")!;
    expect(namesReader({ mine: shelf(face), handed: [notes, other] }).lead({ wiki: "notes" })).toMatchObject({ stopped: "several", ids: [notes.slug, other.slug].sort() });
    const called = namesReader({ mine: shelf(face, mineOf), handed: [notes, other] });
    expect(called.lead({ wiki: "notes" })).toEqual(lands(other.slug)); expect(called.lead({ wiki: "anas" })).toEqual(lands(notes.slug));
  });
  test("an earlier word of theirs leads there last, and a page they wrote means theirs", () => {
    const turned = given("garden", "1b1b1b1b", ["yard"]), yard = thing("yard");
    expect(namesReader({ mine: shelf(face), handed: [turned] }).lead({ wiki: "yard" })).toEqual(lands(turned.slug));
    const from = { mine: shelf(face, yard.page), handed: [turned] };
    expect(namesReader(from).lead({ wiki: "yard" })).toEqual(lands(yard.id)); expect(namesReader({ ...from, within: "1b1b1b1b" }).lead({ wiki: "yard" })).toEqual(lands(turned.slug));
  });
});

describe("the house's own wikis", () => {
  const house = ["herm", "yard"];
  test("answer by their word with no face here, as a wiki and as the realm of that name", () => {
    const bare = namesReader({ mine: null, house });
    for (const wiki of house) expect(bare.lead({ wiki })).toEqual(lands(wiki));
    expect(bare.lead({ realm: "yard" })).toEqual(lands("yard")); expect(bare.lead({ realm: "yard", wiki: "yard" })).toEqual(lands("yard"));
    expect(bare.lead({ realm: "yard", wiki: "herb" })).toMatchObject({ stopped: "not-here-yet" }); expect(bare.near()).toEqual(house);
  });
  test("step back for a wiki of mine that wears the word", () => {
    const yard = thing("yard"), reader = namesReader({ mine: shelf(face, yard.page), house });
    expect(reader.lead({ wiki: "yard" })).toEqual(lands(yard.id)); expect(reader.lead({ wiki: "herm" })).toEqual(lands("herm"));
  });
});

describe("the word an address prints", () => {
  const play = thing("play", "realm"), rest = thing("rest", "realm"), camp = thing("camp", "wiki", play.id), twin = thing("camp", "wiki", rest.id), songs = thing("My Songs"), yard = thing("Yard");
  const reader = namesReader({ mine: shelf(face, play.page, rest.page, camp.page, twin.page, songs.page, yard.page), house: ["herm"] });
  test("leads back to the very thing, every one of them", () => {
    for (const { id } of [play, rest, camp, twin, songs, yard, { id: "herm" }]) { const word = reader.wordOf(id)!; expect(reader.lead({ ...(word.owner ? { realm: word.owner } : {}), wiki: word.slug }), JSON.stringify(word)).toMatchObject({ route: expect.arrayContaining([id]) }); }
  });
  test("names the realm where two share a word, and the id where no address spells the word", () => {
    expect(reader.wordOf(camp.id)).toEqual({ owner: "play", slug: "camp" }); expect(reader.wordOf(play.id)).toEqual({ owner: "play", slug: "play" });
    expect(reader.wordOf(songs.id)).toEqual({ owner: null, slug: songs.id }); expect(reader.wordOf(mintThing(sister.id).id)).toBeNull();
  });
  test("a wiki inside a realm that wears the realm's own word answers ahead of the realm's home", () => {
    const inner = thing("play", "wiki", play.id);
    expect(namesReader({ mine: shelf(face, play.page, inner.page) }).lead({ realm: "play", wiki: "play" })).toEqual(lands(play.id, inner.id)); expect(reader.lead({ realm: "play", wiki: "play" })).toEqual(lands(play.id));
  });
});

describe("what this house's folders say", () => {
  const garden = given("garden"), kahu = given("kahu"), other = given("garden", "2c2c2c2c", ["plot"]);
  const realms = [{ owner: "kahu", slug: "garden", space: garden.slug }, { owner: "steward", slug: "garden", space: garden.slug, maker: true as const }, { owner: "ben", slug: "garden", space: other.slug, maker: true as const }];
  const reader = namesReader({ mine: shelf(face), handed: [garden, kahu, other], realms });
  test("a realm another face made opens its wikis here, and its home goes by its own word", () => {
    expect(reader.lead({ realm: "kahu", wiki: "garden" })).toEqual(lands(garden.slug)); expect(reader.lead({ realm: "kahu" })).toEqual(lands(kahu.slug));
    expect(reader.lead({ realm: "kahu", wiki: "shed" })).toMatchObject({ stopped: "no-such-name" }); expect(reader.lead({ realm: "forge", wiki: "garden" })).toMatchObject({ stopped: "no-such-name" });
  });
  test("RED: a folder's word opens nothing this reader was never handed", () => {
    expect(namesReader({ mine: shelf(face), realms }).lead({ realm: "kahu", wiki: "garden" })).toMatchObject({ stopped: "no-such-name" }); expect(namesReader({ mine: shelf(face), realms }).from("steward", "garden")).toEqual([]);
  });
  test("one word from two people parts by who handed it, and an earlier word leads there too", () => {
    expect(reader.lead({ wiki: "garden" })).toMatchObject({ stopped: "several" });
    expect(reader.from("steward", "Garden")).toEqual([garden.slug]); expect(reader.from("ben", "garden")).toEqual([other.slug]); expect(reader.from("ben", "plot")).toEqual([other.slug]); expect(reader.from("cy", "garden")).toEqual([]);
  });
});
