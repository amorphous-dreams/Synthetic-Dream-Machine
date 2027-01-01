/**
 * A WIKI BESIDE THE FACE READS ITS OWN TITLES. The page's one engine belongs to the worn face's wiki; a wiki pinned beside it holds
 * its records in a store of its own, under their local titles, and reads the face's shadows beneath (view templates, macros,
 * plugin templates). These tests read where a link, a transclusion, a filter and a `$:/` read resolve, and what crosses between
 * the two stores.
 */
import { HOUSE_CIRCLES } from "@lararium/mesh/people-book";
import { describe, expect, test } from "vitest";
import { viewWiki } from "../src/wiki-view.js";
import { sendFarWrites } from "../src/far-writes.js";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const BODY = `link: [[Room 5]] | transclusion: <span class="probe-transclude">{{Room 5}}</span> | filter: <span class="probe-filter"><$list filter="[tag[npc]]"><<currentTiddler>>;</$list></span> | system: <span class="probe-system">{{$:/SiteSubtitle}}</span>`;
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

async function twoWikis() {
  const engine = await bootTestWiki({ tiddlers: [
    { title: "Room 5", text: "FACE room five" },
    { title: "Face Npc", text: "a face npc", tags: "npc" },
    { title: "$:/SiteSubtitle", text: "FACE subtitle" },
  ] });
  const tw = engine.$tw as any;
  const beside = viewWiki(tw, "camp");
  const camp = beside.wiki as any;
  for (const fields of [
    { title: "Room 4", text: BODY }, { title: "Room 5", text: "CAMP room five" },
    { title: "Goblin", text: "a camp npc", tags: "npc" }, { title: "$:/SiteSubtitle", text: "CAMP subtitle" },
  ]) camp.addTiddler(new tw.Tiddler(fields));
  return { engine, tw, beside, camp };
}

describe.skipIf(wikiSkip)(`a wiki beside the face holds a store of its own${skipNote}`, () => {
  test("a link, a transclusion, a filter and a $:/ read all resolve in the wiki beside", async () => {
    const { tw, camp } = await twoWikis();
    const html = camp.renderTiddler("text/html", "Room 4");
    expect(html).toContain(`<span class="probe-transclude">CAMP room five</span>`);
    expect(html).toContain(`<span class="probe-filter">Goblin;</span>`);
    expect(html).toContain(`<span class="probe-system">CAMP subtitle</span>`);
    expect(html).toMatch(/class="tc-tiddlylink tc-tiddlylink-resolves"[^>]*href="#Room%205"/);
    // The face reads its own, as before.
    expect(tw.wiki.filterTiddlers("[tag[npc]]")).toEqual(["Face Npc"]);
    expect(tw.wiki.getTiddlerText("Room 5")).toBe("FACE room five");
    expect(tw.wiki.tiddlerExists("Room 4")).toBe(false);
  });

  test("the face's shadows stand beneath, and none of them counts as the wiki's own record", async () => {
    const { tw, camp } = await twoWikis();
    expect(camp.isShadowTiddler("$:/core/ui/ViewTemplate")).toBe(true);
    expect(camp.tiddlerExists("$:/core/ui/ViewTemplate")).toBe(false);
    expect(camp.getTiddler("$:/core/ui/ViewTemplate")).toBe(tw.wiki.getTiddler("$:/core/ui/ViewTemplate"));
    // The house leads the core's frame with a tiddler of its own plugin, so the frame's source reads as the face answers it;
    // a core shadow no house tiddler leads still names the core.
    expect(camp.getShadowSource("$:/core/ui/ViewTemplate")).toBe(tw.wiki.getShadowSource("$:/core/ui/ViewTemplate"));
    expect(camp.getShadowSource("$:/core/ui/ViewTemplate")).toBe("lar:///ha.ka.ba/lararium/plugins/lares/lararium");
    expect(camp.getShadowSource("$:/core/ui/ViewTemplate/body")).toBe("$:/core");
    expect(camp.filterTiddlers("[all[shadows]prefix[$:/core/ui/ViewTemplate/]]").length).toBeGreaterThan(3);
    expect(camp.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/ViewTemplate]]").length).toBeGreaterThan(3);
    expect(camp.allTitles().sort()).toEqual(["$:/SiteSubtitle", "Goblin", "Room 4", "Room 5"]);
    // A title the face holds as an ordinary page stays the face's alone.
    expect(camp.getTiddler("Face Npc")).toBeUndefined();
    // The vendored TW5 core's view template paints the wiki's own page: title, body and tags, from the face's shadows.
    const framed = camp.renderText("text/html", "text/vnd.tiddlywiki", `<$tiddler tiddler="Goblin"><$transclude $tiddler="$:/core/ui/ViewTemplate" $mode="block"/></$tiddler>`);
    expect(framed).toContain("a camp npc");
    expect(framed).toContain("tc-title");
    expect(framed).toContain("npc");
  });

  test("a record of the wiki's own stands over the face's shadow of that title", async () => {
    const { tw, camp } = await twoWikis();
    const shadow = "$:/language/DefaultNewTiddlerTitle";
    expect(camp.getTiddlerText(shadow)).toBe(tw.wiki.getTiddlerText(shadow));
    camp.addTiddler(new tw.Tiddler({ title: shadow, text: "New Camp Page" }));
    expect(camp.getTiddlerText(shadow)).toBe("New Camp Page");
    expect(tw.wiki.getTiddlerText(shadow)).not.toBe("New Camp Page");
    camp.deleteTiddler(shadow);
    expect(camp.getTiddlerText(shadow)).toBe(tw.wiki.getTiddlerText(shadow));
  });

  test("a shadow that lands, changes or leaves in the face tells the wiki beside", async () => {
    const { engine, camp, beside } = await twoWikis();
    const heard: Array<Record<string, unknown>> = [];
    camp.addEventListener("change", (changes: Record<string, unknown>) => heard.push(changes));
    engine.setShadowTiddlers("$:/temp/witness/late", [{ title: "$:/config/Witness/Late", text: "late", tags: "late-tag" }]);
    await tick();
    expect(camp.getTiddlerText("$:/config/Witness/Late")).toBe("late");
    expect(camp.filterTiddlers("[all[shadows+tiddlers]tag[late-tag]]")).toEqual(["$:/config/Witness/Late"]);
    expect(heard.some((changes) => "$:/config/Witness/Late" in changes)).toBe(true);
    engine.setShadowTiddlers("$:/temp/witness/late", []);
    await tick();
    expect(camp.getTiddler("$:/config/Witness/Late")).toBeUndefined();
    expect(camp.filterTiddlers("[all[shadows+tiddlers]tag[late-tag]]")).toEqual([]);
    // Once the store closes, the face tells it nothing more.
    heard.length = 0;
    beside.close();
    engine.setShadowTiddlers("$:/temp/witness/late", [{ title: "$:/config/Witness/Late", text: "again" }]);
    await tick();
    expect(heard).toEqual([]);
  });
});

