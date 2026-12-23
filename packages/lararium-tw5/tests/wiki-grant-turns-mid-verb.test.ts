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
 *   T12 a face that turns while a bag's store waits on its actor lands no put
 *   T13 a face asked with no session meets the same look at the store
 *   T14 a hearing a later pour moved past stays as that pour left it, though the first pour's face turned
 *   T15 a carrier put into a bag lands whole or not at all
 *   T16 a face that turns in T12's wait lands no delete
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { afterEach, describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import type { DocHandle } from "@lararium/mesh/automerge";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import type { Repo as RepoType } from "@lararium/mesh/automerge";
import { mkWikiPlaceVerb } from "@lararium/mesh/island-protocol";
import { answerWikiIslandAsks, repoReach, seatRepoReach, seatRepoWear, wearOf } from "@lararium/mesh/repo-wear";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { memoryAnswerStore } from "./answer-store-fixture.js";
import { bridgeWikiToAdaptor } from "../src/outbound-bridge.js";
import { seedDrained } from "../src/island-recipe.js";
import type { IslandContext } from "../src/island-context.js";
import { watchBookOf, type WatchWiki } from "../src/modules/watch.js";
import { EWER_ACT, EWER_MARKS } from "../src/tiddler-verbs.js";
import { makeWikiBehavior } from "../src/wiki-behavior.js";
import { groundOfRecipe, wikiGrantOf } from "../src/wiki-grant.js";
import { standIslandOverSeed } from "./island-over-seed.js";
import { wikiSkip, skipNote } from "./test-wiki.js";

const Repo = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge-repo").Repo as new (options: object) => RepoType;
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
  const on: { lastStep?: () => Promise<void>; vouched?: () => void; actor?: () => void; faceless?: boolean } = {};
  // The working layer rests in a real document, and a face's change lands there under the actor the vessel derives.
  seatRepoWear(repo, { actor: async () => { on.actor?.(); return "ab".repeat(16); } });
  const island = new Repo({});
  const working = island.create<LarDoc>(emptyLarDoc());
  const { tw5: engine, adaptor } = await standIslandOverSeed({ composite, recipe: { wikiSlug: SLUG }, ready: [{ slot: wikiBagUri(SLUG), handle: fakeHandle() }] });
  const stop = bridgeWikiToAdaptor(engine, adaptor);
  await seedDrained(engine);
  const store = new AutomergeDocStore(working, WORKING, { wear: { actor: (...ask) => wearOf(island).wear!.actor(...ask) } });
  // The put reads the layer for a kāpae after its write cap and before its write: the last wait on its road.
  const get = store.get.bind(store);
  store.get = async (title) => { if (title.startsWith("Put")) await on.lastStep?.(); return get(title); };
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
    face: { group: "group-a", under: repoReach(repo, "asker"), locked: false, presenter: "asker", cap: async () => ({ ok: true }), ...(on.faceless ? {} : { worn: { ordinal: 1, presenter: "asker", group: "group-a" } }) } });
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
  /** The vessel's word that the reach turned, heard by the island at once. */
  const hearTurn = () => { const under = repoReach(repo, "asker")!; turn(); behavior.onSignal!("wiki:grant-answer", { type: "wiki:grant-answer", requestId: "turned", under, standing: "stale" }, ctx); };
  return { on, place, turn, hearTurn, wiki, store, adaptor, engine, behavior, ctx, book: watchBookOf(wiki), held: () => Object.keys(working.doc()!.tiddlers) };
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
    // Another face's own watch stands through this face's turn.
    r.book.bind({ ...r.book.entry("unheld")!, id: "theirs", face: "other", reweigh: async () => {} });
    r.turn();
    await turns();
    r.wiki.addTiddler({ title: "Page/after", text: "only the next face reads this" });
    expect(await refusalOf(held)).toBe("wiki-grant-stale");
    expect(r.book.ids()).toEqual(["theirs"]);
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

  test("T7 RED: a write the store refused counts as nothing landed", async () => {
    const r = await rig();
    await r.place("tiddler-put", { title: "Moving", text: "one" });
    const writeFamily = r.store.writeFamily.bind(r.store);
    // A store that refuses outright, and the face turns on the way out: nothing landed, so nothing gets claimed.
    r.store.writeFamily = async () => { r.turn(); await turns(4); throw new Error("the layer refused"); };
    expect(await refusalOf(r.place("tiddler-rename", { title: "Moving", to: "Moved" }))).toBe("wiki-grant-stale");
    expect(r.held()).not.toContain("Moved");
    r.store.writeFamily = writeFamily;
  }, 60_000);

  test("T8 RED: a hearing whose face turned stays unheard, and the next pour hands it", async () => {
    const r = await rig();
    const tid = readFileSync(new URL("../tiddlers/ewer-pour.tid", import.meta.url), "utf8");
    r.wiki.addTiddler({ title: EWER_ACT, text: tid.slice(tid.indexOf("\n\n") + 2) });
    const shrine = "lar:///ha.ka.ba/shrine/spirit/lamp", marks = `${EWER_MARKS}lamp/ear`;
    const pour = () => r.place("ewer-pour", { key: "lamp/ear", params: { "ewer-pins": `[prefix[${shrine}/]]`, "ewer-shrine": shrine, "ewer-bearing": "ear.x", "ewer-self": "", "ewer-said": "" } });
    const msg = (n: string, text: string) => r.wiki.addTiddler({ title: `${shrine}/msg/hear/${n}`, text, "msg-to": shrine, "msg-from": "ahi" });
    msg("0", "an old word");
    await pour();
    msg("1", "the word nobody may lose");
    const stood = r.wiki.getTiddler(marks)!.fields["text"];
    const heard = (changed: Record<string, unknown>): void => { if (Object.hasOwn(changed, marks)) { r.wiki.removeEventListener!("change", heard); r.turn(); } };
    r.wiki.addEventListener("change", heard);
    r.adaptor.titlesRested = async () => { await turns(4); return { rested: true }; };
    await refusalOf(pour());
    expect(r.wiki.getTiddler(marks)!.fields["text"]).toBe(stood);
    // The layer's document takes the marks back too, so a seat that restarts hears the words.
    await turns(200);
    expect((await r.store.get(marks))!.tiddler["text"]).toBe(stood);
    expect(String((await pour())["heard"])).toContain("the word nobody may lose");
  }, 60_000);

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
  }, 60_000);

  test("T10 RED: a put that finished answers `put`, though its face turned before the door read the record back", async () => {
    const r = await rig();
    const add = r.wiki.addTiddler.bind(r.wiki);
    // The record comes back stamped with a layer no ask has weighed yet, so the door asks one more read.
    r.wiki.addTiddler = (t) => {
      const fields = t["fields"] as Record<string, unknown> | undefined;
      if (fields?.["title"] !== "Finished") { add(t); return; }
      add({ ...fields, "$origin-bag": wikiSlotUri(SLUG, "personal") });
      r.hearTurn();
    };
    expect(await r.place("tiddler-put", { title: "Finished", text: "x" })).toMatchObject({ decision: "put", turned: { reach: "stale", wrote: ["Finished"] } });
  }, 60_000);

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
  }, 60_000);

  // An island keeps the actor a vessel named for one face and one document, so each act here stands as its face's first write there.
  const BELOW = { bag: WORKING, because: "custody" };

  test("T12 RED: a face that turns while a bag's store waits on its actor lands no put", async () => {
    const put = await rig();
    put.on.actor = put.hearTurn;
    expect(await refusalOf(put.place("tiddler-put", { title: "New", text: "x", ...BELOW }))).toBe("wiki-grant-stale");
    expect(put.held()).not.toContain("New");
  }, 60_000);

  test("T16 RED: a face that turns in that same wait lands no delete", async () => {
    const gone = await rig();
    await gone.store.put({ tiddler: { title: "Stands", text: "one" } }, { kind: "canon-hydrate", receipt: "test" });
    gone.on.actor = gone.hearTurn;
    expect(await refusalOf(gone.place("tiddler-delete", { title: "Stands", ...BELOW }))).toBe("wiki-grant-stale");
    expect((await gone.store.get("Stands"))!.meta?.deleted).not.toBe(true);
  }, 60_000);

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
  }, 60_000);

  test("T13: a face asked with no session names no actor, and its write meets the same look", async () => {
    const r = await rig();
    r.on.faceless = true;
    r.on.lastStep = async () => { r.hearTurn(); };
    expect(await refusalOf(r.place("tiddler-put", { title: "PutFaceless", text: "x", ...BELOW }))).toBe("wiki-grant-stale");
    delete r.on.lastStep;
    expect(r.held()).not.toContain("PutFaceless");
    // CONTROL: under a reach that stands it lands.
    await r.place("tiddler-put", { title: "PutFaceless", text: "x", ...BELOW });
    expect(r.held()).toContain("PutFaceless");
  }, 60_000);

  test("T15 RED: a carrier put into a bag lands whole or not at all", async () => {
    const root = "lar:///ha.ka.ba/test/turned";
    const text = "<<^ code=`&#x0001;` from=`?` to=`" + root + "`>>\n<<^ code=`&#x0002;`>>\n\n<<~ ahu slot=`#/a`>>\n\nfirst\n\n<<~/ahu>>\n\n<<~ ahu slot=`#/b`>>\n\nsecond\n\n<<~/ahu>>\n\n<<^ code=`&#x0003;`>>\n<<^ code=`&#x0004;` to=`?`>>\n";
    const family = (held: string[]) => held.filter((title) => title.startsWith(root)).sort();
    const none = await rig();
    none.on.actor = none.hearTurn;
    expect(await refusalOf(none.place("tiddler-put", { title: root, text, ...BELOW }))).toBe("wiki-grant-stale");
    expect(family(none.held())).toEqual([]);
    // The turn arrives as soon as the island's loop turns after the first member landed.
    const whole = await rig();
    const stop = whole.store.subscribe(({ title }) => { if (title.startsWith(root)) { stop(); setImmediate(whole.hearTurn); } });
    const answer = await whole.place("tiddler-put", { title: root, text, ...BELOW });
    expect(family(whole.held())).toEqual([root, `${root}#/a`, `${root}#/b`]);
    expect(answer).toMatchObject({ decision: "put", turned: { reach: "stale" } });
    expect(family((answer["turned"] as { wrote: string[] }).wrote)).toEqual([root, `${root}#/a`, `${root}#/b`]);
  }, 60_000);

  test("T14 RED: a hearing a later pour moved past stays as that pour left it", async () => {
    const r = await rig();
    const tid = readFileSync(new URL("../tiddlers/ewer-pour.tid", import.meta.url), "utf8");
    r.wiki.addTiddler({ title: EWER_ACT, text: tid.slice(tid.indexOf("\n\n") + 2) });
    const shrine = "lar:///ha.ka.ba/shrine/spirit/lamp", marks = `${EWER_MARKS}lamp/ear`;
    const pour = () => r.place("ewer-pour", { key: "lamp/ear", params: { "ewer-pins": `[prefix[${shrine}/]]`, "ewer-shrine": shrine, "ewer-bearing": "ear.x", "ewer-self": "", "ewer-said": "" } });
    const msg = (n: string, text: string) => r.wiki.addTiddler({ title: `${shrine}/msg/hear/${n}`, text, "msg-to": shrine, "msg-from": "ahi" });
    msg("0", "an old word");
    await pour();
    msg("1", "the first pour's word");
    // A later pour moves the same marks before the first pour's face turns.
    const later = (changed: Record<string, unknown>): void => {
      if (!Object.hasOwn(changed, marks)) return;
      r.wiki.removeEventListener!("change", later);
      r.wiki.addTiddler({ ...r.wiki.getTiddler(marks)!.fields, text: "a later pour's marks" });
      r.turn();
    };
    r.wiki.addEventListener("change", later);
    await refusalOf(pour());
    expect(r.wiki.getTiddler(marks)!.fields["text"]).toBe("a later pour's marks");
  }, 60_000);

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
