/** A PAGE WRITTEN AT AN ADDRESS GOES TO THE WIKI THE ADDRESS NAMES by a call, and words that cannot land wait in the face's own wiki. */
import { afterEach, describe, expect, test } from "vitest";
import type { CrossingAnswer } from "@lararium/mesh/crossing/call";
import { waitingOf, waitingTitle } from "@lararium/mesh/crossing/waiting";
import { farAlertTitle, sendFarWrites } from "../src/far-writes.js";
import { seatShore } from "../src/island-recipe.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { wikiStateTitle } from "../src/beside-scope.js";
import { CANON, callRig, everywhere } from "./door-rig.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { shore, stopShores, workingBag } from "./wiki-shore-rig.js";

type Fields = Record<string, string>;
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));
const SOUP = "lar://camp/#Soup", PUT: CrossingAnswer = { status: "answered", answer: { decision: "put", rested: true } };
const REFUSED: CrossingAnswer = { status: "refused", reason: "cap-denied", detail: "this face only reads there" };

/** A page over a store; `left` holds what an earlier page's store kept. */
async function page(left: Fields[] = [], open = "open") {
  const engine = await bootTestWiki({ tiddlers: [{ title: "Room 5", text: "mine" }, ...left] as never });
  const tw = engine.$tw as any, face = tw.wiki, beside = new Map<string, any>(), copies = new Map<string, { fields: Fields; heads: string[] }>();
  const calls: Array<{ word: string; params: Fields }> = [], drafts: Array<[string, Fields]> = [], answers: Array<CrossingAnswer | Error | Promise<CrossingAnswer>> = [];
  let door = async (word: string, params: Readonly<Fields>): Promise<CrossingAnswer> => { calls.push({ word, params }); const next = await (answers.shift() ?? PUT); if (next instanceof Error) throw next; return next; };
  let n = 0;
  const writes = sendFarWrites(tw, { here: "daemon", standing: (word) => beside.get(word) ?? null,
    open: (word) => { if (word === "nowhere") return null; beside.set(word, { status: open, why: "" }); return beside.get(word); },
    arrived: (address) => copies.get(address) ?? null, door: (word, params) => door(word, params), unseen: (address, fields) => { drafts.push([address, fields]); }, mint: () => `w${++n}` });
  const write = async (title: string, fields: Fields = { text: "words" }): Promise<void> => { face.addTiddler(new tw.Tiddler({ title, ...fields })); await tick(); };
  return { tw, face, beside, calls, drafts, answers, writes, write, through: (next: typeof door) => { door = next; },
    /** The far wiki's copy comes in, as the port lays it. */
    arrives: async (address: string, fields: Fields, heads: string[]): Promise<void> => { copies.set(address, { fields, heads }); face.addTiddler(new tw.Tiddler({ title: address, ...fields })); await tick(); },
    copies, turns: async (word: string, status: string, why = ""): Promise<void> => { beside.set(word, { status, why }); await write(wikiStateTitle(word), { status }); },
    says: (address: string): string | undefined => face.getTiddlerText(farAlertTitle(address)),
    msg: (address: string) => waitingOf(face.getTiddler(waitingTitle(address))?.fields),
    kept: (address: string): Fields[] => { const held = face.getTiddler(waitingTitle(address)); return held ? [held.getFieldStrings()] : []; } };
}

