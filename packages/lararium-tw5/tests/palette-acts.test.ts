/**
 * palette-acts — the shelf command palette lists every house act by its bearing and one line, the wikis beside the face, and the
 * page's own acts (lar:///ha.ka.ba/course/the-palette-lists-every-affordance). Choosing an act opens its call card; a read that
 * needs no word runs at once through the call door. The palette itself belongs to the shelf plugin: this suite reads the house's
 * half, what it hands that widget and what a choice does.
 */
import { describe, test, expect, beforeAll, beforeEach, afterEach } from "vitest";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { ACT_CALL_PAGE, ACT_STATE, ACT_ARGS, ACT_RESULT, paletteActs, matchActions, chooseAct, patchPalette } from "../src/modules/palette-acts.js";

const TAG = "lar:///ha.ka.ba/lares/api";
/** One carrier as the engine holds it: its root and its slots. */
const carrier = (bearing: string, role: string, slots: { takes?: string; gate?: string; skin?: string; shows?: string; head?: string }) => [
  { title: `lar:///${bearing}`, role, tags: [TAG], text: "" },
  ...Object.entries({ "#/takes": slots.takes, "#/gate": slots.gate, "#/skins/cli": slots.skin, "#/shows": slots.shows, "#/head": slots.head })
    .filter(([, text]) => text !== undefined).map(([slot, text]) => ({ title: `lar:///${bearing}${slot}`, text: text! })),
];
const has = (entity: string, name: string, params: string): string => `<<has entity=\`${entity}\` name=\`${name}\` params=\`${params}\`>>`;
const CARRIERS = [
  ...carrier("face.spirit.wakes", "wake a spirit's record by its pet name", {
    head: "a body a summons started reads it", takes: has("arg", "pet", "takes/pet-name needs/required seat/1 as/<pet> ~ the spirit's pet name"),
    gate: has("gate", "seat", "who/seat-or-hand ~ x"), skin: has("skin", "cli", "handler/host spells/[[lares spirit om]] ~ the terminal"),
    shows: has("example", "wake", "pet/lares-alpha ~ wake the record"),
  }),
  ...carrier("engine.status.follows", "follow the journal of what landed", {
    takes: has("arg", "since", "takes/cursor ~ read after this cursor"), gate: has("gate", "read", "who/seat-or-hand ~ a read"),
    skin: has("skin", "cli", "spells/[[lares status follow]] ~ the terminal"),
  }),
  ...carrier("engine.work.reads", "read a branch a writer pushed", {
    takes: has("arg", "branch", "takes/word needs/required ~ the pushed branch"), gate: has("gate", "read", "who/any-stream-or-hand ~ a read"),
  }),
  { title: "lar:///engine.work.reads#/skins/mcp", text: has("skin", "mcp", "handler/seat spells/[[act lar:///engine.work.reads]] ~ the seat") },
  ...carrier("engine.record.puts", "land one record", { gate: has("gate", "write", "who/seat-or-hand ~ a write"), skin: has("skin", "cli", "spells/[[lares put]] ~ x") }),
];

type Face = (word: string, params?: Record<string, unknown>) => Promise<Record<string, unknown>>;
type Page = TW5Engine["$tw"] & { lares: { call?: Face; wikis?: unknown }; rootWidget: { invokeActionString(s: string): void } };