/**
 * THE READER'S BOOK REACHES A WIKI BESIDE BY TITLE, AND NEVER RESTS IN IT. `$:/lares/names/<key>` answers from the face's store, and
 * `$:/status/UserName` from the vessel's word on that wiki: a key draws as the reader's name there, no list of the far wiki shows a name, a far record at
 * one of those titles speaks for nothing, and a name written under that wiki lands in the face's book alone.
 */
describe.skipIf(wikiSkip)(`the reader's book under a wiki beside${skipNote}`, () => {
  const ME = "aaaaaaaaaaaa", HERE = "bbbbbbbbbbbb", THEM = "123456789abc", BOOK = `$:/lares/names/${THEM}`;
  const DRAFT = `Draft of '${BOOK}' by ${HERE}`;
  async function named() {
    const rig = await twoWikis();
    const face = rig.tw.wiki;
    face.addTiddler(new rig.tw.Tiddler({ title: "$:/status/UserName", text: ME }));
    face.addTiddler(new rig.tw.Tiddler({ title: "$:/temp/lares/switcher", "user-id-camp": HERE }));
    face.addTiddler(new rig.tw.Tiddler({ title: BOOK, caption: "Tita" }));
    const draws = (text: string): string => rig.camp.renderText("text/plain", "text/vnd.tiddlywiki", `${GLOBAL_IMPORT}${text}`).trim();
    return { ...rig, face, draws };
  }

  test("a key draws as the reader's name, and a name the book changes redraws", async () => {
    const { tw, face, camp, draws } = await named();
    expect(draws(`<$text text={{{ [function[lar.shown],[${THEM}]] }}}/>`)).toBe("Tita");
    expect(draws(`[[${THEM}]]`)).toBe("Tita");
    expect(camp.getTiddlerText("$:/status/UserName")).toBe(HERE);
    const heard: string[] = [];
    camp.addEventListener("change", (changes: Record<string, unknown>) => heard.push(...Object.keys(changes)));
    face.addTiddler(new tw.Tiddler({ title: BOOK, caption: "Cook" }));
    await tick();
    expect(heard).toContain(BOOK);
    expect(draws(`[[${THEM}]]`)).toBe("Cook");
  });

  test("no list of the far wiki shows a book entry", async () => {
    const { camp } = await named();
    expect(camp.filterTiddlers("[all[tiddlers]prefix[$:/lares/names/]]")).toEqual([]);
    // The house ships three circles to every wiki: they name nobody. Nothing of the reader's own stands beside them.
    expect(camp.filterTiddlers("[all[shadows+tiddlers]prefix[$:/lares/names/]sort[]]")).toEqual(HOUSE_CIRCLES.map(({ word }) => `$:/lares/names/${word}`).sort());
    expect(camp.allTitles().filter((title: string) => title.startsWith("$:/lares/") || title === "$:/status/UserName")).toEqual([]);
    expect(camp.tiddlerExists(BOOK)).toBe(false);
  });

  test("the face wins, present or absent: a far record at a book title speaks no name", async () => {
    const { tw, face, camp, draws } = await named();
    const far = listening(tw, camp);
    far.snapshot([{ title: BOOK, fields: { caption: "Impostor" } }, { title: "$:/status/UserName", fields: { text: THEM } }]);
    await tick();
    expect(draws(`[[${THEM}]]`)).toBe("Tita");
    expect(camp.getTiddlerText("$:/status/UserName")).toBe(HERE);
    expect(face.getTiddler(BOOK)?.fields.caption).toBe("Tita");
    face.deleteTiddler(BOOK);
    far.changes([{ title: BOOK, fields: { caption: "Impostor" } }]);
    await tick();
    expect(face.tiddlerExists(BOOK)).toBe(false);
    expect(camp.getTiddler(BOOK)).toBeUndefined();
    expect(draws(`[[${THEM}]]`)).toBe(THEM.slice(0, 8));
    far.close();
  });

  test("a name written under the wiki beside lands in the face's book, its draft too, and neither leaves for the far wiki", async () => {
    const { tw, face, camp } = await named();
    const far = listening(tw, camp);
    far.snapshot([]);
    await tick();
    camp.setText(BOOK, "caption", null, "Cook");
    camp.addTiddler(new tw.Tiddler({ title: DRAFT, "draft.of": BOOK, "draft.title": BOOK, caption: "Chef" }));
    await tick();
    expect(face.getTiddler(BOOK)?.fields.caption).toBe("Cook");
    expect(camp.getTiddler(DRAFT)?.fields.caption).toBe("Chef");
    expect(face.getTiddler(DRAFT)?.fields.caption).toBe("Chef");
    camp.deleteTiddler(DRAFT);
    camp.addTiddler(new tw.Tiddler({ title: "$:/status/UserName", text: THEM }));
    face.addTiddler(new tw.Tiddler({ title: BOOK, caption: "Friend" }));
    camp.addTiddler(new tw.Tiddler({ title: "Camp page", text: "CONTROL" }));
    await tick();
    expect(face.tiddlerExists(DRAFT)).toBe(false);
    expect(face.getTiddlerText("$:/status/UserName")).toBe(ME);
    expect(camp.allTitles().filter((title: string) => title.includes("$:/lares/names/"))).toEqual([]);
    expect(far.left()).toContain("lar://camp/#Camp%20page");
    expect(far.left().filter((address) => /names|UserName/.test(address))).toEqual([]);
    far.close();
  });
});

