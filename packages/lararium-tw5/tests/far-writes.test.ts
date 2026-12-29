/** A PAGE WRITTEN AT AN ADDRESS GOES WHOLE TO THE WIKI THE ADDRESS NAMES by a call, and words that do not land rest as a draft in the face's own wiki. */
import { afterEach, describe, expect, test } from "vitest";
import type { CrossingAnswer } from "@lararium/mesh/crossing/call";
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

async function page(open = "open") {
  const engine = await bootTestWiki({ tiddlers: [{ title: "Room 5", text: "mine" }] as never });
  const tw = engine.$tw as any, face = tw.wiki, beside = new Map<string, any>(), copies = new Map<string, { fields: Fields; heads: string[] }>();
  const calls: Array<{ word: string; params: Fields }> = [], answers: Array<CrossingAnswer | Error | Promise<CrossingAnswer>> = [];
  let door = async (word: string, params: Readonly<Fields>): Promise<CrossingAnswer> => { calls.push({ word, params }); const next = await (answers.shift() ?? PUT); if (next instanceof Error) throw next; return next; };
  let n = 0;
  const writes = sendFarWrites(tw, { here: "daemon", standing: (word) => beside.get(word) ?? null,
    open: (word) => { if (word === "nowhere") return null; beside.set(word, { status: open, why: "" }); return beside.get(word); },
    arrived: (address) => copies.get(address) ?? null, door: (word, params) => door(word, params), mint: () => `w${++n}` });
  const write = async (title: string, fields: Fields = { text: "words" }): Promise<void> => { face.addTiddler(new tw.Tiddler({ title, ...fields })); await tick(); };
  return { tw, face, beside, calls, answers, writes, write, through: (next: typeof door) => { door = next; },
    /** The far wiki's copy comes in, as the port lays it. */
    arrives: async (address: string, fields: Fields, heads: string[]): Promise<void> => { copies.set(address, { fields, heads }); face.addTiddler(new tw.Tiddler({ title: address, ...fields })); await tick(); },
    copies, turns: async (word: string, status: string, why = ""): Promise<void> => { beside.set(word, { status, why }); await write(wikiStateTitle(word), { status }); },
    says: (address: string): string | undefined => face.getTiddlerText(farAlertTitle(address)),
    drafts: (): Fields[] => (face.filterTiddlers("[has[draft.of]]") as string[]).map((title) => { const { title: _title, ...rest } = face.getTiddler(title).getFieldStrings(); return rest; }) };
}

const said = (calls: ReadonlyArray<{ word: string; params: Fields }>): unknown[] => calls.map(({ word, params: { text, base, create } }) => [word, text, base ?? create]);
const draftOf = (text: string, more: Fields = {}): Fields => ({ text, ...more, "draft.of": SOUP, "draft.title": SOUP });

