/**
 * floor-judge-grant — ONE ISLAND JUDGES THE FLOOR (lar:///ha.ka.ba/memory/work/floor-in-the-wiki, "Ruling on step 4's
 * fork"): the ledger stays in the herm wiki, and the herm island's manifest grants the judge role to exactly one island, the
 * vessel's own herm island. Every island VM sets `$tw.node` and `$tw.browser` null, so the grant rides the vessel's cap
 * layer and never a TW5 platform check.
 *
 *   G1  the mount spec carries `floorJudge` only where the vessel asks it; a plain wiki's spec carries none.
 *   G2  the residency wiring grants it to the slugs the vessel's config names (the node vessel: herm), never to another
 *       wiki, and a vessel naming none (the browser) grants it to no wiki at all, herm included.
 *   G3  the floor module's hearer judges nothing while no grant stands; the cap lends the grant from the island's context,
 *       judges the asks already waiting, and withdraws it at teardown; an island granted nothing lends nothing.
 *
 * RED-FIRST: written by floor-in-the-wiki.
 */
import { describe, expect, test } from "vitest";
import { deterministicDocUrl } from "@lararium/mesh/deterministic-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { hatWikiId, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { buildWikiMountSpec } from "../src/vessel-steps.js";
import { makeVesselResidency } from "../src/vessel-residency-wiring.js";
import { ASK_PREFIX, HOLD_PREFIX } from "../src/floor-ledger.js";
import { type FloorTw5Wiki } from "../src/floor-wiki.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { KILO_POINTER } from "../src/kilo-place.js";
import { hasFloorJudge } from "../src/floor-judge-cap.js";
import type { IslandContext } from "../src/island-context.js";

const G = 1024 ** 3;
let n = 0;
const url = (): string => deterministicDocUrl(`floor-judge-${n++}`);
const binding = { resolveBinding: async () => ({ personalUrl: url(), draftUrl: url(), workingUrl: url() }) };
const inputs = (slug: string) => ({ activeWikiId: slug, recipe: { wikiSlug: slug }, coreHash: null, islandUrl: url(), wikiUrl: url(), catalogUrl: url() });

describe("G1 the mount spec carries the judge grant only where the vessel asks it", () => {
  test("asked, the grant rides the island's grants; unasked, it stays absent", async () => {
    const judged = await buildWikiMountSpec(binding, { ...inputs("herm"), floorJudge: true });
    expect(judged.spec.grants.floorJudge).toBe(true);
    const plain = await buildWikiMountSpec(binding, inputs("herm"));
    expect(plain.spec.grants.floorJudge).toBeUndefined();
  });
});

describe("an unworn hat's daemon wiki mounts by its own id", () => {
  test("RED: the ask names the hat and mints nothing; the mount carries its canon, folders and hearth; a hat that stands shut mounts nothing", async () => {
    const asked: unknown[] = [], canonUrl = url(), workingUrl = url(), canonBag = "lar:///ha.ka.ba/bags/daemon-one", folder = { bagId: "w", mirrorRoot: "/h1", scope: "working" };
    const daemon = (hat?: object) => ({ resolveBinding: async (_f: string, _t: unknown, slug: string, opts?: { mint?: boolean }) => { asked.push([slug, opts?.mint]); return { personalUrl: null, draftUrl: null, workingUrl, ...(hat ? { hat } : {}) }; } });
    const ask = { ...inputs("daemon"), activeWikiId: hatWikiId(1) };
    const { spec } = await buildWikiMountSpec(daemon({ canonBag, canonUrl, diskMirrors: [folder], hearth: "one" }) as never, ask);
    expect(asked).toEqual([[hatWikiId(1), false]]);
    expect([spec.recipe.wikiSlug, spec.recipe.canonBag, spec.grants.canonUrl, spec.grants.workingUrl, spec.hat]).toEqual(["daemon", canonBag, canonUrl, workingUrl, { diskMirrors: [folder], hearth: "one" }]);
    await expect(buildWikiMountSpec(daemon() as never, ask)).rejects.toThrow("hat-not-lit");
    expect((await buildWikiMountSpec(binding, inputs("notes"))).spec.hat, "CONTROL").toBeUndefined();
  });
});

