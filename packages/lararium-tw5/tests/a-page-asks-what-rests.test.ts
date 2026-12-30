/** A session island (a page, a terminal's wiki) asks whether its words rest, as every island does: its own document holding a word promises nothing. */
import { createHash } from "node:crypto";
import { describe, expect, test, vi } from "vitest";
import { mkManifest, mkTeardown, type IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { WordsWait } from "@lararium/mesh/document-backend";
import { runSovereignKernel } from "../src/sovereign-kernel.js";
import { wikiSkip, skipNote } from "./test-wiki.js";
import { afterDispatch, shoreRig, turns, workingBag } from "./wiki-shore-rig.js";

const at = vi.hoisted(() => ({ adaptor: null as any, handle: null as any, flush: null as any }));
vi.mock("@lararium/mesh/island-repo-door", async (original) => ({
  ...await original<typeof import("@lararium/mesh/island-repo-door")>(),
  makeIslandRepo: () => ({ on: () => {}, flush: (ids: string[]) => at.flush(ids), shutdown: async () => {} }),
}));
vi.mock("../src/slot-wait.js", () => ({ waitForSlotDocument: async () => ({ outcome: "ready", handle: at.handle }) }));
vi.mock("../src/island-recipe.js", () => ({ layIslandComposition: () => ({}), standLayersOf: () => async () => {}, mountIslandShore: () => ({ adaptor: at.adaptor, stores: [] }), seedDrained: async () => {} }));
vi.mock("../src/island-seed.js", () => ({ readIslandSeed: async () => ({ preloads: [], titles: new Set(), release: () => [] }) }));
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
    const wiki = { getTiddlerText: () => "", filterTiddlers: () => [], tiddlerExists: () => false, addTiddler: () => {}, getModificationFields: () => ({}), addEventListener: () => {}, removeEventListener: () => {} };
    return { $tw: { wiki, hooks: { invokeHook: (_name: string, value: string[]) => value } } };
  }
  sendEa(wikiUri: string) { this.post({ type: "ea", wikiUri }); }
  teardown() {}
} }));
// The rig bridges its own wiki to the adaptor; the kernel's empty one needs none.
vi.mock("../src/outbound-bridge.js", async (original) => {
  const { bridgeWikiToAdaptor } = await original<typeof import("../src/outbound-bridge.js")>();
  return { bridgeWikiToAdaptor: (tw5: { $tw: { Tiddler?: unknown } }, adaptor: never) => tw5.$tw.Tiddler ? bridgeWikiToAdaptor(tw5 as never, adaptor) : () => {} };
});

const body = (text: string) => { const bytes = new TextEncoder().encode(text); return { bytes, cid: createHash("sha256").update(bytes).digest("hex") }; };
const core = body("core"), plugin = body('{"title":"plugin"}');

/** Stand a session island over the rig's adaptor; answers the hand that speaks to it. `hear` gets each message it posts. */
async function standing(url: string, hear: (message: { readonly type: string }) => void = () => {}): Promise<(message: unknown) => void> {
  let deliver!: (message: unknown) => void;
  const stands = Promise.withResolvers<void>();
  runSovereignKernel({
    listen: (hear) => { deliver = hear; }, resolveByCid: async (cid) => cid === core.cid ? core.bytes : plugin.bytes, readsContent: true,
    post: (message) => { hear(message); if (message.type === "ea") stands.resolve(); if (message.type === "fault") stands.reject(new Error(message.error)); },
  }, { onEa: async () => {}, onSignal: () => false, onHooAnu: async () => {} });
  const manifest = mkManifest("lar:///ha.ka.ba/wikis/shore-road", { addEventListener: () => {} } as unknown as IslandMsg_Manifest["docsPort"], { wikiSlug: "shore-road" }, { islandUrl: "automerge:oracle" } as never, core.cid, { pluginCids: [plugin.cid] });
  deliver({ ...manifest, view: true, resolved: { [workingBag]: url } });
  await stands.promise;
  return deliver;
}

