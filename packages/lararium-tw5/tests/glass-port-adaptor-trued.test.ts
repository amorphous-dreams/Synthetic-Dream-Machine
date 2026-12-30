/**
 * THE PORT ADAPTOR, TRUED AGAINST SHADOWS AND SHARED STORES. Each law reads over a real TiddlyWiki store and a transport that only
 * records what the adaptor sends:
 *   a. a road the house shut stays shut until a person asks again or edits: a change of shadows alone counts as no edit;
 *   b. no landing reads as typing, and an entry speaks for its whole tiddler;
 *   c. two adaptors on one store each land, sweep and ask for only the titles they own, through their own title map.
 */
import { describe, expect, it } from "vitest";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import type { GlassPortOptions } from "../src/glass-port-adaptor.js";
import { ROAD_ALERT, refusedDeleteAlertTitle, refusedWordsAlertTitle, standRefusedWords } from "../src/refused-words.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

type Store = Awaited<ReturnType<typeof bootTestWiki>>;
/** TiddlyWiki dispatches a change on its own next tick; a few turns of the timer queue let it and the adaptor's follow-up run. */
const turn = async (): Promise<void> => { for (let i = 0; i < 3; i++) await new Promise(resolve => setTimeout(resolve, 0)); };

function port(store: Store, portId: string, extra: Partial<GlassPortOptions> = {}) {
  const sent: Array<Record<string, any>> = [];
  const listeners = new Set<(msg: any) => void>();
  const adaptor = makeGlassPortAdaptor({ wiki: store.wiki as never, Tiddler: store.$tw.Tiddler as never, portId, wikiUri: portId, actor: portId, width: "full",
    ...extra,
    transport: { send(msg) { sent.push(msg); }, onMessage(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; } } });
  return { adaptor,
    opens: (): number => sent.filter(msg => msg["type"] === "port:open").length,
    asks: (): string[] => sent.filter(msg => msg["type"] === "port:ask").map(msg => String(msg["subject"])),
    hear(msg: Record<string, unknown>) { for (const listener of listeners) listener({ portId, ...msg }); },
    snapshot(records: Array<{ title: string; fields: Record<string, string>; bag?: string }>) {
      for (const listener of listeners) listener({ type: "port:snapshot", portId, i: 1, n: 1, records });
    } };
}
const add = (store: Store, fields: Record<string, unknown>): void => { store.wiki.addTiddler(new store.$tw.Tiddler(fields)); };
const plugin = (title: string, shadows: Record<string, string>) => ({ title, type: "application/json", "plugin-type": "plugin",
  text: JSON.stringify({ tiddlers: Object.fromEntries(Object.entries(shadows).map(([shadow, text]) => [shadow, { title: shadow, text }])) }) });

