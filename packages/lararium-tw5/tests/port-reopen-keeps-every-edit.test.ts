/**
 * THE PAGE'S REOPENING DRIVES THE ADAPTOR'S RE-SEND ROAD, over a real island: the ear the page wears (`port-reopen.ts`) turns a lost port
 * into a reset, and what waited meets the copies the island holds by then. Neither half alone shows an edit lost between them.
 */
import { expect, test } from "vitest";
import { readPortVesselMsg } from "@lararium/mesh/record-port";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { refusedDeleteAlertTitle, standRefusedWords } from "../src/refused-words.js";
import { reopeningEar } from "../../lararium-web/src/page/port-reopen.js";
import type { RecordPortOptions } from "../src/record-port-handler.js";
import { ofType, pump, realPort } from "./record-port-real-rig.js";
import { bootTestWiki, wikiSkip } from "./test-wiki.js";

const foreign = { kind: "tw-local", instanceId: "foreign" } as const;
const rec = (title: string, text: string) => ({ tiddler: { title, text } });

async function page(titles: Record<string, string>, options: RecordPortOptions = {}) {
  const island = await realPort(options, await bootTestWiki()), store = await bootTestWiki();
  for (const [title, text] of Object.entries(titles)) await island.defaultStore.put(rec(title, text), foreign);
  await pump();
  let ear: (msg: any) => void = () => {}, read = 0, serial = 0, queue = Promise.resolve(), shut = false, deaf = false;
  const writes: any[] = [];
  const drain = () => { for (; read < island.messages.length; read++) if (!deaf) ear(island.messages[read]); };
  const adaptor = makeGlassPortAdaptor({ wiki: store.wiki as never, Tiddler: store.$tw.Tiddler as never, portId: "p", wikiUri: "wiki", actor: "me", width: "full", mintTx: () => `tx-${++serial}`,
    transport: {
      // The vessel's own gate: a message no reader takes, and any message on a shut road, comes back as a refused placement.
      send(msg: any) {
        if (msg.type === "port:write") writes.push(msg.records[0]);
        const reason = !readPortVesselMsg(msg) ? "port-malformed" : shut ? "port-unleased" : null;
        if (reason !== null) { ear({ type: "transport:refused", reason }); return; }
        queue = queue.then(() => island.send(msg)).then(drain);
      },
      onMessage(listener) { ear = reopeningEar({ portId: "p", forward: listener as never, delays: [0, 5, 20, 50, 100, 200, 400] }) as never; return () => { ear = () => {}; }; } } });
  const words = standRefusedWords(store.$tw as never);
  adaptor.onRefused(words.keep);
  const idle = async () => { for (let i = 0; i < 12 || (shut === false && !adaptor.quiescent() && i < 200); i++) { await pump(); await new Promise((resolve) => setTimeout(resolve, 4)); await queue; drain(); } };
  await idle();
  return { island, store, adaptor, writes, idle, wiki: store.wiki as any, Tiddler: store.$tw.Tiddler as any,
    deaf: (value: boolean) => { deaf = value; }, hear: (msg: any) => ear(msg),
    shut: (value: boolean) => { shut = value; }, held: async (title: string) => (await island.composite.get(title))?.tiddler.text,
    close: async () => { words.stop(); adaptor.close(); await idle(); await island.close(); } };
}

test.skipIf(!!wikiSkip)("reopen-keeps-every-edit: a save, a delete and a new tiddler lost with the port each meet what a peer did meanwhile, and no side falls in silence", async () => {
  const p = await page({ Edited: "base", Deleted: "base", Gone: "base", Quiet: "base" });
  p.shut(true);
  for (const title of ["Edited", "Gone", "Quiet"]) p.wiki.addTiddler(new p.Tiddler({ title, text: "mine" }));
  p.wiki.deleteTiddler("Deleted");
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(p.adaptor.quiescent(), "words the island never took keep the page").toBe(false);
  // A peer moves three of them on the island while the page's road stands shut.
  await p.island.defaultStore.put(rec("Edited", "a peer's"), foreign);
  await p.island.defaultStore.put(rec("Deleted", "a peer's"), foreign);
  await p.island.defaultStore.remove("Gone", foreign);
  p.shut(false);
  await p.idle();
  expect([await p.held("Edited"), p.wiki.getTiddlerText("Edited"), p.wiki.getTiddlerText("Draft of 'Edited'")]).toEqual(["a peer's", "a peer's", "mine"]);
  expect([await p.held("Deleted"), p.wiki.getTiddlerText("Deleted")]).toEqual(["a peer's", "a peer's"]);
  expect(p.wiki.getTiddler(refusedDeleteAlertTitle("Deleted"))?.fields["reason"]).toBe("stale-basis");
  expect([await p.held("Gone"), p.wiki.getTiddlerText("Gone")]).toEqual(["mine", "mine"]);
  expect([await p.held("Quiet"), p.wiki.getTiddlerText("Quiet")]).toEqual(["mine", "mine"]);
  expect(p.adaptor.quiescent()).toBe(true);
  await p.close();
});