describe.skipIf(wikiSkip)(`the palette's house acts${skipNote}`, () => {
  let e: TW5Engine;
  const tw = () => e.$tw as unknown as Page;
  const text = (title: string): string => String(e.wiki.getTiddlerText(title) ?? "");
  const field = (title: string, key: string): string => String(e.wiki.getTiddler(title)?.fields[key] ?? "");
  const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
  const acts = () => paletteActs(tw() as never);
  const act = (bearing: string) => acts().find((a) => a.name.startsWith(`${bearing} `))!;
  const went: string[] = [];
  const widget = { navigateTo: (title: string) => { went.push(title); } };
  let real: Face | undefined;
  beforeAll(async () => { e = await bootTestWiki({ tiddlers: CARRIERS }); real = tw().lares.call; });
  beforeEach(() => { went.length = 0; });
  afterEach(() => { if (real) tw().lares.call = real; delete tw().lares.wikis; });

  test("RED: every carrier lists once, by its bearing and its one line; one the page cannot run says who runs it", () => {
    expect(act("face.spirit.wakes")).toMatchObject({ name: "face.spirit.wakes · wake a spirit's record by its pet name · terminal", mark: "handler/host" });
    expect(act("engine.work.reads")).toMatchObject({ name: "engine.work.reads · read a branch a writer pushed · seat", mark: "handler/seat" });
    expect(act("engine.status.follows").mark).toBeUndefined();
    expect(act("engine.status.follows").name).toBe("engine.status.follows · follow the journal of what landed");
    expect(acts().filter((a) => a.name.startsWith("engine.record.puts "))).toHaveLength(1);
  });

  test("a half-remembered word finds it: the name first, then its terminal spelling and its own words", () => {
    const found = (terms: string): string[] => matchActions(acts(), terms).map((a) => a.name.split(" ")[0]!);
    expect(found("spirit om")).toEqual(["face.spirit.wakes"]);
    expect(found("summon")).toEqual(["face.spirit.wakes"]);
    expect(found("journal")[0]).toBe("engine.status.follows");
    expect(found("no such words")).toEqual([]);
  });

  test("a wiki beside the face lists with its own acts, each called through that wiki's door; one not yet landed says so", () => {
    const beside = { filterTiddlers: (f: string) => (f.includes(TAG) ? ["lar:///forge.law.ash-list"] : []),
      getTiddler: (t: string) => (t === "lar:///forge.law.ash-list" ? { fields: { title: t, role: "list the ash", text: "" } } : undefined) };
    tw().lares.wikis = { list: () => [{ word: "herm", status: "open", wiki: beside }, { word: "camp", status: "opening", wiki: beside }] };
    const names = acts().map((a) => a.name);
    expect(names).toContain("wiki herm · open beside this page");
    expect(names).toContain("wiki camp · opening; its acts list once it lands");
    expect(act("forge.law.ash-list")).toMatchObject({ door: "herm" });
    expect(act("face.spirit.wakes")).toMatchObject({ door: "" });
  });

  test("choosing an act opens its card with its arguments and an example, and calls nothing while a word stays owed", () => {
    const asked: string[] = [];
    tw().lares.call = (word) => { asked.push(word); return new Promise(() => {}); };
    chooseAct(tw() as never, widget as never, act("face.spirit.wakes"));
    expect(went).toEqual([ACT_CALL_PAGE]);
    expect(field(ACT_STATE, "address")).toBe("lar:///face.spirit.wakes");
    expect(field(ACT_STATE, "args")).toBe("pet");
    expect(field(ACT_STATE, "needs.pet")).toBe("required");
    expect(field(ACT_STATE, "mark")).toBe("handler/host");
    expect(field(ACT_STATE, "spells")).toBe("lares spirit om");
    expect(field(ACT_STATE, "example")).toContain("pet=`lares-alpha`");
    expect(asked).toEqual([]);
  });

  test("a read that needs no word runs at once and lands its answer; a write waits for the press", async () => {
    const asked: string[] = [];
    tw().lares.call = (word) => { asked.push(word); return Promise.resolve({ band: "answered", human: "events: 3" }); };
    chooseAct(tw() as never, widget as never, act("engine.record.puts"));
    expect(asked).toEqual([]);
    chooseAct(tw() as never, widget as never, act("engine.status.follows"));
    expect(asked).toEqual(["lar:///engine.status.follows"]);
    await settled();
    expect(text(ACT_RESULT)).toBe("events: 3");
  });

  test("the card draws the words the act takes, and its button sends what the person typed", async () => {
    const asked: Array<{ word: string; params: Record<string, unknown> }> = [];
    tw().lares.call = (word, params = {}) => { asked.push({ word, params }); return Promise.resolve({ band: "answered", human: "woke" }); };
    chooseAct(tw() as never, widget as never, act("face.spirit.wakes"));
    const html = e.wiki.renderText("text/html", "text/vnd.tiddlywiki", `\\import [all[shadows+tiddlers]tag[$:/tags/Global]!is[draft]]\n<$transclude $tiddler="${ACT_CALL_PAGE}" $mode="block"/>`);
    expect(html).toContain("face.spirit.wakes");
    expect(html).toContain("lar-act-input");
    expect(html).toContain("lares spirit om");
    expect(html).toContain("This act runs at a terminal. This page cannot run it.");
    expect(html).toContain("lar-act-copy");
    expect(html).not.toContain("lar-act-run");
    expect(html).not.toContain("answered");
    e.wiki.addTiddler({ title: ACT_ARGS, "arg.pet": "tern" });
    tw().rootWidget.invokeActionString(`<$action-call $word="lar:///face.spirit.wakes" $fields="${ACT_ARGS}" $result="${ACT_RESULT}"/>`);
    expect(asked).toEqual([{ word: "lar:///face.spirit.wakes", params: { pet: "tern" } }]);
  });

  const draw = (text: string): string => e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", `\\import [all[shadows+tiddlers]tag[$:/tags/Global]!is[draft]]\n\\whitespace trim\n${text}`);
  const card = (): string => draw(`<$transclude $tiddler="${ACT_CALL_PAGE}" $mode="block"/>`);

  test("an act the page runs keeps its Run button and the answer's card", () => {
    tw().lares.call = () => new Promise(() => {});
    chooseAct(tw() as never, widget as never, act("engine.record.puts"));
    e.wiki.addTiddler({ title: ACT_RESULT, band: "answered", text: "landed" });
    expect(card()).toContain("Run");
    expect(card()).toContain("landed");
    expect(card()).not.toContain("cannot run");
  });

  test("the copied line carries the typed words, each where the terminal reads it", () => {
    chooseAct(tw() as never, widget as never, act("face.spirit.wakes"));
    expect(card()).toContain("lares spirit om");
    e.wiki.addTiddler({ title: ACT_ARGS, "arg.pet": "tern two" });
    expect(card()).toContain("lares spirit om 'tern two'");
  });

  test("an act a seat runs says so, offers the seat's own call, and calls nothing", () => {
    const asked: string[] = [];
    tw().lares.call = (word) => { asked.push(word); return new Promise(() => {}); };
    chooseAct(tw() as never, widget as never, act("engine.work.reads"));
    e.wiki.addTiddler({ title: ACT_ARGS, "arg.branch": "bench/a/b" });
    expect(card()).toContain("This act runs in an AI session's seat, through the house's lares MCP tools. This page cannot run it.");
    expect(card()).toContain('act(address="lar:///engine.work.reads", args={"branch": "bench/a/b"})');
    expect(asked).toEqual([]);
  });

  test("an answer that only binds the call never reads answered; an act the page ran still does", () => {
    const at = "$:/state/lares/call/t";
    const show = (): string => draw(`<$transclude $variable="lares-call-card" result="${at}"/>`);
    const answer = { handler: "host", address: "lar:///face.spirit.wakes", params: { pet: "tern" }, has: "x" };
    e.wiki.addTiddler({ title: at, band: "answered", text: "bound", answer: JSON.stringify(answer) });
    expect(show()).toContain("This act runs at a terminal.");
    expect(show()).toContain("lares spirit om tern");
    expect(show()).not.toContain("answered");
    e.wiki.addTiddler({ title: at, band: "answered", text: "events: 3", answer: JSON.stringify({ band: "answered" }) });
    expect(show()).toContain("answered");
    expect(show()).toContain("events: 3");
    e.wiki.addTiddler({ title: at, band: "void", refused: "param-unknown", text: "no such word" });
    expect(show()).toContain("param-unknown");
  });

  test("the widget's commands are read at each opening, the house's after the plugin's own, and no list doubles", () => {
    class Stub {
      actions: Array<{ name: string }> = []; triggers: string[] = []; prefixes: string[] = []; settings = { alwaysPassSelection: true };
      shown: string[] = []; hint = { innerText: "" }; currentSelection = 0; passed: boolean[] = [];
      refreshCommands() { this.actions = [{ name: "Explorer" }]; this.prefixes.push("x"); }
      openPalette() { this.passed.push(this.settings.alwaysPassSelection); }
      actionProvider() { this.showResults(this.actions); }
      showResults(results: Array<{ name: string }>) { this.shown = results.map((r) => r.name); }
    }
    patchPalette(Stub.prototype as never, tw() as never);
    patchPalette(Stub.prototype as never, tw() as never);
    const at = new Stub();
    at.openPalette.call(at, ...([{ param: ">" }] as never as []));
    at.openPalette.call(at, ...([{ param: ">" }] as never as []));
    expect(at.actions[0]!.name).toBe("Explorer");
    expect(at.actions.filter((a) => a.name.startsWith("face.spirit.wakes "))).toHaveLength(1);
    expect(at.prefixes).toEqual(["x"]);
    // Command mode takes no selected words into its search; the person's setting stands again after.
    expect(at.passed).toEqual([false, false]);
    expect(at.settings.alwaysPassSelection).toBe(true);
    (at.actionProvider as (terms: string) => void).call(at, "summon");
    expect(at.shown).toEqual([act("face.spirit.wakes").name]);
  });

  test("a marked line holds its raw mark on hover and reads as its name alone", () => {
    // The plugin finds a chosen command by the line's own words, so nothing but the name may stand inside it.
    class Stub {
      currentResults: Array<{ innerText: string; title: string }> = [];
      refreshCommands() {} openPalette() {} actionProvider() {}
      addResult(result: { name: string; hint?: string }) { this.currentResults.push({ innerText: result.name + (result.hint ?? ""), title: "" }); }
    }
    patchPalette(Stub.prototype as never, tw() as never);
    const at = new Stub(), name = act("face.spirit.wakes").name;
    const listed = { actions: [] as Array<{ name: string; mark?: string }>, triggers: [], prefixes: [] };
    (Stub.prototype.refreshCommands as () => void).call(listed);
    const entry = listed.actions.find((a) => a.name === name)!;
    (at.addResult as (result: unknown, id: number) => void).call(at, entry, 0);
    expect(at.currentResults[0]).toEqual({ innerText: name, title: "handler/host" });
  });

  test("the herm window's Waiting tab says so where nothing waits, and lists what does", () => {
    const tab = (): string => draw(`<$transclude $tiddler="lar:///ha.ka.ba/lararium/tw5/ui/glass/herm-waits" $mode="block"/>`);
    // The page's own list of waits, as the house plugin carries it: it draws nothing while no wait stands.
    e.wiki.addTiddler({ title: "lar:///ha.ka.ba/lararium/tw5/ui/page-waits", text: `<$list filter="[all[tiddlers]prefix[$:/temp/lares/waits/]]"><$text text={{!!waits-on}}/></$list>` });
    expect(tab()).toContain("Nothing waits right now.");
    e.wiki.addTiddler({ title: "$:/temp/lares/saving/Room 4", state: "saving" });
    expect(tab()).toContain("Some tiddlers rest on this device alone");
    expect(tab()).not.toContain("Nothing waits");
    e.wiki.addTiddler({ title: "$:/temp/lares/waits/store", "waits-on": "the store another tab holds" });
    expect(tab()).toContain("the store another tab holds");
    expect(tab()).not.toContain("Nothing waits");
    e.wiki.addTiddler({ title: "$:/temp/lares/alert/x", tags: "$:/tags/Alert", said: "its own field", text: "<$text text={{!!said}}/>" });
    expect(tab()).toContain("its own field");
    for (const title of ["$:/temp/lares/saving/Room 4", "$:/temp/lares/waits/store", "$:/temp/lares/alert/x", "lar:///ha.ka.ba/lararium/tw5/ui/page-waits"]) e.wiki.deleteTiddler(title);
  });

  test("the page's own acts stand as commands: the Notes tab, the palette switch and Note this", () => {
    const names = e.wiki.filterTiddlers("[all[shadows]tag[$:/tags/CommandPaletteCommand]get[command-palette-name]]");
    const command = (name: string): string => text(e.wiki.filterTiddlers(`[all[shadows]tag[$:/tags/CommandPaletteCommand]] :filter[get[command-palette-name]prefix[${name}]]`)[0]!);
    for (const name of ["Note this", "Notes tab", "Palette: ", "Wiki: pin", "Wiki: let one go", "Wiki: wear its skin"]) expect(names.some((n) => n.startsWith(name)), name).toBe(true);
    tw().rootWidget.invokeActionString(command("Notes tab"));
    expect(text("$:/state/tab/sidebar--595412856")).toBe("$:/core/ui/SideBar/More");
    expect(text("$:/state/tab/moresidebar-1850697562")).toBe("lar:///ha.ka.ba/lararium/templates/note/shelf");
    tw().rootWidget.invokeActionString(command("Palette: "));
    const first = text("$:/palette");
    tw().rootWidget.invokeActionString(command("Palette: "));
    expect([first, text("$:/palette")].sort()).toEqual(["dark", "light"].map((s) => `lar:///ha.ka.ba/lararium/tw5/palette/gruvbox-${s}#/palette`));
    // With no words selected, Note this says so.
    tw().rootWidget.invokeActionString(command("Note this"));
    expect(e.wiki.filterTiddlers("[tag[$:/tags/Alert]get[text]]").join(" ")).toContain("Select words");
    // With a selection resting in a margin, it lays the note on that page.
    const select = "$:/temp/lares/note/select/x";
    e.wiki.addTiddler({ title: `${select}/cut`, text: JSON.stringify({ text: "the words", prefix: "", suffix: "" }) });
    e.wiki.addTiddler({ title: "$:/temp/lares/palette/noted", state: select, of: "Room 4" });
    tw().rootWidget.invokeActionString(command("Note this"));
    expect(e.wiki.filterTiddlers("[[]lar.notes:every,writing[]get[note-of]]")).toEqual(["Room 4"]);
  });
});
