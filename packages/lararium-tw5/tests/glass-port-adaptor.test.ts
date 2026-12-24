import { afterEach, describe, expect, it } from "vitest";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { refusedWordsAlertTitle, standRefusedWords } from "../src/refused-words.js";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { pump, realPort } from "./record-port-real-rig.js";
import type { RecordPortOptions } from "../src/record-port-handler.js";

type Rig = Awaited<ReturnType<typeof realPort>>;
const opened: Rig[] = [];
afterEach(async () => { for (const rig of opened.splice(0)) await rig.close(); });

async function glass(width: "full" | "skinny" = "full", seed?: { title: string; text: string }, options: RecordPortOptions = {}) {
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
  let next = 0;
  const adaptor = makeGlassPortAdaptor({ wiki: wiki.wiki, Tiddler: wiki.$tw.Tiddler,
    transport, portId: "p", wikiUri: "wiki", actor: "p", width, mintTx: () => `tx-${++next}` });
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
  let next = 0, delivered = first.rig.messages.length;
  const adaptor = makeGlassPortAdaptor({ wiki: wiki.wiki, Tiddler: wiki.$tw.Tiddler, portId: "q", wikiUri: "wiki", actor: "q", width: "full", mintTx: () => `q-${++next}`,
    transport: { send(msg) { void first.rig.send(msg as never); }, onMessage(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; } } });
  const settle = async () => { for (let i = 0; i < 6; i++) { await pump(); const batch = first.rig.messages.slice(delivered); delivered = first.rig.messages.length; for (const msg of batch) for (const listener of listeners) listener(msg); } };
  await settle();
  return { wiki, adaptor, settle };
}

