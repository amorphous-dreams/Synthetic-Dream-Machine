/** A wiki leaves only once its last words rest at the vessel, or it names what did not. */
import { createHash } from "node:crypto";
import { describe, expect, test, vi } from "vitest";
import { mkManifest, mkTeardown, type IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { runSovereignKernel, type IslandHostShore } from "../src/sovereign-kernel.js";
import type { IslandBehavior } from "../src/island-context.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";

const fake = vi.hoisted(() => ({ adaptor: null as any, handle: null as any, flush: null as any, repo: null as any, order: [] as string[] }));
vi.mock("@lararium/mesh/island-repo-door", async (original) => {
  const mesh = await original<typeof import("@lararium/mesh/island-repo-door")>();
  return { ...mesh, makeIslandRepo: () => fake.repo ?? ({ on: () => {}, flush: (ids: string[]) => fake.flush(ids), shutdown: async () => {} }), replicaHeads: () => ["head-1"] };
});
vi.mock("../src/slot-wait.js", () => ({ waitForSlotDocument: async () => ({ outcome: "ready", handle: fake.handle }) }));
// Wave zero: the composition lays before boot, the seed reads off it, and the shore mounts on the booted engine.
vi.mock("../src/island-recipe.js", () => ({ layIslandComposition: () => ({}), standLayersOf: () => async () => {}, mountIslandShore: () => ({ adaptor: fake.adaptor, stores: [] }), seedDrained: async () => {} }));
vi.mock("../src/island-seed.js", () => ({ readIslandSeed: async () => ({ preloads: [], titles: new Set(), release: () => [] }) }));
vi.mock("../src/outbound-bridge.js", () => ({ bridgeWikiToAdaptor: () => () => { fake.order.push("the bridge lets go"); } }));
vi.mock("../src/island-kernel.js", () => ({ IslandKernel: class {
  constructor(private post: (m: unknown) => void) {}
  async bootTw5(_uri: unknown, _bytes: unknown, _plugins: unknown, opts: { onInstance(instance: Record<string, unknown>): void }) {
    const instance: Record<string, unknown> = {};
    opts.onInstance(instance);
    const stand = instance.larariumWritableStand as () => Promise<unknown>;
    delete instance.larariumWritableStand;
    await stand();
  }
  // The engine the kernel opens its default story on once the seed drains: a wiki holding nothing, so the story opens empty.
  tw5() {
    const wiki = { getTiddlerText: () => "", filterTiddlers: () => [], tiddlerExists: () => false, addTiddler: () => {}, getModificationFields: () => ({}) };
    return { $tw: { wiki, hooks: { invokeHook: (_name: string, value: string[]) => value } } };
  }
  sendEa(wikiUri: string) { this.post({ type: "ea", wikiUri }); }
  teardown() {}
} }));

const TITLE = "lar:///test.teardown.drain/value";
const core = new TextEncoder().encode("core");
const hash = createHash("sha256").update(core).digest("hex");
const plugin = new TextEncoder().encode('{"title":"plugin"}');
// The plugin blob carries its pin as every blob does: its CID names its bytes.
const pluginCid = createHash("sha256").update(plugin).digest("hex");

/** Stand a wiki, then ask it to leave. Answers how its leaving ended, and the port's own closing. */
async function leaving(opts: { readonly flush: () => Promise<void>; readonly stop?: () => Promise<string[]>; readonly soleHand?: NonNullable<IslandHostShore["soleHand"]>; readonly held?: { readonly repo: unknown; readonly handle: unknown } }) {
  let deliver!: (message: unknown) => void;
  const port = Promise.withResolvers<() => void>(), stands = Promise.withResolvers<void>(), ended = Promise.withResolvers<string>();
  fake.flush = opts.flush;
  fake.repo = opts.held?.repo ?? null;
  fake.handle = opts.held?.handle ?? { documentId: "working-doc", doc: () => ({ blobs: {}, tiddlers: {} }) };
  fake.adaptor = { routesSave: () => true, keepInEngine: () => {}, caps: {}, receiptRequired: false, awaitWikiDispatch: async () => { fake.order.push("the wiki hands over"); }, stop: opts.stop ?? (async () => []) };
  const host: IslandHostShore = {
    ...(opts.soleHand ? { soleHand: opts.soleHand } : {}),
    listen: (listener) => { deliver = listener; },
    resolveByCid: async (cid) => cid === hash ? core : plugin,
    post: (message) => {
      if (message.type === "ea") stands.resolve();
      if (message.type === "teardown:ack") ended.resolve("ack");
      if (message.type === "fault") { ended.resolve(message.error); if (!message.error.startsWith("teardown-fault:")) stands.reject(new Error(message.error)); }
    },
  };
  const behavior: IslandBehavior = { onEa: async () => {}, onSignal: () => false, onHooAnu: async () => {} };
  runSovereignKernel(host, behavior);
  const docsPort = { addEventListener(type: string, listener: () => void) { if (type === "close") port.resolve(listener); } } as unknown as IslandMsg_Manifest["docsPort"];
  deliver(mkManifest("lar:///test.kernel.drain/wiki", docsPort, { wikiSlug: "daemon" }, { islandUrl: "automerge:oracle", workingUrl: "automerge:working" }, hash, { pluginCids: [pluginCid] }));
  await stands.promise;
  deliver(mkTeardown());
  return { ended: ended.promise, closePort: await port.promise };
}
/** Whether `word` stays unsettled after every turn already queued has run. */
const waits = (word: Promise<unknown>): Promise<boolean> => Promise.race([word.then(() => false), new Promise<boolean>((resolve) => { setImmediate(() => resolve(true)); })]);

describe("a wiki leaves once its last words rest", () => {
  test("a hand typed in the leaving's own breath crosses first: the wiki hands over, the bridge lets go, then the shore stops", async () => {
    fake.order.length = 0;
    const { ended } = await leaving({ flush: async () => {}, stop: async () => { fake.order.push("the shore stops"); return []; } });
    expect([await ended, fake.order]).toEqual(["ack", ["the wiki hands over", "the bridge lets go", "the shore stops"]]);
  });

  test("it waits for the vessel's store, then says so", async () => {
    const store = Promise.withResolvers<void>();
    const { ended } = await leaving({ flush: () => store.promise });
    expect(await waits(ended)).toBe(true);
    store.resolve();
    expect(await ended).toBe("ack");
  });

  test("words the store refused, and titles the shore still owes, reach the vessel by name in place of the ack", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await (await leaving({ flush: async () => { throw new Error("disk full"); } })).ended).toContain("the last heads of");
    expect(await (await leaving({ flush: async () => {}, stop: async () => [TITLE] })).ended).toContain(JSON.stringify(TITLE));
    warn.mockRestore();
  });

  test("words the store refused rest as the wiki leaves, and where it still refuses the vessel hears each title", async () => {
    const quiet = [vi.spyOn(console, "warn").mockImplementation(() => undefined), vi.spyOn(console, "error").mockImplementation(() => undefined)];
    for (const heals of [true, false]) {
      let full = false;
      const disk = new MemoryBackend(), store = disk.store.bind(disk);
      disk.store = async (id, batch) => { if (full) throw new Error("disk full"); await store(id, batch); };
      const repo = openRepo({ backend: disk }), handle = await repo.create<LarDoc>(emptyLarDoc());
      full = true;
      await handle.change((doc) => { (doc.tiddlers as Record<string, unknown>)["Seed"] = { tiddler: { title: "Seed", text: "one" } }; }).catch(() => {});
      full = !heals;
      const ended = await (await leaving({ flush: async () => {}, held: { repo, handle } })).ended;
      if (heals) expect(ended).toBe("ack"); else expect(ended).toContain('unsaved at teardown: "Seed"');
    }
    for (const spy of quiet) spy.mockRestore();
  });

  test("an act that never finished holds the leaving until the vessel's port closes, and no longer", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { ended, closePort } = await leaving({ flush: async () => {}, stop: async () => { fake.adaptor.caps.receipt.begin(); return []; } });
    expect(await waits(ended)).toBe(true);
    closePort();
    expect(await ended).toContain("teardown-fault:");
    warn.mockRestore();
  });

  test("the wiki's one hand goes back only after its words rest, and a hand that arrives later moves nothing", async () => {
    const store = Promise.withResolvers<void>(), given: string[] = [];
    let take = (): void => {};
    const { ended } = await leaving({ flush: () => store.promise, soleHand: (hand) => { given.push("asked"); take = hand; return () => { given.push("back"); }; } });
    expect([await waits(ended), given]).toEqual([true, ["asked"]]);
    store.resolve();
    expect([await ended, given]).toEqual(["ack", ["asked", "back"]]);
    expect(take).not.toThrow();
  });
});
