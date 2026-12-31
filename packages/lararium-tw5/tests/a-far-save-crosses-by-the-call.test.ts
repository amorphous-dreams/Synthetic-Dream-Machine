/**
 * A PAGE'S SAVE OF ANOTHER WIKI'S PAGE CROSSES BY THE CALL, from a page-shaped engine with the one-store view. The far wiki's copy comes
 * in on its record port, the hand edits it in the view, and the save leaves through the house's door (`callWiki`, here the island's own
 * call over a real far wiki) as a put card. The port carries arrivals to the page and no write from it.
 */
import { afterEach, describe, expect, test } from "vitest";
import type { CrossingAnswer } from "@lararium/mesh/crossing/call";
import { STAMP_FIELDS } from "@lararium/mesh/field-form";
import { addressIn } from "../src/beside-scope.js";
import { farAlertTitle } from "../src/far-writes.js";
import { leftDraftAlertTitle } from "../src/left-draft.js";
import { seatShore } from "../src/island-recipe.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { seatStockPage } from "../src/page-stand.js";
import { standWikisBeside, type WikisBesideOptions } from "../src/wikis-beside.js";
import { CANON, callRig, everywhere } from "./door-rig.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { shore, stopShores, workingBag } from "./wiki-shore-rig.js";

type Fields = Record<string, string>;
const SOUP = "lar://camp/#Soup";
/** One turn of the loop: every microtask and every change event TiddlyWiki queued has run. */
const turn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
const stood = { text: "one\ntwo\nthree", caption: "ours", serves: "4" };

/** A far wiki, the house's door into it, and one page that draws it beside its own. */
async function scene(more: { working?: Array<Record<string, string>>; /** The page stands before the far wiki's records land. */ unheard?: boolean; stockPage?: boolean } = {}) {
  const camp = await shore({ working: (more.working ?? [{ title: "Soup", ...stood }]) as never });
  seatShore(camp.engine, camp.adaptor);
  camp.composite.addLayer({ bagId: CANON, store: new MemoryTiddlerStore(CANON), writable: true, defaultWritable: false }, 0);
  const house = await callRig({ wikis: { camp: { engine: camp.engine, wiki: camp.wiki, composite: camp.composite, landed: camp.rest } as never } });
  const calls: Array<{ word: string; params: Fields }> = [];
  const ask = async (word: string, params: Readonly<Fields>): Promise<CrossingAnswer> => {
    try {
      const { rested: _rig, ...answer } = await house.call(word, params, { cap: everywhere });
      return { status: "answered", answer };
    } catch (fault) { return { status: "refused", reason: String((fault as { reason?: unknown }).reason ?? fault) }; }
  };
  /** What the door does with the next call; absent, it asks the far wiki. */
  const next: Array<(word: string, params: Readonly<Fields>) => Promise<CrossingAnswer>> = [];
  const door = (word: string, params: Readonly<Fields>): Promise<CrossingAnswer> => { calls.push({ word, params }); return (next.shift() ?? ask)(word, params); };

  const engine = await bootTestWiki({ tiddlers: [{ title: "Home", text: "the face's home" }] });
  const tw = engine.$tw as any, face = tw.wiki;
  const sent: Array<Record<string, any>> = [];
  const listeners = new Set<(message: any) => void>();
  const port: WikisBesideOptions["port"] = (word) => ({ portId: `port-${word}`, wikiUri: word, actor: "me", width: "full",
    transport: { send: (message: Record<string, unknown>) => { sent.push(message); if (message["type"] === "port:ask" && message["kind"] === "load") queueMicrotask(() => answerLoad(message)); }, onMessage: (next: (message: any) => void) => { listeners.add(next); return () => { listeners.delete(next); }; } } as never });
  if (more.stockPage) seatStockPage({ tw, here: "daemon", call: door as never, unkept: () => [], onRested: () => () => {} });
  const wikis = standWikisBeside(tw, { here: "daemon", port, ...(more.stockPage ? {} : { door }) });
  wikis.open("camp");
  await turn();

  const reading = () => ({ bag: workingBag, heads: [...camp.composite.storeForBag(workingBag)!.headsNow!()!] });
  const record = (title: string) => {
    const held = camp.wiki.getTiddler(title) as unknown as { getFieldStrings(): Fields } | undefined;
    if (held === undefined) return { title, fields: {}, deleted: true as const };
    const { title: _name, ...fields } = held.getFieldStrings();
    return { title, fields, bag: workingBag, at: reading() };
  };
  const hear = async (message: Record<string, unknown>): Promise<void> => { for (const listener of [...listeners]) listener({ portId: "port-camp", ...message }); await turn(); };
  /** The far island answers a load with the title as it stands there, and with nothing where none stands. */
  const answerLoad = (ask: Record<string, unknown>): void => {
    const now = record(String(ask["subject"]));
    for (const listener of [...listeners]) listener({ portId: "port-camp", type: "port:answer", askId: ask["askId"], status: "answered", result: now.deleted ? [] : [now] });
  };
  const says = () => wikis.get("camp")!.wiki;
  const page = {
    tw, face, wikis, camp, calls, sent, next, ask,
    /** The far wiki's records reach the page whole, as its port's snapshot carries them. */
    arrive: () => hear({ type: "port:snapshot", i: 1, n: 1, at: [reading()], records: (camp.wiki.allTitles() as string[]).filter((title) => !title.startsWith("$:/") && !title.startsWith("lar:")).map(record) }),
    /** One title's change reaches the page. */
    changed: (title: string) => hear({ type: "port:changes", entries: [record(title)] }),
    view: says,
    /** A person's edit in the view of the far wiki. */
    type: async (title: string, fields: Fields): Promise<void> => { const wiki = says(); wiki.addTiddler(new tw.Tiddler(wiki.getTiddler(title), fields, { title })); await turn(); },
    shows: (title: string): string | undefined => says().tiddlerExists(title) ? says().getTiddlerText(title) : undefined,
    drafts: (): Fields[] => (face.filterTiddlers("[has[draft.of]]") as string[]).map((title) => face.getTiddler(title).getFieldStrings()),
    alert: (address: string): string | undefined => face.getTiddlerText(farAlertTitle(address)),
    /** The far copy's own words. */
    far: (title: string): string | null => camp.says(title),
  };
  if (!more.unheard) await page.arrive();
  return page;
}