describe.skipIf(!!wikiSkip)(`glass port adaptor over the real island${skipNote}`, () => {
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

  it("a tag edited before the body arrives never takes the body, and a draft opened early fills when it comes", async () => {
    const g = await glass("skinny", { title: "Page", text: "base" });
    expect(g.wiki.wiki.getTiddler("Page")?.fields.text).toBeUndefined();
    g.wiki.setTiddler({ title: "Page", tags: "kept" });
    await g.settle();
    expect((await g.rig.composite.get("Page"))?.tiddler).toMatchObject({ text: "base", tags: "kept" });
    // A draft opened before the body came fills once it does, and no mark of the page's own reaches the island.
    const other = await glass("skinny", { title: "Page", text: "base" });
    other.wiki.wiki.addTiddler(new other.wiki.$tw.Tiddler({ ...other.wiki.wiki.getTiddler("Page")!.fields, title: "Draft of 'Page'", "draft.of": "Page", "draft.title": "Page" }));
    other.wiki.wiki.getTiddlerText("Draft of 'Page'");
    // Until then TiddlyWiki's own editor choice picks a note over the box, so nobody types over words they cannot see.
    for (const name of ["editor-waits", "editor-waits-filter"]) {
      const [head, ...rest] = readFileSync(new URL(`../tiddlers-lararium/${name}.tid`, import.meta.url), "utf8").split("\n\n");
      other.wiki.wiki.addTiddler(new other.wiki.$tw.Tiddler({ ...other.wiki.$tw.utils.parseFields(head!), text: rest.join("\n\n").trim() }));
    }
    const editor = (): string => other.wiki.wiki.renderText("text/html", "text/vnd.tiddlywiki", "<$transclude $tiddler='$:/core/ui/EditTemplate/body'/>", { variables: { currentTiddler: "Draft of 'Page'" } });
    expect(editor()).toContain("has not arrived yet");
    expect(editor()).not.toContain("<textarea");
    await other.settle();
    expect(other.wiki.wiki.getTiddler("Draft of 'Page'")?.fields.text).toBe("base");
    expect(editor()).not.toContain("has not arrived yet");
    expect(editor()).toContain("<textarea");
    expect((await other.rig.composite.get("Draft of 'Page'"))?.tiddler).not.toHaveProperty("_is_skinny");
  });

  it("a page saved from a draft loses no words another hand saved meanwhile: both saves surface; CONTROL: with none, the save stands as typed", async () => {
    const { Repo } = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge-repo");
    for (const theirs of ["Kalo by the wall.\nTaro soup on Friday.\nBring rope.", undefined]) {
      const g = await glass();
      const layer = new AutomergeDocStore(new Repo({ network: [] }).create(emptyLarDoc()), "note" as never);
      g.rig.composite.addLayer({ bagId: "note", store: layer, writable: true });
      const other = { kind: "tw-local", instanceId: "foreign" } as const;
      await g.rig.composite.put({ tiddler: { title: "Note", text: "Kalo by the wall.\nTaro soup.\nBring rope." } }, other);
      await g.rig.composite.put({ tiddler: { title: "Note#/b", text: "the other section" } }, other);
      await g.settle();
      const draft = (text: string) => new g.wiki.$tw.Tiddler({ title: "Draft of 'Note'", "draft.of": "Note", "draft.title": "Note", text });
      g.wiki.wiki.addTiddler(draft("Kalo by the wall.\nTaro soup.\nBring rope."));
      await g.settle();
      if (theirs) await g.rig.composite.put({ tiddler: { title: "Note", text: theirs } }, other);
      // A section beside it moves in the same bag: the save speaks for its own tiddler alone, so that section stands and raises no draft.
      await g.rig.composite.put({ tiddler: { title: "Note#/b", text: "the other section, newer" } }, other);
      g.wiki.wiki.addTiddler(draft("Kalo by the wall.\nTaro soup.\nBring rope and salt."));
      await g.settle();
      // TiddlyWiki's own save, in its own order: the draft goes, then the page takes its words, in one dispatch.
      g.wiki.wiki.deleteTiddler("Draft of 'Note'");
      g.wiki.wiki.addTiddler(new g.wiki.$tw.Tiddler({ title: "Note", text: "Kalo by the wall.\nTaro soup.\nBring rope and salt." }));
      await g.settle();
      const mine = "Kalo by the wall.\nTaro soup.\nBring rope and salt.";
      const live = (await g.rig.composite.get("Note"))?.tiddler.text;
      // The store holds each side as a parallel draft; `parallel-drafts-persist` walks them on into the draft bag.
      const held = [live, ...layer.parallelDrafts("Note").map((side) => side.tiddler.text)];
      expect([...new Set(held)].sort()).toEqual([mine, ...(theirs ? [theirs] : [])].sort());
      expect(g.wiki.wiki.getTiddler("Note")?.fields.text, "the page shows what the house holds").toBe(live);
      expect((await g.rig.composite.get("Note#/b"))?.tiddler.text).toBe("the other section, newer");
      expect(layer.parallelDrafts("Note#/b"), "a section beside it raises no draft").toEqual([]);
      expect(Object.keys(g.wiki.wiki.getTiddler("Note")!.fields).filter((name) => name.startsWith("lar-draft"))).toEqual([]);
    }
  });

  it("glass-echo-lands-once; CONTROL foreign peer write lands once", async () => {
    const g = await glass();
    let lands = 0;
    g.adaptor.onLanded(({ title }) => { if (title === "Page") lands++; });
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

  it("glass-skinny-body-loads-on-open; CONTROL full width needs no ask", async () => {
    const skinny = await glass("skinny", { title: "Page", text: "body" });
    expect(skinny.wiki.wiki.getTiddler("Page")?.fields.text).toBeUndefined();
    expect(skinny.adaptor.omittedFields("Page")).toContain("text");
    const loading = skinny.adaptor.openBody("Page");
    await skinny.settle();
    await expect(loading).resolves.toBe("body");
    expect(skinny.wiki.wiki.getTiddler("Page")?.fields.text).toBe("body");
    expect(skinny.sent.filter(msg => msg.type === "port:ask")).toHaveLength(1);
    const full = await glass("full", { title: "Page", text: "body" });
    expect(full.wiki.wiki.getTiddler("Page")?.fields.text).toBe("body");
    await expect(full.adaptor.openBody("Page")).resolves.toBe("body");
    expect(full.sent.filter(msg => msg.type === "port:ask")).toHaveLength(0);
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

  it("a refused save rolls back and its words stand as a draft beside an alert, which goes with the draft; a refused draft keeps its typing; CONTROL applied write stays, unalerted", async () => {
    const g = await glass("full", { title: "Page", text: "base" }, { mayEdit: () => false });
    const reasons: string[] = [];
    g.adaptor.onRefused(result => reasons.push(`${result.title}: ${result.reason}`));
    const hand = standRefusedWords(g.wiki.$tw as never);
    g.adaptor.onRefused(hand.keep);
    const text = (title: string) => g.wiki.wiki.getTiddler(title)?.fields.text;
    const alert = refusedWordsAlertTitle("Draft of 'Page'");
    g.wiki.setTiddler({ title: "$:/StoryList", list: "Other Page" });
    g.wiki.setTiddler({ title: "Page", text: "hope" });
    await g.settle();
    expect(text("Page")).toBe("base");
    expect(g.wiki.wiki.getTiddler("Draft of 'Page'")?.fields).toMatchObject({ text: "hope", "draft.of": "Page", "draft.title": "Page" });
    expect(g.wiki.wiki.getTiddler("$:/StoryList")?.fields.list).toEqual(["Other", "Draft of 'Page'"]);
    expect(g.wiki.wiki.getTiddler(alert)?.fields).toMatchObject({ reason: "edits-not-granted", "refused-title": "Page" });
    // The island refused the draft's own write too, and a second keystroke's: the typing stands each time.
    g.wiki.setTiddler({ title: "Draft of 'Page'", text: "hope and more", "draft.of": "Page", "draft.title": "Page" });
    await g.settle();
    expect(text("Draft of 'Page'")).toBe("hope and more");
    expect(reasons).toEqual(["Page: edits-not-granted", "Draft of 'Page': edits-not-granted", "Draft of 'Page': edits-not-granted"]);
    expect(g.adaptor.unkeptDrafts(), "words no store keeps hold the page").toEqual(["Draft of 'Page'"]);
    // A new tiddler refused leaves no page of its own, and its words stand all the same.
    g.wiki.setTiddler({ title: "Fresh", text: "first words" });
    await g.settle();
    expect(text("Fresh")).toBeUndefined();
    expect(text("Draft of 'Fresh'")).toBe("first words");
    g.wiki.wiki.deleteTiddler("Draft of 'Page'");
    await g.settle();
    expect(g.wiki.wiki.getTiddler(alert)).toBeUndefined();
    expect(g.adaptor.unkeptDrafts(), "a draft thrown away holds nothing").toEqual(["Draft of 'Fresh'"]);
    hand.stop();
    // A whole book saves; past the house's one wall the page answers its own write, since the port would read none.
    const book = await glass();
    const chapters = "kalo and rain\n".repeat(70_000);
    book.wiki.setTiddler({ title: "Book", text: chapters });
    await book.settle();
    expect((await book.rig.composite.get("Book"))?.tiddler.text).toBe(chapters);
    // Another page that opens this wiki shows the whole book, and an edit of its tags carries its body along.
    const again = await reader(book);
    expect(again.wiki.wiki.getTiddlerText("Book")).toBeNull();   // the reading asks for it
    await again.settle();
    expect((again.wiki.wiki.getTiddler("Book")?.fields.text as string | undefined)?.length, "the book's body follows its title").toBe(chapters.length);
    const said: string[] = [];
    book.adaptor.onRefused(result => said.push(`${result.title}: ${result.reason}: ${result.words?.text?.length}`));
    book.wiki.setTiddler({ title: "Shelf", text: chapters + chapters });
    await book.settle();
    expect(said).toEqual([`Shelf: record-too-large: ${chapters.length * 2}`]);
    expect(book.adaptor.pendingWrites()).toEqual([]);
    expect(book.sent.filter(msg => msg.type === "port:write"), "the book goes out once").toHaveLength(1);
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
