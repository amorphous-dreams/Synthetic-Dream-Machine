/**
 * An island whose canon arrived in part starts, tries again when somebody asks for a page that lacks or the vessel says a body came,
 * and never trades a whole floor for a partial one. The kernel runs whole; the engine, the shore and the synced document stand in as fakes.
 */
import { createHash } from "node:crypto";
import { expect, test, vi } from "vitest";
import type { FloorHold } from "@lararium/mesh/floor-bag";
import { floorEnvelopeCid } from "@lararium/mesh/floor-envelope";
import { GENESIS_FLOOR_TIDDLER, cutFloor, floorCutMembers } from "@lararium/mesh/floor-manifest";
import { publishFloorMounts } from "@lararium/mesh/floor-pin";
import { mkManifest, type IslandMsg_Manifest, type IslandToVesselMsg } from "@lararium/mesh/island-protocol";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import type { IslandContext } from "../src/island-context.js";
import { runSovereignKernel } from "../src/sovereign-kernel.js";

const fake = vi.hoisted(() => ({ handle: null as any, hold: null as any, ready: [] as { slot: string }[], asks: new Map<string, (title: string) => void>() }));
vi.mock("@lararium/mesh/island-repo-door", async (original) => ({ ...await original<object>(), makeIslandRepo: () => ({ on: () => {}, flush: async () => {}, shutdown: async () => {} }), replicaHeads: () => ["head-1"] }));
vi.mock("../src/slot-wait.js", () => ({ waitForSlotDocument: async () => ({ outcome: "ready", handle: fake.handle }) }));
vi.mock("../src/island-recipe.js", () => ({
  layIslandComposition: (input: { floorBags: unknown }) => { fake.hold = input.floorBags; fake.ready = (input as { ready?: { slot: string }[] }).ready ?? []; return {}; },
  standLayersOf: () => async () => {}, mountIslandShore: () => ({ adaptor: { routesSave: () => true, keepInEngine: () => {}, stop: async () => [] }, stores: [] }), seedDrained: async () => {},
}));
vi.mock("../src/island-seed.js", () => ({ readIslandSeed: async () => ({ preloads: [], titles: new Set(), release: () => [] }) }));
vi.mock("../src/outbound-bridge.js", () => ({ bridgeWikiToAdaptor: () => () => {} }));
vi.mock("../src/island-kernel.js", () => ({ IslandKernel: class {
  constructor(private post: (m: unknown) => void) {}
  async bootTw5(_uri: unknown, _bytes: unknown, _plugins: unknown, opts: { onInstance(instance: Record<string, unknown>): void }) {
    const instance: Record<string, unknown> = {};
    opts.onInstance(instance);
    const stand = instance["larariumWritableStand"] as () => Promise<unknown>;
    delete instance["larariumWritableStand"];
    await stand();
  }
  tw5() {
    const wiki = { getTiddlerText: () => "", filterTiddlers: () => [], tiddlerExists: () => false, addTiddler: () => {}, getModificationFields: () => ({}), addEventListener: (type: string, fn: (title: string) => void) => { fake.asks.set(type, fn); } };
    return { $tw: { wiki, hooks: { invokeHook: (_name: string, value: string[]) => value } } };
  }
  sendEa(wikiUri: string) { this.post({ type: "ea", wikiUri }); }
  teardown() {}
} }));

const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const CORE = new TextEncoder().encode("core"), PLUGIN = new TextEncoder().encode('{"title":"plugin"}');
const HERE = "lar:///ha.ka.ba/lares/here", LACKS = "lar:///ha.ka.ba/lares/lacks";
const recordOf = (title: string, text: string) => ({ tiddler: { title, text } }) as LarTiddlerRecord;
const cutOf = (words: Record<string, string>) => cutFloor({
  bags: { lararium: Object.fromEntries(Object.entries(words).map(([title, text]) => [title, recordOf(title, text)])) },
  engine: sha(CORE), plugins: "f".repeat(64),
});