describe.skipIf(!!wikiSkip)(`the port adaptor, trued${skipNote}`, () => {
  /** A page whose own copy of "Page" landed, with the hand that speaks the house's refusals. */
  const paged = async (fields: Record<string, string> = { text: "base" }) => {
    const store = await bootTestWiki(), page = port(store, "p"), words = standRefusedWords(store.$tw as never);
    page.adaptor.onRefused(words.keep);
    page.snapshot([{ title: "Page", fields, bag: "working" }]);
    await turn();
    return { store, page };
  };
  const reset = { type: "port:reset", reason: "island-restarted" }, refused = { type: "port:reset", reason: "too-many-ports" };

  it("adaptor-sends-no-shadow-title: on a shut road a plugin's shadows that land live open nothing; CONTROL a hand's edit of a title a shadow also holds opens it", async () => {
    const { store, page } = await paged(), LIVE = "$:/config/Witness/LiveA";
    page.hear(reset); page.hear(refused);
    expect(page.opens()).toBe(2);
    // A plugin that a port message lands reads as no hand's edit, and neither do the titles it packs.
    store.wiki.enqueueTiddlerEvent(LIVE, false, true);
    await turn();
    expect(page.opens()).toBe(2);
    add(store, plugin("$:/plugins/witness/live", { [LIVE]: "a" }));
    await turn();
    // PRECONDITION: the engine unpacked the plugin live, so its shadow change events fired. The plugin's own record asked the road to open.
    expect([store.wiki.getTiddlerText(LIVE), store.wiki.tiddlerExists(LIVE), page.opens()]).toEqual(["a", false, 3]);
    page.hear(refused);
    add(store, { title: LIVE, text: "the wiki's own" });
    await turn();
    expect(page.opens()).toBe(4);
  });

  it("a road the house shut says so in one alert, whose button asks again; the alert goes as the wiki opens", async () => {
    const { store, page } = await paged(), alert = () => store.wiki.getTiddler(ROAD_ALERT)?.fields as Record<string, unknown> | undefined;
    page.hear(reset); page.hear(refused);
    expect(alert()).toMatchObject({ reason: "too-many-ports", wiki: "p" });
    add(store, { ...alert(), again: "yes" });
    await turn();
    expect([page.opens(), alert() !== undefined]).toEqual([3, true]);
    page.snapshot([]);
    await turn();
    expect(alert()).toBeUndefined();
  });

  it("a refusal stands beside the words in one alert that says why, and goes with the tiddler or once the house keeps a later save; a title gone already raises none", async () => {
    const store = await bootTestWiki(), words = standRefusedWords(store.$tw as never);
    const reasons = () => store.wiki.filterTiddlers("[tag[$:/tags/Alert]get[reason]]");
    add(store, { title: "Page", text: "typed" });
    words.keep({ title: "Page", reason: "edits-not-granted" }); words.keep({ title: "Page", reason: "receipt-refused" });
    words.keep({ title: "Gone", reason: "edits-not-granted" });
    expect([reasons(), store.wiki.getTiddlerText("Page")]).toEqual([["receipt-refused"], "typed"]);
    expect(store.wiki.getTiddler(refusedWordsAlertTitle("Page"))?.fields).toMatchObject({ "refused-title": "Page", why: "the house could not store it" });
    words.keep({ title: "Page", reason: "", kept: true });
    expect(reasons()).toEqual([]);
    words.keep({ title: "Page", reason: "edits-not-granted", left: "reveal" });
    expect(store.wiki.tiddlerExists(refusedDeleteAlertTitle("Page"))).toBe(true);
    store.wiki.deleteTiddler("Page");
    await turn();
    expect(reasons()).toEqual([]);
    words.stop();
  });

  it("adaptor-reads-no-landing-as-typing: a reset between a peer's landing and TiddlyWiki's word of it holds no words nobody typed", async () => {
    const { store, page } = await paged();
    page.hear({ type: "port:changes", entries: [{ title: "Page", fields: { text: "a peer's words" }, bag: "working" }] });
    page.hear(reset);
    page.snapshot([{ title: "Page", fields: { text: "the peer's next words" }, bag: "working" }]);
    expect(store.wiki.getTiddlerText("Page"), "shown at once, set by for nobody").toBe("the peer's next words");
    await turn();
    expect([store.wiki.getTiddlerText("Page"), store.wiki.filterTiddlers("[tag[$:/tags/Alert]]"), page.asks()]).toEqual(["the peer's next words", [], []]);
  });

  it("adaptor-a-field-a-peer-took-off-leaves: an entry speaks for its whole tiddler", async () => {
    const { store, page } = await paged({ text: "base", tags: "old", caption: "old" });
    page.hear({ type: "port:changes", entries: [{ title: "Page", fields: { text: "base" }, bag: "working" }] });
    await turn();
    expect(Object.keys(store.wiki.getTiddler("Page")!.fields).filter(key => key !== "bag").sort()).toEqual(["text", "title"]);
  });

  const CAMP = "lar://camp/#";
  const camp = { owns: (title: string) => title.startsWith(CAMP),
    titles: { toStore: (wire: string) => `${CAMP}${encodeURIComponent(wire)}`, toWire: (stored: string) => decodeURIComponent(stored.slice(CAMP.length)) } };
  const face = { owns: (title: string) => !title.startsWith(CAMP) };

  it("adaptors-share-a-store: each port lands, sweeps and asks for only its own titles, through its own title map", async () => {
    const store = await bootTestWiki(), held = new Set<string>(), waits = { held: (title: string) => held.has(title) };
    const a = port(store, "face", { ...face, ...waits });
    const b = port(store, "camp", { ...camp, ...waits });
    // The camp port hands its page by the camp's own title; the store holds it by full address.
    b.snapshot([{ title: "Room 4", fields: { text: "a camp room" } }, { title: "Room 5", fields: { tags: "camp" } }]);
    a.snapshot([{ title: "Face Page", fields: { text: "a face page" } }, { title: "Face Other", fields: { text: "another" } }]);
    await turn();
    expect(store.wiki.getTiddlerText(`${CAMP}Room%204`)).toBe("a camp room");
    expect(store.wiki.tiddlerExists("Room 4")).toBe(false);
    expect(store.wiki.getTiddlerText("Face Page")).toBe("a face page");
    // An arrival over the camp's page while its words wait: once they rest, the camp's port asks, by the camp's own title.
    held.add(`${CAMP}Room%204`);
    b.hear({ type: "port:changes", entries: [{ title: "Room 4", fields: { text: "another hand's" } }] });
    held.clear(); a.adaptor.settle(); b.adaptor.settle();
    expect([a.asks(), b.asks(), store.wiki.getTiddlerText(`${CAMP}Room%204`)]).toEqual([[], ["Room 4"], "a camp room"]);
    // The face's next whole snapshot sweeps a face title it no longer holds and leaves the camp's standing.
    a.snapshot([{ title: "Face Page", fields: { text: "a face page" } }]);
    await turn();
    expect(store.wiki.tiddlerExists("Face Other")).toBe(false);
    expect(store.wiki.tiddlerExists(`${CAMP}Room%205`)).toBe(true);
    expect(store.wiki.tiddlerExists(`${CAMP}Room%204`)).toBe(true);
    // The camp's next whole snapshot drops a page the camp no longer holds, by its store title, and leaves the face's.
    b.snapshot([{ title: "Room 4", fields: { text: "a camp room" } }]);
    await turn();
    expect(store.wiki.tiddlerExists(`${CAMP}Room%205`)).toBe(false);
    expect(store.wiki.tiddlerExists("Face Page")).toBe(true);
  });

  it("adaptors-share-a-store CONTROL: a port with no predicate and no map lands every title as its island names it, over another wiki's page of that name", async () => {
    const store = await bootTestWiki(), a = port(store, "face"), b = port(store, "camp");
    a.snapshot([{ title: "Room 4", fields: { text: "the face's" } }]);
    b.snapshot([{ title: "Room 4", fields: { text: "the camp's" } }]);
    await turn();
    expect(store.wiki.getTiddlerText("Room 4")).toBe("the camp's");
  });
});
