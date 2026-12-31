/** A PAGE WRITTEN AT AN ADDRESS GOES WHOLE TO THE WIKI THE ADDRESS NAMES by a call, and words that do not land rest as a draft in the face's own wiki. */
import { afterEach, describe, expect, test } from "vitest";
import type { CrossingAnswer } from "@lararium/mesh/crossing/call";
import { farAlertTitle, sendFarWrites } from "../src/far-writes.js";
import { seatShore } from "../src/island-recipe.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { wikiStateTitle } from "../src/beside-scope.js";
import { CANON, callRig, everywhere } from "./door-rig.js";
import { viewWiki } from "../src/wiki-view.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { shore, stopShores, workingBag } from "./wiki-shore-rig.js";

type Fields = Record<string, string>;
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));
const SOUP = "lar://camp/#Soup", PUT: CrossingAnswer = { status: "answered", answer: { decision: "put", rested: true } };
const REFUSED: CrossingAnswer = { status: "refused", reason: "cap-denied", detail: "this face only reads there" };

let tabs = 0;
async function page(open = "open") {
  const engine = await bootTestWiki({ tiddlers: [{ title: "Room 5", text: "mine" }] as never });
  const tw = engine.$tw as any, face = tw.wiki, beside = new Map<string, any>(), copies = new Map<string, { fields: Fields; heads: string[] }>();
  const calls: Array<{ word: string; params: Fields }> = [], answers: Array<CrossingAnswer | Error | Promise<CrossingAnswer>> = [];
  let door = async (word: string, params: Readonly<Fields>): Promise<CrossingAnswer> => { calls.push({ word, params }); const next = await (answers.shift() ?? PUT); if (next instanceof Error) throw next; return next; };
  let n = 0;
  const tab = ++tabs;
  const writes = sendFarWrites(tw, { here: "daemon", standing: (word) => beside.get(word) ?? null,
    open: (word) => { if (word === "nowhere") return null; beside.set(word, { status: open, why: "" }); return beside.get(word); },
    arrived: (address) => copies.get(address) ?? null, door: (word, params) => door(word, params), mint: () => `w${tab}${++n}` });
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

  test("a draft somebody worked on stays when the save lands after all; one that left stops no save, since the page still shows its words", async () => {
    const one = await page(), two = await page();
    for (const { arrives, answers, write } of [one, two]) { await arrives(SOUP, { text: "one" }, ["h1"]); answers.push(new Error("the wiki left")); await write(SOUP, { text: "two" }); }
    const [title] = one.face.filterTiddlers("[has[draft.of]]");
    await one.write(title, draftOf("two and more")); await one.turns("camp", "open");
    expect([one.calls.length, one.drafts()]).toEqual([2, [draftOf("two and more")]]);
    two.face.deleteTiddler(two.face.filterTiddlers("[has[draft.of]]")[0]); await tick(); await two.turns("camp", "open");
    expect([two.calls.length, two.drafts(), two.says(SOUP), two.writes.waiting(), two.face.getTiddlerText(SOUP)]).toEqual([2, [], undefined, [], "two"]);
  });

  test("a refusal: the page shows what stands over there, the words rest in a draft, and saving that draft sends them anew", async () => {
    const { calls, answers, write, arrives, turns, drafts, says, face, writes } = await page();
    const began: unknown[] = []; face.draftAnswers = { began: (title: string, of: string, copy: Fields | null) => { began.push([title, of, copy]); } };
    await arrives(SOUP, { text: "one" }, ["h1"]); answers.push(REFUSED);
    await write(SOUP, { text: "two" });
    expect(began.at(-1), "the draft begins at the page the hand saw").toEqual([expect.stringContaining(SOUP), SOUP, { title: SOUP, text: "one" }]);
    expect([face.getTiddlerText(SOUP), drafts(), says(SOUP), writes.waiting()]).toEqual(["one", [draftOf("two")], expect.stringContaining("this face only reads there"), []]);
    await turns("camp", "open");
    expect(calls).toHaveLength(1);
    await write(SOUP, { text: "two" });
    expect([said(calls)[1], says(SOUP)]).toEqual([["put", "two", "heads:h1"], undefined]);
  });

  test("a wiki still opening: the words wait in a draft that outlives the tab, with nothing said, and leave once it stands; shut, an alert says so", async () => {
    const { calls, write, turns, drafts, says, writes, face } = await page("opening");
    const began: unknown[] = []; face.draftAnswers = { began: (_title: string, of: string, copy: Fields | null) => { began.push([of, copy]); } };
    await write(SOUP); await write(SOUP, { text: "more words" });
    expect([calls, drafts(), writes.waiting(), says(SOUP)]).toEqual([[], [draftOf("more words")], [SOUP], undefined]);
    expect(began.at(-1), "no page stood as the person typed").toEqual([SOUP, null]);
    await turns("camp", "shut", "its vessel sleeps");
    expect([says(SOUP), drafts()]).toEqual([expect.stringContaining("its vessel sleeps"), [draftOf("more words")]]);
    await turns("camp", "open");
    expect([said(calls), drafts(), says(SOUP)]).toEqual([[["put", "more words", "true"]], [], undefined]);
  });

  test("a save on its way: the words rest in a draft until the answer comes, with nothing said; landed, the draft goes, and refused, one stays", async () => {
    const { answers, write, drafts, says } = await page();
    for (const [answer, text, rests] of [[PUT, "one", []], [REFUSED, "two", [draftOf("two")]]] as const) {
      let lands!: (said: CrossingAnswer) => void;
      answers.push(new Promise((resolve) => { lands = resolve; }));
      await write(SOUP, { text });
      expect([drafts(), says(SOUP)]).toEqual([[draftOf(text)], undefined]);
      lands(answer); await tick();
      expect(drafts()).toEqual(rests);
    }
  });

  /** TiddlyWiki's own Edit, Cancel and check mark, in the face's story. */
  const pencil = ({ tw, face }: Awaited<ReturnType<typeof page>>) => {
    const root = face.makeWidget(face.parseText("text/vnd.tiddlywiki", "<$navigator story='$:/StoryList' history='$:/HistoryList'/>"), { document: tw.fakeDocument });
    root.render(tw.fakeDocument.createElement("div"), null);
    const find = (at: any): any => at.handleEditTiddlerEvent ? at : (at.children ?? []).map(find).find(Boolean);
    return find(root);
  };
  const travels = (answers: Array<CrossingAnswer | Error | Promise<CrossingAnswer>>): ((said: CrossingAnswer) => void) => { let lands!: (said: CrossingAnswer) => void; answers.push(new Promise((resolve) => { lands = resolve; })); return lands; };

  test("Edit during the save opens a draft of its own: Cancel stops no save, a landing takes nothing from the hand, and a refusal leaves the words once", async () => {
    const p = await page("opening"), { write, turns, calls, answers, drafts, face } = p, hand = pencil(p);
    await write(SOUP, { text: "mine" });
    hand.handleEditTiddlerEvent({ param: SOUP }); await tick();
    const opened = face.findDraft(SOUP);
    expect(drafts()).toHaveLength(2);
    hand.handleCancelTiddlerEvent({ param: opened }); await tick();
    await turns("camp", "open");
    expect([said(calls), drafts()]).toEqual([[["put", "mine", "true"]], []]);
    let lands = travels(answers); await write(SOUP, { text: "more" });
    hand.handleEditTiddlerEvent({ param: SOUP }); await tick(); lands(PUT); await tick();
    expect(face.getTiddlerText(face.findDraft(SOUP))).toBe("more");
    face.deleteTiddler(face.findDraft(SOUP)); await tick();
    lands = travels(answers); await write(SOUP, { text: "yet more" });
    hand.handleEditTiddlerEvent({ param: SOUP }); await tick(); lands(REFUSED); await tick();
    expect(drafts().map(({ text }) => text)).toEqual(["yet more"]);
  });

  test("a wiki that turns down every key keeps one draft of the newest words, and Edit on its card opens that one", async () => {
    const p = await page(), { write, arrives, answers, drafts, face } = p, hand = pencil(p);
    await arrives(SOUP, { text: "one", tags: "hot" }, ["h1"]);
    const types = async (fields: Fields): Promise<void> => { answers.push(REFUSED); await write(SOUP, { text: "one", tags: "hot", ...fields }); };
    // A focused editor keeps what the hand typed, though the page beneath shows the far words.
    for (const text of ["one s", "one sa", "one sal", "one salt"]) await types({ text });
    expect(drafts()).toEqual([draftOf("one salt", { tags: "hot" })]);
    await types({ tags: "hot red" });
    expect(drafts(), "a field the page let go comes from the draft").toEqual([draftOf("one salt", { tags: "hot red" })]);
    hand.handleEditTiddlerEvent({ param: SOUP }); await tick();
    const [draft] = face.filterTiddlers("[has[draft.of]]");
    expect([face.getTiddlerList("$:/StoryList")[0], drafts()]).toEqual([draft, [draftOf("one salt", { tags: "hot red" })]]);
    await types({ text: "pepper" });
    expect(drafts().map(({ text }) => text).sort(), "words the new ones do not hold stay in a draft of their own").toEqual(["one salt", "pepper"]);
  });

  test("refused words at two places of one page meet by the house's one merge, and at one place each keeps a draft", async () => {
    const { write, arrives, answers, drafts } = await page();
    await arrives(SOUP, { text: "stock\n\nsimmer\n\nserve" }, ["h1"]);
    for (const text of ["bone stock\n\nsimmer\n\nserve", "stock\n\nsimmer\n\nserve hot"]) { answers.push(REFUSED); await write(SOUP, { text }); }
    expect(drafts().map(({ text }) => text)).toEqual(["bone stock\n\nsimmer\n\nserve hot"]);
    answers.push(REFUSED); await write(SOUP, { text: "stock\n\nsimmer\n\nserve cold" });
    expect(drafts().map(({ text }) => text).sort()).toEqual(["bone stock\n\nsimmer\n\nserve hot", "stock\n\nsimmer\n\nserve cold"]);
  });

  test("a refused draft a hand worked on takes no other words, and one it dropped comes back with none", async () => {
    const { write, arrives, answers, drafts, face } = await page();
    await arrives(SOUP, { text: "one" }, ["h1"]);
    const types = async (text: string): Promise<void> => { answers.push(REFUSED); await write(SOUP, { text }); };
    const title = (): string => face.filterTiddlers("[has[draft.of]]")[0];
    await types("one a"); await write(title(), { ...face.getTiddler(title()).getFieldStrings(), text: "worked" }); await types("one ab");
    expect(drafts().map(({ text }) => text).sort()).toEqual(["one ab", "worked"]);
    for (const one of face.filterTiddlers("[has[draft.of]]")) face.deleteTiddler(one);
    await types("one abc");
    expect(drafts()).toEqual([draftOf("one abc")]);
    // The far page moved between: the words began at two different pages, so each stands.
    await arrives(SOUP, { text: "one more" }, ["h2"]); await types("one abcd");
    expect(drafts().map(({ text }) => text).sort()).toEqual(["one abc", "one abcd"]);
  });

  test("two tabs that save one page name two copies, and one that lands takes away its own alone", async () => {
    const [a, b] = [await page("opening"), await page("opening")];
    await a.write(SOUP, { text: "from A" }); await b.write(SOUP, { text: "from B" });
    const theirs = b.face.filterTiddlers("[has[draft.of]]")[0]; expect(a.face.tiddlerExists(theirs)).toBe(false);
    a.face.addTiddler(new a.tw.Tiddler(b.face.getTiddler(theirs).fields)); await tick();
    await a.turns("camp", "open");
    expect([said(a.calls), a.drafts()]).toEqual([[["put", "from A", "true"]], [draftOf("from B")]]);
  });

  test("a copy begins at the hand's own landed words until the far wiki sends its page, and a rename's at the page it renamed", async () => {
    const { face, arrives, write, answers } = await page(), began: unknown[] = [], STEW = "lar://camp/#Stew";
    face.draftAnswers = { began: (_title: string, of: string, copy: Fields | null) => { began.push([of, copy?.["text"]]); } };
    await arrives(SOUP, { text: "one" }, ["h1"]);
    await write(SOUP, { text: "two" }); travels(answers); await write(SOUP, { text: "three" });
    expect(began).toEqual([[SOUP, "one"], [SOUP, "two"]]);
    // Those landed words come back while the next save travels, and that save gets refused: they stay the hand's own beginning.
    const again = await page(); again.face.draftAnswers = face.draftAnswers; began.length = 0;
    await again.arrives(SOUP, { text: "one" }, ["h1"]); await again.write(SOUP, { text: "two" });
    const answered = travels(again.answers); await again.write(SOUP, { text: "three" }); await again.arrives(SOUP, { text: "two" }, ["h2"]); answered(REFUSED); await tick();
    expect(began.at(-1)).toEqual([SOUP, "two"]);
    const other = await page(); other.face.draftAnswers = face.draftAnswers; began.length = 0;
    await other.arrives(SOUP, { text: "one" }, ["h1"]); travels(other.answers);
    other.face.renameTiddler(SOUP, STEW); await tick(); await other.write(STEW, { text: "one and more" });
    expect(began).toEqual([[STEW, "one"]]);
  });

  test("a rename turns a link in a waiting copy, which still leaves as its save lands; a draft typed in the far wiki keeps no copy here", async () => {
    const { tw, face, arrives, write, answers, drafts } = await page(), MENU = "lar://camp/#Menu", { wiki: camp } = viewWiki(tw, "camp") as any;
    await arrives(SOUP, { text: "one" }, ["h1"]); await arrives(MENU, { text: "eat", tags: SOUP }, ["h1"]);
    const lands = travels(answers); await write(MENU, { text: "eat well", tags: SOUP });
    answers.push({ status: "answered", answer: { decision: "renamed", rested: true } });
    face.renameTiddler(SOUP, "lar://camp/#Stew"); await tick(); await tick(); lands(PUT); await tick(); await tick();
    expect(drafts()).toEqual([]);
    travels(answers); camp.addTiddler(new tw.Tiddler({ title: "Draft of 'Menu'", "draft.of": "Menu", "draft.title": "Menu", text: "e" })); await tick();
    expect(face.filterTiddlers("[has[draft.of]!prefix[lar://]]")).toEqual([]);
  });

  test("an answer got lost, and the page itself comes: the copy and the alert leave", async () => {
    const { answers, write, arrives, drafts, says, writes } = await page();
    answers.push(new Error("timeout")); await write(SOUP, { text: "two" });
    expect([drafts().length, says(SOUP)]).toEqual([1, expect.stringContaining("timeout")]);
    await arrives(SOUP, { text: "two" }, ["h2"]);
    expect([drafts(), says(SOUP), writes.waiting()]).toEqual([[], undefined, []]);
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

  test("a far page deleted in its wiki's view, over a plugin's shadow of the same name, crosses as a delete, never as the shadow's words", async () => {
    const { tw, face, calls, arrives } = await page(), NAME = "$:/config/Witness/Shadowed", AT = "lar://camp/#$%3A/config/Witness/Shadowed", { wiki: camp, close } = viewWiki(tw, "camp") as any;
    face.addTiddler(new tw.Tiddler({ title: "$:/plugins/witness/base", type: "application/json", "plugin-type": "plugin", text: JSON.stringify({ tiddlers: { [NAME]: { title: NAME, text: "the plugin's word" } } }) }));
    await tick();
    await arrives(AT, { text: "camp's own word" }, ["h1"]);
    expect(camp.getTiddlerText(NAME)).toBe("camp's own word");
    camp.deleteTiddler(NAME); await tick();
    // PRECONDITION: the shadow shows through the view, so `getTiddler` there still answers the title.
    expect(camp.getTiddlerText(NAME)).toBe("the plugin's word");
    expect(calls.map(({ word, params }) => [word, params["title"], params["text"]])).toEqual([["delete", AT, undefined]]);
    close();
  });

  test("a listener that leaves inside a change lets the next one hear it, and sends nothing after", async () => {
    const p = await page(), heard: string[] = [];
    // The far writes leave from behind their own place in the walk, which would shift the last listener past it.
    const { wiki } = p.tw as { wiki: { addEventListener(type: "change", hear: (changes: object) => void): void } };
    const { sendFarWrites } = await import("../src/far-writes.js");
    const second = sendFarWrites(p.tw as never, { here: "daemon", standing: () => null, open: () => null, arrived: () => null, door: async () => PUT, mint: () => "w" } as never);
    wiki.addEventListener("change", (changes) => { if ("Go" in changes) second.close(); });
    wiki.addEventListener("change", (changes) => { heard.push(...Object.keys(changes)); });
    await p.write("Go", { text: "leave" });
    expect(heard).toContain("Go");
    await p.write("lar://yard/#Shed", { text: "late" });
    expect(second.waiting()).toEqual([]);
  });

  describe("a rename", () => {
    const STEW = "lar://camp/#Stew", RENAMED: CrossingAnswer = { status: "answered", answer: { decision: "renamed", rested: true } };
    const no = (refusal: string, why: string): CrossingAnswer => ({ status: "answered", answer: { decision: "refused", refusal, why } });
    type Page = Awaited<ReturnType<typeof page>>;
    /** The check mark: TiddlyWiki's own navigator saves a draft that names a new title. */
    const saves = async (p: Page, from: string, to: string, fields: Fields): Promise<void> => {
      const draft = `Draft of '${from}'`; p.face.addTiddler(new p.tw.Tiddler({ title: draft, "draft.of": from, "draft.title": to, ...fields })); await tick();
      const root = p.face.makeWidget(p.face.parseText("text/vnd.tiddlywiki", "<$navigator story='$:/StoryList' history='$:/HistoryList' relinkOnRename='yes'/>"), { document: p.tw.fakeDocument });
      root.render(p.tw.fakeDocument.createElement("div"), null);
      const find = (at: any): any => at.handleSaveTiddlerEvent ? at : at.children?.map(find).find(Boolean);
      find(root).handleSaveTiddlerEvent({ param: draft }); await tick();
    };
    const went = ({ calls }: Page): unknown[] => calls.map(({ word, params }) => [word, params["title"], params["to"] ?? params["text"]]);
    const open = async (): Promise<Page> => {
      const p = await page(); await p.arrives(SOUP, { text: "one" }, ["h1"]); 
      p.copies.set("lar://camp/#Menu", { fields: { text: "eat [[Soup]]", tags: "Soup" }, heads: ["h1"] }); await p.write("lar://camp/#Menu", { text: "eat [[Soup]]", tags: SOUP });
      await p.write("My list", { tags: `[[${SOUP}]] mine` }); return p;
    };
    const tags = (p: Page, title: string): unknown => p.face.getTiddler(title).fields.tags;

    test("the far wiki renames its own page after the hand's words land; its pages turn there, the face's own turn here", async () => {
      const p = await open(); p.answers.push(PUT);
      let answer!: (said: CrossingAnswer) => void; p.answers.push(new Promise((resolve) => { answer = resolve; }));
      await saves(p, SOUP, STEW, { text: "one, mine" });
      expect(went(p)).toEqual([["put", SOUP, "one, mine"], ["rename", SOUP, STEW]]);
      expect([p.face.getTiddlerText(STEW), p.face.tiddlerExists(SOUP), p.writes.waiting()], "it shows at once, and the tab knows it waits").toEqual(["one, mine", true, [STEW]]);
      expect(p.face.getTiddler(SOUP).fields["forward-to"], "a ticked rename leaves a forwarder").toBe(STEW);
      expect(tags(p, "My list")).toEqual([SOUP, "mine"]);
      answer(RENAMED); await tick();
      expect([tags(p, "My list"), tags(p, "lar://camp/#Menu"), p.calls.length, p.writes.waiting(), p.says(STEW), p.says(SOUP)]).toEqual([[STEW, "mine"], [SOUP], 2, [], undefined, undefined]);
      await p.write(STEW, { text: "one, mine, more" });
      expect(p.calls[2]!.params, "the next save stands on the rename").toMatchObject({ title: STEW, base: `once:${p.calls[1]!.params["once"]}` });
    });

    test("no word changed: the rename goes alone, and TiddlyWiki's own rename message says the same", async () => {
      const p = await open(), q = await open(); p.answers.push(RENAMED); q.answers.push(RENAMED);
      await saves(p, SOUP, STEW, { text: "one" }); q.face.renameTiddler(SOUP, STEW); await tick();
      expect([went(p), went(q)]).toEqual([[["rename", SOUP, STEW]], [["rename", SOUP, STEW]]]);
      expect([tags(p, "My list"), tags(q, "My list")]).toEqual([[STEW, "mine"], [STEW, "mine"]]);
    });

    test("a rename turned down: the page keeps its first name and the hand's words, and the line says why", async () => {
      const p = await open(); p.answers.push(PUT, no("rename-target-stands", "taken there"));
      await saves(p, SOUP, STEW, { text: "one, mine" });
      expect([p.face.getTiddlerText(SOUP), p.face.tiddlerExists(STEW), p.drafts(), tags(p, "My list"), p.writes.waiting()]).toEqual(["one, mine", false, [], [SOUP, "mine"], []]);
      expect(p.says(SOUP)).toMatch(/keeps its name.*already stands/);
    });

    test("the words turned down: no rename goes, the page stands as the far wiki holds it, and the words rest in a draft", async () => {
      const p = await open(); p.answers.push(REFUSED);
      await saves(p, SOUP, STEW, { text: "one, mine" });
      expect([went(p), p.face.getTiddlerText(SOUP), p.face.tiddlerExists(STEW)]).toEqual([[["put", SOUP, "one, mine"]], "one", false]);
      expect(p.drafts()).toEqual([expect.objectContaining(draftOf("one, mine"))]);
    });

    test("an answer gone astray: the same rename goes again as its wiki opens", async () => {
      const p = await open(); p.answers.push(new Error("the wiki left")); await saves(p, SOUP, STEW, { text: "one" });
      expect([p.drafts(), p.says(STEW)]).toEqual([[], expect.stringContaining("the wiki left")]);
      p.answers.push(RENAMED); await p.turns("camp", "open");
      expect([p.calls[1], p.says(STEW), p.writes.waiting()]).toEqual([p.calls[0], undefined, []]);
    });

    test("a meme goes with its sections by one rename, and an edited section lands first under its first name", async () => {
      const p = await page(), X = "lar://camp/t/x", Y = "lar://camp/t/y";
      await p.arrives(X, { text: "root" }, ["h1"]); await p.arrives(`${X}#/a`, { text: "a" }, ["h1"]); await p.arrives(`${X}#/b`, { text: "b" }, ["h1"]);
      p.answers.push(PUT, RENAMED);
      p.face.addTiddler(new p.tw.Tiddler({ title: `${X}#/b`, text: "b, mine" })); await saves(p, X, Y, { text: "root" });
      expect(went(p)).toEqual([["put", `${X}#/b`, "b, mine"], ["rename", X, Y]]);
      const q = await page(); await q.arrives(X, { text: "root" }, ["h1"]); await q.arrives(`${X}#/a`, { text: "a" }, ["h1"]);
      q.answers.push(RENAMED); q.face.renameTiddler(X, Y); await tick();
      expect(went(q), "no section leaves by a delete").toEqual([["rename", X, Y]]);
    });

    test("onto a standing page, or into another wiki: the save goes, and the first page leaves once that landed", async () => {
      const p = await open(); await p.arrives(STEW, { text: "old stew" }, ["h1"]); (p.tw.utils as any).confirm = () => true;
      let answer!: (said: CrossingAnswer) => void; p.answers.push(new Promise((resolve) => { answer = resolve; }));
      await saves(p, SOUP, STEW, { text: "one" });
      const at = (one: Page, title: string) => one.calls.filter(({ params }) => params["title"] === title);
      expect([at(p, STEW).length, at(p, SOUP).length, p.writes.waiting().includes(SOUP), tags(p, "My list")]).toEqual([1, 0, true, [SOUP, "mine"]]);
      answer(PUT); await tick(); await tick();
      expect(tags(p, "My list"), "links turn once the page landed").toEqual([STEW, "mine"]);
      expect(at(p, SOUP)).toEqual([expect.objectContaining({ word: "put", params: expect.objectContaining({ fields: expect.stringContaining('"forward-to":"Stew"') }) })]);
      const q = await open(); q.answers.push(REFUSED); await saves(q, SOUP, "lar://shore/#Soup", { text: "one" });
      expect([q.face.getTiddlerText(SOUP), q.calls.length, tags(q, "My list")], "turned down, no link moved").toEqual(["one", 1, [SOUP, "mine"]]);
      const r = await open(); await saves(r, SOUP, "lar://nowhere/#Soup", { text: "one" });
      expect([r.face.getTiddlerText(SOUP), r.calls.length, tags(r, "My list")]).toEqual(["one", 0, [SOUP, "mine"]]);
      const s = await open(); await saves(s, SOUP, "lar://shore/#Soup", { text: "one" }); await tick();
      expect(tags(s, "My list")).toEqual(["lar://shore/#Soup", "mine"]);
      expect(at(s, "lar://camp/#Menu").map(({ params }) => JSON.parse(params["fields"]!).tags), "a page of a third wiki keeps its whole address").toEqual(["lar://shore/#Soup"]);
    });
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

  describe("a new section saved before the page that calls it", () => {
    const PAGE = "lar://camp/ha.ka.ba/trail", SECTION = `${PAGE}#/beside`;
    const UNCALLED: CrossingAnswer = { status: "refused", reason: "refused", detail: "family-joins-by-text: no page calls it" };
    test("it waits with its words kept, goes as its page lands, and leaves nothing behind", async () => {
      const { calls, answers, write, says, drafts, writes, face } = await page();
      answers.push(UNCALLED); await write(SECTION, { text: "Beside the page." });
      expect([says(SECTION), drafts().length, face.getTiddlerText(SECTION), writes.waiting()]).toEqual([expect.stringContaining("waits for its page"), 1, "Beside the page.", [SECTION]]);
      await write(PAGE, { text: "calls it" }); await tick();
      expect(calls.map(({ params }) => params["text"])).toEqual(["Beside the page.", "calls it", "Beside the page."]);
      expect([says(SECTION), drafts(), writes.waiting()]).toEqual([undefined, [], []]);
    });
    test("its page landed while the refusal was on its way: it goes again at once", async () => {
      const { calls, answers, write, says, drafts } = await page();
      let refuse!: (said: CrossingAnswer) => void; answers.push(new Promise((resolve) => { refuse = resolve; }));
      await write(SECTION, { text: "Beside the page." }); await write(PAGE, { text: "calls it" });
      refuse(UNCALLED); await tick();
      expect([calls.length, says(SECTION), drafts()]).toEqual([3, undefined, []]);
    });
    test("a section inside a section waits for the section that calls it, though the page landed long before", async () => {
      const { calls, answers, write, says, drafts } = await page();
      await write(PAGE, { text: "stands" });
      answers.push(UNCALLED); await write(`${SECTION}/deep`, { text: "Deeper." });
      expect([calls.length, says(`${SECTION}/deep`)]).toEqual([2, expect.stringContaining("waits for its page")]);
      await write(SECTION, { text: "calls it" }); await tick();
      expect(calls.map(({ params }) => params["text"])).toEqual(["stands", "Deeper.", "calls it", "Deeper."]);
      expect([says(`${SECTION}/deep`), drafts()]).toEqual([undefined, []]);
    });
    test("two sections turned away keep still until somebody's words land, and neither wakes the other for nothing", async () => {
      const { calls, answers, write, says } = await page();
      answers.push(UNCALLED, UNCALLED); await write(SECTION, { text: "one" }); await write(`${PAGE}#/other`, { text: "two" }); await tick();
      expect([calls.length, says(SECTION) !== undefined, says(`${PAGE}#/other`) !== undefined]).toEqual([2, true, true]);
    });
    test("a page turned down leaves it waiting, and a page that never calls it leaves it waiting again", async () => {
      const { calls, answers, write, says, drafts } = await page();
      answers.push(UNCALLED); await write(SECTION, { text: "Beside the page." });
      answers.push(REFUSED); await write(PAGE, { text: "first" }); await tick();
      expect([calls.length, says(SECTION)]).toEqual([2, expect.stringContaining("waits for its page")]);
      answers.push(PUT, UNCALLED); await write(PAGE, { text: "second" }); await tick();
      expect([calls.length, says(SECTION), drafts().filter((draft) => draft["text"] === "Beside the page.").length]).toEqual([4, expect.stringContaining("waits for its page"), 1]);
    });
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