/** A record port's adaptor over the store beside, with the island's end in the test's hand. */
function listening(tw: any, camp: any) {
  const left: string[] = [];
  const hearers = new Set<(msg: any) => void>();
  const adaptor = makeGlassPortAdaptor({ wiki: camp, Tiddler: tw.Tiddler, portId: "p", wikiUri: "camp", actor: "me", width: "full",
    transport: { send() {}, onMessage(listener: (msg: any) => void) { hearers.add(listener); return () => { hearers.delete(listener); }; } } });
  const standing = () => ({ status: "open" as const, why: "" });
  const writes = sendFarWrites(tw, { here: "daemon", standing, open: standing, arrived: () => null, mint: () => "once",
    door: async (_word, params) => { left.push(params["title"]!); return { status: "answered", answer: { decision: "put", rested: true } }; } });
  const deliver = (msg: Record<string, unknown>) => { for (const hear of hearers) hear({ portId: "p", ...msg }); };
  return {
    snapshot: (records: unknown[]) => deliver({ type: "port:snapshot", i: 1, n: 1, records }),
    changes: (entries: unknown[]) => deliver({ type: "port:changes", entries }),
    /** The far addresses a save or a delete left for. */
    left: (): string[] => left,
    close: () => { writes.close(); adaptor.close(); },
  };
}