describe.skipIf(wikiSkip)(`a far save from a page${skipNote}`, () => {
  afterEach(stopShores);

  test("two hands on two lines and two fields of one far page both stand, and the port carries nothing of it", async () => {
    const p = await scene();
    p.camp.type("Soup", { text: "one, theirs\ntwo\nthree", caption: "theirs" }); await p.camp.rest();
    await p.type("Soup", { text: "one\ntwo\nthree, mine", taste: "salt" });
    await expect.poll(() => p.wikis.unkept()).toEqual([]);
    await p.camp.rest();
    expect([p.far("Soup"), p.camp.fields("Soup")]).toEqual(["one, theirs\ntwo\nthree, mine", expect.objectContaining({ caption: "theirs", serves: "4", taste: "salt" })]);
    expect(p.calls.map(({ word }) => word)).toEqual(["put"]);
    expect(p.sent.map((message) => message["type"]).filter((type) => type !== "port:ask")).toEqual(["port:open", "port:presence"]);
    await p.changed("Soup");
    expect(p.shows("Soup")).toBe("one, theirs\ntwo\nthree, mine");
  });

  test("a delete over words the page had not heard: the page leaves both wikis, and one line names the draft until it leaves", async () => {
    const p = await scene();
    p.camp.type("Soup", { text: "one, theirs\ntwo\nthree" }); await p.camp.rest();
    p.view().deleteTiddler("Soup"); await turn();
    await expect.poll(() => p.wikis.unkept()).toEqual([]);
    await p.camp.rest();
    const [draft] = p.camp.wiki.filterTiddlers("[all[tiddlers]field:draft.of[Soup]]") as string[];
    expect([p.far("Soup"), p.far(draft!)]).toEqual([null, "one, theirs\ntwo\nthree"]);
    const lines = (): Fields[] => (p.face.filterTiddlers("[tag[$:/tags/Alert]]") as string[]).map((title) => p.face.getTiddler(title).getFieldStrings());
    const address = addressIn("camp", draft!);
    expect(lines()).toMatchObject([{ title: leftDraftAlertTitle(address), "alert-kind": "delete-left-a-draft", "draft-title": address, page: SOUP }]);
    await p.changed("Soup"); await p.changed(draft!);
    expect([p.shows(draft!), lines().length]).toEqual(["one, theirs\ntwo\nthree", 1]);
    p.camp.wiki.deleteTiddler(draft!); await p.camp.rest(); await p.changed(draft!);
    expect(lines(), "the line leaves with its draft").toEqual([]);
  });

  test("a delete that read the page as it stands leaves no line", async () => {
    const p = await scene();
    p.view().deleteTiddler("Soup"); await turn();
    await expect.poll(() => p.wikis.unkept()).toEqual([]);
    expect([p.far("Soup"), p.face.filterTiddlers("[tag[$:/tags/Alert]]")]).toEqual([null, []]);
  });

  test("a date and a list typed on the page cross as TiddlyWiki's own strings, and the far wiki reads the date back", async () => {
    const p = await scene(), when = new Date(Date.UTC(2026, 10, 12, 2, 56, 37, 123));
    p.view().addTiddler(new p.tw.Tiddler({ title: "Dated", text: "x", created: when, tags: ["plain", "two words"] }));
    await turn();
    await expect.poll(() => p.wikis.unkept()).toEqual([]);
    await p.camp.rest();
    expect(JSON.parse(p.calls[0]!.params["fields"]!)).toMatchObject({ created: "20261112025637123", tags: "plain [[two words]]" });
    expect(p.camp.wiki.getTiddler("Dated")!.fields).toMatchObject({ created: when, tags: ["plain", "two words"] });
  });

  test("the page's own call door carries the save where the options hand none", async () => {
    const p = await scene({ stockPage: true });
    await p.type("Soup", { text: "through the page's door" });
    await expect.poll(() => p.wikis.unkept()).toEqual([]);
    await p.camp.rest();
    expect(p.far("Soup")).toBe("through the page's door");
  });

  test("a save whose answer got lost goes again as the wiki's port opens anew, and lands once", async () => {
    const p = await scene();
    p.next.push(async (word, params) => { await p.ask(word, params); throw new Error("the answer got lost"); });
    await p.type("Soup", { text: "one\ntwo\nthree, mine\nfour" });
    await expect.poll(() => p.alert(SOUP)).toContain("the answer got lost");
    expect([p.wikis.unkept(), p.drafts().length]).toEqual([[SOUP], 1]);
    await p.camp.rest();
    p.camp.type("Soup", { text: "one, theirs\ntwo\nthree, mine\nfour" }); await p.camp.rest();
    await p.arrive();
    await expect.poll(() => p.wikis.unkept()).toEqual([]);
    await p.camp.rest();
    expect(p.calls).toHaveLength(2);
    expect(p.calls[1]).toEqual(p.calls[0]);
    expect([p.far("Soup"), p.drafts(), p.alert(SOUP)]).toEqual(["one, theirs\ntwo\nthree, mine\nfour", [], undefined]);
    await expect.poll(() => p.shows("Soup")).toBe("one, theirs\ntwo\nthree, mine\nfour");
  });

  test("an answer with `rested: false` keeps the words, in a draft of the far page", async () => {
    const p = await scene();
    p.next.push(async () => ({ status: "answered", answer: { decision: "put", rested: false, restCode: "unrouted" } }));
    await p.type("Soup", { text: "unrested words" });
    await expect.poll(() => p.drafts().length).toBe(1);
    expect([p.drafts()[0]!["text"], p.drafts()[0]!["draft.of"], p.alert(SOUP)]).toEqual(["unrested words", SOUP, expect.stringContaining("unrouted")]);
    expect(p.shows("Soup")).toBe(stood.text);
  });

  test("a page made at a title the far wiki already holds leaves the standing page and rests the words in a draft", async () => {
    const p = await scene({ unheard: true });
    await p.type("Soup", { text: "typed before any reading" });
    expect([p.calls, p.wikis.unkept()], "the wiki stands unopened, so the words wait here").toEqual([[], [SOUP]]);
    await p.arrive();
    await expect.poll(() => p.drafts().length).toBe(1);
    await p.camp.rest();
    expect(p.calls.map(({ params }) => params["create"])).toEqual(["true"]);
    expect([p.far("Soup"), p.drafts()[0]!["text"]]).toEqual([stood.text, "typed before any reading"]);
    await expect.poll(() => p.shows("Soup")).toBe(stood.text);
  });

  test("an arrival never overwrites a page whose save waits, and the person's words stay until the merged copy replaces them", async () => {
    const p = await scene();
    let answer!: () => void;
    const held = new Promise<void>((resolve) => { answer = resolve; });
    p.next.push(async (word, params) => { await held; return p.ask(word, params); });
    await p.type("Soup", { text: "one\ntwo\nthree, mine" });
    expect(p.wikis.unkept()).toEqual([SOUP]);
    p.camp.type("Soup", { text: "one, theirs\ntwo\nthree" }); await p.camp.rest();
    await p.changed("Soup");
    expect(p.shows("Soup"), "the person's words stay on the page").toBe("one\ntwo\nthree, mine");
    const seen: Array<string | undefined> = [];
    p.view().addEventListener("change", () => { seen.push(p.shows("Soup")); });
    answer();
    await expect.poll(() => p.shows("Soup")).toBe("one, theirs\ntwo\nthree, mine");
    expect(seen.filter((text) => !text?.endsWith("mine")), "no copy without the person's words ever stands on the page").toEqual([]);
    expect(p.far("Soup")).toBe("one, theirs\ntwo\nthree, mine");
  });

  test("a page taken away over there while a save waits leaves the view once the save lands", async () => {
    const p = await scene();
    let answer!: () => void;
    const held = new Promise<void>((resolve) => { answer = resolve; });
    p.next.push(async (word, params) => { const said = await p.ask(word, params); await held; return said; });
    await p.type("Soup", { text: "one\ntwo\nthree, mine" });
    await p.camp.rest();
    p.camp.wiki.deleteTiddler("Soup"); await p.camp.rest();
    await p.changed("Soup");
    expect(p.shows("Soup"), "the person's words stay while the answer travels").toBe("one\ntwo\nthree, mine");
    answer();
    await expect.poll(() => p.shows("Soup")).toBeUndefined();
  });

  test("the page's unload reading counts a far save until it lands", async () => {
    const p = await scene({ stockPage: true });
    const saver = p.tw.saverHandler;
    if (!saver) return;
    let answer!: () => void;
    const held = new Promise<void>((resolve) => { answer = resolve; });
    let dirty = false;
    saver.updateDirtyStatus = () => { dirty = saver.isDirty(); };
    p.next.push(async (word, params) => { await held; return p.ask(word, params); });
    await p.type("Soup", { text: "waiting" });
    expect(dirty).toBe(true);
    answer();
    await expect.poll(() => dirty).toBe(false);
  });

  test("a far draft stands in `your drafts` under its page's name and its wiki's", async () => {
    const p = await scene();
    p.next.push(async () => ({ status: "refused", reason: "cap-denied" }));
    await p.type("Soup", { text: "refused words" });
    await expect.poll(() => p.drafts().length).toBe(1);
    const [title] = p.face.filterTiddlers("[has[draft.of]]");
    expect(p.face.filterTiddlers("[<d>lar.name[]]", { getVariable: (name: string) => (name === "d" ? title : "") })).toEqual(["draft of Soup in camp"]);
    p.face.addTiddler(new p.tw.Tiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: "<$transclude $tiddler='$:/core/ui/PageTemplate/drafts' $mode='block'/>" }));
    const drawn = p.face.renderTiddler("text/html", "$:/temp/test/draws").replace(/<[^>]*>/g, " ");
    expect(drawn).toContain("draft of Soup in camp");
  });

  test("a far draft's press opens the draft, never the wiki whole", async () => {
    const p = await scene();
    p.next.push(async () => ({ status: "refused", reason: "cap-denied" }));
    await p.type("Soup", { text: "refused words" });
    await expect.poll(() => p.drafts().length).toBe(1);
    const [title] = p.face.filterTiddlers("[has[draft.of]]");
    const root = p.face.makeWidget(p.face.parseText("text/vnd.tiddlywiki", "<$navigator story='$:/StoryList' history='$:/HistoryList'><$transclude $tiddler='$:/core/ui/PageTemplate/drafts' $mode='block'/></$navigator>"), { document: p.tw.fakeDocument });
    root.render(p.tw.fakeDocument.createElement("div"), null);
    const find = (widget: any): any => widget.parseTreeNode?.type === "button" && String(widget.domNodes?.[0]?.getAttribute?.("class") ?? "").includes("lar-draft-back") ? widget : (widget.children ?? []).map(find).find(Boolean);
    const button = find(root);
    Object.assign(button, { getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 }) });
    button.invokeActionString(button.actions, button, {});
    await turn();
    expect(p.face.getTiddlerList("$:/StoryList")).toEqual([title]);
  });

  test("a far write's alert carries `alert-kind` far-write and stands on the notices board", async () => {
    const p = await scene();
    p.next.push(async () => ({ status: "refused", reason: "cap-denied" }));
    await p.type("Soup", { text: "refused words" });
    await expect.poll(() => p.drafts().length).toBe(1);
    await turn();
    expect(p.face.getTiddler(farAlertTitle("lar://camp/#Soup"))!.fields["alert-kind"]).toBe("far-write");
    expect(p.face.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/Alert]has[alert-kind]!is[draft]]")).toContain(farAlertTitle("lar://camp/#Soup"));
  });

  test("a refused save of a page with two tags shows both tags again and sends nothing further", async () => {
    const p = await scene({ working: [{ title: "Soup", text: "one", tags: "hot [[in a pot]]" }] });
    p.next.push(async () => ({ status: "refused", reason: "cap-denied" }));
    await p.type("Soup", { text: "refused words" });
    await expect.poll(() => p.drafts().length).toBe(1);
    await turn();
    expect([p.view().getTiddler("Soup")!.fields["tags"], p.calls.length]).toEqual([["hot", "in a pot"], 1]);
  });

  test("a notice of a wiki beside counts on the corner's mark, draws on the board under that wiki's name, and its close button removes it there", async () => {
    const p = await scene({ working: [{ title: "Soup", text: "one" }, { title: "Camp notice", tags: "$:/tags/Alert", component: "camp", text: "the kettle boils over" }] });
    const find = (widget: any, hit: (widget: any) => boolean): any => hit(widget) ? widget : (widget.children ?? []).map((child: any) => find(child, hit)).find(Boolean);
    const classed = (name: string) => (widget: any): boolean => String(widget.domNodes?.[0]?.getAttribute?.("class") ?? "").includes(name);
    const paint = (title: string) => {
      const box = p.tw.fakeDocument.createElement("div");
      const root = p.face.makeWidget(p.face.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}<$transclude $tiddler="${title}" $mode="block"/>`), { document: p.tw.fakeDocument });
      root.render(box, null);
      return { root, html: (): string => String(box.innerHTML) };
    };
    const glyph = paint("lar:///ha.ka.ba/lararium/templates/hud/glyph");
    const mark = find(glyph.root, classed("lar-notices-mark"));
    expect(mark, "the corner draws its notices mark").toBeTruthy();
    expect(glyph.html()).toContain(`aria-label="1 notice stands"`);
    mark.invokeActionString(mark.actions, mark, {}, {});
    await turn();
    const board = paint("lar:///ha.ka.ba/lararium/tw5/ui/notices-board");
    const said = board.html().replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    expect(said).toContain("in camp:");
    expect(said).toContain("the kettle boils over");
    const close = find(find(board.root, classed("tc-alert-toolbar")), (widget) => widget.parseTreeNode?.type === "button");
    close.invokeActions(close, {});
    await expect.poll(() => p.calls.map(({ word, params }) => [word, params["title"]])).toEqual([["delete", "lar://camp/#Camp%20notice"]]);
    await p.camp.rest();
    expect([p.view().tiddlerExists("Camp notice"), p.far("Camp notice")]).toEqual([false, null]);
  });

  test("a page that stays after a delete says so on the board, and its button hides it from this person alone", async () => {
    const p = await scene({ stockPage: true });
    p.next.push(async () => ({ status: "answered", answer: { decision: "refused", refusal: "delete-mode-needed", "hides-in": "lar:///ha.ka.ba/wikis/camp/personal" } }));
    p.view().deleteTiddler("Soup");
    await expect.poll(() => p.face.getTiddler(farAlertTitle(SOUP))?.fields["alert-kind"]).toBe("far-stays");
    const find = (widget: any, hit: (widget: any) => boolean): any => hit(widget) ? widget : (widget.children ?? []).map((child: any) => find(child, hit)).find(Boolean);
    const box = p.tw.fakeDocument.createElement("div");
    const paint = (title: string) => {
      const root = p.face.makeWidget(p.face.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}<$transclude $tiddler="${title}" $mode="block"/>`), { document: p.tw.fakeDocument });
      root.render(box, null);
      return root;
    };
    p.face.addTiddler(new p.tw.Tiddler({ title: "$:/temp/lares/notices-open", list: p.tw.utils.stringifyList([farAlertTitle(SOUP)]) }));
    const board = paint("lar:///ha.ka.ba/lararium/tw5/ui/notices-board");
    const said = String(box.innerHTML).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    expect(String(box.innerHTML)).toContain(`data-lar-alert-kind="far-stays"`);
    expect(said).toContain("still stands");
    expect(said).toContain("Hide it from my view");
    const hide = find(board, (widget) => widget.parseTreeNode?.type === "button" && widget.children?.some((child: any) => child.parseTreeNode?.type === "action-call" || child.parseTreeNode?.tag === "$action-call"));
    expect(hide, "the line offers its press").toBeTruthy();
    hide.invokeActions(hide, {});
    await expect.poll(() => p.calls.at(-1)).toMatchObject({ word: "delete", params: { title: SOUP, way: "kapae" } });
  });

  /** The corner's mark and the wait board, drawn afresh; `open` lists the waits a press on the mark opens over. */
  const corner = (p: Awaited<ReturnType<typeof scene>>) => {
    const paint = (title: string): string => {
      const box = p.tw.fakeDocument.createElement("div");
      p.face.makeWidget(p.face.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}<$transclude $tiddler="${title}" $mode="block"/>`), { document: p.tw.fakeDocument }).render(box, null);
      return String(box.innerHTML);
    };
    const glyph = paint("lar:///ha.ka.ba/lararium/templates/hud/glyph");
    p.face.addTiddler(new p.tw.Tiddler({ title: "$:/temp/lares/waits-open", list: p.tw.utils.stringifyList(p.face.filterTiddlers("[all[tiddlers]prefix[$:/temp/lares/far-waits/]]")) }));
    const board = paint("lar:///ha.ka.ba/lararium/tw5/ui/wait-board");
    return { glyph, board, words: board.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ") };
  };

  test("a far save on its way counts on the quiet wait mark and names itself on the board, and leaves as it lands", async () => {
    const p = await scene();
    let answer!: () => void;
    const held = new Promise<void>((resolve) => { answer = resolve; });
    p.next.push(async (word, params) => { await held; return p.ask(word, params); });
    expect(corner(p).glyph).not.toContain("lar-waits-mark");
    await p.type("Soup", { text: "waiting words" });
    const on = corner(p);
    expect(on.glyph).toContain(`aria-label="1 wait stands: saving Soup in camp"`);
    expect(on.words).toContain("saving Soup in camp");
    expect(on.board, "nobody ends a save by hand").not.toContain("lar-wait-end");
    answer();
    await expect.poll(() => corner(p).glyph).not.toContain("lar-waits-mark");
  });

  test("one save of a far page that had a draft counts one wait: the draft's own delete stands quiet", async () => {
    const p = await scene();
    const draft = "Draft of 'Soup'";
    p.view().addTiddler(new p.tw.Tiddler({ title: draft, text: "saved words", "draft.of": "Soup", "draft.title": "Soup" }));
    await turn();
    await expect.poll(() => [p.calls.length, p.wikis.unkept()]).toEqual([1, []]);
    await p.camp.rest();
    await p.changed(draft);
    expect(corner(p).glyph, "a draft alone raises no wait once it landed").not.toContain("lar-waits-mark");
    let answer!: () => void;
    const held = new Promise<void>((resolve) => { answer = resolve; });
    const hold = async (word: string, params: Readonly<Fields>): Promise<CrossingAnswer> => { await held; return p.ask(word, params); };
    p.next.push(hold, hold);
    // The vendored core's save: the page takes the words, and its draft leaves in the same turn.
    p.view().addTiddler(new p.tw.Tiddler(p.view().getTiddler("Soup"), { text: "saved words" }));
    p.view().deleteTiddler(draft);
    await turn();
    expect(p.calls.slice(-2).map(({ word }) => word).sort(), "CONTROL: a put and the draft's delete both travel").toEqual(["delete", "put"]);
    expect(p.wikis.unkept(), "the unload warning still hears both").toHaveLength(2);
    expect(corner(p).glyph).toContain(`aria-label="1 wait stands: saving Soup in camp"`);
    answer();
    await expect.poll(() => corner(p).glyph).not.toContain("lar-waits-mark");
  });

  test("a delete question asked before the draft comes back from its wiki still takes its yes", async () => {
    const p = await scene();
    const draft = "Draft of 'Soup'", view = p.view();
    view.addTiddler(new p.tw.Tiddler(view.getTiddler("Soup"), { title: draft, "draft.of": "Soup", "draft.title": "Soup" }));
    await turn();
    let repeated = 0;
    const widget = { wiki: view, dispatchEvent: () => { repeated++; return true; } };
    p.tw.utils.confirm("Delete Soup?", { widget, type: "delete", title: "Soup", tiddlers: [draft, "Soup"], event: {} });
    const [question] = view.filterTiddlers("[all[tiddlers]tag[$:/tags/Confirmation]]");
    await expect.poll(() => p.wikis.unkept()).toEqual([]);
    await p.camp.rest();
    // The far wiki signs what a face saves there, so the draft comes back naming its writer too.
    p.camp.wiki.addTiddler(new (p.camp.engine.$tw as any).Tiddler(p.camp.wiki.getTiddler(draft), { modifier: "a-face", creator: "a-face" }));
    await p.changed(draft);
    for (const stamp of STAMP_FIELDS) expect(view.getTiddler(draft)!.fields[stamp], `CONTROL: the draft came back under the wiki's own ${stamp}`).toBeDefined();
    expect([p.tw.utils.answerConfirmation(view, question!, true), repeated]).toEqual([true, 1]);
  });

  test("a far save whose words turn into a draft leaves the board, refused or unanswered", async () => {
    for (const door of [async () => ({ status: "refused" as const, reason: "cap-denied" }), async () => { throw new Error("the answer got lost"); }]) {
      const p = await scene();
      p.next.push(door);
      await p.type("Soup", { text: "words that stay here" });
      await expect.poll(() => p.drafts().length).toBe(1);
      await turn();
      expect(corner(p).glyph).not.toContain("lar-waits-mark");
      await stopShores();
    }
  });
});
