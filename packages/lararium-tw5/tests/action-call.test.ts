/**
 * action-call — a button runs one call through the house's one door (`$tw.lares.call`) and the answer lands as a
 * tiddler at `$:/state/lares/call/<request-id>`. The call fires when the action fires and never at render. The call
 * face itself (plan, bind, dispatch through `$tw.lares.callDoor`) has its own suites; here a stub face stands in, so
 * each test reads the widget's half alone: what it sends, and what it lands.
 */
import { describe, test, expect, beforeAll, afterEach } from "vitest";
import { bootTestWiki, renderWikitext, wikiSkip, skipNote, GLOBAL_IMPORT } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { laresActOf, LARES_STATUS_DOOR } from "../src/modules/call.js";

type Face = (word: string, params?: Record<string, unknown>) => Promise<Record<string, unknown>>;

describe.skipIf(wikiSkip)(`<$action-call> lands the door's answer as a tiddler${skipNote}`, () => {
  let e: TW5Engine;
  let real: Face | undefined;
  const lares = (): { call: Face | undefined } => ((e.$tw as unknown as { lares: { call: Face | undefined } }).lares);
  const fire = (action: string): void =>
    (e.$tw as unknown as { rootWidget: { invokeActionString(s: string): void } }).rootWidget.invokeActionString(action);
  const field = (title: string, key: string): string => String(e.wiki.getTiddler(title)?.fields[key] ?? "");
  const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
  beforeAll(async () => { e = await bootTestWiki(); real = lares().call; });
  afterEach(() => { lares().call = real; });

  test("the engine publishes the call face the widget fires through", () => {
    expect(typeof real).toBe("function");
  });

  test("RED: rendering the button calls nothing; firing it lands owed, then the answer with its word and params", async () => {
    const asked: Array<{ word: string; params: Record<string, unknown> }> = [];
    let answer!: (value: Record<string, unknown>) => void;
    lares().call = (word, params = {}) => { asked.push({ word, params }); return new Promise((resolve) => { answer = resolve; }); };
    renderWikitext(e, `<$button>Read<$action-call $word="get" title="Room 4" mu="?0"/></$button>`);
    expect(asked).toEqual([]);
    fire(`<$action-call $word="get" title="Room 4" mu="?0" text="" $request="r1"/>`);
    const title = "$:/state/lares/call/r1";
    expect(asked).toEqual([{ word: "get", params: { title: "Room 4", mu: "?0" } }]);   // a blank attribute rides no param
    expect(field(title, "band")).toBe("owed");
    expect(field(title, "request-id")).toBe("r1");
    answer({ band: "answered", human: "Room 4 reads three lines" });
    await settled();
    expect(field(title, "band")).toBe("answered");
    expect(field(title, "text")).toBe("Room 4 reads three lines");
    expect(field(title, "word")).toBe("get");
    expect(JSON.parse(field(title, "params"))).toEqual({ title: "Room 4", mu: "?0" });
    expect(JSON.parse(field(title, "answer"))).toMatchObject({ human: "Room 4 reads three lines" });
  });

  test("a refusal lands band void with the door's code; `$result` names where it lands", async () => {
    lares().call = () => Promise.reject(Object.assign(new Error("the island's door refused the call: hand-act-only"), { reason: "hand-act-only" }));
    fire(`<$action-call $word="rite kukulu" $result="$:/temp/kukulu"/>`);
    await settled();
    expect(field("$:/temp/kukulu", "band")).toBe("void");
    expect(field("$:/temp/kukulu", "refused")).toBe("hand-act-only");
  });

  test("a refusal that names a cure lands it in `cure`, the call a view offers as the next press", async () => {
    lares().call = () => Promise.reject(Object.assign(new Error("param-needed: needs title"), { reason: "param-needed", cure: "<<~ lares get=`<title>`>>" }));
    fire(`<$action-call $word="get" $result="$:/temp/cured"/>`);
    await settled();
    expect(field("$:/temp/cured", "band")).toBe("void");
    expect(field("$:/temp/cured", "cure")).toBe("<<~ lares get=`<title>`>>");
  });

  test("RED: `$fields` names a tiddler whose `arg.` fields ride as params, `$door` a wiki beside whose door runs the call", async () => {
    const asked: Array<{ word: string; params: Record<string, unknown> }> = [];
    lares().call = () => Promise.reject(new Error("the face's door never hears it"));
    const tw = e.$tw as unknown as { lares: { wikis?: unknown } };
    tw.lares.wikis = { get: (word: string) => (word === "herm" ? { wiki: { callDoor: async (w: string, params: Record<string, unknown>) => { asked.push({ word: w, params }); return { human: "from the herm" }; } } } : null) };
    e.wiki.addTiddler({ title: "$:/temp/typed", "arg.pet": "tern", "arg.mu": "", other: "no" });
    fire(`<$action-call $word="face.spirit.wakes" $door="herm" $fields="$:/temp/typed" $result="$:/temp/woke"/>`);
    await settled();
    expect(asked).toEqual([{ word: "face.spirit.wakes", params: { pet: "tern" } }]);
    expect(field("$:/temp/woke", "text")).toBe("from the herm");
    fire(`<$action-call $word="get" $door="camp" $result="$:/temp/shut"/>`);
    await settled();
    expect(field("$:/temp/shut", "refused")).toBe("wiki-not-open");
    delete tw.lares.wikis;
  });

  test("the ~lares sigil renders a button for one act key, prose for emote, and refuses two act keys", () => {
    const html = (text: string): string => renderWikitext(e, text);
    expect(html("<<~ lares get=`Room 4`>>")).toContain("lar-lares-call");
    expect(html("<<~ lares emote=`sets down the cup`>>")).toContain("sets down the cup");
    expect(html("<<~ lares emote=`sets down the cup`>>")).not.toContain("lar-lares-call");
    expect(html("<<~ lares get=`a` put=`b`>>")).toContain("two act keys refuse");
    expect(html("<<~ lares get=`a` filter=`[tag[b]]`>>")).not.toContain("two act keys refuse");   // filter beside get shapes the get
    expect(html("<<~ lares>>")).toContain("lar-lares-status");
  });

  test("the ~lares sigil's act= carries filter= as the word's plain arg, its button sending both", async () => {
    const html = renderWikitext(e, "<<~ lares act=`watch` filter=`[tag[x]]`>>");
    expect(html).not.toContain("two act keys refuse");
    expect(html).toContain("lar-lares-call");
    expect(renderWikitext(e, "<<~ lares act=`watch` get=`a`>>")).toContain("two act keys refuse");
  });
});