test("a lacking page keeps no wiki dark: the island starts, an ask brings the page, and a whole floor outstays a partial next one", async () => {
  const first = cutOf({ [HERE]: "one", [LACKS]: "two" }), next = cutOf({ [HERE]: "one, moved", [LACKS]: "two" });
  const shore = new Map<string, Uint8Array>([[sha(CORE), CORE], [sha(PLUGIN), PLUGIN]]);
  const land = (cut: typeof first, but?: string) => { const { mount, envelopes } = floorCutMembers(cut); for (const { cid, bytes } of [...mount, ...envelopes]) if (cid !== but) shore.set(cid, bytes); };
  land(first, floorEnvelopeCid(recordOf(LACKS, "two")));

  const doc = { blobs: {}, tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { title: GENESIS_FLOOR_TIDDLER, cid: first.manifestCid } } } as Record<string, unknown> };
  const hears = new Set<() => void>();
  fake.handle = { documentId: "oracle", doc: () => doc, on: (_e: string, fn: () => void) => { hears.add(fn); }, off: (_e: string, fn: () => void) => { hears.delete(fn); }, change: (fn: (d: unknown) => void) => { fn(doc); for (const hear of hears) hear(); } };
  const refused: string[] = [];
  let deliver!: (message: unknown) => void;
  await new Promise<void>((ready, fault) => {
    runSovereignKernel({
      listen: (listener) => { deliver = listener; },
      resolveByCid: async (cid) => shore.get(cid) ?? null,
      post: (message: IslandToVesselMsg) => { if (message.type === "ea") ready(); if (message.type === "fault") fault(new Error(message.error)); },
    }, { onEa: (ctx: IslandContext) => { ctx.floorFollow!((_floor, why) => { refused.push(why); }); }, onSignal: () => false, onHooAnu: () => {} });
    deliver(mkManifest("lar:///test.kernel.arrives/wiki", { addEventListener() {} } as unknown as IslandMsg_Manifest["docsPort"], { wikiSlug: "herm" }, { islandUrl: "automerge:oracle", workingUrl: "automerge:working" }, sha(CORE), { pluginCids: [sha(PLUGIN)] }));
  });

  const hold = fake.hold as FloorHold;
  const reads = (title: string) => hold.bags().find((bag) => bag.has(title))?.read(title)?.tiddler.text;
  const lacks = () => hold.arriving().flatMap((bag) => bag.arriving!.titles);
  expect([reads(HERE), reads(LACKS), lacks()]).toEqual(["one", undefined, [LACKS]]);

  land(first);
  fake.asks.get("lares-page-awaited")!(LACKS);
  await vi.waitFor(() => expect([reads(LACKS), lacks()]).toEqual(["two", []]));

  // The next floor moves one page whose bytes lack: the standing floor answers on, no refusal sounds, and the vessel's word brings it.
  land(next, floorEnvelopeCid(recordOf(HERE, "one, moved")));
  await publishFloorMounts(fake.handle, ["herm"], () => next.manifestCid);
  await vi.waitFor(() => expect(lacks()).toEqual([HERE]));
  expect(reads(HERE)).toBe("one");
  land(next);
  deliver({ type: "cas:arrived" });
  await vi.waitFor(() => expect([reads(HERE), lacks()]).toEqual(["one, moved", []]));
  expect(refused).toEqual([]);
});

