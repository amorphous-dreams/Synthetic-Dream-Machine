/**
 * A DRAFT HOLDS THE PERSON'S WORDS UNTIL THE PAGE HOLDS THEM: every keystroke rests in the draft's own layer, a save moves the words
 * and only then lets the draft go, a rename lets the old page go last, and a cancel leaves the page as it stood.
 */
import { afterEach, describe, expect, test } from "vitest";
import { forwarderText } from "../src/relink-caught.js";
import { wikiSkip, skipNote } from "./test-wiki.js";
import { afterDispatch, familyOf, framed, openDraft, POINTER, saveSequence, shore, slotMark, stopShores, turns, type Shore } from "./wiki-shore-rig.js";

const X = "lar:///t/draft/x", Y = "lar:///t/draft/y";
const D = `Draft of '${X}'`;
const places = (s: Shore) => ({ x: s.held("working", X), y: s.held("working", Y), draft: s.held("working", D) });
afterEach(stopShores);

/** TiddlyWiki's own navigator over this wiki, answering the messages its toolbar sends. */
function navigator(s: Shore, relink: "yes" | "no" = "no"): (type: string, tiddlerTitle: string) => void {
  interface Widget { render(parent: unknown, next: unknown): void; children?: Widget[]; dispatchEvent(event: unknown): void; handleEditTiddlerEvent?: unknown }
  const $tw = s.engine.$tw as unknown as { wiki: { parseText(type: string, text: string): unknown; makeWidget(parser: unknown, options: unknown): Widget }; fakeDocument: { createElement(tag: string): unknown } };
  const root = $tw.wiki.makeWidget($tw.wiki.parseText("text/vnd.tiddlywiki", `<$navigator story="$:/StoryList" history="$:/HistoryList" relinkOnRename="${relink}"/>`), { document: $tw.fakeDocument });
  root.render($tw.fakeDocument.createElement("div"), null);
  const find = (widget: Widget): Widget | undefined => typeof widget.handleEditTiddlerEvent === "function" ? widget : (widget.children ?? []).map(find).find(Boolean);
  const found = find(root)!;
  return (type, tiddlerTitle) => found.dispatchEvent({ type, tiddlerTitle });
}

describe.skipIf(wikiSkip)(`a draft, through TiddlyWiki's own buttons${skipNote}`, () => {
  test.each([
    ["saved", "tm-save-tiddler", {}, { x: "typed", y: null, draft: null }],
    ["saved under a new title", "tm-save-tiddler", { "draft.title": Y }, { x: null, y: "typed", draft: null }],
    ["cancelled, its words typed back", "tm-cancel-tiddler", {}, { x: "old", y: null, draft: null }],
  ] as const)("%s", async (_name, message, fields, stands) => {
    const s = await shore({ working: [{ title: X, text: "old" }] });
    const press = navigator(s);
    press("tm-edit-tiddler", X); await afterDispatch();
    const last = message === "tm-cancel-tiddler" ? "old" : "typed";
    for (const text of ["t", "ty", last]) { s.type(D, { ...fields, text }); await afterDispatch(); }
    await s.rest();
    expect(places(s), "the words rest in the draft and the page stands").toEqual({ x: "old", y: null, draft: last });
    press(message, D); await s.rest();
    expect(places(s)).toEqual(stands);
    expect([s.says(X), s.says(Y), s.says(D)]).toEqual([stands.x, stands.y, null]);
    expect([s.alerts(), s.kept(X), s.kept(Y)]).toEqual([[], [], []]);
  });

  test("saved the moment it opened writes the page once and leaves no draft", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }] });
    s.save(openDraft(s, X, "typed")); await s.rest();
    expect(s.sent()).toEqual([`working: ${X}`]);
    expect(places(s)).toEqual({ x: "typed", y: null, draft: null });
  });

  test("of a page that never stood, saved under another title, makes that page alone", async () => {
    const s = await shore();
    s.save(await s.draftOf(X, "typed", Y)); await s.rest();
    expect(places(s)).toEqual({ x: null, y: "typed", draft: null });
  });

  test("two of one page saved together write it once and both go", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }] });
    const first = await s.draftOf(X, "one");
    s.lay({ title: "Draft 2", "draft.of": X, "draft.title": X, text: "two" }); await s.rest();
    const mark = s.calls.length;
    s.wiki.deleteTiddler(first); saveSequence(s, "Draft 2"); await s.rest();
    expect(s.sent(mark).filter((write) => !write.includes("Draft"))).toEqual([`working: ${X}`]);
    expect([places(s), s.held("working", "Draft 2")]).toEqual([{ x: "two", y: null, draft: null }, null]);
  });

  test("whose title a second device changed saves under the new title", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }] });
    await s.draftOf(X, "typed", Y);
    const other = await shore({}, { instanceId: "device-b", docs: { working: s.export("working") } });
    other.save(D); await other.rest();
    expect(places(other)).toEqual({ x: null, y: "typed", draft: null });
  });

  test("whose page covers a shared one, renamed, takes the person's words along and shows the shared page again; a shared page renamed bare stays hidden", async () => {
    const s = await shore({ working: [{ title: X, text: "shared" }, { title: "Z", text: "shared too" }], personal: [{ title: X, text: "mine" }] }, { seatless: true });
    const press = navigator(s);
    press("tm-save-tiddler", await s.draftOf(X, "mine", Y)); await s.rest(); await s.rest();
    expect([s.says(X), s.held("personal", X), s.held("personal", Y)]).toEqual(["shared", null, "mine"]);
    press("tm-save-tiddler", await s.draftOf("Z", "my z", "Z2")); await s.rest(); await s.rest();
    expect([s.says("Z"), s.held("personal", "Z"), s.held("personal", "Z2")]).toEqual([null, "(kapae)", "my z"]);
  });

  test("whose page overrides a plugin's shadow, renamed, uncovers the shadow and copies it into no store", async () => {
    const s = await shore({ working: [{ title: X, text: "override" }] });
    const wiki = s.engine.$tw.wiki as unknown as { readPluginInfo(): void; registerPluginTiddlers(type: string): void; unpackPluginTiddlers(): void };
    s.spend();
    s.lay({ title: "$:/plugins/test/shadow", "plugin-type": "plugin", type: "application/json", text: JSON.stringify({ tiddlers: { [X]: { title: X, text: "shadow" } } }) });
    wiki.readPluginInfo(); wiki.registerPluginTiddlers("plugin"); wiki.unpackPluginTiddlers();
    s.save(await s.draftOf(X, "typed", Y)); await s.rest();
    expect([s.says(X), (await s.composite.getLive(X))?.tiddler.text, s.held("working", Y)]).toEqual(["shadow", undefined, "typed"]);
  });
});

