/**
 * THE PORT ADAPTOR'S JOURNAL (`GlassJournal`): a write rests outside the page in the turn the store takes it, leaves at the
 * island's answer, and a later page on the same wiki sends what an earlier one left.
 */
import { afterEach, describe, expect, it } from "vitest";
import { makeGlassPortAdaptor, SAVING_PREFIX, type GlassJournal, type KeptWrite } from "../src/glass-port-adaptor.js";
import type { PortWriteRecord } from "@lararium/mesh/record-port";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { pump, realPort } from "./record-port-real-rig.js";

type Rig = Awaited<ReturnType<typeof realPort>>;
const opened: Rig[] = [];
afterEach(async () => { for (const rig of opened.splice(0)) await rig.close(); });

/** A journal over one map, as a browser's storage outlives each page. */
const journalOver = (kept: Map<string, KeptWrite>): GlassJournal => ({
  read: () => [...kept.values()],
  keep: (record) => { kept.set(record.title, record); },
  drop: (title) => { kept.delete(title); },
});

/** One page over an island: a fresh store and a fresh adaptor, on `rig` where an earlier page stood there. */
async function page(kept: Map<string, KeptWrite>, portId: string, rig?: Rig, may: { edit: boolean } = { edit: true }) {
  const island = rig ?? await realPort({ mayEdit: () => may.edit }, await bootTestWiki());
  if (!rig) opened.push(island);
  const wiki = await bootTestWiki();
  const sent: Array<{ type: string; [key: string]: unknown }> = [];
  const listeners = new Set<(msg: any) => void>();
  let delivered = island.messages.length, dead = false;
  /** What the wiki reads of each unanswered write: `title: state (code)`. */
  const says = (): string[] => (wiki.wiki.filterTiddlers(`[all[tiddlers]prefix[${SAVING_PREFIX}]sort[]]`) as string[]).map((at) => {
    const f = wiki.wiki.getTiddler(at)!.fields as Record<string, string>;
    return `${f["saving-title"]}: ${f["act"]} ${f["state"]}${f["code"] ? ` (${f["code"]})` : ""}`;
  });
  /** Every line the wiki ever read. */
  const told = new Set<string>();
  wiki.wiki.addEventListener("change", () => { for (const line of says()) told.add(line); });
  const adaptor = makeGlassPortAdaptor({ wiki: wiki.wiki, Tiddler: wiki.$tw.Tiddler, portId, wikiUri: "wiki", actor: portId, width: "full", journal: journalOver(kept),
    transport: { send(msg: { type: string; [key: string]: unknown }) { if (dead) return; sent.push(msg); void island.send(msg as never); }, onMessage(listener: (msg: any) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; } } });
  const settle = async () => { for (let i = 0; i < 6; i++) { await pump(); const batch = island.messages.slice(delivered); delivered = island.messages.length; if (!dead) for (const msg of batch) for (const listener of listeners) listener(msg); } await pump(); };
  await settle();
  const add = (title: string, text: string): void => { wiki.wiki.addTiddler(new wiki.$tw.Tiddler({ title, text })); };
  const text = (title: string): string | null => wiki.wiki.tiddlerExists(title) ? wiki.wiki.getTiddlerText(title) ?? null : null;
  /** The page ends as a reload ends it: nothing more leaves it and nothing more reaches it. */
  const end = (): void => { dead = true; listeners.clear(); };
  /** A person's press on the line's button: `again` or `let-go`. */
  const press = (title: string, ask: string): void => { const at = SAVING_PREFIX + title; wiki.wiki.addTiddler(new wiki.$tw.Tiddler({ ...wiki.wiki.getTiddler(at)!.fields, ask })); };
  return { rig: island, wiki, adaptor, sent, settle, add, text, end, says, told: () => [...told], press, writes: () => sent.filter((msg) => msg.type === "port:write") };
}

