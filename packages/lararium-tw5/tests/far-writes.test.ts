/** A PAGE WRITTEN AT AN ADDRESS GOES TO THE WIKI THE ADDRESS NAMES, or says why it waits. */
import { describe, expect, test } from "vitest";
import { farAlertTitle, sendFarWrites } from "../src/far-writes.js";
import { wikiStateTitle } from "../src/beside-scope.js";
import { viewWiki } from "../src/wiki-view.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

async function page() {
  const engine = await bootTestWiki({ tiddlers: [{ title: "Room 5", text: "mine" }] });
  const tw = engine.$tw as any, face = tw.wiki, beside = new Map<string, any>(), heard: string[] = [];
  const door = sendFarWrites(tw, {
    here: "daemon", standing: (word) => beside.get(word) ?? null,
    open: (word) => {
      if (word === "nowhere") return null;
      const entry = { wiki: viewWiki(tw, word).wiki as any, status: "opening", why: "" };
      entry.wiki.addEventListener("change", (changes: object) => { heard.push(...Object.keys(changes).filter((title) => !title.startsWith("$:/")).map((title) => `${word}: ${title}`)); });
      beside.set(word, entry);
      return entry as never;
    },
  });
  /** The page's own word on a wiki beside it, as `wikis-beside.ts` shows it. */
  const turns = async (word: string, status: string, why = ""): Promise<void> => {
    Object.assign(beside.get(word), { status, why }); face.addTiddler(new tw.Tiddler({ title: wikiStateTitle(word), status })); await tick();
  };
  const write = async (title: string, text = "words"): Promise<void> => { face.addTiddler(new tw.Tiddler({ title, text, tags: [title] })); await tick(); };
  const says = (address: string): string | undefined => face.getTiddlerText(farAlertTitle(address));
  return { face, beside, heard, door, turns, write, says };
}

describe.skipIf(wikiSkip)(`a page written at an address${skipNote}`, () => {
  test("a wiki not yet opened opens and hears the page under its own title; the page waits until that wiki stands", async () => {
    const { beside, heard, door, turns, write, says } = await page();
    await write("lar://camp/#Room%204");
    expect([[...beside.keys()], heard, door.waiting()]).toEqual([["camp"], ["camp: Room 4"], ["lar://camp/#Room%204"]]);
    await turns("camp", "open");
    expect([door.waiting(), says("lar://camp/#Room%204")]).toEqual([[], undefined]);
  });

  test("a wiki standing beside hears its page once, from its own view", async () => {
    const { heard, turns, write } = await page();
    await write("lar://camp/#One"); await turns("camp", "open"); heard.length = 0;
    await write("lar://camp/#Two");
    expect(heard).toEqual(["camp: Two"]);
  });

  test("a wiki that stays shut leaves the words in the page and says why; the words let go, the alert leaves", async () => {
    const { face, door, turns, write, says } = await page(), AT = "lar://camp/a.b.c/d";
    await write(AT); await turns("camp", "shut", "its vessel sleeps");
    expect(says(AT)).toContain("its vessel sleeps");
    expect([face.getTiddlerText(AT), door.waiting()]).toEqual(["words", [AT]]);
    face.deleteTiddler(AT); await tick();
    expect([says(AT), door.waiting()]).toEqual([undefined, []]);
  });

  test("a question or a story list of another wiki opens nothing and waits for nobody", async () => {
    const { beside, door, turns, write, says } = await page();
    await write("lar://camp/#$%3A/temp/confirm/1"); await write("lar://camp/#$%3A/StoryList");
    expect([[...beside.keys()], door.waiting()]).toEqual([[], []]);
    await write("lar://camp/#Room"); await turns("camp", "shut", "its vessel sleeps"); await write("lar://camp/#$%3A/temp/confirm/2");
    expect([door.waiting(), says("lar://camp/#$%3A/temp/confirm/2")]).toEqual([["lar://camp/#Room"], undefined]);
  });

  test("the face's own wiki spelled out takes the page under its plain title, and never over a page that stands", async () => {
    const { face, door, write, says } = await page();
    await write("lar://daemon/#Room%206"); await write("lar://daemon/#Room%205", "typed over");
    expect(face.getTiddler("Room 6").fields).toMatchObject({ text: "words", tags: ["Room 6"] });
    expect(face.tiddlerExists("lar://daemon/#Room%206")).toBe(false);
    expect([face.getTiddlerText("Room 5"), door.waiting()]).toEqual(["mine", ["lar://daemon/#Room%205"]]);
    expect(says("lar://daemon/#Room%205")).toContain("already stands here");
  });

  test("an address no wiki answers says so, and a plain or three-slash title stirs nothing", async () => {
    const { beside, door, write, says } = await page();
    await write("lar://nowhere/#X"); await write("lar://camp/"); await write("Room 7"); await write("lar:///a.b.c/d");
    expect([says("lar://nowhere/#X"), says("lar://camp/")].map((said) => said !== undefined)).toEqual([true, true]);
    expect([beside.size, door.waiting()]).toEqual([0, ["lar://nowhere/#X", "lar://camp/"]]);
  });
});