describe.skipIf(wikiSkip)(`a meme's draft${skipNote}`, () => {
  test("saved whole lands root and slots as one change and sheds the slot it dropped", async () => {
    const s = await shore({ working: familyOf(X) });
    const draft = await s.draftOf(X, framed(X, "a"));
    const mark = s.calls.length;
    s.save(draft); await s.rest();
    expect(s.sent(mark).filter((write) => write.startsWith("working") && !write.includes("Draft"))).toHaveLength(1);
    expect([s.says(`${X}#/a`)?.includes("a typed"), s.says(`${X}#/b`), await s.composite.getLive(`${X}#/b`)]).toEqual([true, null, null]);
  });

  test("saved under a new title takes every slot along", async () => {
    const s = await shore({ working: familyOf(X) });
    const press = navigator(s); press("tm-save-tiddler", await s.draftOf(X, `renamed\n\n${slotMark("a", "b")}`, Y)); await s.rest(); await s.rest();
    expect(["#/a/deep", "#/b"].map((slot) => [s.says(X + slot), s.held("working", Y + slot)])).toEqual([[null, "deep body"], [null, "b body"]]);
  });
  test("saved under a new title with the relink box ticked rests the forwarder where the old page stood", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }] });
    const press = navigator(s, "yes"); press("tm-save-tiddler", await s.draftOf(X, "typed", Y)); await s.rest(); await s.rest();
    expect(places(s)).toEqual({ x: forwarderText(Y), y: "typed", draft: null });
    expect([s.says(X), s.alerts(), s.kept(X), s.kept(Y)]).toEqual([forwarderText(Y), [], [], []]);
  });
});

