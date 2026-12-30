import { afterEach, describe, expect, it } from "vitest";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { pump, realPort, WORKING } from "./record-port-real-rig.js";
import { ENGINE_WAITING_ALERT_TITLE } from "../src/engine-watch.js";
import { PLUGIN_WAITING_ALERT_PREFIX, PLUGINS_RIDING_CANON_PREFIX, pluginLeftAlertTitle } from "../src/plugin-watch.js";

type Rig = Awaited<ReturnType<typeof realPort>>;
const opened: Rig[] = [];
afterEach(async () => { for (const rig of opened.splice(0)) await rig.close(); });

async function glass(width: "full" = "full", seed?: { title: string; text: string }) {
  const island = await bootTestWiki();
  const wiki = await bootTestWiki();
  const rig = await realPort({}, island);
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

  it("a person closes the alert: it leaves this page, nothing crosses, and the island's own word still moves it", async () => {
    const g = await glass();
    await g.rig.composite.put({ tiddler: { title: WAITS, text: "one waits", tags: "$:/tags/Alert" } }, island);
    await g.settle();
    const before = g.sent.length;
    g.wiki.wiki.deleteTiddler(WAITS);
    await g.settle();
    expect(g.sent.slice(before)).toEqual([]);
    expect((await g.rig.composite.get(WAITS))?.tiddler["text"]).toBe("one waits");
    await g.rig.composite.put({ tiddler: { title: WAITS, text: "another waits", tags: "$:/tags/Alert" } }, island);
    await g.settle();
    expect(g.wiki.wiki.getTiddlerText(WAITS)).toBe("another waits");
    await g.rig.composite.tombstoneInBag(WORKING, WAITS, island);
    await g.settle();
    expect(g.wiki.wiki.getTiddler(WAITS)).toBeUndefined();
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
  it("canon-word-rests-beside: the page keeps the herm's word apart from the fields, paints again when the word alone moves, and hands a save the fields alone", async () => {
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
    await g.rig.composite.put({ tiddler: { title: "Fresh", text: "typed and unanswered" } }, { kind: "tw-local", instanceId: "foreign" });
    await g.settle();
    expect(g.adaptor.bagOf("Fresh")).toBe(WORKING);
    // The word alone moves: the title paints again by a shadow change, and nothing leaves on the port.
    const before = g.sent.length;
    changes.length = 0;
    g.deliver({ type: "port:changes", portId: "p", entries: [{ title: "lar:///t/page#/part", fields: { text: "a part" }, bag: WORKING, canon: "edited" }] });
    await g.settle();
    expect(changes.some(moved => moved["lar:///t/page#/part"]?.shadow === true && !moved["lar:///t/page#/part"]?.normal)).toBe(true);
    expect(g.sent.slice(before)).toEqual([]);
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
    // The copy a save weighs itself against holds the fields alone.
    expect(g.adaptor.arrived("lar:///t/page")).toMatchObject({ fields: { text: "canon's words" } });
    expect(Object.keys(g.adaptor.arrived("lar:///t/page")!.fields)).not.toContain("canon");
  });
  it("glass-echo-lands-once: words typed here and told back as they stand fire no peer edit; CONTROL another hand's words fire one", async () => {
    const g = await glass(), foreign = { kind: "tw-local", instanceId: "foreign" } as const;
    let lands = 0;
    g.adaptor.onPeerEdit(({ title }) => { if (title === "Page") lands++; });
    const before = g.sent.length;
    g.wiki.setTiddler({ title: "Page", text: "local" });
    await g.settle();
    expect(g.sent.slice(before), "a hand's words leave by no port").toEqual([]);
    await g.rig.composite.put({ tiddler: { title: "Page", text: "local" } }, foreign);
    await g.settle();
    expect([lands, g.wiki.wiki.getTiddler("Page")?.fields.text, g.adaptor.bagOf("Page")]).toEqual([0, "local", WORKING]);
    await g.rig.composite.put({ tiddler: { title: "Page", text: "peer" } }, foreign);
    await g.settle();
    expect([lands, g.wiki.wiki.getTiddler("Page")?.fields.text]).toEqual([1, "peer"]);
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
    const before = g.sent.length;
    g.wiki.setTiddler({ title: "$:/temp/local", text: "private" });
    await g.settle();
    expect(g.sent.slice(before)).toEqual([]);
    expect(peers).toEqual(["Page"]);
  });

  it("a landing sends nothing back", async () => {
    const g = await glass("full", { title: "Page", text: "landed" });
    expect(g.sent.map(({ type }) => type)).toEqual(["port:open", "port:presence"]);
    expect(g.wiki.wiki.getTiddler("Page")?.fields.text).toBe("landed");
  });
});