test.skipIf(!!wikiSkip)("reopen-meets-no-unreadable-write: a title no port reads never shuts the road, and a good edit beside it lands", async () => {
  const p = await page({ Page: "base" });
  p.wiki.addTiddler(new p.Tiddler({ title: "T".repeat(1100), text: "words" }));
  p.wiki.addTiddler(new p.Tiddler({ title: "Page", text: "mine" }));
  await p.idle();
  expect(p.writes.filter((record) => record.title.length > 1024)).toEqual([]);
  expect(await p.held("Page")).toBe("mine");
  expect(p.wiki.filterTiddlers("[has[draft.of]get[text]]")).toEqual(["words"]);
  expect(p.adaptor.quiescent()).toBe(true);
  await p.close();
});

test.skipIf(!!wikiSkip)("burst-lands-whole: an import of sixty tiddlers meets an island whose queue holds sixteen, and none rolls back", async () => {
  const p = await page({});
  const titles = Array.from({ length: 60 }, (_, i) => `Import ${i}`);
  for (const title of titles) p.wiki.addTiddler(new p.Tiddler({ title, text: title, tags: "import" }));
  await p.idle();
  for (let i = 0; i < 40 && !p.adaptor.quiescent(); i++) await p.idle();
  expect(await Promise.all(titles.map(p.held))).toEqual(titles);
  expect(titles.filter((title) => !p.wiki.tiddlerExists(title))).toEqual([]);
  expect(p.wiki.filterTiddlers("[tag[$:/tags/Alert]]")).toEqual([]);
  await p.close();
});

test.skipIf(!!wikiSkip)("snapshot-names-what-moved: a title a peer writes while the port opens stands named in the snapshot and never leaves the page", async () => {
  const p = await page({ Still: "base" });
  p.shut(true);
  p.hear({ type: "transport:rebound" });
  const composite = p.island.composite as any, read = composite.entries.bind(composite);
  composite.entries = async () => {
    const entries = await read();
    composite.entries = read;
    await p.island.defaultStore.put(rec("Still", "a peer's"), foreign);
    return entries;
  };
  const swept: string[] = [];
  p.adaptor.onLanded((change) => { if (change.deleted) swept.push(change.title); });
  p.shut(false);
  await p.idle(); await new Promise((resolve) => setTimeout(resolve, 60)); await p.idle();
  expect(ofType(p.island.messages, "port:snapshot").flatMap((msg) => msg.held ?? [])).toEqual(["Still"]);
  expect([swept, p.wiki.getTiddlerText("Still")]).toEqual([[], "a peer's"]);
  await p.close();
});

test.skipIf(!!wikiSkip)("a-changed-face-says-so: the port that left with its face ends by a reset, and a face that stands again takes the waiting words", async () => {
  let face = { id: "alice" };
  const p = await page({ Page: "base" }, { faceOf: () => face });
  face = { id: "bob" };
  await p.island.defaultStore.put(rec("Page", "a peer's"), foreign);   // the entry finds the face gone, and nothing else would say so
  await pump();
  expect(ofType(p.island.messages, "port:reset").map((msg) => msg.reason)).toContain("face-changed");
  face = { id: "alice" };
  p.wiki.addTiddler(new p.Tiddler({ title: "New", text: "mine" }));
  for (let i = 0; i < 12 && (await p.held("New")) === undefined; i++) await p.idle();
  expect([await p.held("New"), p.wiki.getTiddlerText("Page"), p.adaptor.quiescent()]).toEqual(["mine", "a peer's", true]);
  await p.close();
});

test.skipIf(!!wikiSkip)("a-write-on-no-port-gets-an-answer: an island that holds no such port asks its holder to open again; CONTROL a closed port stays silent to its close", async () => {
  const island = await realPort({}, await bootTestWiki());
  await island.send({ type: "port:close", portId: "p" });
  expect(island.messages).toEqual([]);
  await island.send({ type: "port:write", portId: "p", txId: "t", records: [{ title: "Page", fields: { text: "mine" } }] } as never);
  expect(ofType(island.messages, "port:reset").map((msg) => msg.portId)).toEqual(["p"]);
  await island.close();
});