describe("G2 the residency wiring grants the judge to the slugs its vessel names", () => {
  function rig(floorJudgeSlugs?: readonly string[]) {
    const catalog = { tiddlers: {
      [wikiBagUri("herm")]: storedLarRecord(wikiBagUri("herm"), { text: url() }, "lararium-seed"),
      [wikiBagUri("notes")]: storedLarRecord(wikiBagUri("notes"), { text: url() }, "lararium-seed"),
    } } as unknown as LarDoc;
    const taught = new Map<string, unknown>();
    const pool = {
      has: () => false, knowsSpec: () => false, keptSpec: () => null, keptWikis: () => [], onSpecKept: () => () => {}, onPortsHeld: () => () => {},
      registerSpec: (wikiId: string, spec: { grants?: { floorJudge?: unknown } }) => { taught.set(wikiId, spec.grants?.floorJudge); },
      ensureWiki: async () => {}, unmountWiki: async () => {}, placeWikiVerb: async () => ({}),
    };
    const daemon = { ...binding, onEvictRequest: () => {}, onResidencyOp: () => {}, onWikiAlert: () => {}, onGrantedVerb: () => {}, onWikiSeatsMoved: () => {}, daemonHandle: {} };
    const { wireToPool } = makeVesselResidency(
      () => pool as never,
      { wikiActivationCap: 4, wikiHoldBudget: 3, ...(floorJudgeSlugs ? { floorJudgeSlugs } : {}) },
      { onUndeliverableAlert: () => {} },
    );
    const cap = wireToPool({ daemon: daemon as never, pool: pool as never, coreHash: "c0", islandUrl: url(), catalogHandle: { doc: () => catalog, url: url() } as never });
    return { cap, taught };
  }

  test("the node vessel's herm island judges; its other wikis never do", async () => {
    const { cap, taught } = rig(["herm"]);
    await cap.ensureActive("herm").catch(() => undefined);
    await cap.ensureActive("notes").catch(() => undefined);
    expect(taught.get("herm")).toBe(true);
    expect(taught.has("notes")).toBe(true);
    expect(taught.get("notes")).toBeUndefined();
  });

  test("a vessel naming no judge slug (a browser) grants the herm island nothing", async () => {
    const { cap, taught } = rig();
    await cap.ensureActive("herm").catch(() => undefined);
    expect(taught.has("herm")).toBe(true);
    expect(taught.get("herm")).toBeUndefined();
  });
});

