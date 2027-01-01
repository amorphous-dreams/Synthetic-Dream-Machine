/** ONE PRESS OPENS A LENT WIKI: the person's word makes the place, the book goes in by the id the place answers, then the wiki opens. */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { openLent } from "../src/modules/open-lent-wiki.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const ADD = "lar:///lararium.local.vm/verb/add-bag", BAG = `lar:///ha.ka.ba/bags/id-${"b".repeat(26)}`, ID = `id-${"w".repeat(26)}`, ANSWER = "$:/temp/lares/lent/one/answer";
const turn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

describe.skipIf(!!wikiSkip)(`a lent wiki opens${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });
  const lands = async (fields: Record<string, string>): Promise<void> => { e.setTiddler({ title: ANSWER, ...fields }); await turn(); };

  test("the book goes in by the id the place answers, and the wiki opens after", async () => {
    const opened: string[] = [];
    await lands({ band: "owed" });
    openLent(e.$tw as any, { bag: BAG, answer: ANSWER }, (id) => opened.push(id));
    await turn();
    expect([e.wiki.tiddlerExists(ADD), opened]).toEqual([false, []]);
    await lands({ band: "answered", answer: JSON.stringify({ slug: ID, place: "ford:lar:///", status: "minted" }) });
    expect({ ...e.wiki.getTiddler(ADD)!.fields }).toMatchObject({ verb: "add-bag", "lares-dispatch": "1", "arg-slug": ID, "arg-bagUrl": BAG });
    expect(opened).toEqual([ID]);
  });

  test("a place the house refused takes no book, and the answer of a later press opens it once", async () => {
    const opened: string[] = [];
    e.wiki.deleteTiddler(ADD);
    await lands({ band: "owed" });
    openLent(e.$tw as any, { bag: BAG, answer: ANSWER }, (id) => opened.push(id));
    await lands({ band: "void", refused: "realm-word-kept" });
    expect([e.wiki.tiddlerExists(ADD), opened]).toEqual([false, []]);
    await lands({ band: "owed" });
    openLent(e.$tw as any, { bag: BAG, answer: ANSWER }, (id) => opened.push(id));
    await lands({ band: "answered", answer: JSON.stringify({ slug: ID, status: "already-exists" }) });
    expect(opened).toEqual([ID]);
  });
});