// ── A CALL HOLDS A CALL (course/sigil-calls-nest): the ~lares button sends its sigil's own source ─────────────────────
interface PressWidget { parseTreeNode?: { type?: string }; children?: PressWidget[]; render(parent: unknown, next: unknown): void; invokeActions(by: unknown, event: unknown): boolean }
interface PressTw { wiki: { parseText(type: string, text: string): unknown; makeWidget(parser: unknown, options: unknown): PressWidget }; fakeDocument: { createElement(tag: string): unknown }; rootWidget: unknown }

describe.skipIf(wikiSkip)(`the ~lares button sends the sigil it stands for${skipNote}`, () => {
  let e: TW5Engine;
  let real: Face | undefined;
  const lares = (): { call: Face | undefined } => ((e.$tw as unknown as { lares: { call: Face | undefined } }).lares);
  beforeAll(async () => { e = await bootTestWiki(); real = lares().call; });
  afterEach(() => { lares().call = real; });

  /** Render one sigil as a wiki would, press its one button, and hand back each call the button sent. */
  const press = (sigil: string): Array<{ word: string; params: Record<string, unknown> }> => {
    const asked: Array<{ word: string; params: Record<string, unknown> }> = [];
    lares().call = (word, params = {}) => { asked.push({ word, params }); return new Promise(() => {}); };
    const $tw = e.$tw as unknown as PressTw;
    const root = $tw.wiki.makeWidget($tw.wiki.parseText("text/vnd.tiddlywiki", GLOBAL_IMPORT + sigil), { document: $tw.fakeDocument, parentWidget: $tw.rootWidget });
    root.render($tw.fakeDocument.createElement("div"), null);
    const find = (w: PressWidget): PressWidget | undefined => (w.parseTreeNode?.type === "button" ? w : (w.children ?? []).map(find).find((f) => f !== undefined));
    const button = find(root);
    expect(button, `${sigil} renders a button`).toBeDefined();
    button!.invokeActions(button, {});
    return asked;
  };

  test("RED: a nested act renders a call button showing its door call, never the status door", () => {
    const html = renderWikitext(e, "<<~ lares act=<<~ lar engine.floor.pins act=`status`>> >>");
    expect(html).toContain("lar-lares-call");
    expect(html).not.toContain("lar-lares-status");
    expect(html).toMatch(/<code class="lar-lar">lar engine\.floor\.pins act=`status`<\/code>/);
  });

  test("RED: the ~lar sigil renders its door call in place, the address and its params", () => {
    expect(renderWikitext(e, "<<~ lar engine.filter.watches filter=`[tag[x]]`>>")).toContain('<code class="lar-lar">lar engine.filter.watches filter=`[tag[x]]`</code>');
  });

  test("RED: pressing a nested act's button sends the sigil's source text whole", () => {
    const sigil = "<<~ lares act=<<~ lar engine.floor.pins act=`status`>> >>";
    expect(press(sigil).map((a) => a.word)).toEqual([sigil]);
  });

  test("a call nested in a call's label keeps its own answer: two presses, two calls, two places", () => {
    const asked: string[] = [];
    lares().call = (word) => { asked.push(word); return new Promise(() => {}); };
    const $tw = e.$tw as unknown as PressTw;
    const root = $tw.wiki.makeWidget($tw.wiki.parseText("text/vnd.tiddlywiki", GLOBAL_IMPORT + "<<~ lares act=<<~ lares get=`Room 4`>> >>"), { document: $tw.fakeDocument, parentWidget: $tw.rootWidget });
    root.render($tw.fakeDocument.createElement("div"), null);
    type Seen = PressWidget & { getAttribute?(name: string): string | undefined };
    const all = (w: Seen, type: string): Seen[] => [...(w.parseTreeNode?.type === type ? [w] : []), ...(w.children ?? []).flatMap((child) => all(child as Seen, type))];
    const buttons = all(root as Seen, "button").filter((b) => all(b, "action-call").length > 0);
    expect(buttons.length).toBe(2);
    for (const button of buttons) button.invokeActions(button, {});
    expect(asked.length).toBeGreaterThanOrEqual(2);
    const places = new Set(all(root as Seen, "action-call").map((call) => call.getAttribute?.("$result")));
    expect(places.size).toBe(2);
    expect([...places].every((place) => (place ?? "").startsWith("$:/state/lares/call/"))).toBe(true);
  });

  test("RED: pressing a flat act's button sends every key it carries, those the procedure never declares among them", () => {
    const sigil = "<<~ lares act=`msg` stream=`skein` note=`hi` until=`lands`>>";
    expect(press(sigil).map((a) => a.word)).toEqual([sigil]);
    // CONTROL: a get still rides its button.
    expect(press("<<~ lares get=`Room 4`>>").map((a) => a.word)).toEqual(["<<~ lares get=`Room 4`>>"]);
  });
});

