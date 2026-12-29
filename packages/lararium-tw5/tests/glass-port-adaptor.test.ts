import { afterEach, describe, expect, it } from "vitest";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { refusedWordsAlertTitle, standRefusedWords } from "../src/refused-words.js";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { pump, realPort, verdict, WORKING } from "./record-port-real-rig.js";
import { ENGINE_WAITING_ALERT_TITLE } from "../src/engine-watch.js";
import { PLUGIN_WAITING_ALERT_PREFIX, PLUGINS_RIDING_CANON_PREFIX, pluginLeftAlertTitle } from "../src/plugin-watch.js";
import type { RecordPortOptions } from "../src/record-port-handler.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

type Rig = Awaited<ReturnType<typeof realPort>>;
const opened: Rig[] = [];
afterEach(async () => { for (const rig of opened.splice(0)) await rig.close(); });

async function glass(width: "full" = "full", seed?: { title: string; text: string }, options: RecordPortOptions = {}) {
  const island = await bootTestWiki();
  const wiki = await bootTestWiki();
  const rig = await realPort(options, island);
  opened.push(rig);
  if (seed) await rig.composite.put({ tiddler: { title: seed.title, text: seed.text } }, { kind: "tw-local", instanceId: "foreign" });
  const sent: Array<{ type: string; [key: string]: unknown }> = [];
  const listeners = new Set<(msg: any) => void>();
  let delivered = 0;
  const transport = {
    send(msg: { type: string; [key: string]: unknown }) { sent.push(msg); void rig.send(msg); },
    onMessage(listener: (msg: any) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
  const adaptor = makeGlassPortAdaptor({ wiki: wiki.wiki, Tiddler: wiki.$tw.Tiddler,
    transport, portId: "p", wikiUri: "wiki", actor: "p", width });
  async function settle() {
    for (let i = 0; i < 5; i++) {
      await pump();
      const batch = rig.messages.slice(delivered);
      delivered = rig.messages.length;
      for (const msg of batch) for (const listener of listeners) listener(msg);
    }
    await pump();
  }
  await settle();
  return { rig, wiki, adaptor, sent, settle, deliver: (msg: any) => { for (const listener of listeners) listener(msg); } };
}

/** A second page over the same island. */
async function reader(first: Awaited<ReturnType<typeof glass>>) {
  const wiki = await bootTestWiki();
  const listeners = new Set<(msg: any) => void>();
  let delivered = first.rig.messages.length;
  const adaptor = makeGlassPortAdaptor({ wiki: wiki.wiki, Tiddler: wiki.$tw.Tiddler, portId: "q", wikiUri: "wiki", actor: "q", width: "full",
    transport: { send(msg) { void first.rig.send(msg as never); }, onMessage(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; } } });
  const settle = async () => { for (let i = 0; i < 6; i++) { await pump(); const batch = first.rig.messages.slice(delivered); delivered = first.rig.messages.length; for (const msg of batch) for (const listener of listeners) listener(msg); } };
  await settle();
  return { wiki, adaptor, settle };
}

describe.skipIf(!!wikiSkip)(`what an island says of itself reaches the page${skipNote}`, () => {
  const island = { kind: "lares-verb", requestId: "watch" } as const;
  const WAITS = `${PLUGIN_WAITING_ALERT_PREFIX}$:/plugins/x`, LEFT = pluginLeftAlertTitle("f".repeat(64), "$:/plugins/y"), RIDES = `${PLUGINS_RIDING_CANON_PREFIX}${"a".repeat(64)}`;

  it("RED: a plugin that waits, one that left and a waiting engine each show as an alert on the page, by a change and by the snapshot; every other `$:/temp` title stays home", async () => {
    const g = await glass();
    const say = (title: string, fields: Record<string, string> = { tags: "$:/tags/Alert" }) => g.rig.composite.put({ tiddler: { title, text: `words of ${title}`, ...fields } }, island);
    const other = ["$:/temp/other", "$:/temp/lares/alert/unsaved/Diary", "$:/temp/lares/canon/other", "$:/state/lares/plugin-left/x"];
    for (const title of [WAITS, LEFT, ENGINE_WAITING_ALERT_TITLE, ...other]) await say(title);
    await say(RIDES, { list: "$:/plugins/x" });
    await g.settle();
    const late = await reader(g);
    for (const wiki of [g.wiki.wiki, late.wiki.wiki]) {
      expect(wiki.filterTiddlers("[tag[$:/tags/Alert]sort[]]")).toEqual([ENGINE_WAITING_ALERT_TITLE, LEFT, WAITS].sort());
      expect(wiki.getTiddlerText(WAITS)).toBe(`words of ${WAITS}`);
      // The canon offer's one alert lists the plugins that ride with it by transcluding this record.
      expect(wiki.getTiddlerText(RIDES)).toBe(`words of ${RIDES}`);
      for (const title of other) expect(wiki.getTiddler(title), title).toBeUndefined();
    }
  });

  it("a person closes the alert: it leaves this page, no write crosses, and the island's own word still moves it", async () => {
    const g = await glass();
    await g.rig.composite.put({ tiddler: { title: WAITS, text: "one waits", tags: "$:/tags/Alert" } }, island);
    await g.settle();
    g.wiki.wiki.deleteTiddler(WAITS);
    await g.settle();
    expect(g.sent.filter((msg) => msg.type === "port:write")).toEqual([]);
    expect((await g.rig.composite.get(WAITS))?.tiddler["text"]).toBe("one waits");
    await g.rig.composite.put({ tiddler: { title: WAITS, text: "another waits", tags: "$:/tags/Alert" } }, island);
    await g.settle();
    expect(g.wiki.wiki.getTiddlerText(WAITS)).toBe("another waits");
    await g.rig.composite.tombstoneInBag(WORKING, WAITS, island);
    await g.settle();
    expect(g.wiki.wiki.getTiddler(WAITS)).toBeUndefined();
    // CONTROL: a page that writes such a title itself gets refused; the island alone speaks here.
    await g.rig.send({ type: "port:write", portId: "p", records: [{ title: WAITS, fields: { text: "forged" } }] });
    await pump();
    expect(verdict(g.rig)).toBe("local-title");
  });
});

describe.skipIf(!!wikiSkip)(`glass port adaptor over the real island${skipNote}`, () => {
  it("an arrival the page reads already, lists and dates with it, moves nothing and paints nothing", async () => {
    const g = await glass();
    const changes: Array<Record<string, unknown>> = [];
    const record = { title: "Room", fields: { text: "a hall", tags: "npc [[in a pot]]", modified: "20261229120000000" }, bag: WORKING, canon: "held" };
    g.deliver({ type: "port:changes", portId: "p", entries: [record] });
    await g.settle();
    g.wiki.wiki.addEventListener("change", (moved: Record<string, unknown>) => { changes.push(moved); });
    g.deliver({ type: "port:changes", portId: "p", entries: [record] });
    await g.settle();
    expect(changes).toEqual([]);
    g.deliver({ type: "port:changes", portId: "p", entries: [{ ...record, fields: { ...record.fields, tags: "npc" } }] });
    await g.settle();
    expect(changes.map((moved) => Object.keys(moved))).toEqual([["Room"]]);
  });
  it("canon-word-rests-beside: the page keeps the herm's word apart from the fields, paints again when the word alone moves, and sends none of it in a save", async () => {
    const g = await glass();
    const changes: Array<Record<string, { shadow?: boolean; normal?: boolean }>> = [];
    g.wiki.wiki.addEventListener("change", (moved: Record<string, { shadow?: boolean; normal?: boolean }>) => { changes.push(moved); });
    g.deliver({ type: "port:changes", portId: "p", entries: [{ title: "lar:///t/page", fields: { text: "canon's words" }, bag: "lar:///ha.ka.ba/bags/floor", canon: "held" }, { title: "lar:///t/page#/part", fields: { text: "a part" }, bag: "lar:///ha.ka.ba/bags/floor", canon: "held" }, { title: "Mine", fields: { text: "x" }, bag: WORKING }] });
    await g.settle();
    expect([g.adaptor.canonOf("lar:///t/page"), g.adaptor.canonOf("lar:///t/page#/part"), g.adaptor.canonOf("Mine")]).toEqual(["held", "held", undefined]);
    expect(Object.keys(g.wiki.wiki.getTiddler("lar:///t/page")!.fields)).not.toContain("canon");
    // `bagOf` answers the layer each copy rests in by its lar: address, and nothing for a title the island never answered for.
    expect([g.adaptor.bagOf("lar:///t/page"), g.adaptor.bagOf("Mine"), g.adaptor.bagOf("Nowhere")]).toEqual(["lar:///ha.ka.ba/bags/floor", WORKING, undefined]);
    g.wiki.wiki.addTiddler(new g.wiki.$tw.Tiddler({ title: "Fresh", text: "typed and unanswered" }));
    expect(g.adaptor.bagOf("Fresh")).toBeUndefined();
    await g.settle();
    expect(g.adaptor.bagOf("Fresh")).toBe(WORKING);
    // The word alone moves: the title paints again by a shadow change, and nothing leaves on the port.
    const before = g.sent.length;
    changes.length = 0;
    g.deliver({ type: "port:changes", portId: "p", entries: [{ title: "lar:///t/page#/part", fields: { text: "a part" }, bag: WORKING, canon: "edited" }] });
    await g.settle();
    expect(changes.some(moved => moved["lar:///t/page#/part"]?.shadow === true && !moved["lar:///t/page#/part"]?.normal)).toBe(true);
    expect(g.sent.slice(before).filter(msg => msg.type === "port:write")).toEqual([]);
    // One edited section makes an edited page.
    expect([g.adaptor.canonOf("lar:///t/page#/part"), g.adaptor.canonOf("lar:///t/page")]).toEqual(["edited", "edited"]);
    // Asked for its own copy alone, the page still reads held: the undo button of a section stands on that reading.
    expect([g.adaptor.canonOf("lar:///t/page#/part", true), g.adaptor.canonOf("lar:///t/page", true)]).toEqual(["edited", "held"]);
    // A section that leaves over canon keeps its word, so its page still reads edited.
    g.deliver({ type: "port:changes", portId: "p", entries: [{ title: "lar:///t/page#/part", fields: {}, deleted: true, canon: "edited" }] });
    await g.settle();
    expect([g.wiki.wiki.getTiddler("lar:///t/page#/part"), g.adaptor.canonOf("lar:///t/page")]).toEqual([undefined, "edited"]);
    // The page knows which section this wiki hid, and lets the name go once canon's section stands here again.
    expect([g.adaptor.canonHidden("lar:///t/page"), g.adaptor.canonHidden("Mine")]).toEqual([["lar:///t/page#/part"], []]);
    g.deliver({ type: "port:changes", portId: "p", entries: [{ title: "lar:///t/page#/part", fields: { text: "a part" }, bag: "lar:///ha.ka.ba/bags/floor", canon: "held" }] });
    await g.settle();
    expect([g.adaptor.canonHidden("lar:///t/page"), g.adaptor.canonOf("lar:///t/page")]).toEqual([[], "held"]);
    // A snapshot marks a meme's root for the whole meme: a root resting in canon's bag beside a hidden section still reads held alone.
    g.deliver({ type: "port:changes", portId: "p", entries: [{ title: "lar:///t/page", fields: { text: "canon's words" }, bag: "lar:///ha.ka.ba/bags/floor", canon: "edited" }, { title: "lar:///t/page#/part", fields: {}, deleted: true, canon: "edited" }] });
    await g.settle();
    expect([g.adaptor.canonOf("lar:///t/page"), g.adaptor.canonOf("lar:///t/page", true), g.adaptor.canonHidden("lar:///t/page")]).toEqual(["edited", "held", ["lar:///t/page#/part"]]);
    // CONTROL: a root whose own copy rests in the working layer reads edited alone.
    g.deliver({ type: "port:changes", portId: "p", entries: [{ title: "lar:///t/page", fields: { text: "a hand's words" }, bag: WORKING, canon: "edited" }] });
    await g.settle();
    expect(g.adaptor.canonOf("lar:///t/page", true)).toBe("edited");
    g.deliver({ type: "port:changes", portId: "p", entries: [{ title: "lar:///t/page", fields: { text: "canon's words" }, bag: "lar:///ha.ka.ba/bags/floor", canon: "held" }, { title: "lar:///t/page#/part", fields: { text: "a part" }, bag: "lar:///ha.ka.ba/bags/floor", canon: "held" }] });
    await g.settle();
    // A save of the page carries its fields alone.
    g.wiki.wiki.addTiddler(new g.wiki.$tw.Tiddler({ ...g.wiki.wiki.getTiddler("lar:///t/page")!.fields, text: "a person's words" }));
    await g.settle();
    const write = g.sent.filter(msg => msg.type === "port:write").at(-1) as unknown as { records: Array<Record<string, unknown> & { fields: Record<string, string> }> };
    const record = write.records.find(one => one["title"] === "lar:///t/page")!;
    expect("canon" in record || "canon" in record.fields).toBe(false);
  });
  it("glass-writes-tw5-field-strings: a mirror tiddler's date and tags reach the island as TW5's own strings; CONTROL the island engine reads the date back", async () => {
    // The person's edit carries `modified` as a Date and `tags` as an array. `String(date)` once wrote the host's locale form, which no
    // engine parses: the worker read the mirror's new tiddler as dated Invalid Date, and its Recent timeline painted an empty day (weld M5).
    const g = await glass();
    const when = new Date(Date.UTC(2026, 10, 12, 2, 56, 37, 123));
    g.wiki.wiki.addTiddler(new g.wiki.$tw.Tiddler({ title: "Dated", text: "x", modified: when, tags: ["plain", "two words"] }));
    await g.settle();
    const write = g.sent.find(msg => msg.type === "port:write") as { records: Array<{ title: string; fields: Record<string, string> }> } | undefined;
    const fields = write?.records.find(record => record.title === "Dated")?.fields;
    expect(fields?.modified).toBe("20261112025637123");
    expect(fields?.tags).toBe("plain [[two words]]");
    const stored = await g.rig.composite.get("Dated");
    expect(stored?.tiddler.modified).toBe("20261112025637123");
    const read = new g.wiki.$tw.Tiddler(stored!.tiddler as never) as unknown as { fields: { modified: Date; tags: string[] } };
    expect(read.fields.modified.getTime()).toBe(when.getTime());
    expect(read.fields.tags).toEqual(["plain", "two words"]);
  });

  it("a save from a draft replaces the page whole, words another hand saved meanwhile included; CONTROL: with none, the save stands as typed", async () => {
    for (const theirs of ["Kalo by the wall.\nTaro soup on Friday.\nBring rope.", undefined]) {
      const g = await glass();
      const layer = new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).create(emptyLarDoc()), "note" as never);
      g.rig.composite.addLayer({ bagId: "note", store: layer, writable: true });
      const other = { kind: "tw-local", instanceId: "foreign" } as const;
      await g.rig.composite.put({ tiddler: { title: "lar:///t/note", text: "Kalo by the wall.\nTaro soup.\nBring rope." } }, other);
      await g.rig.composite.put({ tiddler: { title: "lar:///t/note#/b", text: "the other section" } }, other);
      await g.settle();
      const draft = (text: string) => new g.wiki.$tw.Tiddler({ title: "Draft of 'lar:///t/note'", "draft.of": "lar:///t/note", "draft.title": "lar:///t/note", text });
      g.wiki.wiki.addTiddler(draft("Kalo by the wall.\nTaro soup.\nBring rope."));
      await g.settle();
      if (theirs) await g.rig.composite.put({ tiddler: { title: "lar:///t/note", text: theirs } }, other);
      // A section beside it moves in the same bag: the save speaks for its own tiddler alone, so that section stands and raises no draft.
      await g.rig.composite.put({ tiddler: { title: "lar:///t/note#/b", text: "the other section, newer" } }, other);
      g.wiki.wiki.addTiddler(draft("Kalo by the wall.\nTaro soup.\nBring rope and salt."));
      await g.settle();
      // TiddlyWiki's own save, in its own order: the draft goes, then the page takes its words, in one dispatch.
      g.wiki.wiki.deleteTiddler("Draft of 'lar:///t/note'");
      g.wiki.wiki.addTiddler(new g.wiki.$tw.Tiddler({ title: "lar:///t/note", text: "Kalo by the wall.\nTaro soup.\nBring rope and salt." }));
      await g.settle();
      const mine = "Kalo by the wall.\nTaro soup.\nBring rope and salt.";
      const live = (await g.rig.composite.get("lar:///t/note"))?.tiddler.text;
      // The store holds each side as a parallel draft; `parallel-drafts-persist` walks them on into the draft bag.
      const held = [live, ...layer.parallelDrafts("lar:///t/note").map((side) => side.tiddler.text)];
      expect([...new Set(held)]).toEqual([mine]);
      expect(g.wiki.wiki.getTiddler("lar:///t/note")?.fields.text, "the page shows what the house holds").toBe(live);
      expect((await g.rig.composite.get("lar:///t/note#/b"))?.tiddler.text).toBe("the other section, newer");
      expect(layer.parallelDrafts("lar:///t/note#/b"), "a section beside it raises no draft").toEqual([]);
      expect(Object.keys(g.wiki.wiki.getTiddler("lar:///t/note")!.fields).filter((name) => name.startsWith("lar-draft"))).toEqual([]);
    }
  });

  it("glass-echo-lands-once; CONTROL foreign peer write lands once", async () => {
    const g = await glass();
    let lands = 0;
    g.adaptor.onPeerEdit(({ title }) => { if (title === "Page") lands++; });
    g.wiki.setTiddler({ title: "Page", text: "local" });
    await g.settle();
    expect(g.sent.filter(msg => msg.type === "port:write")).toHaveLength(1);
    expect(lands).toBe(0);
    expect(g.wiki.wiki.getTiddler("Page")?.fields.text).toBe("local");
    await g.rig.composite.put({ tiddler: { title: "Page", text: "peer" } }, { kind: "tw-local", instanceId: "foreign" });
    await g.settle();
    expect(lands).toBe(1);
    expect(g.wiki.wiki.getTiddler("Page")?.fields.text).toBe("peer");
  });

  it("glass-peer-edit-presence-reads-aloud; CONTROL tier-local titles stay quiet", async () => {
    const g = await glass("full", { title: "Page", text: "old" });
    const peers: string[] = []; const presence: string[] = [];
    g.adaptor.onPeerEdit(({ title }) => peers.push(title));
    g.adaptor.onPresence(msg => presence.push(msg.actorKey));
    g.deliver({ type: "port:presence", portId: "p", actorKey: "friend", beat: 1 });
    await g.rig.composite.put({ tiddler: { title: "Page", text: "new" } }, { kind: "tw-local", instanceId: "foreign" });
    await g.settle();
    expect(peers).toEqual(["Page"]);
    expect(presence).toEqual(["friend"]);
    g.wiki.setTiddler({ title: "$:/temp/local", text: "private" });
    await g.settle();
    expect(g.sent.filter(msg => msg.type === "port:write")).toHaveLength(0);
    expect(peers).toEqual(["Page"]);
  });

  it("a refused save stays on screen as typed beside an alert, which goes with the tiddler or a save that lands; CONTROL applied write stays, unalerted", async () => {
    let may = false;
    const g = await glass("full", { title: "Page", text: "base" }, { mayEdit: () => may });
    const reasons: string[] = [];
    g.adaptor.onRefused(result => reasons.push(`${result.title}: ${result.kept ? "kept" : result.reason}`));
    const hand = standRefusedWords(g.wiki.$tw as never);
    g.adaptor.onRefused(hand.keep);
    const text = (title: string) => g.wiki.wiki.getTiddler(title)?.fields.text;
    const alert = refusedWordsAlertTitle("Page");
    g.wiki.setTiddler({ title: "Page", text: "hope" });
    await g.settle();
    expect(text("Page")).toBe("hope");
    expect(g.wiki.wiki.getTiddler(alert)?.fields).toMatchObject({ reason: "edits-not-granted", "refused-title": "Page" });
    // The island refuses a second keystroke's write too: the typing stands each time.
    g.wiki.setTiddler({ title: "Page", text: "hope and more" });
    await g.settle();
    expect(text("Page")).toBe("hope and more");
    expect(reasons).toEqual(["Page: edits-not-granted", "Page: edits-not-granted"]);
    g.wiki.setTiddler({ title: "Fresh", text: "first words" });
    await g.settle();
    expect(text("Fresh")).toBe("first words");
    expect(g.adaptor.unkeptDrafts().sort(), "words no store keeps hold the page").toEqual(["Fresh", "Page"]);
    expect(g.wiki.wiki.filterTiddlers("[has[draft.of]]")).toEqual([]);
    g.wiki.wiki.deleteTiddler("Fresh");
    await g.settle();
    expect(g.wiki.wiki.getTiddler(refusedWordsAlertTitle("Fresh"))).toBeUndefined();
    may = true;
    g.wiki.setTiddler({ title: "Page", text: "granted" });
    await g.settle();
    expect([text("Page"), g.wiki.wiki.getTiddler(alert), g.adaptor.unkeptDrafts(), reasons.at(-1)]).toEqual(["granted", undefined, [], "Page: kept"]);
    hand.stop();
    // A whole book saves, and so does a shelf of them: no tiddler meets a size of the house's own.
    const book = await glass();
    const chapters = "kalo and rain\n".repeat(70_000);
    book.wiki.setTiddler({ title: "Book", text: chapters });
    await book.settle();
    expect((await book.rig.composite.get("Book"))?.tiddler.text).toBe(chapters);
    // Another page that opens this wiki shows the whole book, and an edit of its tags carries its body along.
    const again = await reader(book);
    await again.settle();
    expect((again.wiki.wiki.getTiddler("Book")?.fields.text as string | undefined)?.length, "the book arrives whole with its title").toBe(chapters.length);
    const said: string[] = [], shelf = chapters.repeat(10);
    book.adaptor.onRefused(result => said.push(`${result.title}: ${result.reason}`));
    // A small tiddler of the same tick: the heavy one goes out alone, and neither waits for the other.
    book.wiki.setTiddler({ title: "Shelf", text: shelf });
    book.wiki.setTiddler({ title: "Label", text: "a shelf" });
    await book.settle();
    expect(said).toEqual([]);
    expect(((await book.rig.composite.get("Shelf"))?.tiddler.text as string | undefined)?.length).toBe(shelf.length);
    expect(book.adaptor.waitingTitles()).toEqual([]);
    expect(book.sent.filter(msg => msg.type === "port:write").map(msg => (msg.records as Array<{ title: string }>).map(({ title }) => title))).toEqual([["Book"], ["Shelf"], ["Label"]]);
    const applied = await glass("full", { title: "Page", text: "base" });
    applied.wiki.setTiddler({ title: "Page", text: "accepted" });
    await applied.settle();
    expect(applied.wiki.wiki.getTiddler("Page")?.fields.text).toBe("accepted");
    applied.wiki.setTiddler({ title: "Draft of 'Page'", text: "typing", "draft.of": "Page", "draft.title": "Page" });
    await applied.settle();
    expect(applied.adaptor.unkeptDrafts(), "CONTROL: a kept draft holds nothing").toEqual([]);
  });

  it("landing carries its own origin tag and never posts", async () => {
    const g = await glass("full", { title: "Page", text: "landed" });
    expect(g.sent.filter(msg => msg.type === "port:write")).toHaveLength(0);
    expect(g.wiki.wiki.getTiddler("Page")?.fields.text).toBe("landed");
  });
});
