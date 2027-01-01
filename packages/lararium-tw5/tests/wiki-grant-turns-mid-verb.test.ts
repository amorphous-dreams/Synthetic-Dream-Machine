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
 *   T7  a write the store refused counts as nothing landed: the next round looks again, and the answer claims no landing
 *   T8  a hearing whose face turned stays unheard: the ewer's marks stand as they stood, and the next pour hands the words
 *   T9  a carrier act that wrote before its face turned names each rename the turn refused, and none lands
 *   T10 a put that finished answers `put` though its face turned before the door read the record back
 *   T11 a verb that broke after its write landed and its face turned answers `partial`, with what landed and why the rest did not
 *   T14 a hearing a later pour moved past stays as that pour left it, though the first pour's face turned
 *   T15 a carrier put into a bag lands whole or not at all
 *   T17 what this wiki does not hold, a call asks the vessel for by its own name: the vessel's answer or refusal comes home whole, the herm's
 *       cards cross once until they move, and with no road out the verb refuses where it stands
 *   T16 a whole call runs each verb this wiki serves: it lands under the grant, meets the same walls, and refuses once its face turned
 */
import { overDocument } from "./document-root.js";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import type { DocHandle } from "@lararium/mesh/automerge";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { mkWikiPlaceVerb } from "@lararium/mesh/island-protocol";
import { answerWikiIslandAsks, repoReach, seatCallRoad, seatRepoReach } from "@lararium/mesh/repo-wear";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { memoryAnswerStore } from "./answer-store-fixture.js";
import { bridgeWikiToAdaptor } from "../src/outbound-bridge.js";
import { seedDrained } from "../src/island-recipe.js";
import type { IslandContext } from "../src/island-context.js";
import { callPackOf } from "../src/modules/call.js";
import { watchBookOf, type WatchWiki } from "../src/modules/watch.js";
import { EWER_ACT, EWER_MARKS } from "../src/tiddler-verbs.js";
import { makeWikiBehavior } from "../src/wiki-behavior.js";
import { groundOfRecipe, wikiGrantOf } from "../src/wiki-grant.js";
import { CALL_CANON, restCarrier } from "./door-rig.js";
import { standIslandOverSeed } from "./island-over-seed.js";
import { houseCarrier, wikiSkip, skipNote } from "./test-wiki.js";

const SLUG = "turning", WORKING = wikiSlotUri(SLUG, "working");
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
const turns = async (n = 32): Promise<void> => { for (let i = 0; i < n; i++) await tick(); };

function fakeHandle(): DocHandle<LarDoc> {
  const doc = overDocument();
  return { url: "automerge:fake", doc: () => doc, heads: () => [], view: () => ({ doc: () => doc }), on: () => {}, change: async (fn: (d: LarDoc) => void) => { fn(doc); } } as unknown as DocHandle<LarDoc>;
}

const cleanups: Array<() => Promise<void> | void> = [];
afterEach(async () => { for (const c of cleanups.splice(0).reverse()) await c(); });

