/**
 * put-answers-after-rest — `lares put` on a wiki seat answers only once the title sits on disk (ruling 2026-12-09,
 * "acknowledge only after durable"; no clock decides).
 *
 *   PR1 — kill-after-answer keeps the edit: the store's bytes, copied the moment the put answers (a process killed then
 *         keeps exactly these), reopen with the title in the working document. CONTROL: the bytes copied the moment
 *         `wiki.addTiddler` returned (the put's old answer point) hold no trace of it.
 *   PR2 — a vessel that refuses the receipt (a hold resting in memory) turns the answer `rested: false`, naming its reason.
 *   PR3 — a shore with no receipt capability answers `rested: false` by name: no vessel store answered for the record.
 *
 * A real engine boots here (`bootTestWiki`), with the real recipe, the real adaptor and the real bridge; the island and the
 * vessel share one Repo, so the receipt's flush writes the same store the copy reads.
 */
import { afterEach, describe, expect, test } from "vitest";
import { createRequire } from "node:module";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { wireIdentityOf } from "@lararium/mesh/wire-identity-door";
import { receiptInStore } from "@lararium/mesh/receipt-with-heads";
import { type Repo as RepoType, type StorageAdapterInterface } from "@lararium/mesh/automerge";
import { seedDrained } from "../src/island-recipe.js";
import { bridgeWikiToAdaptor } from "../src/outbound-bridge.js";
import { makeReceiptCapability } from "../src/receipt.js";
import { makeTiddlerPutReactor } from "../src/tiddler-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { standIslandOverSeed } from "./island-over-seed.js";

const meshRequire = createRequire(import.meta.resolve("@lararium/mesh"));
const Repo = meshRequire("@automerge/automerge-repo").Repo as new (options: { storage?: StorageAdapterInterface; peerId?: string; network: unknown[] }) => RepoType;
type StorageKey = string[];
type Chunk = { key: StorageKey; data: Uint8Array | undefined };

class DiskStore implements StorageAdapterInterface {
  readonly entries = new Map<string, { key: StorageKey; data: Uint8Array }>();
  async load(key: StorageKey) { return this.entries.get(key.join("\u0000"))?.data; }
  async save(key: StorageKey, data: Uint8Array) { this.entries.set(key.join("\u0000"), { key: [...key], data: Uint8Array.from(data) }); }
  async remove(key: StorageKey) { this.entries.delete(key.join("\u0000")); }
  async loadRange(prefix: StorageKey): Promise<Chunk[]> { return [...this.entries.values()].filter((r) => prefix.every((p, i) => r.key[i] === p)); }
  async removeRange(prefix: StorageKey) { for (const [name, r] of [...this.entries]) if (prefix.every((p, i) => r.key[i] === p)) this.entries.delete(name); }
  /** The bytes a process killed this instant keeps. */
  killedNow(): DiskStore { const kept = new DiskStore(); for (const [name, r] of this.entries) kept.entries.set(name, { key: [...r.key], data: Uint8Array.from(r.data) }); return kept; }
}

const FACE = "persona-group-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const SLUG = "daemon";
const WORKING = wikiSlotUri(SLUG, "working");
const POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";

const downs: Array<() => Promise<void> | void> = [];
afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });

const turns = async (n = 16): Promise<void> => { for (let i = 0; i < n; i++) await new Promise<void>((resolve) => setImmediate(resolve)); };
const ctx = (): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: `r-${Math.random()}` } as VerbContext["invocation"], cap: async () => ({ ok: true }) });

/** The vessel's answer to a receipt ask: its own refusal where `refuse` names one, else the one receipt helper over the Repo. */
type Vessel = (documentIds: readonly string[]) => Promise<void>;