describe("G3 the hearer judges only under the lent grant", () => {
  function fakeTw5(): FloorTw5Wiki & { fire(titles: string[]): void; readonly store: Map<string, Record<string, unknown>> } {
    const store = new Map<string, Record<string, unknown>>([[KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes: "floor" }]]);
    const hearers: ((c: Record<string, unknown>) => void)[] = [];
    return {
      store,
      getTiddler: (t) => (store.has(t) ? { fields: store.get(t)! } : undefined),
      addTiddler: (f) => { store.set(String(f["title"]), f); },
      deleteTiddler: (t) => { store.delete(t); },
      filterTiddlers: (f) => { const p = /^\[prefix\[(.*)\]sort\[title\]\]$/.exec(f)?.[1]; return p === undefined ? [] : [...store.keys()].filter((t) => t.startsWith(p)).sort(); },
      addEventListener: (_type, fn) => { hearers.push(fn); },
      fire: (titles) => { for (const h of hearers) h(Object.fromEntries(titles.map((t) => [t, { modified: true }]))); },
    };
  }
  const ask = (key: string) => ({
    title: `${ASK_PREFIX}${key}`, holder: "h", command: "pnpm build", "budget-bytes": String(4 * G), "c-free": String(100 * G),
    load: "0", cores: "8", ancestry: "", gone: "", asked: "1",
  });
  const islandOf = (wiki: FloorTw5Wiki, floorJudge: boolean) => {
    const $tw: { wiki: FloorTw5Wiki; lares?: Record<string, unknown> } = { wiki };
    const ctx = { tw5: { ready: true, $tw }, ...(floorJudge ? { floorJudge: true } : {}) } as unknown as IslandContext;
    return { $tw, ctx };
  };

  test("ungranted, an ask stays unjudged; the cap lends the grant, judges the waiting ask, and withdraws at teardown", async () => {
    const tw = fakeTw5();
    const { $tw, ctx } = islandOf(tw, true);
    standKilo(tw as unknown as KiloTw5Wiki, { floorJudge: () => $tw.lares?.["floorJudge"] === true });
    tw.addTiddler(ask("1-1"));
    tw.fire([`${ASK_PREFIX}1-1`]);
    expect(tw.store.get(`${ASK_PREFIX}1-1`)?.["status"]).toBeUndefined();

    const teardown = await hasFloorJudge().onEa!(ctx);
    expect($tw.lares?.["floorJudge"]).toBe(true);
    expect(tw.store.get(`${ASK_PREFIX}1-1`)?.["status"]).toBe("admitted");
    expect(tw.store.get(`${HOLD_PREFIX}1-1`)).toBeDefined();

    tw.addTiddler(ask("2-2"));
    tw.fire([`${ASK_PREFIX}2-2`]);
    expect(tw.store.get(`${ASK_PREFIX}2-2`)?.["status"]).toBeDefined();

    expect(typeof teardown).toBe("function");
    await (teardown as () => void)();
    expect($tw.lares?.["floorJudge"]).toBeUndefined();
  });

  test("a granted island whose kilo pointer names no floor lends the grant and judges no waiting ask", async () => {
    const tw = fakeTw5();
    tw.store.delete(KILO_POINTER);
    const { $tw, ctx } = islandOf(tw, true);
    tw.addTiddler(ask("1-1"));
    await hasFloorJudge().onEa!(ctx);
    expect($tw.lares?.["floorJudge"]).toBe(true);
    expect(tw.store.get(`${ASK_PREFIX}1-1`)?.["status"]).toBeUndefined();
  });

  test("an island granted nothing (a browser view on herm) lends nothing and judges nothing", async () => {
    const tw = fakeTw5();
    const { $tw, ctx } = islandOf(tw, false);
    standKilo(tw as unknown as KiloTw5Wiki, { floorJudge: () => $tw.lares?.["floorJudge"] === true });
    tw.addTiddler(ask("1-1"));
    await hasFloorJudge().onEa!(ctx);
    tw.fire([`${ASK_PREFIX}1-1`]);
    expect($tw.lares?.["floorJudge"]).toBeUndefined();
    expect(tw.store.get(`${ASK_PREFIX}1-1`)?.["status"]).toBeUndefined();
  });
});

describe("G3 the residency wiring grants a hold budget the vessel reads live", () => {
  test("a reader in place of a number re-grants at each hold, with no restart", () => {
    let budget = 10;
    const pool = { has: () => false, knowsSpec: () => false, keptSpec: () => null, keptWikis: () => [], onSpecKept: () => () => {}, onPortsHeld: () => () => {}, registerSpec: () => {}, ensureWiki: async () => {}, unmountWiki: async () => {}, placeWikiVerb: async () => ({}) };
    const daemon = { ...binding, onEvictRequest: () => {}, onResidencyOp: () => {}, onWikiAlert: () => {}, onGrantedVerb: () => {}, onWikiSeatsMoved: () => {}, daemonHandle: {} };
    const { wireToPool } = makeVesselResidency(
      () => pool as never,
      { wikiActivationCap: 12, wikiHoldBudget: () => budget },
      { onUndeliverableAlert: () => {} },
    );
    const cap = wireToPool({ daemon: daemon as never, pool: pool as never, coreHash: "c0", islandUrl: url(), catalogHandle: { doc: () => ({ tiddlers: {} }), url: url() } as never });
    expect(cap.grant.holdBudget).toBe(10);
    budget = 4;
    expect(cap.grant.holdBudget).toBe(4);
  });
});
