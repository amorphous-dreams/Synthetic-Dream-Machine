/**
 * wiki-grant-turns-mid-verb — A FACE THAT TURNS WHILE ITS VERB RUNS. The shared wiki behavior over a real engine, the real recipe and
 * the real shore; its port crosses in turns of the event loop to the vessel's one answerer, as a Worker's port does.
 *
 *   T1  a read whose face turned before the answer left refuses `wiki-grant-stale`
 *   T2  a write whose face turned refuses and lands nothing, whether it turned before the write cap or after it, at the last step
 *   T3  a write that landed before its face turned answers what landed and says the face turned, never a refusal
 *   T4  a held watch ends when its face turns, with no change in the wiki; one no call holds leaves the book too
 *   T5  a caller that withdraws its ask ends the held watch
 *   T6  the catalog and the TW5 docs take no write under a full grant, named as a wiki or as a bag, in the daemon's own words
 */
import { afterEach, describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import type { DocHandle } from "@lararium/mesh/automerge";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { mkWikiPlaceVerb } from "@lararium/mesh/island-protocol";
import { answerWikiIslandAsks, repoReach, seatRepoReach } from "@lararium/mesh/repo-wear";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { memoryAnswerStore } from "./answer-store-fixture.js";
import { bridgeWikiToAdaptor } from "../src/outbound-bridge.js";
import { seedDrained } from "../src/island-recipe.js";
import type { IslandContext } from "../src/island-context.js";
import { watchBookOf, type WatchWiki } from "../src/modules/watch.js";
import { makeWikiBehavior } from "../src/wiki-behavior.js";
import { wikiGrantOf } from "../src/wiki-grant.js";
import { standIslandOverSeed } from "./island-over-seed.js";
import { wikiSkip, skipNote } from "./test-wiki.js";

const SLUG = "turning", WORKING = wikiSlotUri(SLUG, "working");
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
const turns = async (n = 32): Promise<void> => { for (let i = 0; i < n; i++) await tick(); };

function fakeHandle(): DocHandle<LarDoc> {
  const doc = { tiddlers: {} } as unknown as LarDoc;
  return { url: "automerge:fake", doc: () => doc, heads: () => [], view: () => ({ doc: () => doc }), on: () => {}, change: (fn: (d: LarDoc) => void) => { fn(doc); } } as unknown as DocHandle<LarDoc>;
}

const cleanups: Array<() => Promise<void> | void> = [];
afterEach(async () => { for (const c of cleanups.splice(0).reverse()) await c(); });

async function rig() {
  const repo = {}, composite = new CompositeStore();
  const on: { lastStep?: () => Promise<void>; vouched?: () => void } = {};
  const working = fakeHandle();
  const { tw5: engine, adaptor } = await standIslandOverSeed({ composite, recipe: { wikiSlug: SLUG }, ready: [{ slot: wikiBagUri(SLUG), handle: fakeHandle() }] });
  const stop = bridgeWikiToAdaptor(engine, adaptor);
  await seedDrained(engine);
  const store = new AutomergeDocStore(working, WORKING);
  // The put reads the layer for a kāpae after its write cap and before its write: the last wait on its road.
  const get = store.get.bind(store);
  store.get = async (title) => { if (title.startsWith("Put")) await on.lastStep?.(); return get(title); };
  composite.addLayer({ bagId: WORKING, store, writable: true, defaultWritable: true }, composite.layerIndexOf(wikiBagUri(SLUG)) + 1);
  await composite.put({ tiddler: { title: "lar:///ha.ka.ba/lararium/config/current-wiki-bag", text: WORKING } }, { kind: "canon-hydrate", receipt: "test" }, { bag: wikiSlotUri(SLUG, "temp") });

  const answers = new Map<string, (msg: { result?: Record<string, unknown>; error?: string; refusal?: string }) => void>();
  const behavior = makeWikiBehavior({});
  let hear: (msg: unknown) => void = () => {};
  const ctx = {
    wikiUri: `lar:///ha.ka.ba/wikis/${SLUG}`, composite, answers: memoryAnswerStore(), tw5: engine, handles: new Map(), repo: undefined, catalogUrl: null, floorUrl: null,
    engine: { sha256: "", version: "" }, recipe: { wikiSlug: SLUG },
    post: (raw: unknown) => {
      const msg = structuredClone(raw) as { type: string; requestId: string };
      if (msg.type === "wiki:verb-result") { answers.get(msg.requestId)?.(msg as never); return; }
      setImmediate(() => hear(msg));
    },
  } as unknown as IslandContext;
  answerWikiIslandAsks({
    post: (raw) => { const msg = structuredClone(raw) as { type: string }; setImmediate(() => behavior.onSignal?.(msg.type, msg, ctx)); if (msg.type === "wiki:grant-answer") { const v = on.vouched; delete on.vouched; v?.(); } },
    listen: (cb) => { hear = cb; return () => { hear = () => {}; }; },
  }, repo);
  await behavior.onEa(ctx);
  seatRepoReach(repo, "reach-1");
  cleanups.push(async () => { delete on.lastStep; await adaptor.stop(); stop(); });

  const grant = () => wikiGrantOf({ recipe: { wikiSlug: SLUG }, place: { key: "place-key", cap: async () => ({ ok: false }) },
    face: { group: "group-a", under: repoReach(repo), locked: false, presenter: "asker", cap: async () => ({ ok: true }), worn: { ordinal: 1, presenter: "asker", group: "group-a" } } });
  let seq = 0;
  const place = async (verb: string, args: Record<string, unknown>, requestId = `ask-${++seq}`): Promise<Record<string, unknown>> => {
    const held = await grant();
    return new Promise((resolve, reject) => {
      answers.set(requestId, (msg) => (msg.error === undefined ? resolve(msg.result!) : reject(Object.assign(new Error(msg.error), { reason: msg.refusal }))));
      behavior.onSignal!("wiki:place-verb", mkWikiPlaceVerb({ requestId, verb, args: { recipe: SLUG, ...args }, requestedBy: "test", grant: held }), ctx);
    });
  };
  let mark = 1;
  const turn = () => { seatRepoReach(repo, `reach-${++mark}`); };
  const wiki = engine.$tw.wiki as unknown as WatchWiki;
  return { on, place, turn, wiki, behavior, ctx, book: watchBookOf(wiki), held: () => Object.keys(working.doc()!.tiddlers) };
}
const heldStill = Symbol("still held");
const soon = <T>(run: Promise<T>): Promise<T | typeof heldStill> => Promise.race([run, turns(200).then(() => heldStill as typeof heldStill)]);
const refusalOf = async (run: Promise<unknown>): Promise<string> => soon(run).then((v) => `answered ${v === heldStill ? "nothing" : JSON.stringify(v).slice(0, 200)}`, (err: { reason?: string; message: string }) => err.reason ?? err.message);

describe.skipIf(wikiSkip)(`a face that turns while its verb runs${skipNote}`, () => {
  test("T1 RED: a read whose face turned before the answer left refuses", async () => {
    const r = await rig();
    await r.place("tiddler-put", { title: "Kept", text: "for A alone" });
    r.on.vouched = r.turn;
    expect(await refusalOf(r.place("tiddler-get", { title: "Kept" }))).toBe("wiki-grant-stale");
    // CONTROL: the reach worn now answers.
    expect(await r.place("tiddler-get", { title: "Kept" })).toMatchObject({ tiddler: { fields: { title: "Kept" } } });
  }, 60_000);

  test("T2 RED: a write whose face turned refuses and lands nothing, at the cap and at the last step before the write", async () => {
    const r = await rig();
    r.on.vouched = r.turn;
    expect(await refusalOf(r.place("tiddler-put", { title: "PutAtTheCap", text: "x" }))).toBe("wiki-grant-stale");
    r.on.lastStep = async () => { r.turn(); await turns(4); };
    expect(await refusalOf(r.place("tiddler-put", { title: "PutAtTheStep", text: "x" }))).toBe("wiki-grant-stale");
    // The same step through a bag's own store, past the wiki's shore.
    expect(await refusalOf(r.place("tiddler-put", { title: "PutInTheBag", text: "x", bag: WORKING, because: "custody" }))).toBe("wiki-grant-stale");
    delete r.on.lastStep;
    for (const title of ["PutAtTheCap", "PutAtTheStep", "PutInTheBag"]) { expect(r.wiki.getTiddler(title), title).toBeUndefined(); expect(r.held()).not.toContain(title); }
  }, 60_000);

  test("T3 RED: a write that landed before its face turned answers as landed, and says so", async () => {
    const r = await rig();
    // The wiki takes the record in one step; the face turns while the put still waits on its rest.
    r.wiki.addEventListener("change", (changed) => { if (Object.hasOwn(changed, "Landed")) r.turn(); });
    const answer = await r.place("tiddler-put", { title: "Landed", text: "x" });
    expect(answer).toMatchObject({ title: "Landed", decision: "put", turned: { reach: "stale", wrote: ["Landed"] } });
    expect(r.wiki.getTiddler("Landed")).toBeDefined();
  }, 60_000);

  test("T4 RED: a held watch ends when its face turns, with no change in the wiki, and an unheld one leaves the book", async () => {
    const r = await rig();
    const held = r.place("filter-watch", { filter: "[prefix[Page]]", id: "held" });
    held.catch(() => {});
    await turns();
    expect(r.book.ids()).toEqual(["held"]);
    const once = await r.place("filter-watch", { filter: "[prefix[Other]]", id: "unheld", asOf: "sha256-old" });
    expect(once["band"]).toBe("changed");
    expect(r.book.ids()).toEqual(["held", "unheld"]);
    r.turn();
    await turns();
    r.wiki.addTiddler({ title: "Page/after", text: "only the next face reads this" });
    expect(await refusalOf(held)).toBe("wiki-grant-stale");
    expect(r.book.ids()).toEqual([]);
  }, 60_000);

  test("T5 RED: a caller that withdraws its ask ends the held watch", async () => {
    const r = await rig();
    const held = r.place("filter-watch", { filter: "[prefix[Page]]", id: "held" }, "ask-held");
    held.catch(() => {});
    await turns();
    r.behavior.onSignal!("daemon:withdraw-verb", { type: "daemon:withdraw-verb", requestId: "ask-held" }, r.ctx);
    expect(await refusalOf(held)).toBe("watch-withdrawn");
    expect(r.book.ids()).toEqual([]);
  }, 60_000);

  test("T6 RED: the catalog and the TW5 docs take no write under a full grant", async () => {
    const r = await rig();
    const named: Array<[Record<string, unknown>, string]> = [
      [{ recipe: "catalog" }, "catalog-read-only"], [{ bag: "catalog" }, "catalog-read-only"],
      [{ recipe: "tw5-docs" }, "tw5-docs-read-only"], [{ bag: "tw5-docs" }, "tw5-docs-read-only"],
    ];
    for (const [args, reason] of named) for (const verb of ["tiddler-put", "tiddler-delete", "tiddler-rename"]) {
      expect(await refusalOf(r.place(verb, { title: "Walled", to: "lar:///ha.ka.ba/walled", text: "x", ...args })), `${verb} ${JSON.stringify(args)}`).toBe(reason);
    }
    expect(r.wiki.getTiddler("Walled")).toBeUndefined();
  }, 60_000);
});
