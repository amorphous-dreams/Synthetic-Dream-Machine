/**
 * A DELETE NAMES ITS MODE ON THE PORT, over a real wiki, its shore and two layers: `canon` beneath, `working` above. `reveal`
 * retracts the working record and the canon copy surfaces; `kapae` hides the canon copy, and a later write beneath stays hidden
 * (lar:///ha.ka.ba/lares/api/pono/recipe-layer-model#/delete-reveals-or-shadows).
 */
import { describe, expect, test } from "vitest";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { transactionDigest } from "../src/record-port-log.js";
import { AtomicMemoryStore } from "./atomic-memory-store.js";
import { refusedDeleteAlertTitle, standRefusedWords } from "../src/refused-words.js";
import { ofType, open, pump, realPort } from "./record-port-real-rig.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const foreign = { kind: "tw-local", instanceId: "foreign" } as const;
const rec = (title: string, text: string) => ({ tiddler: { title, text } });

/** `lent`: the layer beneath takes this port's deletes too, as a second writable layer does; a delete goes where the title stands topmost. */
async function layered(o: { top?: string; below?: string; lent?: true }) {
  const engine = await bootTestWiki(), canon = new AtomicMemoryStore("canon");
  const stands: { at?: (title: string) => string } = {};
  const r = await realPort({}, engine, o.lent ? { saveBagOf: () => "working", deleteBagOf: (title: string) => stands.at!(title) } : {});
  stands.at = (title) => r.composite.standsNow(title)?.bagId ?? "working";
  await r.composite.addLayer({ bagId: "canon", store: canon, writable: o.lent === true, defaultWritable: false }, 0);
  if (o.below !== undefined) await canon.put(rec("Map", o.below), foreign);
  if (o.top !== undefined) await r.defaultStore.put(rec("Map", o.top), foreign);
  await pump();
  let tx = 0;
  const leave = async (mode: "reveal" | "kapae") => {
    await r.send({ type: "port:write", portId: "p", txId: `t${++tx}`, records: [{ title: "Map", fields: {}, tombstone: true, mode }] });
    await pump();
    return ofType(r.messages, "port:written").at(-1)!;
  };
  const working = async () => { const held = await r.defaultStore.get("Map"); return held === null ? "absent" : held.meta?.deleted ? "kapae" : held.tiddler.text; };
  const entries = () => ofType(r.messages, "port:changes").flatMap((m) => m.entries).filter((e) => e.title === "Map").map((e) => e.deleted ? "gone" : e.fields["text"]);
  return { ...r, engine, canon, leave, working, entries, shows: () => engine.$tw.wiki.getTiddlerText("Map") };
}

/** Pages over one island, each a stock wiki behind its own port; `idle` runs every page's road until it rests. */
function pagesOver(r: Awaited<ReturnType<typeof layered>>) {
  const listeners = new Set<(msg: any) => void>();
  let read = 0, serial = 0, queue = Promise.resolve();
  const drain = () => { for (; read < r.messages.length; read++) for (const listener of [...listeners]) listener(r.messages[read]); };
  const idle = async () => { for (let i = 0; i < 8; i++) { await pump(); await queue; drain(); } };
  const stand = async (portId: string) => {
    const page = await bootTestWiki();
    const glass = makeGlassPortAdaptor({ wiki: page.wiki as never, Tiddler: page.$tw.Tiddler as never, portId, wikiUri: "wiki", actor: portId, width: "full", mintTx: () => `${portId}-${++serial}`,
      transport: { send(msg) { queue = queue.then(() => r.send(msg as { type: string })).then(drain); }, onMessage(l) { listeners.add(l); return () => { listeners.delete(l); }; } } });
    const words = standRefusedWords(page.$tw as never);
    glass.onRefused(words.keep);
    await idle();
    return { wiki: page.wiki as any, $tw: page.$tw as any, glass, close: () => { words.stop(); glass.close(); } };
  };
  return { stand, idle };
}

/** An alert as the page's own alert template reads it: over the alert as the current tiddler. */
const shown = (page: { wiki: any }, title: string): string => page.wiki.renderTiddler("text/plain", title, { variables: { currentTiddler: title } });