async function rig() {
  const repo = {}, composite = new CompositeStore();
  const on: { lastStep?: () => Promise<void>; vouched?: () => void; } = {};
  const island = openRepo({ backend: new MemoryBackend() });
  const working = await island.create<LarDoc>(emptyLarDoc());
  const { tw5: engine, adaptor } = await standIslandOverSeed({ composite, recipe: { wikiSlug: SLUG }, ready: [{ slot: wikiBagUri(SLUG), handle: fakeHandle() }] });
  const stop = bridgeWikiToAdaptor(engine, adaptor);
  await seedDrained(engine);
  const store = new AutomergeDocStore(working, WORKING);
  // The put reads the layer for a kāpae after its write cap and before its write: the last wait on its road.
  const get = store.get.bind(store);
  store.get = async (title) => { if (title.startsWith("Put") || title.startsWith("lar:///ha.ka.ba/test/turned")) await on.lastStep?.(); return get(title); };
  composite.addLayer({ bagId: WORKING, store, writable: true, defaultWritable: true }, composite.layerIndexOf(wikiBagUri(SLUG)) + 1);
  for (const pointer of ["bag", "personal"]) await composite.put({ tiddler: { title: `lar:///ha.ka.ba/lararium/config/current-wiki-${pointer}`, text: WORKING } }, { kind: "canon-hydrate", receipt: "test" }, { bag: wikiSlotUri(SLUG, "temp") });

  const answers = new Map<string, (msg: { result?: Record<string, unknown>; error?: string; refusal?: string }) => void>();
  const behavior = makeWikiBehavior({});
  let hear: (msg: unknown) => void = () => {};
  const ctx = {
    wikiUri: `lar:///ha.ka.ba/wikis/${SLUG}`, composite, answers: memoryAnswerStore(), tw5: engine, handles: new Map(), repo: island, catalogUrl: null, floorUrl: null,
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
  cleanups.push(async () => { delete on.lastStep; await adaptor.stop(); stop(); await island.shutdown(); });

  const grant = () => wikiGrantOf({ ground: groundOfRecipe({ wikiSlug: SLUG }), place: { key: "place-key", cap: async () => ({ ok: false }) },
    face: { group: "group-a", under: repoReach(repo, "asker"), locked: false, presenter: "asker", cap: async () => ({ ok: true }), worn: { ordinal: 1, presenter: "asker", group: "group-a" } } });
  let seq = 0;
  const place = async (verb: string, args: Record<string, unknown>, requestId = `ask-${++seq}`, ask?: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const held = { ...await grant(), ...(ask ? { ask: { act: { action: verb, requestId }, ...ask } as never } : {}) };
    return new Promise((resolve, reject) => {
      answers.set(requestId, (msg) => (msg.error === undefined ? resolve(msg.result!) : reject(Object.assign(new Error(msg.error), { reason: msg.refusal }))));
      behavior.onSignal!("wiki:place-verb", mkWikiPlaceVerb({ requestId, verb, args: { recipe: SLUG, ...args }, requestedBy: "test", grant: held }), ctx);
    });
  };
  let mark = 1;
  const turn = () => { seatRepoReach(repo, `reach-${++mark}`); };
  const wiki = engine.$tw.wiki as unknown as WatchWiki;
  /** The vessel's word that the reach turned, heard by the island at once. */
  const hearTurn = () => { const under = repoReach(repo, "asker")!; turn(); behavior.onSignal!("wiki:grant-answer", { type: "wiki:grant-answer", requestId: "turned", under, standing: "stale" }, ctx); };
  return { repo, on, composite, place, turn, hearTurn, wiki, store, adaptor, engine, behavior, ctx, book: watchBookOf(wiki), held: () => Object.keys(working.doc()!.tiddlers) };
}
const heldStill = Symbol("still held");
const soon = async <T>(run: Promise<T>): Promise<T | typeof heldStill> => Promise.race<T | typeof heldStill>([run, turns(200).then((): typeof heldStill => heldStill)]);
const refusalOf = async (run: Promise<unknown>): Promise<string> => soon(run).then((v) => `answered ${v === heldStill ? "nothing" : JSON.stringify(v).slice(0, 200)}`, (err: { reason?: string; message: string }) => err.reason ?? err.message);

describe.skipIf(wikiSkip)(`a face that turns while its verb runs${skipNote}`, () => {
  test("T1 RED: a read whose face turned before the answer left refuses", async () => {
    const r = await rig();
    await r.place("tiddler-put", { title: "Kept", text: "for A alone" });
    r.on.vouched = r.turn;
    expect(await refusalOf(r.place("tiddler-get", { title: "Kept" }))).toBe("wiki-grant-stale");
    // CONTROL: the reach worn now answers.
    expect(await r.place("tiddler-get", { title: "Kept" })).toMatchObject({ tiddler: { fields: { title: "Kept" } } });
  });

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
  });

  test("T3 RED: a write that landed before its face turned answers as landed, and says so", async () => {
    const r = await rig();
    // The wiki takes the record in one step; the face turns while the put still waits on its rest.
    r.wiki.addEventListener("change", (changed) => { if (Object.hasOwn(changed, "Landed")) r.turn(); });
    const answer = await r.place("tiddler-put", { title: "Landed", text: "x" });
    expect(answer).toMatchObject({ title: "Landed", decision: "put", turned: { reach: "stale", wrote: ["Landed"] } });
    expect(r.wiki.getTiddler("Landed")).toBeDefined();
  });

  test("T4 RED: a held watch ends when its face turns, with no change in the wiki, and an unheld one leaves the book", async () => {
    const r = await rig();
    const held = r.place("filter-watch", { filter: "[prefix[Page]]", id: "held" });
    held.catch(() => {});
    await turns();
    expect(r.book.ids()).toEqual(["held"]);
    const once = await r.place("filter-watch", { filter: "[prefix[Other]]", id: "unheld", asOf: "sha256-old" });
    expect(once["band"]).toBe("changed");
    expect(r.book.ids()).toEqual(["held", "unheld"]);
    // Another face's own watch stands through this face's turn.
    r.book.bind({ ...r.book.entry("unheld")!, id: "theirs", face: "other", reweigh: async () => {} });
    r.turn();
    await turns();
    r.wiki.addTiddler({ title: "Page/after", text: "only the next face reads this" });
    expect(await refusalOf(held)).toBe("wiki-grant-stale");
    expect(r.book.ids()).toEqual(["theirs"]);
  });

  test("T5 RED: a caller that withdraws its ask ends the held watch", async () => {
    const r = await rig();
    const held = r.place("filter-watch", { filter: "[prefix[Page]]", id: "held" }, "ask-held");
    held.catch(() => {});
    await turns();
    r.behavior.onSignal!("daemon:withdraw-verb", { type: "daemon:withdraw-verb", requestId: "ask-held" }, r.ctx);
    expect(await refusalOf(held)).toBe("watch-withdrawn");
    expect(r.book.ids()).toEqual([]);
  });

  test("T7 RED: a write the store refused counts as nothing landed", async () => {
    const r = await rig();
    await r.place("tiddler-put", { title: "Moving", text: "one" });
    const writeFamily = r.store.writeFamily.bind(r.store);
    // A store that refuses outright, and the face turns on the way out: nothing landed, so nothing gets claimed.
    r.store.writeFamily = async () => { r.turn(); await turns(4); throw new Error("the layer refused"); };
    expect(await refusalOf(r.place("tiddler-rename", { title: "Moving", to: "Moved" }))).toBe("wiki-grant-stale");
    expect(r.held()).not.toContain("Moved");
    r.store.writeFamily = writeFamily;
  });

  test("T8 RED: a hearing whose face turned stays unheard, and the next pour hands it", async () => {
    const r = await rig();
    const tid = readFileSync(new URL("../tiddlers/ewer-pour.tid", import.meta.url), "utf8");
    r.wiki.addTiddler({ title: EWER_ACT, text: tid.slice(tid.indexOf("\n\n") + 2) });
    const shrine = "lar:///ha.ka.ba/shrine/spirit/lamp", marks = `${EWER_MARKS}lamp/ewer`;
    const pour = () => r.place("ewer-pour", { key: "lamp/ewer", params: { "ewer-pins": `[prefix[${shrine}/]]`, "ewer-shrine": shrine, "ewer-bearing": "ewer.x", "ewer-to": `[[${shrine}]]`, "ewer-self": "", "ewer-said": "", "ewer-got": "" } });
    const msg = (n: string, text: string) => r.wiki.addTiddler({ title: `${shrine}/msg/hear/${n}`, text, "msg-to": shrine, "msg-from": "ahi" });
    msg("0", "an old word");
    await pour();
    msg("1", "the word nobody may lose");
    const stood = r.wiki.getTiddler(marks)!.fields["text"];
    const heard = (changed: Record<string, unknown>): void => { if (Object.hasOwn(changed, `${marks}/offered`)) { r.wiki.removeEventListener!("change", heard); r.turn(); } };
    r.wiki.addEventListener("change", heard);
    r.adaptor.titlesRested = async () => { await turns(4); return { rested: true }; };
    // The answer names what landed and carries no words, so no listener can name the offer.
    const turned = await pour();
    expect(turned).toHaveProperty("turned");
    expect(turned).not.toHaveProperty("heard");
    expect(r.wiki.getTiddler(marks)!.fields["text"]).toBe(stood);
    await turns(200);
    expect((await r.store.get(marks))!.tiddler["text"]).toBe(stood);
    expect(String((await pour())["heard"])).toContain("the word nobody may lose");
  });

  test("T9 RED: an act that wrote before its face turned names each rename the turn refused", async () => {
    const r = await rig();
    await r.place("tiddler-put", { title: "Old", text: "words" });
    r.wiki.addTiddler({ title: "Act", text: '<$action-setfield $tiddler="Wrote" text="done"/><$action-sendmessage $message="tm-rename-tiddler" from="Old" to="New"/>' });
    r.wiki.addEventListener("change", (changed) => { if (Object.hasOwn(changed, "Wrote")) r.turn(); });
    const add = r.wiki.addTiddler.bind(r.wiki);
    r.wiki.addTiddler = (t) => { add(t); if ((t["fields"] as { title?: string } | undefined)?.title === "Wrote") r.hearTurn(); };
    const answer = await r.place("carrier-act", { act: "Act" });
    expect(answer).toMatchObject({ decision: "acted", messages: [{ from: "Old", to: "New", refused: "wiki-grant-stale" }], turned: { reach: "stale", wrote: ["Wrote"] } });
    expect(r.held()).not.toContain("New");
  });

  test("T10 RED: a put that finished answers `put`, though its face turned before the door read the record back", async () => {
    const r = await rig();
    const add = r.wiki.addTiddler.bind(r.wiki);
    // The record comes back from a layer no ask has weighed yet, so the door asks one more read.
    r.wiki.addTiddler = (t) => {
      const fields = t["fields"] as Record<string, unknown> | undefined;
      if (fields?.["title"] !== "Finished") { add(t); return; }
      add(t);
      Object.assign(r.wiki, { bagOf: (title: string) => (title === "Finished" ? wikiSlotUri(SLUG, "personal") : null) });
      r.hearTurn();
    };
    expect(await r.place("tiddler-put", { title: "Finished", text: "x" })).toMatchObject({ decision: "put", turned: { reach: "stale", wrote: ["Finished"] } });
  });

  test("T11: a verb that broke after its write landed and its face turned answers `partial`", async () => {
    const r = await rig();
    const rested = r.adaptor.titlesRested.bind(r.adaptor);
    r.adaptor.titlesRested = async (titles) => { await rested(titles); r.adaptor.titlesRested = rested; r.turn(); await turns(4); throw new Error("the shore broke"); };
    const answer = await r.place("tiddler-put", { title: "Half", text: "x" });
    expect(answer).toMatchObject({ recipe: SLUG, decision: "partial", turned: { reach: "stale", wrote: ["Half"] } });
    expect(String((answer["turned"] as { note: string }).note)).toContain("the shore broke");
    expect(r.held()).toContain("Half");
    // CONTROL: the same break with no turn answers as the break it reads.
    r.adaptor.titlesRested = async () => { throw new Error("the shore broke"); };
    expect(await refusalOf(r.place("tiddler-put", { title: "Whole", text: "x" }))).toBe("the shore broke");
    r.adaptor.titlesRested = rested;
  });

  const BELOW = { bag: WORKING, because: "custody" };

  test("T17 RED: a face that turns as a whole act reaches the layer lands none of it, and the wiki stands as it stood", async () => {
    for (const [verb, args] of [["tiddler-rename", { title: "Meme", to: "Moved" }], ["tiddler-delete", { title: "Meme", mode: "kapae" }]] as const) {
      const r = await rig();
      await r.place("tiddler-put", { title: "Meme", text: "one" });
      await r.adaptor.landingIdle();
      const writeFamily = r.store.writeFamily.bind(r.store);
      r.store.writeFamily = async (...write) => { r.hearTurn(); return writeFamily(...write); };
      expect(await refusalOf(r.place(verb, args)), verb).toBe("wiki-grant-stale");
      expect((await r.store.get("Meme"))!.meta?.deleted, verb).not.toBe(true);
      await r.adaptor.handsRested();
      expect(r.held(), verb).not.toContain("Moved");
      expect([r.wiki.getTiddler("Meme")?.fields["text"], r.wiki.getTiddler("Moved")], verb).toEqual(["one", undefined]);
      // CONTROL: under a reach that stands the same act lands.
      r.store.writeFamily = writeFamily;
      await r.place(verb, args);
      await r.adaptor.landingIdle();
      const left = await r.store.get("Meme");
      expect(left?.meta?.deleted === true || left?.tiddler["forward-to"] === "Moved", verb).toBe(true);
    }
  });

  test("T15 RED: a carrier put into a bag lands whole or not at all", async () => {
    const root = "lar:///ha.ka.ba/test/turned";
    const text = "<<^ code=`&#x0001;` from=`?` to=`" + root + "`>>\n<<^ code=`&#x0002;`>>\n\n<<~ ahu slot=`#/a`>>\n\nfirst\n\n<<~/ahu>>\n\n<<~ ahu slot=`#/b`>>\n\nsecond\n\n<<~/ahu>>\n\n<<^ code=`&#x0003;`>>\n<<^ code=`&#x0004;` to=`?`>>\n";
    const family = (held: string[]) => held.filter((title) => title.startsWith(root)).sort();
    const none = await rig();
    none.on.lastStep = async () => { none.hearTurn(); };
    expect(await refusalOf(none.place("tiddler-put", { title: root, text, ...BELOW }))).toBe("wiki-grant-stale");
    expect(family(none.held())).toEqual([]);
    // The turn arrives as soon as the island's loop turns after the first member landed.
    const whole = await rig();
    const stop = whole.store.subscribe(({ title }) => { if (title.startsWith(root)) { stop(); setImmediate(whole.hearTurn); } });
    const answer = await whole.place("tiddler-put", { title: root, text, ...BELOW });
    expect(family(whole.held())).toEqual([root, `${root}#/a`, `${root}#/b`]);
    expect(answer).toMatchObject({ decision: "put", turned: { reach: "stale" } });
    expect(family((answer["turned"] as { wrote: string[] }).wrote)).toEqual([root, `${root}#/a`, `${root}#/b`]);
  });

  test("W1: a watch another face took under the same id outlives the first face's turn", async () => {
    const r = await rig();
    const held = r.place("filter-watch", { filter: "[prefix[Page]]", id: "shared" });
    held.catch(() => {});
    await turns();
    const now = r.book.entry("shared")!;
    const theirs = r.book.bind({ ...now, face: "other" } as never);
    r.hearTurn();
    expect(await refusalOf(held)).toBe("wiki-grant-stale");
    expect(r.book.entry("shared")).toBe(theirs);
  });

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
  });

  test("T16 RED: a whole call writes, reads and deletes in this wiki under its grant, and lands nothing past it", async () => {
    const r = await rig(), call = (verb: string, params: Record<string, unknown>) => r.place("call", { verb, params, here: SLUG });
    for (const title of CALL_CANON) await restCarrier({ engine: r.engine, composite: r.composite, wiki: r.engine.wiki }, WORKING, title, houseCarrier(title));
    const put = await call("put", { title: "Spoken", text: "by a call" });
    expect(put).toMatchObject({ decision: "put" });
    expect(await call("get", { title: "Spoken" })).toMatchObject({ tiddler: { fields: { text: "by a call" } } });
    expect(await call("delete", { title: "Spoken", base: put["hash"], way: "kapae" })).toMatchObject({ decision: "removed" });
    expect(await refusalOf(call("put", { title: "Walled", text: "x", bag: "catalog", because: "custody" }))).toBe("catalog-read-only");
    r.on.vouched = r.turn;
    expect(await refusalOf(call("put", { title: "Late", text: "x" }))).toBe("wiki-grant-stale");
    expect(r.held()).not.toContain("Late");
  });

  test("T17 RED: a call asks the vessel by its own name for what this wiki does not hold, and the answer comes home into it", async () => {
    const r = await rig(), asks: { call: string; verb: string; args: Record<string, unknown> }[] = [];
    for (const title of [...CALL_CANON, "lar:///fleet.device.names", "lar:///realm.offer.shows", "lar:///face.handle.publishes", "lar:///face.claim.rests", "lar:///face.claim.returns"]) await restCarrier({ engine: r.engine, composite: r.composite, wiki: r.engine.wiki }, WORKING, title, houseCarrier(title));
    const call = (verb: string, params: Record<string, unknown>, name: string | null = "running", here = SLUG) => r.place("call", { verb, params, here }, undefined, name === null ? undefined : { call: name });
    // CONTROL: no road leads out of the vessel yet, and a grant that names no call never asks for one.
    expect(await refusalOf(call("get", { title: "Page" }, "running", "garden"))).toBe("call-needs-daemon");
    const pack = callPackOf(r.engine.$tw.wiki as never);
    const unseat = seatCallRoad(r.repo, async (ask) => {
      asks.push(ask as never);
      if (ask.verb === "wiki-carriers") return ask.args["as"] === pack.as ? { as: pack.as } : { pack };
      if (ask.args["title"] === "Shut") throw new VerbRefusal("call-closed", "call-closed: that call ended");
      return { tiddler: { fields: { title: ask.args["title"], text: "from the garden" } }, titles: [], total: 0 };
    });
    expect(await refusalOf(call("get", { title: "Page" }, null, "garden"))).toBe("wiki-not-anchored");
    expect(asks).toEqual([]);

    expect(await call("get", { title: "Page" }, "running", "garden")).toMatchObject({ tiddler: { fields: { text: "from the garden" } } });
    expect(asks.filter(({ verb }) => verb === "tiddler-get").at(-1)).toMatchObject({ call: "running", args: { title: "Page", recipe: "garden" } });
    // This wiki's own page asks nobody for its words.
    await r.place("tiddler-put", { title: "Mine", text: "kept here" });
    const before = asks.filter(({ verb }) => verb !== "wiki-carriers").length;
    expect(await call("get", { title: "Mine" })).toMatchObject({ tiddler: { fields: { text: "kept here" } } });
    expect(asks.filter(({ verb }) => verb !== "wiki-carriers")).toHaveLength(before);
    // The herm's cards crossed whole once; every later call names the hash it holds.
    const packs = asks.filter(({ verb }) => verb === "wiki-carriers");
    expect(packs.length).toBeGreaterThan(1);
    expect(packs.map(({ args }) => args["as"] ?? null)).toEqual([null, ...packs.slice(1).map(() => pack.as)]);

    // A SEAT THAT CHOOSES BETWEEN TWO VERBS readies both here: a device gets listed by one and named by the other.
    await call("lar:///fleet.device.names", { name: "old laptop", device: "d1" });
    expect(asks.at(-1)).toMatchObject({ verb: "edge-device-name", args: { name: "old laptop", device: "d1" } });
    await call("lar:///fleet.device.names", {});
    expect(asks.at(-1)).toMatchObject({ verb: "edge-devices" });
    await call("lar:///realm.offer.shows", { cid: "bafy" });
    expect(asks.map(({ verb }) => verb)).toContain("offer-show");
    // A PERSON'S OWN PUBLIC NAME answers its page: claimed, taken down and put back, each for the face that page wears.
    await call("lar:///face.handle.publishes", { glamour: "Guru Josh" });
    expect(asks.at(-1)).toMatchObject({ verb: "face-publish", args: { glamour: "Guru Josh" } });
    for (const [card, verb] of [["lar:///face.claim.rests", "face-take-down"], ["lar:///face.claim.returns", "face-put-back"]] as const) {
      await call(card, { nym: "n1", word: "Guru Josh" });
      expect(asks.at(-1)).toMatchObject({ verb, args: { nym: "n1", word: "Guru Josh" } });
      expect(await refusalOf(call(card, { persona: 2 })), "a page speaks for no face but its own").toBe("param-unknown");
    }

    expect(await refusalOf(call("get", { title: "Shut" }, "running", "garden"))).toBe("call-closed");
    unseat();
    expect(await refusalOf(call("get", { title: "Page" }, "running", "garden"))).toBe("call-needs-daemon");
  });
});