describe.skipIf(wikiSkip)(`a page written at an address${skipNote}`, () => {
  test("only what the hand moved crosses, at the reading it began from, and a landed save leaves no msg; an arrival sends nothing", async () => {
    const { calls, write, arrives, writes, msg, says } = await page();
    await arrives(SOUP, { text: "one", caption: "ours" }, ["h1"]);
    expect(calls).toEqual([]);
    await write(SOUP, { text: "two", caption: "ours", modifier: "me" });
    expect(calls).toEqual([{ word: "put", params: { title: SOUP, text: "two", base: "heads:h1", once: expect.any(String) } }]);
    expect([msg(SOUP), says(SOUP)]).toEqual([null, undefined]);
    await arrives(SOUP, { text: "two", caption: "ours" }, ["h2"]);
    expect([calls.length, writes.waiting()]).toEqual([1, []]);
  });

  test("one save flies at a time, and what the hand types meanwhile stands on it by its word", async () => {
    const { calls, answers, write, arrives } = await page();
    await arrives(SOUP, { text: "one" }, ["h1"]);
    let answer!: (said: CrossingAnswer) => void; answers.push(new Promise((resolve) => { answer = resolve; }));
    await write(SOUP, { text: "two" }); await write(SOUP, { text: "three" }); await write(SOUP, { text: "four" });
    expect(calls.map(({ params }) => params["text"])).toEqual(["two"]);
    answer(PUT); await tick();
    expect(calls[1]!.params).toMatchObject({ text: "four", base: `once:${calls[0]!.params["once"]}` });
    expect(calls).toHaveLength(2);
  });

  test("an answer gone astray: the words wait in the face's own wiki, and the next page sends that same save, then the newer words", async () => {
    const one = await page();
    await one.arrives(SOUP, { text: "one" }, ["h1"]); one.answers.push(new Error("the wiki left"), new Error("the wiki left"));
    await one.write(SOUP, { text: "two" }); await one.write(SOUP, { text: "three" });
    expect(one.says(SOUP)).toContain("has not answered");
    expect(one.msg(SOUP)!.calls.map(({ params }) => params["text"])).toEqual(["two", "three"]);
    expect(one.calls[1]!.params["once"]).toBe(one.calls[0]!.params["once"]);
    const next = await page(one.kept(SOUP)); await tick();
    expect(next.calls.map(({ params }) => [params["text"], params["base"]])).toEqual([["two", "heads:h1"], ["three", `once:${one.calls[0]!.params["once"]}`]]);
    expect([next.msg(SOUP), next.writes.waiting()]).toEqual([null, []]);
  });

  test("a refusal keeps the words and says why; the next page waits for a person, who sends them again or lets them go", async () => {
    const one = await page();
    await one.arrives(SOUP, { text: "one" }, ["h1"]); one.answers.push(REFUSED);
    await one.write(SOUP, { text: "two" });
    expect(one.says(SOUP)).toContain("this face only reads there");
    const next = await page(one.kept(SOUP)); await tick();
    expect([next.calls, next.writes.waiting()]).toEqual([[], [SOUP]]);
    expect(next.says(SOUP)).toContain("turned it down");
    next.writes.again(SOUP); await tick();
    expect([next.calls.length, next.msg(SOUP), next.says(SOUP)]).toEqual([1, null, undefined]);
    one.writes.letGo(SOUP);
    expect([one.msg(SOUP), one.says(SOUP), one.writes.waiting()]).toEqual([null, undefined, []]);
  });

  test("after a refusal the hand's next edit goes in its place, from the reading it began at", async () => {
    const { calls, answers, write, arrives, msg } = await page();
    await arrives(SOUP, { text: "one" }, ["h1"]); answers.push(REFUSED);
    await write(SOUP, { text: "two" }); await write(SOUP, { text: "three" });
    expect(calls.map(({ params }) => [params["text"], params["base"]])).toEqual([["two", "heads:h1"], ["three", "heads:h1"]]);
    expect(msg(SOUP)).toBeNull();
  });

  test("a wiki still opening: the words wait in the face's own wiki and leave once it stands; shut, it says why", async () => {
    const { calls, write, turns, msg, says, writes } = await page([], "opening");
    await write(SOUP); await write(SOUP, { text: "more words" });
    expect([calls.length, msg(SOUP)!.calls.map(({ params }) => [params["text"], params["create"]])]).toEqual([0, [["more words", "true"]]]);
    await turns("camp", "shut", "its vessel sleeps");
    expect([says(SOUP), writes.waiting()]).toEqual([expect.stringContaining("its vessel sleeps"), [SOUP]]);
    await turns("camp", "open");
    expect([calls.map(({ params }) => params["text"]), msg(SOUP), says(SOUP)]).toEqual([["more words"], null, undefined]);
  });

  test("words typed before the page ever read that wiki open beside the page that stands there, though its copy came in meanwhile", async () => {
    const { answers, drafts, write, arrives, turns, msg } = await page([], "opening");
    await write(SOUP, { text: "typed blind", mood: "bold" }); answers.push({ status: "answered", answer: { decision: "exists" } });
    await arrives(SOUP, { text: "one" }, ["h1"]); await turns("camp", "open");
    expect([drafts, msg(SOUP)]).toEqual([[[SOUP, { text: "typed blind", mood: "bold" }]], null]);
  });

  test("a hand's delete crosses as a delete; a copy that leaves because its wiki let it go, or this page unpinned it, sends nothing", async () => {
    const { face, calls, copies, arrives } = await page();
    await arrives(SOUP, { text: "one" }, ["h1"]); await arrives("lar://camp/#Bread", { text: "rye" }, ["h1"]);
    face.deleteTiddler(SOUP); copies.delete("lar://camp/#Bread"); face.deleteTiddler("lar://camp/#Bread"); await tick();
    expect(calls).toEqual([{ word: "delete", params: { title: SOUP, base: "heads:h1", once: expect.any(String) } }]);
  });

  test("a page typed back to how it stood, or made again after a delete, crosses too, before the far wiki spoke", async () => {
    const { face, calls, write, arrives } = await page();
    await arrives(SOUP, { text: "one" }, ["h1"]);
    await write(SOUP, { text: "two" }); await write(SOUP, { text: "one" });
    face.deleteTiddler(SOUP); await tick(); await write(SOUP, { text: "one" });
    const once = calls.map(({ params }) => params["once"]);
    expect(calls.map(({ word, params: { text, base, create } }) => [word, text, base ?? create])).toEqual([["put", "two", "heads:h1"], ["put", "one", `once:${once[0]}`], ["delete", undefined, `once:${once[1]}`], ["put", "one", "true"]]);
  });

  test("a question or a story list of another wiki opens nothing and waits for nobody", async () => {
    const { beside, calls, writes, write } = await page();
    await write("lar://camp/#$%3A/temp/confirm/1"); await write("lar://camp/#$%3A/StoryList");
    expect([beside.size, calls, writes.waiting()]).toEqual([0, [], []]);
  });

  test("the face's own wiki spelled out takes the page under its plain title, and never over a page that stands", async () => {
    const { face, write, says } = await page();
    await write("lar://daemon/#Room%206", { text: "words", tags: "lar://daemon/#Kitchen" }); await write("lar://daemon/#Room%205", { text: "typed over" });
    expect(face.getTiddler("Room 6").fields).toMatchObject({ text: "words", tags: ["Kitchen"] });
    expect([face.tiddlerExists("lar://daemon/#Room%206"), face.getTiddlerText("Room 5")]).toEqual([false, "mine"]);
    expect(says("lar://daemon/#Room%205")).toContain("already stands here");
  });

  test("an address no wiki answers says so and keeps its words, and a plain or three-slash title stirs nothing", async () => {
    const { beside, msg, write, says } = await page();
    await write("lar://nowhere/#X"); await write("lar://camp/"); await write("Room 7"); await write("lar:///a.b.c/d");
    expect([says("lar://nowhere/#X"), says("lar://camp/")].map((said) => said !== undefined)).toEqual([true, true]);
    expect([beside.size, msg("lar://nowhere/#X")!.calls[0]!.params["text"]]).toEqual([0, "words"]);
  });
});

