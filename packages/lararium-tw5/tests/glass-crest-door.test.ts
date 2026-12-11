import { describe, expect, it } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import type { LarTiddlerChange } from "@lararium/mesh/tiddler-store";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { IslandAdaptor } from "../src/island-adaptor.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

type Land = (change: LarTiddlerChange) => void;
type Crest = <T>(run: (land: Land) => T) => T;

describe.skipIf(!!wikiSkip)(`glass landings cross the engine's crest door${skipNote}`, () => {
  it("a glass landing and a store landing for one title land in cause order through one crest door; one port message lands as one crest", async () => {
    const engine = await bootTestWiki();
    const lares = (engine.$tw as unknown as { lares: { applyNaluCrest: Crest } }).lares;
    const door = lares.applyNaluCrest.bind(lares);
    // Each crest the engine's door opens, with the titles its land hand (or the engine's applier inside it) wrote.
    const crests: Array<{ road: string; titles: string[] }> = [];
    let road = "store";
    const watched: Crest = (run) => door((land) => {
      const crest = { road, titles: [] as string[] };
      crests.push(crest);
      return run((change) => { crest.titles.push(change.title); land(change); });
    });
    lares.applyNaluCrest = watched;
    const wiki = engine.$tw.wiki as unknown as { getTiddler(title: string): { fields: Record<string, unknown> } | undefined };

    const listeners = new Set<(msg: any) => void>();
    const transport = { send() {}, onMessage(listener: (msg: any) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; } };
    let tx = 0;
    const glass = makeGlassPortAdaptor({ wiki: engine.$tw.wiki as never, Tiddler: engine.$tw.Tiddler as never, transport, portId: "p", wikiUri: "wiki",
      actor: "p", width: "full", mintTx: () => `tx-${++tx}`, crest: (run) => { road = "glass"; try { return lares.applyNaluCrest(run); } finally { road = "store"; } } });

    const bag = "lar:///ha.ka.ba/wikis/glass-crest/working";
    const memory = new MemoryTiddlerStore(bag);
    const composite = new CompositeStore();
    composite.addLayer({ bagId: bag, store: memory, writable: true });
    const shore = new IslandAdaptor(engine, composite as never, "glass-crest");
    shore.installLandingQueue(async () => {});
    shore.start();

    // CAUSE 1, the glass: one port message carrying two records lands as ONE crest.
    for (const hear of listeners) hear({ type: "port:changes", portId: "p", cursor: "c1", entries: [
      { title: "one/title", seq: 1, fields: { text: "glass" }, causedBy: [] },
      { title: "other/title", seq: 2, fields: { text: "beside" }, causedBy: [] },
    ] });
    expect(wiki.getTiddler("one/title")?.fields.text, "the glass landing stands").toBe("glass");
    // CAUSE 2, the store: the shore lands the same title after it.
    await memory.put({ tiddler: { title: "one/title", text: "store" } }, { kind: "crdt-remote", edgeIsland: "glass-crest-peer" });
    await shore.landingIdle();
    expect(wiki.getTiddler("one/title")?.fields.text, "the later cause stands last").toBe("store");

    const touching = crests.filter((crest) => crest.titles.includes("one/title"));
    expect(touching.map((crest) => crest.road), "both roads crossed the one door, in cause order").toEqual(["glass", "store"]);
    expect(touching[0]!.titles, "one port message landed as one crest").toEqual(["one/title", "other/title"]);
    glass.close();
    await shore.stop();
  });

  it("CONTROL: a glass adaptor with no crest door lands the same message bare", async () => {
    const engine = await bootTestWiki();
    const listeners = new Set<(msg: any) => void>();
    const transport = { send() {}, onMessage(listener: (msg: any) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; } };
    const glass = makeGlassPortAdaptor({ wiki: engine.$tw.wiki as never, Tiddler: engine.$tw.Tiddler as never, transport, portId: "p", wikiUri: "wiki",
      actor: "p", width: "full", mintTx: () => "tx" });
    for (const hear of listeners) hear({ type: "port:changes", portId: "p", cursor: "c1", entries: [{ title: "bare/title", seq: 1, fields: { text: "bare" }, causedBy: [] }] });
    expect((engine.$tw.wiki as unknown as { getTiddler(t: string): { fields: Record<string, unknown> } | undefined }).getTiddler("bare/title")?.fields.text).toBe("bare");
    glass.close();
  });
});
