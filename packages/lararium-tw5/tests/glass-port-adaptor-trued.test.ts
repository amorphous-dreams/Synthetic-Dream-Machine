/**
 * THE PORT ADAPTOR, TRUED AGAINST SHADOWS AND SHARED STORES. Three laws, each over a real TiddlyWiki store and a transport that
 * only records what the adaptor sends:
 *   a. a shadow never speaks for the wiki: a deleted override crosses as a tombstone;
 *   b. a change of shadows alone crosses no port: a plugin landing live sends its own record and none of the titles it packs;
 *   c. two adaptors on one store each send, land and sweep only the titles they own, through their own title map.
 */
import { describe, expect, it } from "vitest";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import type { GlassPortOptions } from "../src/glass-port-adaptor.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

type Wire = { title: string; fields: Record<string, string>; tombstone?: boolean; mode?: string; from?: string };
type Store = Awaited<ReturnType<typeof bootTestWiki>>;
/** TiddlyWiki dispatches a change on its own next tick; a few turns of the timer queue let it and the adaptor's follow-up run. */
const turn = async (): Promise<void> => { for (let i = 0; i < 3; i++) await new Promise(resolve => setTimeout(resolve, 0)); };

function port(store: Store, portId: string, extra: Partial<GlassPortOptions> = {}) {
  const sent: Array<Record<string, any>> = [];
  const listeners = new Set<(msg: any) => void>();
  let next = 0;
  const adaptor = makeGlassPortAdaptor({ wiki: store.wiki as never, Tiddler: store.$tw.Tiddler as never, portId, wikiUri: portId, actor: portId, width: "full",
    mintTx: () => `${portId}-${++next}`, ...extra,
    transport: { send(msg) { sent.push(msg); }, onMessage(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; } } });
  return { adaptor, sent,
    writes: (): Wire[] => sent.filter(msg => msg["type"] === "port:write").flatMap(msg => msg["records"] as Wire[]),
    asks: (): string[] => sent.filter(msg => msg["type"] === "port:ask").map(msg => String(msg["subject"])),
    hear(msg: Record<string, unknown>) { for (const listener of listeners) listener({ portId, ...msg }); },
    snapshot(records: Array<{ title: string; fields: Record<string, string>; omitted?: string[]; bag?: string }>) {
      for (const listener of listeners) listener({ type: "port:snapshot", portId, snapshotId: `s-${++next}`, i: 1, n: 1, records: records.map((record, seq) => ({ ...record, seq: seq + 1 })) });
    } };
}
const add = (store: Store, fields: Record<string, unknown>): void => { store.wiki.addTiddler(new store.$tw.Tiddler(fields)); };
const plugin = (title: string, shadows: Record<string, string>) => ({ title, type: "application/json", "plugin-type": "plugin",
  text: JSON.stringify({ tiddlers: Object.fromEntries(Object.entries(shadows).map(([shadow, text]) => [shadow, { title: shadow, text }])) }) });