describe.skipIf(wikiSkip)(`a page written at an address${skipNote}`, () => {
  test("the whole tiddler crosses, at the reading it began from, and a landed save leaves nothing behind; an arrival sends nothing", async () => {
    const { calls, write, arrives, writes, drafts, says } = await page();
    await arrives(SOUP, { text: "one", caption: "ours" }, ["h1"]);
    expect(calls).toEqual([]);
    await write(SOUP, { text: "two", caption: "ours" });
    expect(calls).toEqual([{ word: "put", params: { title: SOUP, text: "two", fields: JSON.stringify({ caption: "ours" }), whole: "true", base: "heads:h1", once: expect.any(String) } }]);
    expect([drafts(), says(SOUP)]).toEqual([[], undefined]);
    await arrives(SOUP, { text: "two", caption: "ours" }, ["h2"]);
    expect([calls.length, writes.waiting()]).toEqual([1, []]);
  });

  test("one save flies at a time, and what the hand types meanwhile stands on it by its word", async () => {
    const { calls, answers, write, arrives } = await page();
    await arrives(SOUP, { text: "one" }, ["h1"]);
    let answer!: (said: CrossingAnswer) => void; answers.push(new Promise((resolve) => { answer = resolve; }));
    await write(SOUP, { text: "two" }); await write(SOUP, { text: "three" }); await write(SOUP, { text: "four" });
    expect(said(calls)).toEqual([["put", "two", "heads:h1"]]);
    answer(PUT); await tick();
    expect(said(calls).slice(1)).toEqual([["put", "four", `once:${calls[0]!.params["once"]}`]]);
  });

  test("an answer gone astray: the words rest in a draft, the same save goes again as its wiki opens, and the draft leaves once it landed", async () => {
    const { calls, answers, write, arrives, turns, drafts, says, writes } = await page();
    await arrives(SOUP, { text: "one" }, ["h1"]); answers.push(new Error("the wiki left"));
    await write(SOUP, { text: "two", tags: "lar://camp/#Kitchen" });
    expect([drafts(), says(SOUP), writes.waiting()]).toEqual([[draftOf("two", { tags: "lar://camp/#Kitchen" })], expect.stringContaining("the wiki left"), [SOUP]]);
    await turns("camp", "open");
    expect(calls[1]).toEqual(calls[0]);
    expect(JSON.parse(calls[0]!.params["fields"]!)).toEqual({ tags: "Kitchen" });
    expect([calls.length, drafts(), says(SOUP), writes.waiting()]).toEqual([2, [], undefined, []]);
  });

  test("a draft somebody worked on stays when the save lands after all; one a person dropped takes the save along", async () => {
    const one = await page(), two = await page();
    for (const { arrives, answers, write } of [one, two]) { await arrives(SOUP, { text: "one" }, ["h1"]); answers.push(new Error("the wiki left")); await write(SOUP, { text: "two" }); }
    const [title] = one.face.filterTiddlers("[has[draft.of]]");
    await one.write(title, draftOf("two and more")); await one.turns("camp", "open");
    expect([one.calls.length, one.drafts()]).toEqual([2, [draftOf("two and more")]]);
    two.face.deleteTiddler(two.face.filterTiddlers("[has[draft.of]]")[0]); await tick(); await two.turns("camp", "open");
    expect([two.calls.length, two.drafts(), two.says(SOUP), two.writes.waiting(), two.face.getTiddlerText(SOUP)]).toEqual([1, [], undefined, [], "one"]);
  });

  test("a refusal: the page shows what stands over there, the words rest in a draft, and saving that draft sends them anew", async () => {
    const { calls, answers, write, arrives, turns, drafts, says, face, writes } = await page();
    const began: unknown[] = []; face.draftAnswers = { began: (title: string, copy: Fields) => { began.push([title, copy]); } };
    await arrives(SOUP, { text: "one" }, ["h1"]); answers.push(REFUSED);
    await write(SOUP, { text: "two" });
    expect(began, "the draft begins at the page the hand saw").toEqual([[expect.stringContaining(SOUP), { title: SOUP, text: "one" }]]);
    expect([face.getTiddlerText(SOUP), drafts(), says(SOUP), writes.waiting()]).toEqual(["one", [draftOf("two")], expect.stringContaining("this face only reads there"), []]);
    await turns("camp", "open");
    expect(calls).toHaveLength(1);
    await write(SOUP, { text: "two" });
    expect([said(calls)[1], says(SOUP)]).toEqual([["put", "two", "heads:h1"], undefined]);
  });

  test("a wiki still opening: the words wait in this page and leave once it stands; shut, they rest in a draft until it opens", async () => {
    const { calls, write, turns, drafts, says, writes } = await page("opening");
    await write(SOUP); await write(SOUP, { text: "more words" });
    expect([calls, drafts(), writes.waiting()]).toEqual([[], [], [SOUP]]);
    await turns("camp", "shut", "its vessel sleeps");
    expect([says(SOUP), drafts()]).toEqual([expect.stringContaining("its vessel sleeps"), [draftOf("more words")]]);
    await turns("camp", "open");
    expect([said(calls), drafts(), says(SOUP)]).toEqual([[["put", "more words", "true"]], [], undefined]);
  });

  test("a page made where one already stood: the far wiki keeps its own, and the words rest in a draft beside it", async () => {
    const { answers, drafts, write, arrives, turns, face } = await page("opening");
    await write(SOUP, { text: "typed first", mood: "bold" }); answers.push({ status: "answered", answer: { decision: "exists" } });
    await arrives(SOUP, { text: "one" }, ["h1"]); await turns("camp", "open");
    expect([drafts(), face.getTiddlerText(SOUP)]).toEqual([[draftOf("typed first", { mood: "bold" })], "one"]);
  });

  test("a hand's delete crosses as a delete, and refused, the page comes back; a copy its wiki let go, or this page unpinned, sends nothing", async () => {
    const { face, calls, copies, answers, arrives, drafts, says } = await page();
    await arrives(SOUP, { text: "one" }, ["h1"]); await arrives("lar://camp/#Bread", { text: "rye" }, ["h1"]);
    answers.push(REFUSED);
    face.deleteTiddler(SOUP); copies.delete("lar://camp/#Bread"); face.deleteTiddler("lar://camp/#Bread"); await tick();
    expect(calls).toEqual([{ word: "delete", params: { title: SOUP, family: "true", base: "heads:h1", once: expect.any(String) } }]);
    expect([face.getTiddlerText(SOUP), drafts(), says(SOUP)]).toEqual(["one", [], expect.stringContaining("only reads there")]);
  });

  test("a renamed page: the new name crosses first, and the page before it leaves only once that landed", async () => {
    const STEW = "lar://camp/#Stew";
    const renames = async (p: Awaited<ReturnType<typeof page>>, to = STEW): Promise<void> => {
      p.face.addTiddler(new p.tw.Tiddler({ title: to, text: "one" })); p.face.deleteTiddler(SOUP); await tick();
    };
    const went = ({ calls }: Awaited<ReturnType<typeof page>>): unknown[] => calls.map(({ word, params }) => [word, params["title"]]);
    const lands = await page(); await lands.arrives(SOUP, { text: "one" }, ["h1"]);
    let answer!: (said: CrossingAnswer) => void; lands.answers.push(new Promise((resolve) => { answer = resolve; }));
    await renames(lands);
    expect([went(lands), lands.writes.waiting().sort()], "the delete waits, and the tab knows").toEqual([[["put", STEW]], [SOUP, STEW]]);
    answer(PUT); await tick();
    expect([went(lands), lands.face.tiddlerExists(SOUP), lands.writes.waiting()]).toEqual([[["put", STEW], ["delete", SOUP]], false, []]);

    const refused = await page(); await refused.arrives(SOUP, { text: "one" }, ["h1"]); refused.answers.push(REFUSED);
    await renames(refused);
    expect([went(refused), refused.face.getTiddlerText(SOUP), refused.writes.waiting()], "turned down, the page before stays in both wikis").toEqual([[["put", STEW]], "one", []]);
    expect([refused.drafts().map((held) => held["draft.of"]), refused.says(STEW), refused.says(SOUP)]).toEqual([[STEW], expect.stringContaining("only reads there"), undefined]);

    const lost = await page(); await lost.arrives(SOUP, { text: "one" }, ["h1"]); lost.answers.push(new Error("the wiki left"));
    await renames(lost); expect(went(lost)).toEqual([["put", STEW]]);
    await lost.turns("camp", "open");
    expect(went(lost), "the save goes again, then the delete").toEqual([["put", STEW], ["put", STEW], ["delete", SOUP]]);

    const nowhere = await page(); await nowhere.arrives(SOUP, { text: "one" }, ["h1"]);
    await renames(nowhere, "lar://nowhere/#Stew");
    expect([went(nowhere), nowhere.face.getTiddlerText(SOUP)], "no wiki takes the new page").toEqual([[], "one"]);
  });

  test("a page others share comes back after a delete, and its line offers to hide it only where the hiding rests with this person alone", async () => {
    const kept = (bag: string): CrossingAnswer => ({ status: "answered", answer: { decision: "refused", refusal: "delete-mode-needed", why: "a sentence for a terminal", "hides-in": bag } });
    const { tw, face, answers, arrives, copies, says } = await page();
    const drawn = (): string => face.renderText("text/html", "text/vnd.tiddlywiki", says(SOUP)!) as string;
    await arrives(SOUP, { text: "one" }, ["h1"]);
    answers.push(kept("lar:///ha.ka.ba/wikis/camp/working")); face.deleteTiddler(SOUP); await tick();
    expect(face.getTiddlerText(SOUP)).toBe("one");
    expect([drawn().includes("still stands"), drawn().includes("<button")], "a shared layer would hide it from everybody").toEqual([true, false]);
    answers.push(kept("lar:///ha.ka.ba/wikis/camp/personal")); face.deleteTiddler(SOUP); await tick();
    expect(drawn()).toMatch(/<button[^>]*>Hide it from my view<\/button>/);
    // The page's own door hides it there, and the far wiki's next word takes the page from here.
    const pressed: unknown[] = []; face.callDoor = async (word: string, params: unknown) => { pressed.push([word, params]); return {}; };
    const root = tw.fakeDocument.createElement("div"), parser = face.parseText("text/vnd.tiddlywiki", says(SOUP)), widget = face.makeWidget(parser, { document: tw.fakeDocument });
    widget.render(root, null);
    const find = (at: any): any => at.children?.map((child: any) => child.parseTreeNode?.type === "button" ? child : find(child)).find(Boolean);
    find(widget).invokeActions(find(widget), {}); await tick();
    expect(pressed).toEqual([["delete", { title: SOUP, way: "kapae", family: "true" }]]);
    copies.delete(SOUP); face.deleteTiddler(SOUP); await tick();
    expect(says(SOUP), "hidden, the line leaves").toBeUndefined();
  });

  test("a page typed back to how it stood, or made again after a delete, crosses too, before the far wiki spoke", async () => {
    const { face, calls, write, arrives } = await page();
    await arrives(SOUP, { text: "one" }, ["h1"]);
    await write(SOUP, { text: "two" }); await write(SOUP, { text: "one" });
    face.deleteTiddler(SOUP); await tick(); await write(SOUP, { text: "one" });
    const once = calls.map(({ params }) => params["once"]);
    expect(said(calls)).toEqual([["put", "two", "heads:h1"], ["put", "one", `once:${once[0]}`], ["delete", undefined, `once:${once[1]}`], ["put", "one", "true"]]);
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
    const { beside, drafts, face, write, says } = await page();
    await write("lar://nowhere/#X"); await write("lar://camp/"); await write("Room 7"); await write("lar:///a.b.c/d");
    expect([says("lar://nowhere/#X"), says("lar://camp/")].map((said) => said !== undefined)).toEqual([true, true]);
    expect([beside.size, drafts().map(({ text }) => text), face.tiddlerExists("lar://nowhere/#X")]).toEqual([0, ["words"], false]);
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
    expect([camp.says("Soup"), here.drafts(), camp.wiki.allTitles().filter((title) => title.startsWith("Draft"))]).toEqual(["one, theirs\ntwo\nthree, mine\nfour, mine", [], []]);
  });
});