describe.skipIf(wikiSkip)(`a session island asks what rests${skipNote}`, () => {
  test("a word whose vessel answers \"waits\" stays among the unsaved, and leaves once the answer reads rested", async () => {
    const quiet = vi.spyOn(console, "warn").mockImplementation(() => undefined), r = await shoreRig(), asked: string[] = [];
    let full = true;
    at.adaptor = r.adaptor; at.handle = r.handles[workingBag];
    at.flush = async (ids: string[]) => { asked.push(...ids); if (full) throw new AggregateError([new WordsWait("QuotaExceededError")]); };
    await standing(at.handle.url);
    await r.adaptor.armSeedCheckpoint();

    r.wiki.addTiddler(new r.Tiddler({ title: "High tide", text: "nowhere to rest" }));
    await afterDispatch();
    const said = await r.adaptor.titlesRested(["High tide"]);
    await turns();
    expect(r.adaptor.owedTitles()).toEqual(["High tide"]);
    expect(said).toMatchObject({ rested: false, code: "waits" });
    const alert = (): boolean => r.wiki.getTiddler("$:/temp/lares/alert/unsaved/High tide") !== undefined;
    expect(alert()).toBe(true);
    // Room came back after one refusal, though the page's own wave had landed meanwhile: the alert leaves with the receipt.
    full = false;
    expect(await r.adaptor.titlesRested(["High tide"])).toMatchObject({ rested: true });
    expect([r.adaptor.owedTitles(), alert()]).toEqual([[], false]);
    full = true;
    r.wiki.addTiddler(new r.Tiddler({ title: "High tide", text: "and full again" }));
    await afterDispatch();
    for (const _ of [1, 2]) expect(await r.adaptor.titlesRested(["High tide"])).toMatchObject({ rested: false, code: "waits" });
    // Another try asks again, and the alert stands while the vessel thinks: a notice drawn from it never blinks.
    expect(alert()).toBe(true);
    const refuse = at.flush, thinks = Promise.withResolvers<void>(), reached = Promise.withResolvers<void>();
    at.flush = async (ids: string[]) => { reached.resolve(); await thinks.promise; return refuse(ids); };
    const again = r.adaptor.titlesRested(["High tide"]);
    await reached.promise;
    expect(alert()).toBe(true);
    thinks.resolve();
    expect(await again).toMatchObject({ rested: false, code: "waits" });
    expect(alert()).toBe(true);
    full = false;
    expect(await r.adaptor.titlesRested(["High tide"])).toMatchObject({ rested: true });
    expect([r.adaptor.owedTitles(), alert()]).toEqual([[], false]);
    expect(new Set(asked)).toEqual(new Set([at.handle.documentId]));
    await r.stop();
    quiet.mockRestore();
  });

  test("a page whose vessel refuses its last words leaves all the same, naming them, and asks the vessel for no heads that never reach it", async () => {
    const quiet = [vi.spyOn(console, "warn").mockImplementation(() => undefined), vi.spyOn(console, "error").mockImplementation(() => undefined)], r = await shoreRig();
    at.adaptor = r.adaptor; at.handle = r.handles[workingBag];
    at.flush = async () => { throw new Error("the store stands closed"); };
    const asked: unknown[] = [], ended = Promise.withResolvers<string>();
    let deliver: (message: unknown) => void = () => {};
    deliver = await standing(at.handle.url, (message) => {
      if (message.type === "view:settle") { const { requestId, heads } = message as unknown as { requestId: string; heads: object }; asked.push(...Object.keys(heads)); if (Object.keys(heads).length === 0) deliver({ type: "view:settled", requestId, settled: true }); }
      if (message.type === "teardown:ack") ended.resolve("ack");
      if (message.type === "fault") ended.resolve((message as unknown as { error: string }).error);
    });
    await r.adaptor.armSeedCheckpoint();
    r.wiki.addTiddler(new r.Tiddler({ title: "After the lock", text: "no key seals it" }));
    await afterDispatch();
    deliver(mkTeardown());
    expect(await Promise.race([ended.promise, turns(200).then(() => "still waiting")])).toContain('"After the lock"');
    expect(asked).toEqual([]);
    for (const spy of quiet) spy.mockRestore();
  });
});