describe.skipIf(!!wikiSkip)(`the port adaptor, trued${skipNote}`, () => {
  it("adaptor-tombstones-a-deleted-override: a deleted tiddler with a shadow beneath crosses as a tombstone, never as the shadow's words", async () => {
    const store = await bootTestWiki();
    const SHADOWED = "$:/config/Witness/Shadowed";
    add(store, plugin("$:/plugins/witness/base", { [SHADOWED]: "the plugin's word" }));
    await turn();
    // The wiki's own override stands landed (a snapshot handed it), so no write waits ahead of the delete.
    const page = port(store, "p");
    page.snapshot([{ title: SHADOWED, fields: { text: "the wiki's own word" } }]);
    await turn();
    expect(store.wiki.getTiddlerText(SHADOWED)).toBe("the wiki's own word");
    expect(page.writes()).toEqual([]);
    store.wiki.deleteTiddler(SHADOWED);
    await turn();
    // PRECONDITION: the shadow shows through, so `getTiddler` still answers the title.
    expect(store.wiki.getTiddlerText(SHADOWED)).toBe("the plugin's word");
    const crossed = page.writes().filter(record => record.title === SHADOWED);
    expect(crossed.length).toBe(1);
    expect(crossed[0]!.tombstone).toBe(true);
    expect(crossed[0]!.mode, "TiddlyWiki's own delete reveals").toBe("reveal");
    expect(crossed[0]!.fields["text"]).toBeUndefined();
  });

  it("adaptor-raises-a-kapae-by-name: the hide-here act sends one leave whose mode reads kapae, and answers once the island does", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Any Title", fields: { text: "words" } }]);
    await turn();
    const raised = page.adaptor.raiseKapae("Any Title");
    await turn();
    expect(store.wiki.tiddlerExists("Any Title")).toBe(false);
    expect(page.writes()).toEqual([{ title: "Any Title", fields: {}, tombstone: true, mode: "kapae" }]);
    page.hear({ type: "port:written", txId: page.adaptor.pendingWrites()[0]!.txId, status: "applied", applied: ["(default)"], failed: [] });
    expect(await raised).toMatchObject({ status: "answered" });
    // A title this page keeps to itself holds no record on the island, so nothing leaves.
    expect(await page.adaptor.raiseKapae("$:/state/mine")).toEqual({ status: "refused", reason: "local-title" });
    expect(page.writes()).toHaveLength(1);
  });

  it("adaptor-kapae-waits-behind-a-write: a hide asked while an edit stands in flight leaves after it, still a kapae; a refused hide gives the words back", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Page", fields: { text: "base" } }]);
    await turn();
    add(store, { title: "Page", text: "edited" });
    await turn();
    const raised = page.adaptor.raiseKapae("Page");
    await turn();
    expect(page.writes().map(record => record.mode ?? "put")).toEqual(["put"]);
    page.hear({ type: "port:written", txId: page.adaptor.pendingWrites()[0]!.txId, status: "applied", applied: ["(default)"], failed: [] });
    await turn();
    expect(page.writes().map(record => record.mode ?? "put")).toEqual(["put", "kapae"]);
    page.hear({ type: "port:written", txId: page.adaptor.pendingWrites()[0]!.txId, status: "refused", applied: [], failed: [], reason: "edits-not-granted" });
    expect(await raised).toEqual({ status: "refused", reason: "edits-not-granted" });
    await turn();
    expect(store.wiki.getTiddlerText("Page")).toBe("edited");
    expect(page.adaptor.quiescent()).toBe(true);
  });

  it("adaptor-reset-keeps-the-mode: a kapae unanswered when the island restarts goes again as a kapae", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Page", fields: { text: "base" } }]);
    await turn();
    void page.adaptor.raiseKapae("Page");
    await turn();
    page.hear({ type: "port:reset", reason: "island-restarted", floorSeq: 0, headSeq: 0 });
    page.snapshot([{ title: "Page", fields: { text: "base" } }]);
    await turn();
    expect(page.writes().map(record => record.mode)).toEqual(["kapae", "kapae"]);
  });

  it("adaptor-reveal-goes-once: a reveal whose lower copy the next snapshot shows landed already, so no second reveal takes the layer beneath", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Page", fields: { text: "mine" }, bag: "working" }]);
    await turn();
    store.wiki.deleteTiddler("Page");
    await turn();
    page.hear({ type: "port:reset", reason: "island-restarted", floorSeq: 0, headSeq: 0 });
    // The same words in both layers: the layer tells the two copies apart, the words never could.
    page.snapshot([{ title: "Page", fields: { text: "mine" }, bag: "beneath" }]);
    await turn();
    expect(page.writes().map(record => record.mode)).toEqual(["reveal"]);
    expect(store.wiki.getTiddlerText("Page")).toBe("mine");
  });

  const reset = { type: "port:reset", reason: "island-restarted", floorSeq: 0, headSeq: 0 };

  it("adaptor-delete-behind-a-save-survives-a-reset: the save landed before the island restarted, and the delete that waited behind it goes once", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Page", fields: { text: "base" }, bag: "working" }]);
    await turn();
    add(store, { title: "Page", text: "edited" });
    await turn();
    store.wiki.deleteTiddler("Page");
    await turn();
    expect(page.adaptor.deferredTitles()).toEqual(["Page"]);
    page.hear(reset);
    page.snapshot([{ title: "Page", fields: { text: "edited" }, bag: "working" }]);
    await turn();
    expect(store.wiki.tiddlerExists("Page")).toBe(false);
    expect(page.writes().map(record => record.mode ?? "put")).toEqual(["put", "reveal"]);
    page.hear({ type: "port:written", txId: page.adaptor.pendingWrites()[0]!.txId, status: "applied", applied: ["(default)"], failed: [] });
    await turn();
    expect(page.writes()).toHaveLength(2);
    expect(page.adaptor.quiescent()).toBe(true);
  });

  it.each([
    ["a peer's edit", { text: "a peer's words" }],
    ["a field the island wrote itself", { text: "mine", modified: "20261224000000000" }],
  ])("adaptor-delete-survives-a-reset beside %s: the copy still rests in the layer the person deleted from, so the delete goes again", async (_why, fields) => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Page", fields: { text: "mine" }, bag: "working" }]);
    await turn();
    store.wiki.deleteTiddler("Page");
    await turn();
    page.hear(reset);
    page.snapshot([{ title: "Page", fields, bag: "working" }]);
    await turn();
    expect(page.writes().map(record => [record.mode, record.from])).toEqual([["reveal", "working"], ["reveal", "working"]]);
    expect(store.wiki.tiddlerExists("Page")).toBe(false);
  });

  it("adaptor-reveal-names-the-layer-its-own-save-landed-in, read off the save's echo", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Page", fields: { text: "canon" }, bag: "canon" }]);
    await turn();
    add(store, { title: "Page", text: "mine" });
    await turn();
    const { txId } = page.adaptor.pendingWrites()[0]!;
    page.hear({ type: "port:changes", cursor: "c", entries: [{ title: "Page", seq: 2, fields: { text: "mine" }, omitted: [], bag: "working", causedBy: [txId] }] });
    page.hear({ type: "port:written", txId, status: "applied", applied: ["(default)"], failed: [] });
    store.wiki.deleteTiddler("Page");
    await turn();
    expect(page.writes().at(-1)).toMatchObject({ mode: "reveal", from: "working" });
  });

  it("adaptor-sends-no-shadow-title: a plugin that lands live crosses as its own record and never as the titles it packs", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    add(store, plugin("$:/plugins/witness/live", { "$:/config/Witness/LiveA": "a", "$:/witness/live-b": "b" }));
    await turn();
    // PRECONDITION: the engine unpacked the plugin live, so its shadow change events fired.
    expect(store.wiki.getTiddlerText("$:/config/Witness/LiveA")).toBe("a");
    expect(store.wiki.tiddlerExists("$:/config/Witness/LiveA")).toBe(false);
    const titles = page.writes().map(record => record.title);
    expect(titles).toContain("$:/plugins/witness/live");
    expect(titles.filter(title => title === "$:/config/Witness/LiveA" || title === "$:/witness/live-b")).toEqual([]);
  });

  it("adaptor-sends-no-shadow-title CONTROL: a real edit of a title a shadow also holds still crosses", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    add(store, plugin("$:/plugins/witness/live", { "$:/config/Witness/LiveA": "a" }));
    await turn();
    add(store, { title: "$:/config/Witness/LiveA", text: "the wiki's own" });
    await turn();
    expect(page.writes().filter(record => record.title === "$:/config/Witness/LiveA").map(record => record.fields["text"]).at(-1)).toBe("the wiki's own");
  });

  const CAMP = "lar://camp/#";
  const camp = { owns: (title: string) => title.startsWith(CAMP),
    titles: { toStore: (wire: string) => `${CAMP}${encodeURIComponent(wire)}`, toWire: (stored: string) => decodeURIComponent(stored.slice(CAMP.length)) } };
  const face = { owns: (title: string) => !title.startsWith(CAMP) };

  it("adaptors-share-a-store: each port sends, lands and sweeps only its own titles, through its own title map", async () => {
    const store = await bootTestWiki();
    const a = port(store, "face", face);
    const b = port(store, "camp", camp);
    // The camp port hands its page by the camp's own title; the store holds it by full address.
    b.snapshot([{ title: "Room 4", fields: { text: "a camp room" } }, { title: "Room 5", fields: { tags: "camp" }, omitted: ["text"] }]);
    a.snapshot([{ title: "Face Page", fields: { text: "a face page" } }, { title: "Face Other", fields: { text: "another" } }]);
    await turn();
    expect(store.wiki.getTiddlerText(`${CAMP}Room%204`)).toBe("a camp room");
    expect(store.wiki.tiddlerExists("Room 4")).toBe(false);
    expect(store.wiki.getTiddlerText("Face Page")).toBe("a face page");
    expect([a.writes(), b.writes()]).toEqual([[], []]);
    // An edit of the camp's page leaves on the camp's port under the camp's own title.
    add(store, { title: `${CAMP}Room%204`, text: "a camp room, edited on the face's page" });
    await turn();
    expect(b.writes().map(record => [record.title, record.fields["text"]])).toEqual([["Room 4", "a camp room, edited on the face's page"]]);
    expect(a.writes()).toEqual([]);
    // An edit of the face's page leaves on the face's port alone.
    add(store, { title: "Face Page", text: "a face page, edited" });
    await turn();
    expect(a.writes().map(record => record.title)).toEqual(["Face Page"]);
    expect(b.writes().length).toBe(1);
    // A body ask names the camp's own title.
    void b.adaptor.openBody(`${CAMP}Room%205`);
    await turn();
    expect(b.asks()).toEqual(["Room 5"]);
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

  it("adaptors-share-a-store CONTROL: with no ownership each port writes the other's records (the hazard stands real)", async () => {
    const store = await bootTestWiki();
    const a = port(store, "face");
    const b = port(store, "camp");
    b.snapshot([{ title: "Camp Page", fields: { text: "a camp page" } }]);
    await turn();
    expect(a.writes().map(record => record.title)).toEqual(["Camp Page"]);
  });

  it("adaptor-owns-all-by-default: a single port with no predicate and no map sends every title as the store names it", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    add(store, { title: `${CAMP}Room%204`, text: "any title" });
    add(store, { title: "Plain", text: "plain" });
    await turn();
    expect(page.writes().map(record => record.title).sort()).toEqual(["Plain", `${CAMP}Room%204`].sort());
  });
});