describe.skipIf(wikiSkip)(`a page and a real far wiki${skipNote}`, () => {
  afterEach(stopShores);
  test("the answer to a save that landed goes astray while another hand reworks the page: sent again, both hands' words stand once", async () => {
    const camp = await shore({ working: [{ title: "Soup", text: "one\ntwo\nthree" }] }); seatShore(camp.engine, camp.adaptor);
    camp.composite.addLayer({ bagId: CANON, store: new MemoryTiddlerStore(CANON), writable: true, defaultWritable: false }, 0);
    const house = await callRig({ wikis: { camp: { engine: camp.engine, wiki: camp.wiki, composite: camp.composite, landed: camp.rest } as never } });
    const ask = async (word: string, params: Readonly<Fields>): Promise<CrossingAnswer> => { const { rested: _rig, ...answer } = await house.call(word, params, { cap: everywhere }); return { status: "answered", answer }; };
    const here = await page();
    const heads = (): string[] => [...camp.composite.storeForBag(workingBag)!.headsNow!()!];
    await here.arrives(SOUP, { text: "one\ntwo\nthree" }, heads());
    let lost = 0;
    here.through(async (word, params) => { const said = await ask(word, params); if (lost++ === 0) throw new Error("the wiki left"); return said; });
    await here.write(SOUP, { text: "one\ntwo\nthree, mine" }); await camp.rest(); await new Promise((resolve) => setTimeout(resolve, 200));
    camp.type("Soup", { text: "one, theirs\ntwo\nthree, mine" }); await camp.rest();
    await here.write(SOUP, { text: "one\ntwo\nthree, mine\nfour, mine" }); await expect.poll(() => here.writes.waiting(), { timeout: 5000 }).toEqual([]);
    await camp.rest();
    expect([camp.says("Soup"), here.msg(SOUP), camp.wiki.allTitles().filter((title) => title.startsWith("Draft"))]).toEqual(["one, theirs\ntwo\nthree, mine\nfour, mine", null, []]);
  });
});