// ── THE PERSON WHO PRESSED SEES THE ANSWER (kina/every-lares-button-on-a-page-refuses): one card, three bands ──────────
describe.skipIf(wikiSkip)(`the ~lares button shows its answer under itself${skipNote}`, () => {
  let e: TW5Engine;
  let real: Face | undefined;
  const lares = (): { call: Face | undefined } => ((e.$tw as unknown as { lares: { call: Face | undefined } }).lares);
  const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
  beforeAll(async () => { e = await bootTestWiki(); real = lares().call; });
  afterEach(() => { lares().call = real; });

  interface Dom { innerHTML: string }
  /** Render one sigil in one place; `press` fires its first button; the html reads what a person sees there now. */
  const place = (sigil: string): { html(): string; press(): void } => {
    const $tw = e.$tw as unknown as PressTw;
    const tree = (): { root: PressWidget; dom: Dom } => {
      const root = $tw.wiki.makeWidget($tw.wiki.parseText("text/vnd.tiddlywiki", GLOBAL_IMPORT + sigil), { document: $tw.fakeDocument, parentWidget: $tw.rootWidget });
      const dom = $tw.fakeDocument.createElement("div") as Dom;
      root.render(dom, null);
      return { root, dom };
    };
    const find = (w: PressWidget): PressWidget | undefined => (w.parseTreeNode?.type === "button" ? w : (w.children ?? []).map(find).find((f) => f !== undefined));
    return { html: () => tree().dom.innerHTML, press: () => { const b = find(tree().root); b!.invokeActions(b, {}); } };
  };

  test("RED: before a press no card stands; a refusal shows its code, its words and its cure as the next press", async () => {
    lares().call = () => Promise.reject(Object.assign(new Error("not-admin: this page's grant lends no call"), { reason: "not-admin", cure: "<<~ lares get=`lar:///face.port.grants`>>" }));
    const at = place("<<~ lares get=`Press Probe`>>");
    expect(at.html()).not.toContain("lar-call-card");
    at.press();
    await settled();
    const seen = at.html();
    expect(seen).toContain("lar-call-band-void");
    expect(seen).toContain("not-admin");   // the stub's Error crosses the VM's realm, so the widget lands its code as the text here
    expect(seen).toContain("lar-lares-cure");
  });

  test("RED: a press in flight shows owed, then the answer's own words", async () => {
    let answer!: (value: Record<string, unknown>) => void;
    lares().call = () => new Promise((resolve) => { answer = resolve; });
    const at = place("<<~ lares get=`Room 4`>>");
    at.press();
    expect(at.html()).toContain("lar-call-band-owed");
    answer({ band: "answered", human: "Room 4 reads three lines" });
    await settled();
    expect(at.html()).toContain("lar-call-band-answered");
    expect(at.html()).toContain("Room 4 reads three lines");
  });

  test("two different calls in one place keep two answers; an emote shows no card", async () => {
    lares().call = (word) => Promise.resolve({ band: "answered", human: `heard ${word.includes("Room 4") ? "four" : "five"}` });
    const both = place("<<~ lares get=`Room 4`>> and <<~ lares get=`Room 5`>> <<~ lares emote=`sets down the cup`>>");
    both.press();
    await settled();
    expect(both.html()).toContain("heard four");
    expect(both.html()).not.toContain("heard five");
  });
});

