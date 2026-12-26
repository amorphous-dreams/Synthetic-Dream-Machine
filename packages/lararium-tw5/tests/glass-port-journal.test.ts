/**
 * THE PORT ADAPTOR'S JOURNAL (`GlassJournal`): a write rests outside the page in the turn the store takes it, leaves at the
 * island's answer, and a later page on the same wiki sends what an earlier one left.
 */
import { afterEach, describe, expect, it } from "vitest";
import { makeGlassPortAdaptor, type GlassJournal } from "../src/glass-port-adaptor.js";
import type { PortWriteRecord } from "@lararium/mesh/record-port";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { pump, realPort } from "./record-port-real-rig.js";

type Rig = Awaited<ReturnType<typeof realPort>>;
const opened: Rig[] = [];
afterEach(async () => { for (const rig of opened.splice(0)) await rig.close(); });

/** A journal over one map, as a browser's storage outlives each page. */
const journalOver = (kept: Map<string, PortWriteRecord>): GlassJournal => ({
  read: () => [...kept.values()],
  keep: (record) => { kept.set(record.title, record); },
  drop: (title) => { kept.delete(title); },
});

/** One page over an island: a fresh store and a fresh adaptor, on `rig` where an earlier page stood there. */
async function page(kept: Map<string, PortWriteRecord>, portId: string, rig?: Rig) {
  const island = rig ?? await realPort({}, await bootTestWiki());
  if (!rig) opened.push(island);
  const wiki = await bootTestWiki();
  const sent: Array<{ type: string; [key: string]: unknown }> = [];
  const listeners = new Set<(msg: any) => void>();
  let delivered = island.messages.length, dead = false;
  const adaptor = makeGlassPortAdaptor({ wiki: wiki.wiki, Tiddler: wiki.$tw.Tiddler, portId, wikiUri: "wiki", actor: portId, width: "full", journal: journalOver(kept),
    transport: { send(msg: { type: string; [key: string]: unknown }) { if (dead) return; sent.push(msg); void island.send(msg as never); }, onMessage(listener: (msg: any) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; } } });
  const settle = async () => { for (let i = 0; i < 6; i++) { await pump(); const batch = island.messages.slice(delivered); delivered = island.messages.length; if (!dead) for (const msg of batch) for (const listener of listeners) listener(msg); } await pump(); };
  await settle();
  const add = (title: string, text: string): void => { wiki.wiki.addTiddler(new wiki.$tw.Tiddler({ title, text })); };
  const text = (title: string): string | null => wiki.wiki.tiddlerExists(title) ? wiki.wiki.getTiddlerText(title) ?? null : null;
  /** The page ends as a reload ends it: nothing more leaves it and nothing more reaches it. */
  const end = (): void => { dead = true; listeners.clear(); };
  return { rig: island, wiki, adaptor, sent, settle, add, text, end, writes: () => sent.filter((msg) => msg.type === "port:write") };
}

describe.skipIf(!!wikiSkip)(`the port adaptor's journal over the real island${skipNote}`, () => {
  it("a write rests in the journal in the turn the store takes it and leaves at the island's answer; a local title never rests", async () => {
    const kept = new Map<string, PortWriteRecord>();
    const p = await page(kept, "p");
    p.add("Note", "typed words");
    p.add("$:/state/folded", "yes");
    // No tick ran: the wiki has told no listener, and nothing left on the port.
    expect(p.writes()).toEqual([]);
    expect([...kept.keys()]).toEqual(["Note"]);
    expect(kept.get("Note")).toMatchObject({ title: "Note", fields: { text: "typed words" } });
    await p.settle();
    expect(p.adaptor.quiescent()).toBe(true);
    expect([...kept.keys()]).toEqual([]);
    // A record the island hands over rests nowhere: the island holds it already.
    const q = await page(new Map(), "q", p.rig);
    q.add("From Q", "another page's words");
    await q.settle(); await p.settle();
    expect(p.text("From Q")).toBe("another page's words");
    expect([...kept.keys()]).toEqual([]);
  });

  it("a later word typed while the first waits stays in the journal until its own answer", async () => {
    const kept = new Map<string, PortWriteRecord>();
    const p = await page(kept, "p");
    p.add("Note", "first");
    await pump();   // the first word left on the port; no answer reached the page
    expect(p.writes()).toHaveLength(1);
    p.add("Note", "second");
    expect(kept.get("Note")?.fields["text"]).toBe("second");
    await p.settle();
    expect(p.text("Note")).toBe("second");
    expect([...kept.keys()]).toEqual([]);
  });

  it("a page that ends before its write leaves: the next page sends the write, and a reader finds it at the island", async () => {
    const kept = new Map<string, PortWriteRecord>();
    const first = await page(kept, "p");
    first.add("Lost", "typed, then the page ended");
    first.end();
    await pump();
    expect(first.writes()).toEqual([]);   // CONTROL: the island never heard of it
    const second = await page(kept, "p2", first.rig);
    await second.settle();
    expect(second.text("Lost")).toBe("typed, then the page ended");
    expect(second.adaptor.quiescent()).toBe(true);
    expect([...kept.keys()]).toEqual([]);
    const reader = await page(new Map(), "r", first.rig);
    expect(reader.text("Lost")).toBe("typed, then the page ended");
  });

  it("an edit and a delete an ended page left both go again; a word the island already holds goes nowhere", async () => {
    const kept = new Map<string, PortWriteRecord>();
    const first = await page(kept, "p");
    first.add("Edit", "first words"); first.add("Gone", "leaves soon"); first.add("Same", "rested words");
    await first.settle();
    first.add("Edit", "second words");
    first.wiki.wiki.deleteTiddler("Gone");
    first.end();
    // The answer for this one never reached the page, though the island holds the words: the journal still names them.
    const sameAtIsland = (await page(new Map(), "probe", first.rig)).wiki.wiki.getTiddler("Same")!.getFieldStrings();
    delete (sameAtIsland as Record<string, string>)["title"];
    kept.set("Same", { title: "Same", fields: sameAtIsland });
    expect(kept.get("Gone")).toMatchObject({ tombstone: true, mode: "reveal" });
    const second = await page(kept, "p2", first.rig);
    await second.settle();
    expect([second.text("Edit"), second.text("Gone"), second.text("Same")]).toEqual(["second words", null, "rested words"]);
    expect(second.writes().flatMap((msg) => (msg["records"] as PortWriteRecord[]).map((record) => record.title)).sort()).toEqual(["Edit", "Gone"]);
    expect([...kept.keys()]).toEqual([]);
    const reader = await page(new Map(), "r", first.rig);
    expect([reader.text("Edit"), reader.text("Gone")]).toEqual(["second words", null]);
  });
});
