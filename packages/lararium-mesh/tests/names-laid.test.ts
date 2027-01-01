/** A wiki reads a face's words from records laid in it, and learns nothing else from them. Canon: lar:///ha.ka.ba/lararium/mesh/place-book */
import { describe, expect, test } from "vitest";
import { HOUSE_WIKIS, LAID_NAMES, layNames, namesLaid } from "../src/names-laid.js";
import { namesReader, type NamesFrom } from "../src/names-reader.js";
import { nameThing, renameThing, type PageToSave, type PlaceBook, type ThingKind } from "../src/place-book.js";
import { realmTag } from "../src/stands-in.js";
import { mintFace, mintThing } from "../src/thing-id.js";

const shelf = (...pages: PageToSave[]): PlaceBook => { const held = new Map(pages.map((page) => [page.title, page])); return { titles: () => held.keys(), page: (title) => held.get(title) }; };
const me = mintFace(), face = nameThing({ ...me, word: "ana", names: "face" });
const thing = (word: string, names: ThingKind = "wiki", realm?: string) => { const made = mintThing(me.id); return { ...made, page: { ...nameThing({ ...made, word, names }), ...(realm ? { tags: realmTag(realm) } : {}) } as PageToSave }; };
const play = thing("play", "realm"), rest = thing("rest", "realm"), camp = thing("camp", "wiki", play.id), twin = thing("camp", "wiki", rest.id), songs = thing("My Songs"), beach = { ...thing("cove") };
const circle = thing("old friends", "circle"), ben = { slug: mintThing(mintFace().id).id, maker: "1b1b1b1b", handle: "garden", wore: ["yard"] };
const from: NamesFrom = { mine: shelf(face, play.page, rest.page, camp.page, twin.page, songs.page, renameThing(shelf(beach.page), beach.id, "beach")!, circle.page), handed: [ben], house: ["herm", "manual"] };

describe("the words laid in a wiki", () => {
  test("lead where the book leads, word for word", () => {
    const book = namesReader(from), laid = namesReader(namesLaid(layNames(from)));
    for (const asked of [{ wiki: "camp" }, { realm: "play", wiki: "camp" }, { realm: "rest" }, { wiki: "my songs" }, { wiki: "beach" }, { wiki: "cove" }, { wiki: "garden" }, { wiki: "yard" }, { wiki: "herm" }, { wiki: "shed" }, { realm: "play", wiki: "shed" }, { wiki: camp.id }])
      expect(laid.lead(asked), JSON.stringify(asked)).toEqual(book.lead(asked));
    for (const id of [play.id, camp.id, twin.id, songs.id, beach.id, ben.slug, "herm"]) expect(laid.wordOf(id)).toEqual(book.wordOf(id));
    expect(laid.near()).toEqual(book.near());
  });
  test("a wiki of mine keeps its word beside one handed over", () => {
    const garden = thing("garden"), laid = namesReader(namesLaid(layNames({ ...from, mine: shelf(face, garden.page) })));
    expect(laid.lead({ wiki: "garden" })).toMatchObject({ route: [expect.anything(), garden.id] });
  });
  test("RED: nothing laid tells which face found a thing, what its id grew from, or whom a circle gathers", () => {
    const said = JSON.stringify(layNames(from));
    for (const secret of [me.id, me.seed, camp.seed, circle.id, "old friends", "found-by", "seed", "made-as"]) expect(said).not.toContain(secret);
  });
  test("a book still on its way says so, and what somebody handed over waits with it", () => {
    for (const mine of [null, shelf(camp.page)]) expect(namesReader(namesLaid(layNames({ ...from, mine }))).lead({ wiki: "camp" })).toMatchObject({ stopped: "not-here-yet" });
    expect(namesReader(namesLaid([])).lead({ wiki: "camp" })).toMatchObject({ stopped: "not-here-yet" });
  });
  test("two layings of the same words read alike, in title order", () => {
    const once = layNames(from); expect(layNames(from)).toEqual(once);
    expect(once.map((one) => one["title"])).toEqual(once.map((one) => one["title"]!).sort()); expect(once.find((one) => one["title"] === HOUSE_WIKIS)).toMatchObject({ list: "herm manual" });
    expect(once.every((one) => one["title"] === HOUSE_WIKIS || one["title"]!.startsWith(LAID_NAMES))).toBe(true);
  });
});
