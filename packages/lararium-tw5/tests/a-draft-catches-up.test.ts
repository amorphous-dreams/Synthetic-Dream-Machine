/**
 * A DRAFT HEARS WHEN ITS PAGE MOVED, AND CATCHES UP WHEN A PERSON SAYS SO (lar:///ha.ka.ba/memory/rulings/a-draft-remembers-which-page-it-left).
 * Ana holds the draft; Ben changes the page from another device. Stories: lar:///ha.ka.ba/course/stories-for-the-page-and-the-fork.
 */
import { forwarderAt } from "../src/relink-caught.js";
import { afterEach, describe, expect, test } from "vitest";
import { stand } from "../src/modules/draft-accept.js";
import type { DraftAnswers } from "../src/draft-fork.js";
import { wikiStateTitle } from "../src/beside-scope.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { BAGS, openDraft, peerWrite, remote, saveSequence, shore, stopShores, typeInto, type Rig } from "./wiki-shore-rig.js";

const SOUP = "Soup", D = "Draft of 'Soup'", TEXT = "one\ntwo\nthree\nfour\n";
afterEach(stopShores);

async function kitchen(more: Record<string, unknown> = {}, layers: Record<string, unknown> = {}) {
  const a = await shore({ working: [{ title: SOUP, text: TEXT, caption: "old" }], ...layers } as never, more as never), r = a as unknown as Rig;
  const answers = (): DraftAnswers => (a.wiki as unknown as { draftAnswers: DraftAnswers }).draftAnswers;
  const fork = (title = D) => r.composite.standsNow(title)?.record.meta?.fork;
  return {
    a, r, fork, answers, state: (title = D) => answers().of(title)?.state, asks: (title = D) => answers().of(title)!,
    open: async (text = TEXT, target = SOUP) => { openDraft(r, target, text); await a.rest(); return `Draft of '${target}'`; },
    types: async (text: string) => { typeInto(r, D, text); await a.rest(); },
    ben: async (fields: Record<string, unknown>, bag = BAGS.working) => { await peerWrite(r, bag, [{ tiddler: { title: SOUP, ...fields } }]); await a.rest(); },
    gone: async () => { await peerWrite(r, BAGS.working, [{ tiddler: { title: SOUP, text: TEXT }, meta: { deleted: true } }]); await a.rest(); },
    save: async () => { saveSequence(r, D); await a.rest(); },
    drafts: () => a.wiki.filterTiddlers("[all[tiddlers]has[draft.of]]"),
  };
}