describe("laresActOf folds ~lares the way its button does", () => {
  test("get, put, delete and rename name the verb and the title; title= wins", () => {
    expect(laresActOf({ get: "Room 4", mu: "?0" })).toEqual({ word: "get", params: { title: "Room 4", mu: "?0" } });
    expect(laresActOf({ rename: "a", to: "b" })).toEqual({ word: "rename", params: { title: "a", to: "b" } });
    expect(laresActOf({ put: "x", title: "y" }).params["title"]).toBe("y");
  });
  test("filter rides the get door; act names the word itself; emote rides no param", () => {
    expect(laresActOf({ filter: "[tag[a]]" })).toEqual({ word: "get", params: { filter: "[tag[a]]" } });
    expect(laresActOf({ act: "rite kukulu", mu: "_!", emote: "leans in" })).toEqual({ word: "rite kukulu", params: { mu: "_!" } });
  });
  test("no act key opens the status door; two refuse", () => {
    expect(laresActOf({ aperture: "measure" })).toEqual({ word: LARES_STATUS_DOOR, params: { aperture: "measure" } });
    expect(() => laresActOf({ get: "a", put: "b" })).toThrow(/2 act keys/);
    expect(laresActOf({ get: "a", filter: "[tag[b]]" })).toEqual({ word: "get", params: { title: "a", filter: "[tag[b]]" } });
  });
  test("beside act=, filter rides the named word as a plain arg; a reserved key beside act= still refuses", () => {
    expect(laresActOf({ act: "watch", filter: "[tag[x]]" })).toEqual({ word: "watch", params: { filter: "[tag[x]]" } });
    expect(laresActOf({ act: "lar:///engine.filter.watches", filter: "[tag[x]]", until: "lands" })).toEqual({ word: "lar:///engine.filter.watches", params: { filter: "[tag[x]]", until: "lands" } });
    expect(() => laresActOf({ act: "watch", get: "a" })).toThrow(/2 act keys \(get, act\)/);
    expect(() => laresActOf({ get: "A", put: "B" })).toThrow(/2 act keys \(get, put\)/);
  });
});

// ── ANY TW5 CALL NESTS (course/sigil-calls-nest): the VM's own call face evaluates in $tw.wiki ─────────────────────────
describe.skipIf(wikiSkip)(`$tw.lares.call evaluates the sigil's TiddlyWiki values in its own wiki${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });
  test("RED: a filter value and a nested TiddlyWiki procedure evaluate before the plan reads; the plan names the evaluated title and door", async () => {
    e.wiki.addTiddler({ title: "Room 4", text: "the fourth room" });
    e.wiki.addTiddler({ title: "$:/test/calls-nest/face", tags: "$:/tags/Macro", text: "\\procedure watchdoor() engine.filter.watches\n" });
    const call = (e.$tw as unknown as { lares: { call: Face } }).lares.call;
    // The plan may bind or refuse on its own terms (the carrier records this rig seats); what it never does is refuse the sigil.
    const outcome = (sigil: string): Promise<string> => call(sigil).then((a) => JSON.stringify(a), (f: unknown) => String((f as Error).message));
    expect(await outcome("<<~ lares get={{{ [[Room 4]] }}}>>")).not.toMatch(/sigil-malformed|no evaluator/);
    expect(await outcome("<<~ lares act=<<watchdoor>> >>")).not.toMatch(/sigil-malformed|no evaluator/);
    expect(await outcome("<<~ lares act=<<watchdoor>> >>")).toContain("engine.filter.watches");
  });
});