describe.skipIf(!!wikiSkip)(`a delete names its mode on the port${skipNote}`, () => {
  test("port-reveal-surfaces-the-lower-copy: the working record retracts, the wiki and every port read the canon copy", async () => {
    const r = await layered({ top: "mine", below: "canon" });
    await r.send(open);
    expect(await r.leave("reveal")).toMatchObject({ status: "applied" });
    expect([await r.working(), r.shows(), r.entries()]).toEqual(["absent", "canon", ["canon"]]);
    await r.close();
  });

  test("port-kapae-hides-the-lower-copy, and a later write beneath stays hidden from the wiki and from every port", async () => {
    const r = await layered({ top: "mine", below: "canon" });
    await r.send(open);
    expect(await r.leave("kapae")).toMatchObject({ status: "applied" });
    expect([await r.working(), r.shows(), r.entries()]).toEqual(["kapae", undefined, ["gone"]]);
    await r.canon.put(rec("Map", "canon, added again"), foreign);
    await pump();
    expect([await r.working(), r.shows(), r.entries()]).toEqual(["kapae", undefined, ["gone"]]);
    await r.close();
  });

  test("port-kapae-over-nothing-beneath still stands, so the sender's word decides and never the layers", async () => {
    const r = await layered({ top: "mine" });
    await r.send(open);
    expect(await r.leave("kapae")).toMatchObject({ status: "applied" });
    expect(await r.working()).toBe("kapae");
    await r.close();
  });

  test("port-reveal-refuses-a-lower-record: where the topmost record rests beneath the layer this page writes, nothing moves; CONTROL: a kapae hides it, and a title no layer holds leaves quietly", async () => {
    const r = await layered({ below: "canon" });
    await r.send(open);
    expect(await r.leave("reveal")).toMatchObject({ status: "refused", reason: "reveal-top-unwritable" });
    expect([await r.working(), r.shows(), r.entries()]).toEqual(["absent", "canon", []]);
    expect(await r.leave("kapae")).toMatchObject({ status: "applied" });
    expect([await r.working(), r.shows()]).toEqual(["kapae", undefined]);
    await r.close();
    const none = await layered({});
    await none.send(open);
    expect(await none.leave("reveal")).toMatchObject({ status: "applied" });
    await none.close();
  });

  test("port-digest-reads-the-mode: one txId never carries both acts", () => {
    const of = (mode: "reveal" | "kapae") => transactionDigest([{ title: "Map", fields: {}, tombstone: true, mode }]);
    expect(of("reveal")).not.toBe(of("kapae"));
  });

  test("a page's own delete shows the copy beneath, and its hide leaves the page without one", async () => {
    const r = await layered({ top: "mine", below: "canon" }), page = await bootTestWiki();
    const listeners = new Set<(msg: any) => void>();
    let read = 0, serial = 0, queue = Promise.resolve();
    const drain = () => { for (; read < r.messages.length; read++) for (const listener of [...listeners]) listener(r.messages[read]); };
    const idle = async () => { for (let i = 0; i < 4; i++) { await pump(); await queue; drain(); } };
    const glass = makeGlassPortAdaptor({ wiki: page.wiki as never, Tiddler: page.$tw.Tiddler as never, portId: "g", wikiUri: "wiki", actor: "me", width: "full", mintTx: () => `tx-${++serial}`,
      transport: { send(msg) { queue = queue.then(() => r.send(msg as { type: string })).then(drain); }, onMessage(l) { listeners.add(l); return () => { listeners.delete(l); }; } } });
    await idle();
    expect(page.wiki.getTiddlerText("Map")).toBe("mine");
    page.wiki.deleteTiddler("Map");
    await idle();
    expect([page.wiki.getTiddlerText("Map"), await r.working()]).toEqual(["canon", "absent"]);
    const raised = glass.raiseKapae("Map");
    await idle();
    expect(await raised).toMatchObject({ status: "answered" });
    expect([page.wiki.getTiddlerText("Map"), await r.working(), r.shows()]).toEqual([undefined, "kapae", undefined]);
    glass.close(); await idle(); await r.close();
  });

  test("port-reveal-lowers-no-kapae: a hide another page raised stands over a stock delete", async () => {
    const r = await layered({ top: "mine", below: "canon" });
    await r.send(open);
    expect(await r.leave("kapae")).toMatchObject({ status: "applied" });
    expect(await r.leave("reveal")).toMatchObject({ status: "refused", reason: "reveal-over-kapae" });
    expect([await r.working(), r.shows()]).toEqual(["kapae", undefined]);
    await r.close();
  });

  test("port-two-deletes-take-one-copy: two pages delete the copy both read, the second finds that layer empty and the layer beneath keeps its own; CONTROL: a delete made after reading that copy takes it", async () => {
    const r = await layered({ top: "mine", below: "beneath", lent: true });
    const { stand, idle } = pagesOver(r), a = await stand("a"), b = await stand("b");
    a.wiki.deleteTiddler("Map"); b.wiki.deleteTiddler("Map");
    await idle();
    expect(ofType(r.messages, "port:written").map((m) => [m.status, m.reason])).toEqual([["applied", undefined], ["applied", undefined]]);
    expect([await r.working(), (await r.canon.get("Map"))?.tiddler.text]).toEqual(["absent", "beneath"]);
    expect([a.wiki.getTiddlerText("Map"), b.wiki.getTiddlerText("Map")]).toEqual(["beneath", "beneath"]);
    expect(b.wiki.filterTiddlers("[tag[$:/tags/Alert]]")).toEqual([]);
    b.wiki.deleteTiddler("Map");
    await idle();
    expect(ofType(r.messages, "port:written").at(-1)).toMatchObject({ status: "applied" });
    expect(await r.canon.get("Map")).toBe(null);
    a.close(); b.close(); await idle(); await r.close();
  });

  test("port-unnamed-reveal-takes-the-top-copy and leaves the one beneath, and a load answers the layer", async () => {
    const r = await layered({ top: "mine", below: "beneath", lent: true });
    await r.send(open);
    await r.send({ type: "port:ask", portId: "p", askId: "l", kind: "load", subject: "Map", fields: ["text"] });
    await pump();
    expect(ofType(r.messages, "port:answer").at(-1)?.result).toMatchObject([{ title: "Map", bag: "working" }]);
    expect(await r.leave("reveal")).toMatchObject({ status: "applied" });
    expect([await r.working(), (await r.canon.get("Map"))?.tiddler.text]).toEqual(["absent", "beneath"]);
    await r.close();
  });

  test("port-reveal-passes-an-unread-layer: a page names its mode, so a layer this composition could not reach holds up no reveal", async () => {
    const r = await layered({ top: "mine" });
    r.composite.markUnreached(["working", "far"], ["far"]);
    expect(r.composite.unknownBeneath("working")).toBe(true);
    await r.send(open);
    expect(await r.leave("reveal")).toMatchObject({ status: "applied" });
    expect(await r.working()).toBe("absent");
    await r.close();
  });

  test("page-refused-delete-says-why: a delete of a copy beneath stands the tiddler back beside an alert that names the hide", async () => {
    const r = await layered({ below: "canon" }), { stand, idle } = pagesOver(r), page = await stand("a");
    page.wiki.deleteTiddler("Map");
    await idle();
    expect(page.wiki.getTiddlerText("Map")).toBe("canon");
    const alert = page.wiki.getTiddler(refusedDeleteAlertTitle("Map"));
    expect(alert?.fields).toMatchObject({ tags: ["$:/tags/Alert"], reason: "reveal-top-unwritable", "refused-title": "Map" });
    const read = shown(page, refusedDeleteAlertTitle("Map"));
    expect(read).toContain("Map was not deleted");
    expect(read).toContain("hide it here");
    // The hide takes the title off the page, and the alert goes with it.
    void page.glass.raiseKapae("Map");
    await idle();
    expect([page.wiki.getTiddlerText("Map"), page.wiki.getTiddler(refusedDeleteAlertTitle("Map"))]).toEqual([undefined, undefined]);
    page.close(); await idle(); await r.close();
  });

  /** A rename by TiddlyWiki's own editor: the navigator saves a draft whose title moved. */
  const rename = (page: Awaited<ReturnType<ReturnType<typeof pagesOver>["stand"]>>, to: string) => {
    const $tw = page.$tw as any, draft = "Draft of 'Map'";
    page.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", list: [draft] }));
    page.wiki.addTiddler(new $tw.Tiddler({ title: draft, text: "my words", "draft.of": "Map", "draft.title": to }));
    $tw.rootWidget ??= { dispatchEvent() {} };
    $tw.utils.confirm = () => true;   // the person lets the new title overwrite what stood there
    const root = $tw.wiki.makeWidget({ tree: [{ type: "navigator", attributes: { story: { type: "string", value: "$:/StoryList" }, history: { type: "string", value: "$:/HistoryList" } } }] }, { document: $tw.fakeDocument });
    root.render($tw.fakeDocument.createElement("div"), null);
    root.children[0].handleSaveTiddlerEvent({ type: "tm-save-tiddler", param: draft, tiddlerTitle: draft });
  };

  test.each([
    ["a new title", undefined],
    ["a title that stood already", "an older plan"],
  ])("page-rename-of-a-copy-beneath: %s keeps the words on screen, unsent, and the old tiddler stands back beside an alert; the next save of the new title lands alone", async (_why, stood) => {
    const r = await layered({ below: "canon" });
    if (stood) await r.defaultStore.put(rec("Plan", stood), foreign);
    const { stand, idle } = pagesOver(r), page = await stand("a");
    rename(page, "Plan");
    await idle();
    expect([page.wiki.getTiddlerText("Map"), page.wiki.getTiddlerText("Plan")]).toEqual(["canon", "my words"]);
    expect([(await r.composite.get("Plan"))?.tiddler.text, page.glass.unkeptDrafts()]).toEqual([stood, ["Plan"]]);
    expect(page.wiki.filterTiddlers("[tag[$:/tags/Alert]]").map((title: string) => shown(page, title)).join()).toContain("Map was not deleted");
    page.wiki.addTiddler(new (page.$tw.Tiddler as any)(page.wiki.getTiddler("Plan"), { caption: "again" }));
    await idle();
    expect([(await r.composite.get("Plan"))?.tiddler.text, page.glass.unkeptDrafts(), (await r.composite.get("Map"))?.tiddler.text]).toEqual(["my words", [], "canon"]);
    page.close(); await idle(); await r.close();
  });

  test.each(["hid", "deleted"])("page-rename-beside-a-peer: another page %s the old title first, so the old one stays gone and the new one stands with the words, in the house where the old was deleted and on screen alone, unsent, where it was hidden", async (how) => {
    const r = await layered({ top: "mine" }), { stand, idle } = pagesOver(r), a = await stand("a"), b = await stand("b");
    if (how === "hid") void b.glass.raiseKapae("Map"); else b.wiki.deleteTiddler("Map");
    await new Promise((resolve) => setTimeout(resolve, 0));
    rename(a, "Plan");
    await idle();
    expect([a.wiki.tiddlerExists("Map"), a.wiki.getTiddlerText("Plan")]).toEqual([false, "my words"]);
    expect([(await r.composite.get("Plan"))?.tiddler.text, a.glass.unkeptDrafts()]).toEqual(how === "hid" ? [undefined, ["Plan"]] : ["my words", []]);
    expect(await r.working()).toBe(how === "hid" ? "kapae" : "absent");
    a.close(); b.close(); await idle(); await r.close();
  });

  test("page-rename CONTROL: a rename of this wiki's own tiddler completes, one title stands and no alert rises; a later refused save of the new title stays on screen, and the old one stays gone", async () => {
    const r = await layered({ top: "mine" }), { stand, idle } = pagesOver(r), page = await stand("a");
    rename(page, "Plan");
    await idle();
    expect([page.wiki.getTiddlerText("Map"), page.wiki.getTiddlerText("Plan"), page.wiki.filterTiddlers("[tag[$:/tags/Alert]]")]).toEqual([undefined, "my words", []]);
    page.wiki.addTiddler(new (page.$tw.Tiddler as any)({ title: "Plan", text: "x".repeat(1_100_000) }));
    await idle();
    expect([page.wiki.tiddlerExists("Map"), page.wiki.getTiddlerText("Plan").length, page.glass.unkeptDrafts()]).toEqual([false, 1_100_000, ["Plan"]]);
    expect((await r.composite.get("Plan"))?.tiddler.text).toBe("my words");
    page.close(); await idle(); await r.close();
  });
});
