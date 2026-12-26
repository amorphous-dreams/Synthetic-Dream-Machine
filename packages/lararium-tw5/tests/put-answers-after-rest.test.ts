/**
 * put-answers-after-rest — `lares put` on a wiki seat answers only once the title sits on disk (ruling 2026-12-09,
 * "acknowledge only after durable"; no clock decides).
 *
 *   PR1 — the answer waits for the vessel's flush: the working document as the flush took it holds the title the moment the put
 *         answers. CONTROL: what had flushed when `wiki.addTiddler` returned holds no trace of it.
 *   PR2 — a vessel whose flush throws turns the answer `rested: false`, naming its reason.
 *   PR3 — a shore with no receipt capability answers `rested: false` by name: no vessel store answered for the record.
 *
 * A real engine boots here (`bootTestWiki`), with the real recipe, the real adaptor and the real bridge; the island's Repo reaches
 * the vessel's backend through a port, so the receipt's flush ends at the vessel.
 */
import { afterEach, describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { makeIslandRepo, serveIsland } from "@lararium/mesh/island-repo-door";
import { seedDrained } from "../src/island-recipe.js";
import { bridgeWikiToAdaptor } from "../src/outbound-bridge.js";
import { makeReceiptCapability } from "../src/receipt.js";
import { makeTiddlerPutReactor } from "../src/tiddler-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { standIslandOverSeed } from "./island-over-seed.js";

/**
 * The vessel's backend: each flush copies what the working document held at that moment, so `rested` reads as the bytes a
 * process killed this instant keeps. `refuse` names the reason a flush throws.
 */
class Vessel extends MemoryBackend {
  refuse: string | null = null;
  rested: Record<string, unknown> = {};
  read: () => LarDoc | undefined = () => undefined;
  override async flush(ids?: Parameters<MemoryBackend["flush"]>[0]): Promise<void> {
    if (this.refuse !== null) throw new Error(this.refuse);
    await super.flush(ids);
    this.rested = { ...(this.read()?.tiddlers ?? {}) };   // a document snapshot never changes under its reader
  }
}

const SLUG = "daemon";
const WORKING = wikiSlotUri(SLUG, "working");
const POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";

const downs: Array<() => Promise<void> | void> = [];
afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });

const turns = async (n = 16): Promise<void> => { for (let i = 0; i < n; i++) await new Promise<void>((resolve) => setImmediate(resolve)); };
const ctx = (): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: `r-${Math.random()}` } as VerbContext["invocation"], cap: async () => ({ ok: true }) });

async function rig(vessel: "store" | "none" | { readonly refuse: string }) {
  const backend = new Vessel();
  const host = openRepo({ backend });
  const { port1, port2 } = new MessageChannel();
  const stopService = serveIsland(host, port1, () => true);
  const island = makeIslandRepo({ docsPort: port2 });
  downs.push(async () => { stopService(); port1.close(); port2.close(); await host.shutdown(); });
  const canon = await island.create<LarDoc>(emptyLarDoc());
  const working = await island.create<LarDoc>(emptyLarDoc());
  await island.flush();
  backend.read = () => working.doc();
  const composite = new CompositeStore();
  const { tw5: engine, adaptor } = await standIslandOverSeed({ composite, recipe: { wikiSlug: SLUG }, ready: [{ slot: wikiBagUri(SLUG), handle: canon }] });
  const stop = bridgeWikiToAdaptor(engine, adaptor);
  downs.push(async () => { await adaptor.stop(); stop(); });
  await seedDrained(engine);
  composite.addLayer({ bagId: WORKING, store: new AutomergeDocStore(working, WORKING), writable: true, defaultWritable: true }, composite.layerIndexOf(wikiBagUri(SLUG)) + 1);
  await composite.put({ tiddler: { title: POINTER, text: WORKING } }, { kind: "canon-hydrate", receipt: "test-attach" }, { bag: wikiSlotUri(SLUG, "temp") });
  await turns(32);
  await adaptor.boundary().catch(() => {});
  await turns(32);
  if (typeof vessel === "object") backend.refuse = vessel.refuse;
  if (vessel !== "none") {
    adaptor.caps = { receipt: makeReceiptCapability({
      flush: (ids) => island.flush([...ids] as never),
      handles: () => new Map([[WORKING, working], [wikiBagUri(SLUG), canon]]),
    }) };
  }
  const put = (title: string, text: string): Promise<Record<string, unknown>> =>
    makeTiddlerPutReactor({ composite, tw5: engine })({ recipe: "default", title, text }, ctx()) as Promise<Record<string, unknown>>;
  /** The title's text in a copy of the working document. */
  const textIn = (tiddlers: Record<string, unknown>, title: string): string | undefined => {
    const record = tiddlers[title];
    return record === undefined ? undefined : tiddlerText(record as never) ?? undefined;
  };
  return { engine, adaptor, backend, put, textIn };
}

describe.skipIf(wikiSkip)(`lares put answers only after durable${skipNote}`, () => {
  test("PR1 — kill-after-answer keeps the edit; CONTROL: the old answer point (addTiddler returned) held nothing on disk", async () => {
    const r = await rig("store");
    const title = "lar:///t/put/rests";
    const wiki = (r.engine as unknown as { $tw: { wiki: { addTiddler(t: unknown): void } } }).$tw.wiki;
    const add = wiki.addTiddler.bind(wiki);
    let atAdd: Record<string, unknown> | null = null;
    wiki.addTiddler = (t: unknown) => { add(t); const fields = (t as { fields?: { title?: string } }).fields ?? (t as { title?: string }); if (fields.title === title) atAdd ??= r.backend.rested; };
    const answer = await r.put(title, "kept across the kill");
    const atAnswer = r.backend.rested;
    expect(answer).toMatchObject({ decision: "put", rested: true });
    expect(answer["restWhy"]).toBeUndefined();
    expect(r.textIn(atAnswer, title)).toBe("kept across the kill");
    expect(atAdd).not.toBeNull();
    expect(r.textIn(atAdd!, title)).toBeUndefined();
  });

  test("PR2 — a vessel that refuses the receipt answers rested:false and names its reason", async () => {
    const r = await rig({ refuse: "save-rests-in-memory: doc-x (1 save(s) held save-unbooked) rests in memory alone" });
    const answer = await r.put("lar:///t/put/held", "held in memory");
    expect(answer).toMatchObject({ decision: "put", rested: false });
    expect(String(answer["restWhy"])).toMatch(/save-rests-in-memory: doc-x .*save-unbooked/);
  });

  test("PR4 — the answer says a file stands only where the projector's reading says so, and names the title that got none", async () => {
    const r = await rig("store");
    r.adaptor.seatFileReader(async (title) => (title.includes("/filed") ? { files: ["/bags/x/filed.mem"] } : { why: `the siting law owns no file for ${title}` }));
    const filed = await r.put("lar:///t/put/filed", "has a file");
    expect(filed).toMatchObject({ decision: "put", rested: true, filed: true });
    expect(filed["noFile"]).toBeUndefined();
    const bare = await r.put("lar:///t/put/bare", "has none");
    expect(bare).toMatchObject({ decision: "put", rested: true, filed: false, noFile: [{ title: "lar:///t/put/bare", why: expect.stringContaining("owns no file") }] });
  });

  test("PR3 — a shore with no receipt capability answers rested:false by name", async () => {
    const r = await rig("none");
    const answer = await r.put("lar:///t/put/no-receipt", "nowhere to rest");
    expect(answer).toMatchObject({ decision: "put", rested: false });
    expect(String(answer["restWhy"])).toMatch(/no receipt capability/);
  });
});