describe.skipIf(!!wikiSkip)(`the port adaptor's journal over the real island${skipNote}`, () => {
  it("a write rests in the journal in the turn the store takes it and leaves at the island's answer; a local title never rests", async () => {
    const kept = new Map<string, KeptWrite>();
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
    const kept = new Map<string, KeptWrite>();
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
    const kept = new Map<string, KeptWrite>();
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
    const kept = new Map<string, KeptWrite>();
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

  it("the wiki reads each unanswered write as saving, and nothing once it rests; a draft's keystrokes say nothing", async () => {
    const p = await page(new Map(), "p");
    p.add("Note", "typed words");
    p.wiki.wiki.addTiddler(new p.wiki.$tw.Tiddler({ title: "Draft of 'Note'", text: "k", "draft.of": "Note", "draft.title": "Note" }));
    await pump();
    expect(p.says()).toEqual(["Note: save saving"]);
    await p.settle();
    expect(p.says()).toEqual([]);
  });

  it("a refused save stays in the journal with its code; the next page shows its words and sends nothing until a person asks", async () => {
    const kept = new Map<string, KeptWrite>(), may = { edit: false };
    const p = await page(kept, "p", undefined, may);
    p.add("Note", "turned down");
    await p.settle();
    expect(kept.get("Note")).toMatchObject({ fields: { text: "turned down" }, refused: "edits-not-granted" });
    expect(p.says()).toEqual(["Note: save refused (edits-not-granted)"]);
    p.end();
    const q = await page(kept, "q", p.rig, may);
    await q.settle();
    expect(q.writes()).toEqual([]);
    expect(q.text("Note")).toBe("turned down");
    expect(q.says()).toEqual(["Note: save refused (edits-not-granted)"]);
    expect(q.adaptor.unkeptDrafts()).toEqual(["Note"]);
    // TRY AGAIN: one send. The house turns it down once more, then takes it.
    q.press("Note", "again");
    await q.settle();
    expect(q.writes()).toHaveLength(1);
    expect(q.says()).toEqual(["Note: save refused (edits-not-granted)"]);
    may.edit = true;
    q.press("Note", "again");
    await q.settle();
    expect(q.writes()).toHaveLength(2);
    expect([q.says(), [...kept.keys()], q.adaptor.unkeptDrafts()]).toEqual([[], [], []]);
    expect((await page(new Map(), "r", p.rig)).text("Note")).toBe("turned down");
  });

  it("letting a refused edit go drops its entry and shows the house's own copy, or none where the house holds none", async () => {
    const kept = new Map<string, KeptWrite>(), may = { edit: true };
    const p = await page(kept, "p", undefined, may);
    p.add("Old", "house words");
    await p.settle();
    may.edit = false;
    p.add("Old", "typed over"); p.add("Fresh", "typed new");
    await p.settle();
    expect(p.says()).toEqual(["Fresh: save refused (edits-not-granted)", "Old: save refused (edits-not-granted)"]);
    p.press("Old", "let-go");
    await p.settle();
    expect([p.text("Old"), p.text("Fresh"), [...kept.keys()]]).toEqual(["house words", "typed new", ["Fresh"]]);
    p.press("Fresh", "let-go");
    await p.settle();
    expect([p.text("Fresh"), [...kept.keys()], p.says(), p.adaptor.unkeptDrafts()]).toEqual([null, [], [], []]);
    expect(p.writes()).toHaveLength(2);   // letting go writes nothing
  });

  it("a refused rename goes again whole from either title, and letting its save go lets the held delete go too", async () => {
    const kept = new Map<string, KeptWrite>(), may = { edit: true };
    const p = await page(kept, "p", undefined, may);
    p.add("Before", "words");
    await p.settle();
    may.edit = false;
    const rename = (): void => { p.add("After", "words"); p.wiki.wiki.deleteTiddler("Before"); };
    rename();
    await p.settle();
    expect(p.says()).toEqual(["After: save refused (edits-not-granted)", "Before: delete refused (edits-not-granted)"]);
    expect(p.text("Before")).toBe("words");
    p.end();
    const q = await page(kept, "q", p.rig, may);
    await q.settle();
    expect([q.text("After"), q.text("Before"), q.writes()]).toEqual(["words", "words", []]);
    // The delete alone would take the old title while the new one rests nowhere: both ride one write.
    q.press("Before", "again");
    await q.settle();
    expect(q.writes().map((msg) => (msg["records"] as PortWriteRecord[]).map((record) => record.title))).toEqual([["After", "Before"]]);
    q.press("After", "let-go");
    await q.settle();
    expect([q.text("After"), q.text("Before"), q.says(), [...kept.keys()]]).toEqual([null, "words", [], []]);
  });

  it("a write an earlier page left reads as replaying until its answer", async () => {
    const kept = new Map<string, KeptWrite>([["Left", { title: "Left", fields: { text: "from before" } }]]);
    const first = await page(new Map(), "p");
    const q = await page(kept, "q", first.rig);
    await q.settle();
    expect([q.text("Left"), q.says(), [...kept.keys()]]).toEqual(["from before", [], []]);
    expect(q.told()).toContain("Left: save replaying");
  });
});