describe.skipIf(wikiSkip)(`words the store has not taken${skipNote}`, () => {
  /** What holds a save back, and what lets it through. */
  const HOLDS: Record<string, (s: Shore) => () => void> = {
    "the store refuses": (s) => { s.failures.family = new Error("disk full"); return () => { s.failures.family = null; }; },
    "no receipt comes": (s) => { const vessel = s.vessel(); vessel.ok = false; return () => { vessel.ok = true; }; },
  };
  test("keep the draft, the old page and its slots until they rest, then all go; a stop finishes the act alike", async () => {
    for (const [name, hold] of Object.entries(HOLDS)) for (const target of [X, Y]) for (const end of ["the store answers", "the wiki closes"]) {
      const s = await shore({ working: [{ title: X, text: "old" }, { title: `${X}#/c`, text: "slot" }] });
      const draft = await s.draftOf(X, "typed", target);
      const let_go = hold(s);
      const at = [name, target === X ? "save" : "rename", end];
      navigator(s)("tm-save-tiddler", draft); await s.rest();
      expect([...at, s.held("working", draft), s.alerts().includes(`unsaved/${target}`)]).toEqual([...at, "typed", true]);
      if (target === Y) expect([...at, s.held("working", X), s.held("working", `${X}#/c`)], "the store lets nothing go before the words rest").toEqual([...at, "old", "slot"]);
      let_go();
      if (end === "the wiki closes") { s.unbridge(); await s.adaptor.stop(); } else { s.adaptor.requestDrain(); await s.rest(); }
      expect([...at, places(s)]).toEqual([...at, target === X ? { x: "typed", y: null, draft: null } : { x: null, y: "typed", draft: null }]);
      if (end === "the store answers") expect([...at, s.alerts(), s.says(X)]).toEqual([...at, [], target === X ? "typed" : null]);
      await s.stop();
    }
  });

  test("an old page the store will not let go rests there beside the section no page calls, the wiki says so, and it goes at the next answer", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }, { title: `${X}#/c`, text: "slot" }] });
    const draft = await s.draftOf(X, "typed", Y);
    s.failures.deleteTitle = X;
    navigator(s)("tm-save-tiddler", draft); await s.rest();
    expect([places(s), s.held("working", `${X}#/c`), s.held("working", `${Y}#/c`), s.alerts()]).toEqual([{ x: "old", y: "typed", draft: null }, "slot", null, [`unsaved/${X}`]]);
    s.failures.deleteTitle = null;
    s.adaptor.requestDrain(); await s.rest();
    expect([places(s).x, s.says(X), s.alerts()]).toEqual([null, null, []]);
  });

  test("an old page typed on while the rename waits, or while its removal flies, keeps the newer words and its slots", async () => {
    for (const when of ["waiting", "flying"]) {
      const s = await shore({ working: [{ title: X, text: "old" }, { title: `${X}#/c`, text: "slot" }] });
      const vessel = s.vessel();
      const draft = await s.draftOf(X, "typed", Y);
      let land = (): void => {};
      if (when === "waiting") vessel.ok = false; else s.failures.holdDelete = { title: X, until: new Promise<void>((done) => { land = done; }) };
      navigator(s)("tm-save-tiddler", draft); await afterDispatch(); s.boundary.fire(); await turns(24);
      s.lay({ title: X, text: "newer" }); await afterDispatch();
      vessel.ok = true; s.failures.holdDelete = null; land();
      await s.rest(); await s.rest();
      expect([when, s.says(X), s.held("working", X), s.says(`${X}#/c`), s.held("working", Y)]).toEqual([when, "newer", "newer", "slot", "typed"]);
      await s.stop();
    }
  });

  test("two pages renamed onto one title in turn both go, and the later words stand", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }, { title: `${X}/2`, text: "old" }] });
    const vessel = s.vessel();
    const first = await s.draftOf(X, "one", Y);
    vessel.ok = false; s.save(first); await s.rest();
    let land!: () => void;
    s.failures.holdDelete = { title: X, until: new Promise<void>((done) => { land = done; }) };
    vessel.ok = true; s.boundary.fire(); await turns(24);
    const second = openDraft(s, `${X}/2`, "two"); s.type(second, { "draft.title": Y }); await afterDispatch(); await turns(24);
    s.save(second); await afterDispatch(); await turns(12);
    expect(s.held("working", Y), "no second write runs beside the one in flight").toBe("one");
    s.failures.holdDelete = null; land(); await s.rest(); await s.rest();
    expect([places(s), s.held("working", `${X}/2`), s.held("working", second)]).toEqual([{ x: null, y: "two", draft: null }, null, null]);
  });

  test("a cancelled draft the store never took leaves no alert behind", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }] });
    s.failures.family = new Error("disk full");
    const draft = await s.draftOf(X, "typed");
    expect(s.alerts()).toEqual([`unsaved/${draft}`]);
    s.failures.family = null;
    s.wiki.deleteTiddler(draft); await s.rest();
    expect([s.alerts(), places(s)]).toEqual([[], { x: "old", y: null, draft: null }]);
  });

  test("a page with nowhere to rest says which pointer holds its draft back, and the window keeps the words through a save", async () => {
    const s = await shore({}, { pointers: { bag: "" } });
    const draft = await s.draftOf(X, "typed");
    const alert = [`unrouted-save/${POINTER("bag")}`];
    expect([s.held("working", D), s.says(D), s.alerts()]).toEqual([null, "typed", alert]);
    s.save(draft); await s.rest();
    expect([s.says(X), s.alerts()]).toEqual(["typed", alert]);
  });
});