describe.skipIf(!!wikiSkip)(`a draft catches up with its page${skipNote}`, () => {
  test("Ben changes another line and the caption: Ana's draft says so, she takes them, and her save keeps both hands' words", async () => {
    const k = await kitchen();
    await k.open(); expect([k.state(), k.fork()?.title]).toEqual(["still", SOUP]);
    await k.types("one\nTWO ana\nthree\nfour\n"); expect(k.state()).toBe("still");
    await k.ben({ text: "one\ntwo\nthree\nFOUR ben\n", caption: "ben" });
    const answer = k.asks();
    expect([answer.state, answer.changed, answer.clashes]).toEqual(["moved", ["caption", "text"], []]);
    expect((["base", "mine", "theirs", "merged"] as const).map((which) => answer.side(which, "caption"))).toEqual(["old", "old", "ben", "ben"]);
    expect(answer.side("merged", "text")).toBe("one\nTWO ana\nthree\nFOUR ben\n");
    expect(k.a.says(D), "an answer writes nothing").toBe("one\nTWO ana\nthree\nfour\n");
    expect(k.answers().accept(D, answer.seen)).toBe(true); await k.a.rest();
    expect([k.a.says(D), k.state(), k.fork()]).toEqual(["one\nTWO ana\nthree\nFOUR ben\n", "still", JSON.parse(answer.seen)]);
    await k.save();
    expect([k.a.held("working", SOUP), k.a.wiki.getTiddler(SOUP)!.fields["caption"], k.drafts()]).toEqual(["one\nTWO ana\nthree\nFOUR ben\n", "ben", []]);
    expect(k.r.composite.standsNow(SOUP)!.record.meta?.fork, "the page keeps no fork point").toBeUndefined();
  });

  test("both change one line: Ana's draft keeps hers, and Ben's stands beside it as a copy that asks for nothing", async () => {
    const k = await kitchen(); await k.open(); await k.types("one\nTWO ana\nthree\nfour\n");
    await k.ben({ text: "one\nTWO ben\nthree\nFOUR ben\n", caption: "old", modifier: "81b0e2c8ae58" });
    expect([k.state(), k.asks().clashes]).toEqual(["clash", ["text"]]);
    k.a.wiki.addTiddler({ title: "$:/status/UserName", text: "bf7c7adfb525" });
    k.answers().accept(D, k.asks().seen); await k.a.rest();
    expect([k.a.says(D), k.state()]).toEqual(["one\nTWO ana\nthree\nFOUR ben\n", "still"]);
    const [copy, ...more] = k.drafts().filter((title) => title !== D);
    expect([more, k.a.says(copy!), k.state(copy!), k.fork(copy!)]).toEqual([[], "one\nTWO ben\nthree\nFOUR ben\n", "copy", undefined]);
    expect([copy, k.a.wiki.getTiddler(copy!)!.fields["modifier"]], "the copy rests on Ana's desk and still names Ben as its writer").toEqual([expect.stringMatching(/^Draft of 'Soup' by bf7c7adfb525 #/), "81b0e2c8ae58"]);
  });

  test("RED: a wiki that names no user keeps the clashing words as its reader's own copy, never under the last writer's name", async () => {
    const k = await kitchen(); await k.open(); await k.types("one\nTWO ana\nthree\nfour\n");
    await k.ben({ text: "one\nTWO ben\nthree\nFOUR ben\n", caption: "old", modifier: "81b0e2c8ae58" });
    k.answers().accept(D, k.asks().seen); await k.a.rest();
    const [copy, ...more] = k.drafts().filter((title) => title !== D);
    expect([more, copy, k.a.wiki.getTiddler(copy!)!.fields["modifier"]]).toEqual([[], expect.stringMatching(/^Draft of 'Soup' #[0-9a-f]+$/), "81b0e2c8ae58"]);
    expect(k.a.wiki.filterTiddlers("[all[tiddlers]lar.draft.mine[]has[lar-conflict-words]field:draft.of[Soup]]"), "the notice under the page finds it").toEqual([copy]);
  });

  test("Ben saves again while Ana reads the preview: she takes what she saw, and his newer words raise it anew", async () => {
    const k = await kitchen(); await k.open(); await k.types("one\nTWO ana\nthree\nfour\n");
    await k.ben({ text: "one\ntwo\nthree\nFOUR ben\n", caption: "old" }); const { seen } = k.asks();
    await k.ben({ text: "ONE later\ntwo\nthree\nFOUR ben\n", caption: "old" });
    k.answers().accept(D, seen); await k.a.rest();
    expect([k.a.says(D), k.state(), k.asks().side("merged", "text")]).toEqual(["one\nTWO ana\nthree\nFOUR ben\n", "moved", "ONE later\nTWO ana\nthree\nFOUR ben\n"]);
  });

  test("Ben makes the fix Ana already made: nothing wants her", async () => {
    const k = await kitchen(); await k.open(); await k.types("one\nTWO\nthree\nfour\n");
    await k.ben({ text: "one\nTWO\nthree\nfour\n", caption: "old" });
    expect(k.state()).toBe("still");
  });

  test("the page Ana drafts gets deleted: her draft says so, and her save brings it back", async () => {
    const k = await kitchen(); await k.open(); await k.types("one\nTWO ana\nthree\nfour\n"); await k.gone();
    expect([k.a.says(SOUP), k.state()]).toEqual([null, "page-gone"]);
    await k.save(); expect(k.a.says(SOUP)).toBe("one\nTWO ana\nthree\nfour\n");
  });

  test("a new page nobody holds: still; Ben makes one of that name first, and the draft says so", async () => {
    const k = await kitchen(), S = await k.open("ana's stew\n", "Stew");
    expect(k.state(S)).toBe("still");
    await peerWrite(k.r, BAGS.working, [{ tiddler: { title: "Stew", text: "ben's stew\n" } }]); await k.a.rest();
    expect([k.state(S), k.asks(S).side("base", "text"), k.asks(S).side("theirs", "text")]).toEqual(["clash", "", "ben's stew\n"]);
  });

  test("a draft from before this model names no fork point: it never merges, and says so", async () => {
    const k = await kitchen({}, { working: [{ title: SOUP, text: TEXT, caption: "old" }, { title: D, "draft.of": SOUP, "draft.title": SOUP, text: "one\nTWO ana\nthree\nfour\n" }] });
    expect([k.state(), k.asks().seen, k.fork()]).toEqual(["no-fork-point", "", undefined]);
    await k.types("one\nTWO ana, more\nthree\nfour\n");
    expect([k.state(), k.fork()]).toEqual(["no-fork-point", undefined]);
    expect(k.answers().accept(D, JSON.stringify({ bag: BAGS.working, title: SOUP, heads: k.r.working.headsNow() }))).toBe(false);
    expect(k.a.says(D)).toBe("one\nTWO ana, more\nthree\nfour\n");
  });

  test("heads nobody holds never read as an empty page", async () => {
    const k = await kitchen({}, { working: [{ title: SOUP, text: TEXT, caption: "old" }, { title: D, "draft.of": SOUP, "draft.title": SOUP, text: "mine" }] });
    await k.r.working.put({ tiddler: { title: D, "draft.of": SOUP, "draft.title": SOUP, text: "mine" }, meta: { fork: { bag: BAGS.working, title: SOUP, heads: ["f".repeat(64)] } } }, { kind: "crdt-remote", edgeIsland: "desk" });
    await k.a.rest();
    expect(k.state()).toBe("no-fork-point");
  });

  test("another hand renames the page: the draft never takes the pointer's words, and once it follows it meets the page by its former reading", async () => {
    const NEW = "Stew", s = await shore({ working: [{ title: "Soup", text: "one\ntwo\nthree" }] }), draft = await s.draftOf("Soup", "one\ntwo\nthree");
    s.type(draft, { text: "one\ntwo\nthree\nmine" }); await s.rest();
    const answers = (s.wiki as unknown as { draftAnswers: DraftAnswers }).draftAnswers;
    await s.peer("working", async (store) => { await store.writeFamily([{ tiddler: { title: NEW, text: "ONE\ntwo\nthree" } }, { tiddler: forwarderAt("Soup", NEW) }] as never, [], remote); }); await s.rest();
    expect([answers.of(draft)!.state, answers.of(draft)!.changed, answers.accept(draft, answers.of(draft)!.seen)]).toEqual(["renamed", [], false]);
    s.type(draft, { "draft.of": NEW, "draft.title": NEW }); await s.rest();
    const met = answers.of(draft)!;
    expect([met.state, met.side("merged", "text")]).toEqual(["moved", "ONE\ntwo\nthree\nmine"]);
    expect(answers.accept(draft, met.seen)).toBe(true); await s.rest();
    s.save(draft); await s.rest();
    expect([s.says(NEW), s.fields("Soup")["forward-to"]]).toEqual(["ONE\ntwo\nthree\nmine", NEW]);
  });

  test("a draft copied or renamed carries the fork point its words came with", async () => {
    const k = await kitchen(); await k.open(); await k.types("one\nTWO ana\nthree\nfour\n"); const fork = k.fork();
    const { fields } = k.a.wiki.getTiddler(D)!;
    k.a.wiki.addTiddler(new k.r.Tiddler(fields, { title: "Ana's copy" })); await k.a.rest();
    expect(k.fork("Ana's copy")).toEqual(fork);
    await k.ben({ text: "one\ntwo\nthree\nFOUR ben\n", caption: "old" });
    k.a.wiki.addTiddler(new k.r.Tiddler(fields, { title: "Ana's draft" })); k.a.wiki.deleteTiddler(D); await k.a.rest();
    expect([k.fork("Ana's draft"), k.state("Ana's draft"), k.fork()]).toEqual([fork, "moved", undefined]);
  });

  test("Ana cancels and edits again after the page moved: the new draft begins from the page as it stands", async () => {
    const k = await kitchen(); await k.open(); await k.types("one\nTWO ana\nthree\nfour\n");
    await k.ben({ text: "one\ntwo\nthree\nFOUR ben\n", caption: "old" });
    k.a.wiki.deleteTiddler(D); await k.a.rest(); await k.open("one\ntwo\nthree\nFOUR ben\n");
    expect(k.state()).toBe("still");
    await k.ben({ text: "ONE ben\ntwo\nthree\nFOUR ben\n", caption: "old" });
    expect([k.state(), k.asks().side("base", "text")]).toEqual(["moved", "one\ntwo\nthree\nFOUR ben\n"]);
  });

  test("Ana types on after she accepts, before anything lands: words and fork point both arrive", async () => {
    const k = await kitchen(); await k.open(); await k.types("one\nTWO ana\nthree\nfour\n");
    await k.ben({ text: "one\ntwo\nthree\nFOUR ben\n", caption: "old" }); const { seen } = k.asks();
    k.answers().accept(D, seen); typeInto(k.r, D, "one\nTWO ana!\nthree\nFOUR ben\n"); await k.a.rest();
    expect([k.a.held("working", D), k.fork(), k.state()]).toEqual(["one\nTWO ana!\nthree\nFOUR ben\n", JSON.parse(seen), "still"]);
  });

  describe("canon keeps no history in the wiki", () => {
    const floor = async (more: Record<string, unknown> = {}): ReturnType<typeof kitchen> => {
      const k = await kitchen(more, { working: [], canon: [{ title: SOUP, text: TEXT, tags: "stew hot" }] }), { canon } = k.r, read = canon.readNow.bind(canon);
      canon.readNow = (title) => ({ record: read(title).record }); canon.getAt = () => null; canon.holdsHeads = () => false;
      return k;
    };
    test("canon moves under Ana's draft: she sees what changed, takes it, and her save covers canon with both", async () => {
      const k = await floor(); await k.open(); await k.types("one\nTWO ana\nthree\nfour\n");
      expect([k.state(), k.fork()?.heads, k.fork()?.page?.["text"]]).toEqual(["still", [], TEXT]);
      await k.ben({ text: "one\ntwo\nthree\nFOUR canon\n", tags: "stew hot fresh" }, BAGS.canon);
      expect([k.state(), k.asks().changed, k.asks().side("merged", "text"), k.asks().side("merged", "tags")]).toEqual(["moved", ["tags", "text"], "one\nTWO ana\nthree\nFOUR canon\n", "stew hot fresh"]);
      expect(k.answers().accept(D, k.asks().seen)).toBe(true); await k.a.rest();
      expect([k.state(), k.fork()?.page?.["text"]]).toEqual(["still", "one\ntwo\nthree\nFOUR canon\n"]);
      await k.save(); expect([k.a.held("working", SOUP), k.a.held("canon", SOUP)]).toEqual(["one\nTWO ana\nthree\nFOUR canon\n", "one\ntwo\nthree\nFOUR canon\n"]);
    });
    test("canon moves again while she reads the preview: she takes the reading she saw", async () => {
      const k = await floor(); await k.open(); await k.types("one\nTWO ana\nthree\nfour\n");
      await k.ben({ text: "one\ntwo\nthree\nFOUR canon\n", tags: "stew hot" }, BAGS.canon); const { seen } = k.asks();
      await k.ben({ text: "ONE canon\ntwo\nthree\nFOUR canon\n", tags: "stew hot" }, BAGS.canon); expect(k.state()).toBe("moved");
      expect(k.answers().accept(D, seen)).toBe(true); await k.a.rest();
      expect([k.a.says(D), k.state()]).toEqual(["one\nTWO ana\nthree\nFOUR canon\n", "moved"]);
    });
    test("Ben covers the canon page with his own copy while Ana drafts it: the fork point still tells what he changed", async () => {
      const k = await floor(); await k.open(); await k.types("one\nTWO ana\nthree\nfour\n");
      await k.ben({ text: "one\ntwo\nthree\nFOUR ben\n", tags: "stew hot" });
      expect([k.state(), k.asks().changed, k.asks().side("merged", "text")]).toEqual(["moved", ["text"], "one\nTWO ana\nthree\nFOUR ben\n"]);
    });
    test("Ana opens the draft on a device whose floor never held the page she copied", async () => {
      const k = await floor(); await k.open(); await k.types("one\nTWO ana\nthree\nfour\n");
      const b = await shore({ canon: [{ title: SOUP, text: "one\ntwo\nthree\nFOUR canon\n", tags: "stew hot" }] }, { docs: { working: k.a.saved().working } });
      const answer = (b.wiki as unknown as { draftAnswers: DraftAnswers }).draftAnswers.of(D)!;
      expect([answer.state, answer.side("merged", "text")]).toEqual(["moved", "one\nTWO ana\nthree\nFOUR canon\n"]);
    });
  });

  test("another device accepts what this one already typed: the page hears, though no word moved", async () => {
    const k = await kitchen(); await k.open(); await k.types("one\nTWO ana\nthree\nFOUR ben\n");
    await k.ben({ text: "one\ntwo\nthree\nFOUR ben later\n", caption: "old" }); const at = JSON.parse(k.asks().seen) as Record<string, unknown>;
    expect(k.state()).toBe("clash"); let heard: string[] = [];
    k.a.wiki.addEventListener("change", (changes) => { heard = [...heard, ...Object.keys(changes as object)]; });
    await k.a.peer("working", async (store) => { await store.put({ tiddler: store.readNow(D).record!.tiddler, meta: { fork: at as never } }, { kind: "crdt-remote", edgeIsland: "desk" }); }); await k.a.rest();
    expect([k.state(), heard.filter((title) => title.startsWith("$:/temp/lares/draft-moved/"))]).toEqual(["still", [`$:/temp/lares/draft-moved/${D}`]]);
  });

  test("two desks hold Ana's draft and both accept: one draft, each line once, and nothing left to ask", async () => {
    const k = await kitchen({ hearth: "laptop" }); await k.open(); await k.types("one\nTWO ana\nthree\nfour\n");
    const b = await shore({}, { hearth: "desk", docs: k.a.saved() }), desk = (b.wiki as unknown as { draftAnswers: DraftAnswers }).draftAnswers;
    const meet = async (): Promise<void> => { for (let n = 0; n < 3; n++) { for (const bag of [BAGS.working]) { k.a.handles[bag]!.merge(b.handles[bag]!); b.handles[bag]!.merge(k.a.handles[bag]!); } await k.a.rest(); await b.rest(); } };
    await k.ben({ text: "one\nNEW ben\ntwo\nthree\nFOUR ben\n", caption: "ben" }); await meet();
    expect([k.state(), desk.of(D)?.state]).toEqual([k.state(), k.state()]);
    k.answers().accept(D, k.asks().seen); desk.accept(D, desk.of(D)!.seen); await k.a.rest(); await b.rest(); await meet();
    expect(b.says(D)).toBe(k.a.says(D));
    expect([k.a.says(D), k.state(), desk.of(D)?.state]).toEqual(["one\nNEW ben\nTWO ana\nthree\nFOUR ben\n", "still", "still"]);
    expect(k.drafts()).toEqual(b.wiki.filterTiddlers("[all[tiddlers]has[draft.of]]"));
  });

  test("Ben splits one section and removes another while Ana drafts the page: her page takes the calls, and each section says its own", async () => {
    const PAGE = "lar:///t.split.page/soup", five = `${PAGE}#/five`;
    const slot = (name: string, words: string): string => `<<~ ahu slot=\`#/${name}\`>>\n${words}\n<<~/ahu>>\n`;
    const k = await kitchen();
    k.a.type(PAGE, `intro\n\n${slot("three", "stock and salt")}\nbetween\n\n${slot("five", "serve")}\nend\n`); await k.a.rest();
    const whole = k.a.says(PAGE)!, sections = (): string[] => k.a.wiki.filterTiddlers(`[prefix[${PAGE}#/]!has[draft.of]sort[]]`);
    expect(sections()).toEqual([five, `${PAGE}#/three`]);
    const draft = await k.open(whole, PAGE), of5 = await k.open(k.a.says(five)!, five);
    typeInto(k.r, draft, whole.replace("intro", "INTRO ana")); typeInto(k.r, of5, "serve ANA\n"); await k.a.rest();
    const b = await shore({}, { hearth: "desk", docs: k.a.saved() });
    b.type(PAGE, `intro\n\n${slot("three", "stock")}\n${slot("four", "salt")}\nbetween\n\nend\n`); await b.rest();
    k.a.handles[BAGS.working]!.merge(b.handles[BAGS.working]!); await k.a.rest();
    expect(sections()).toEqual([`${PAGE}#/four`, `${PAGE}#/three`]);
    expect([k.state(draft), k.state(of5), k.asks(draft).side("merged", "text")]).toEqual(["moved", "page-gone", k.a.says(PAGE)!.replace("intro", "INTRO ana")]);
    k.answers().accept(draft, k.asks(draft).seen); await k.a.rest();
    saveSequence(k.r, draft); await k.a.rest();
    const call = (name: string): string => `<<~ kahea ahu slot=\`${PAGE}#/${name}\`>>`;
    expect([k.a.says(PAGE), sections().map((title) => k.a.says(title))]).toEqual([`INTRO ana\n\n${call("three")}\n\n${call("four")}\n\nbetween\n\nend\n`, ["salt", "stock"]]);
  });

  test("the page asks by filter and accepts by message", async () => {
    const k = await kitchen(); await k.open(); await k.types("one\nTWO ana\nthree\nfour\n");
    await k.ben({ text: "one\ntwo\nthree\nFOUR ben\n", caption: "ben" });
    const ask = (step: string, title = D): string[] => k.a.wiki.filterTiddlers(`[[${title}]${step}]`);
    expect(["lar.draft.state[]", "lar.draft.changed[]", "lar.draft.clashes[]", "lar.draft.side:theirs[caption]", "lar.draft.side:merged[text]", "lar.draft.side:nobody[text]"].map((step) => ask(step)))
      .toEqual([["moved"], ["caption", "text"], [], ["ben"], ["one\nTWO ana\nthree\nFOUR ben\n"], []]);
    expect(ask("lar.draft.state[]", SOUP), "a page that drafts nothing answers nothing").toEqual([]);
    let press: (event: { param?: string; paramObject?: { seen?: string } }) => boolean = () => true;
    stand({ wiki: k.a.wiki as never, rootWidget: { addEventListener: (type, hear) => { if (type === "lar-draft-accept") press = hear; } } });
    expect(press({ param: D, paramObject: { seen: ask("lar.draft.seen[]")[0]! } })).toBe(false); await k.a.rest();
    expect([ask("lar.draft.state[]"), ask("lar.draft.seen[]"), k.a.says(D)]).toEqual([["still"], [], "one\nTWO ana\nthree\nFOUR ben\n"]);
  });

  test("ANOTHER WIKI'S PAGE: a draft of it hears that page move, previews and accepts, and asks nothing while its wiki sleeps", async () => {
    const k = await kitchen(), FAR = "lar://camp/#Soup", DF = `Draft of '${FAR}'`, { wiki } = k.a;
    const open = (status: string) => wiki.addTiddler({ title: wikiStateTitle("camp"), status });
    open("open"); wiki.addTiddler({ title: FAR, text: TEXT, caption: "old" });
    openDraft(k.r, FAR, TEXT); wiki.addTiddler({ ...wiki.getTiddler(DF)!.fields, caption: "old" }); await k.a.rest();
    typeInto(k.r, DF, "one\nTWO ana\nthree\nfour\n"); await k.a.rest();
    expect([k.state(DF), k.fork(DF)?.page]).toEqual(["still", { text: TEXT, caption: "old" }]);
    wiki.addTiddler({ title: FAR, text: "one\ntwo\nthree\nFOUR ben\n", caption: "ben" });
    const answer = k.asks(DF);
    expect([answer.state, answer.changed, answer.side("merged", "text")]).toEqual(["moved", ["caption", "text"], "one\nTWO ana\nthree\nFOUR ben\n"]);
    expect(k.answers().accept(DF, answer.seen)).toBe(true); await k.a.rest();
    expect([k.a.says(DF), k.state(DF)]).toEqual(["one\nTWO ana\nthree\nFOUR ben\n", "still"]);
    wiki.deleteTiddler(FAR); expect(k.state(DF), "its wiki stands open without it").toBe("page-gone");
    open("shut"); expect(k.state(DF), "nobody here can say").toBeUndefined();
  });

  test("ANOTHER WIKI'S PAGE: words laid down as a draft after a save that did not land begin at the page their hand saw", async () => {
    const k = await kitchen(), FAR = "lar://camp/#Soup", DF = `Draft of '${FAR}'`, { wiki } = k.a;
    wiki.addTiddler({ title: wikiStateTitle("camp"), status: "open" });
    wiki.addTiddler({ title: FAR, text: "one\ntwo\nthree\nFOUR ben\n" });
    k.answers().began(DF, FAR, { title: FAR, text: TEXT });
    wiki.addTiddler({ title: DF, "draft.of": FAR, "draft.title": FAR, text: "one\nTWO ana\nthree\nfour\n" }); await k.a.rest();
    expect([k.state(DF), k.asks(DF).side("merged", "text"), k.fork(DF)?.page]).toEqual(["moved", "one\nTWO ana\nthree\nFOUR ben\n", { text: TEXT }]);
  });

  test("a draft that opens while the last one of its title still leaves the store keeps the beginning it named", async () => {
    const k = await kitchen(), FAR = "lar://camp/#Soup", DF = `Draft of '${FAR}'`, { wiki, failures } = k.a;
    wiki.addTiddler({ title: wikiStateTitle("camp"), status: "open" }); wiki.addTiddler({ title: FAR, text: TEXT });
    k.answers().began(DF, FAR, { title: FAR, text: TEXT });
    wiki.addTiddler({ title: DF, "draft.of": FAR, "draft.title": FAR, text: "first" }); await k.a.rest();
    let free!: () => void; failures.holdDelete = { title: DF, until: new Promise<void>((go) => { free = go; }) };
    wiki.deleteTiddler(DF); await new Promise((next) => { setTimeout(next, 20); });
    k.answers().began(DF, FAR, { title: FAR, text: "the second beginning" });
    wiki.addTiddler({ title: DF, "draft.of": FAR, "draft.title": FAR, text: "second" });
    free(); failures.holdDelete = null; await k.a.rest(); await k.a.rest();
    expect([k.a.held("working", DF), k.fork(DF)?.page]).toEqual(["second", { text: "the second beginning" }]);
  });

  test("ANOTHER WIKI'S PAGE: words for a page nobody showed say no page is gone, and where one turns up after all, both hands' words stay", async () => {
    const k = await kitchen(), FAR = "lar://camp/#Soup", DF = `Draft of '${FAR}'`, { wiki } = k.a;
    wiki.addTiddler({ title: wikiStateTitle("camp"), status: "open" });
    wiki.addTiddler({ title: FAR, text: "ana's soup" });
    k.answers().began(DF, FAR, null);
    wiki.addTiddler({ title: DF, "draft.of": FAR, "draft.title": FAR, text: "ana's soup" }); await k.a.rest();
    wiki.deleteTiddler(FAR);
    expect([k.fork(DF)?.page, k.state(DF)]).toEqual([null, "still"]);
    wiki.addTiddler({ title: FAR, text: "ben's soup", caption: "ben" });
    const answer = k.asks(DF);
    expect([answer.state, answer.clashes]).toEqual(["clash", ["text"]]);
    expect(k.answers().accept(DF, answer.seen)).toBe(true); await k.a.rest();
    expect([k.a.says(DF), wiki.getTiddler(DF)!.fields["caption"]]).toEqual(["ana's soup", "ben"]);
  });
});