async function rig(vessel: "store" | "none" | { readonly refuse: string }) {
  const disk = new DiskStore();
  const wire = wireIdentityOf({ store: disk, face: FACE });
  const repo = new Repo({ storage: wire.storage, peerId: wire.peerId, network: [] });
  downs.push(() => repo.shutdown());
  const canon = repo.create<LarDoc>(emptyLarDoc());
  const working = repo.create<LarDoc>(emptyLarDoc());
  await repo.flush();
  const composite = new CompositeStore();
  const { tw5: engine, adaptor } = await standIslandOverSeed({ composite, recipe: { wikiSlug: SLUG }, ready: [{ slot: wikiBagUri(SLUG), handle: canon }], wear: wire });
  const stop = bridgeWikiToAdaptor(engine, adaptor);
  downs.push(async () => { await adaptor.stop(); stop(); });
  await seedDrained(engine);
  composite.addLayer({ bagId: WORKING, store: new AutomergeDocStore(working, WORKING, { wear: wire }), writable: true, defaultWritable: true }, composite.layerIndexOf(wikiBagUri(SLUG)) + 1);
  await composite.put({ tiddler: { title: POINTER, text: WORKING } }, { kind: "canon-hydrate", receipt: "test-attach" }, { bag: wikiSlotUri(SLUG, "temp") });
  await turns(32);
  await adaptor.boundary().catch(() => {});
  await turns(32);
  if (vessel !== "none") {
    const answer: Vessel = typeof vessel === "object" ? async () => { throw new Error(vessel.refuse); } : (ids) => receiptInStore(repo, ids);
    adaptor.caps = { receipt: makeReceiptCapability({
      post: (m) => {
        if (m.type !== "receipt:request") return;
        const ask = m as unknown as { requestId: string; documentIds: string[] };
        void answer(ask.documentIds).then(
          () => adaptor.caps.receipt?.answer({ type: "receipt:issued", requestId: ask.requestId, issued: true }),
          (error: unknown) => adaptor.caps.receipt?.answer({ type: "receipt:issued", requestId: ask.requestId, issued: false, why: error instanceof Error ? error.message : String(error) }),
        );
      },
      handles: () => new Map([[WORKING, working], [wikiBagUri(SLUG), canon]]),
    }) };
  }
  const put = (title: string, text: string): Promise<Record<string, unknown>> =>
    makeTiddlerPutReactor({ composite, tw5: engine })({ recipe: "default", title, text }, ctx()) as Promise<Record<string, unknown>>;
  /** Reopen `bytes` as a fresh process would and read the title's text in the working document. */
  const reopened = async (bytes: DiskStore, title: string): Promise<string | undefined> => {
    const again = new Repo({ storage: bytes, network: [] });
    try {
      const doc = (await again.find<LarDoc>(working.url)).doc() as LarDoc;
      const record = doc.tiddlers[title];
      return record === undefined ? undefined : tiddlerText(record) ?? undefined;
    } finally { await again.shutdown(); }
  };
  return { engine, adaptor, disk, put, reopened };
}

describe.skipIf(wikiSkip)(`lares put answers only after durable${skipNote}`, () => {
  test("PR1 — kill-after-answer keeps the edit; CONTROL: the old answer point (addTiddler returned) held nothing on disk", async () => {
    const r = await rig("store");
    const title = "lar:///t/put/rests";
    const wiki = (r.engine as unknown as { $tw: { wiki: { addTiddler(t: unknown): void } } }).$tw.wiki;
    const add = wiki.addTiddler.bind(wiki);
    let atAdd: DiskStore | null = null;
    wiki.addTiddler = (t: unknown) => { add(t); const fields = (t as { fields?: { title?: string } }).fields ?? (t as { title?: string }); if (fields.title === title) atAdd ??= r.disk.killedNow(); };
    const answer = await r.put(title, "kept across the kill");
    const atAnswer = r.disk.killedNow();
    expect(answer).toMatchObject({ decision: "put", rested: true });
    expect(answer["restWhy"]).toBeUndefined();
    expect(await r.reopened(atAnswer, title)).toBe("kept across the kill");
    expect(atAdd).not.toBeNull();
    expect(await r.reopened(atAdd!, title)).toBeUndefined();
  }, 60_000);

  test("PR2 — a vessel that refuses the receipt answers rested:false and names its reason", async () => {
    const r = await rig({ refuse: "save-rests-in-memory: doc-x (1 save(s) held save-unbooked) rests in memory alone" });
    const answer = await r.put("lar:///t/put/held", "held in memory");
    expect(answer).toMatchObject({ decision: "put", rested: false });
    expect(String(answer["restWhy"])).toMatch(/save-rests-in-memory: doc-x .*save-unbooked/);
  }, 60_000);

  test("PR4 — the answer says a file stands only where the projector's reading says so, and names the title that got none", async () => {
    const r = await rig("store");
    r.adaptor.seatFileReader(async (title) => (title.includes("/filed") ? { files: ["/bags/x/filed.mem"] } : { why: `the siting law owns no file for ${title}` }));
    const filed = await r.put("lar:///t/put/filed", "has a file");
    expect(filed).toMatchObject({ decision: "put", rested: true, filed: true });
    expect(filed["noFile"]).toBeUndefined();
    const bare = await r.put("lar:///t/put/bare", "has none");
    expect(bare).toMatchObject({ decision: "put", rested: true, filed: false, noFile: [{ title: "lar:///t/put/bare", why: expect.stringContaining("owns no file") }] });
  }, 60_000);

  test("PR3 — a shore with no receipt capability answers rested:false by name", async () => {
    const r = await rig("none");
    const answer = await r.put("lar:///t/put/no-receipt", "nowhere to rest");
    expect(answer).toMatchObject({ decision: "put", rested: false });
    expect(String(answer["restWhy"])).toMatch(/no receipt capability/);
  }, 60_000);
});
