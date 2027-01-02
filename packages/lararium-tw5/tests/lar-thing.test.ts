/**
 * lar-thing: a wiki reads its own book of things, with no house beside it.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { describe, expect, test } from "vitest";
import { comeBook, listThing, nameThing, renameThing, type PlaceBook } from "@lararium/mesh/place-book";
import { mintFace, mintThing, ownFace } from "@lararium/mesh/thing-id";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

describe.skipIf(!!wikiSkip)(`a wiki reads its own book of things${skipNote}`, () => {
  const own = mintFace(), garden = mintThing(own.id), shed = mintThing(own.id);
  const ownPage = nameThing({ ...own, word: "mine", names: "face" });
  const rig = async (pages: ReadonlyArray<Readonly<Record<string, string>>>) => {
    const { $tw } = await bootTestWiki({ tiddlers: pages.map((page) => ({ ...page })) as never }) as unknown as { $tw: { wiki: { filterTiddlers(filter: string): string[]; addTiddler(page: unknown): void; allTitles(): string[]; getTiddler(title: string): { fields: Record<string, unknown> } | undefined } } };
    return { wiki: $tw.wiki, ask: (filter: string) => $tw.wiki.filterTiddlers(filter) };
  };

  test("a word answers its id by kind, and a rename moves the word alone", async () => {
    const { wiki, ask } = await rig([ownPage, nameThing({ ...garden, word: "Garden", names: "wiki" }), nameThing({ ...shed, word: "garden", names: "bag" })]);
    expect([ask("[[garden]lar.thing[wiki]]"), ask("[[garden]lar.thing[]]"), ask("[[garden]lar.thing[bag]]")]).toEqual([[garden.id], [garden.id], [shed.id]]);
    expect(ask("[[garden]lar.thing:why[wiki]]")).toEqual([]);
    const book: PlaceBook = { titles: () => wiki.allTitles(), page: (title) => wiki.getTiddler(title)?.fields };
    wiki.addTiddler(renameThing(book, garden.id, "orchard"));
    expect([ask("[[orchard]lar.thing[wiki]]"), ask("[[garden]lar.thing:why[wiki]]"), ask(`[[${garden.id}]lar.thing[wiki]]`)]).toEqual([[garden.id], ["no-such-name"], [garden.id]]);
  });

  test("a book on its way says so, and a word it already holds answers", async () => {
    const { wiki, ask } = await rig([]);
    expect([ask("[[garden]lar.thing[wiki]]"), ask("[[garden]lar.thing:why[wiki]]")]).toEqual([[], ["not-here-yet"]]);
    wiki.addTiddler(nameThing({ ...garden, word: "garden", names: "wiki" }));
    expect([ask("[[garden]lar.thing[wiki]]"), ask("[[shed]lar.thing:why[wiki]]")]).toEqual([[garden.id], ["not-here-yet"]]);
    wiki.addTiddler(ownPage);
    expect(ask("[[shed]lar.thing:why[wiki]]")).toEqual(["no-such-name"]);
    expect(comeBook({ titles: () => wiki.allTitles(), page: (title) => wiki.getTiddler(title)?.fields }, ownFace)).not.toBeNull();
  });

  test("two things under one word answer both, and a page nobody can read stops no other word", async () => {
    const other = mintThing(own.id), { wiki, ask } = await rig([ownPage, nameThing({ ...garden, word: "garden", names: "wiki" }), listThing({ id: other.id, word: "garden", names: "wiki" })]);
    expect(ask("[[garden]lar.thing[wiki]]").sort()).toEqual([garden.id, other.id].sort());
    expect(ask("[[garden]lar.thing:why[wiki]]")).toEqual(["several"]);
    wiki.addTiddler({ title: `$:/lares/names/${shed.id}`, caption: "shed", names: "nobody-knows" });
    const torn = `$:/lares/names/${shed.id}`;
    expect(ask("[[shed]lar.thing:why[wiki]]")).toEqual(["no-such-name"]);
    expect(ask("[prefix[$:/lares/names/]lar.thing:torn[]]"), "the book names the page a hand may mend").toEqual([torn]);
  });

  test("people and things share one shelf, and neither filter hears the other's pages", async () => {
    const ana = "0123456789ab", { ask } = await rig([ownPage, nameThing({ ...garden, word: "garden", names: "wiki" }), { title: `$:/lares/names/${ana}`, caption: "garden" }]);
    expect([ask("[lar.book[]]"), ask("[[garden]lar.who.ids[]]"), ask(`[[${ana}]lar.who.name[]]`)], "people").toEqual([[ana], [ana], ["garden"]]);
    expect([ask("[[garden]lar.thing[wiki]]"), ask("[[garden]lar.thing:why[wiki]]")], "things").toEqual([[garden.id], []]);
    expect(ask(`[[${garden.id}]lar.who.ids[]]`), "a thing's id names no person").toEqual([]);
  });

  test("a reader's own name for a listed thing answers first, and each page saves where its readers stand", async () => {
    const listed = listThing({ id: garden.id, word: "the commons", names: "wiki" }), mine = nameThing({ ...garden, word: "garden", names: "wiki" });
    const { ask } = await rig([ownPage, listed]);
    expect(ask("[[the commons]lar.thing[wiki]]")).toEqual([garden.id]);
    const both = await rig([ownPage, listed, mine]);
    expect([both.ask("[[garden]lar.thing[wiki]]"), both.ask("[[the commons]lar.thing[wiki]]")]).toEqual([[garden.id], []]);
    expect([both.ask(`[[${mine.title}]lar.kind[route]]`), both.ask(`[[${listed.title}]lar.kind[route]]`)]).toEqual([["personal"], ["system"]]);
  });
});