test("RED: a page that lands while the first mount still settles draws once the island stands, with no ask", async () => {
  const cut = cutOf({ [HERE]: "one", [LACKS]: "two" }), late = floorEnvelopeCid(recordOf(LACKS, "two"));
  const shore = new Map<string, Uint8Array>([[sha(CORE), CORE], [sha(PLUGIN), PLUGIN]]);
  const { mount, envelopes } = floorCutMembers(cut);
  for (const { cid, bytes } of [...mount, ...envelopes]) if (cid !== late) shore.set(cid, bytes);
  const doc = { blobs: {}, tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { title: GENESIS_FLOOR_TIDDLER, cid: cut.manifestCid } } } as Record<string, unknown> };
  fake.handle = { documentId: "oracle", doc: () => doc, on: () => {}, off: () => {}, change: () => {} };
  let deliver!: (message: unknown) => void, missed = 0;
  await new Promise<void>((ready, fault) => {
    runSovereignKernel({
      listen: (listener) => { deliver = listener; },
      resolveByCid: async (cid) => {
        const held = shore.get(cid) ?? null;
        if (cid === late && held === null) { missed += 1; shore.set(late, envelopes.find((each) => each.cid === late)!.bytes); deliver({ type: "cas:arrived" }); }
        return held;
      },
      post: (message: IslandToVesselMsg) => { if (message.type === "ea") ready(); if (message.type === "fault") fault(new Error(message.error)); },
    }, { onEa: (ctx: IslandContext) => { ctx.floorFollow!(() => {}); }, onSignal: () => false, onHooAnu: () => {} });
    deliver(mkManifest("lar:///test.kernel.early/wiki", { addEventListener() {} } as unknown as IslandMsg_Manifest["docsPort"], { wikiSlug: "herm" }, { islandUrl: "automerge:oracle", workingUrl: "automerge:working" }, sha(CORE), { pluginCids: [sha(PLUGIN)] }));
  });
  const hold = fake.hold as FloorHold;
  await vi.waitFor(() => expect(hold.arriving()).toEqual([]));
  expect(hold.bags().find((bag) => bag.has(LACKS))?.read(LACKS)?.tiddler.text).toBe("two");
  expect(missed, "CONTROL: the first look missed it").toBe(1);
});

test("a face's canon stands at its unworn wiki's first answer, and waits past it only on the island that holds the keys", async () => {
  const cut = cutOf({ [HERE]: "one" }), canonBag = "lar:///ha.ka.ba/bags/daemon-sibling";
  const shore = new Map<string, Uint8Array>([[sha(CORE), CORE], [sha(PLUGIN), PLUGIN]]);
  const { mount, envelopes } = floorCutMembers(cut);
  for (const { cid, bytes } of [...mount, ...envelopes]) shore.set(cid, bytes);
  const doc = { blobs: {}, tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { title: GENESIS_FLOOR_TIDDLER, cid: cut.manifestCid } } } as Record<string, unknown> };
  fake.handle = { documentId: "oracle", doc: () => doc, on: () => {}, off: () => {}, change: () => {} };
  const laidWith = async (daemonAuth?: IslandMsg_Manifest["daemonAuth"]): Promise<string[]> => {
    let deliver!: (message: unknown) => void, laid: string[] = [];
    await new Promise<void>((ready, fault) => {
      runSovereignKernel({
        listen: (listener) => { deliver = listener; }, resolveByCid: async (cid) => shore.get(cid) ?? null,
        post: (message: IslandToVesselMsg) => { if (message.type === "fault") fault(new Error(message.error)); },
      // The first answer itself, before whatever joins behind it.
      }, { onEa: () => { laid = fake.ready.map(({ slot }) => slot); ready(); }, onSignal: () => false, onHooAnu: () => {} });
      const manifest = mkManifest("lar:///test.kernel.hat/wiki", { addEventListener() {} } as unknown as IslandMsg_Manifest["docsPort"], { wikiSlug: "daemon", canonBag } as IslandMsg_Manifest["recipe"], { islandUrl: "automerge:oracle", workingUrl: "automerge:working", canonUrl: "automerge:canon" }, sha(CORE), { pluginCids: [sha(PLUGIN)] });
      deliver(daemonAuth === undefined ? manifest : { ...manifest, daemonAuth });
    });
    return laid;
  };
  expect(await laidWith()).toContain(canonBag);
  expect(await laidWith({ placeVerifyingKey: "0".repeat(64) } as NonNullable<IslandMsg_Manifest["daemonAuth"]>)).not.toContain(canonBag);
});
