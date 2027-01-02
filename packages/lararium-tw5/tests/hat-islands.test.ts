/**
 * hat-islands — AN UNWORN HAT'S DAEMON WIKI STANDS AS AN ISLAND OF ITS OWN, on every vessel alike: the mount asks the daemon under
 * the hat's own id, and the hat's light and close alone decide whether that island may stand.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { describe, expect, test } from "vitest";
import { deterministicDocUrl } from "@lararium/mesh/deterministic-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { FLOOR_BAG, hatOfWikiId, hatWikiId, wikiBagUri, wikiSlotUri, type WikiRecipe } from "@lararium/mesh/wiki-recipe";
import { floorCanonAddress } from "@lararium/mesh/house-canon-doc";
import { layIslandComposition } from "../src/island-recipe.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { buildWikiMountSpec } from "../src/vessel-steps.js";
import { groundOfRecipe, islandOfGrant, wikiGrantOf } from "../src/wiki-grant.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bootTestWiki, wikiSkip } from "./test-wiki.js";
import { makeGrantAsker, serveGranted } from "../src/wiki-granted-verbs.js";
import { UNWORN_RESTS_AFTER_CALLS, makeVesselResidency } from "../src/vessel-residency-wiring.js";

let n = 0;
const url = (): string => deterministicDocUrl(`hat-islands-${n++}`);
const binding = { resolveBinding: async () => ({ personalUrl: url(), workingUrl: url() }) };
const inputs = (slug: string) => ({ activeWikiId: slug, recipe: { wikiSlug: slug }, coreHash: null, islandUrl: url(), wikiUrl: url(), catalogUrl: url() });

describe("an unworn hat's daemon wiki mounts by its own id", () => {
  test("RED: the ask names the hat; the mount carries its canon, folders and hearth; a hat that stands shut mounts nothing", async () => {
    const asked: unknown[] = [], canonUrl = url(), workingUrl = url(), canonBag = "lar:///ha.ka.ba/bags/daemon-one", folder = { bagId: "w", mirrorRoot: "/h1", scope: "working" };
    const daemon = (hat?: object) => ({ resolveBinding: async (_f: string, _t: unknown, slug: string) => { asked.push(slug); return { personalUrl: null, workingUrl, ...(hat ? { hat } : {}) }; } });
    const ask = { ...inputs("daemon"), activeWikiId: hatWikiId("key1") };
    const { spec } = await buildWikiMountSpec(daemon({ canonBag, canonUrl, diskMirrors: [folder], hearth: "one" }) as never, ask);
    expect(asked).toEqual([hatWikiId("key1")]);
    expect([spec.recipe.wikiSlug, spec.recipe.canonBag, spec.grants.canonUrl, spec.grants.workingUrl, spec.hat]).toEqual(["daemon", canonBag, canonUrl, workingUrl, { diskMirrors: [folder], hearth: "one" }]);
    await expect(buildWikiMountSpec(daemon() as never, ask)).rejects.toThrow("hat-not-lit");
    expect((await buildWikiMountSpec(binding, inputs("notes"))).spec.hat, "CONTROL").toBeUndefined();
  });

  test("RED: beneath a second face's daemon wiki the vessel's own daemon document counts as withheld, so a delete there meets no unread layer; CONTROL: the worn face still counts it while it travels", async () => {
    const canonBag = "lar:///ha.ka.ba/bags/daemon-one", working = wikiSlotUri("daemon", "working");
    const hatDaemon = { resolveBinding: async () => ({ personalUrl: null, workingUrl: url(), hat: { canonBag, canonUrl: url(), hearth: "one" } }) };
    const { spec } = await buildWikiMountSpec(hatDaemon as never, { ...inputs("daemon"), activeWikiId: hatWikiId("key1"), wikiUrl: floorCanonAddress(wikiBagUri("daemon")) });
    const unreadUnder = (recipe: WikiRecipe): readonly unknown[] => {
      const composite = new CompositeStore(), store = new MemoryTiddlerStore();
      layIslandComposition({ composite, recipe, ready: [FLOOR_BAG, canonBag, working].map((slot) => ({ slot, store })) as never });
      return composite.unreadBeneath(working);
    };
    expect(unreadUnder(spec.recipe)).toEqual([]);
    expect(unreadUnder({ wikiSlug: "daemon", canonBag } as never)).toEqual([{ bag: wikiBagUri("daemon"), why: "not-mounted" }]);
  });
});

function rig(layer: { url: string | null } = { url: url() }) {
  const catalog = { tiddlers: { [wikiBagUri("daemon")]: storedLarRecord(wikiBagUri("daemon"), { text: url() }, "lararium-seed") } };
  const specs = new Map<string, unknown>(), up = new Set<string>(), said: string[] = [], ran: string[] = [];
  let granted: (verb: unknown, signal?: AbortSignal) => Promise<unknown> = async () => ({});
  let settling: Promise<void> = Promise.resolve();
  const pool = {
    has: (id: string) => up.has(id), knowsSpec: (id: string) => specs.has(id), keptSpec: (id: string) => specs.get(id) ?? null, keptWikis: () => [...specs.keys()],
    onSpecKept: () => () => {}, onPortsHeld: () => () => {}, onLack: () => () => {}, registerSpec: (id: string, spec: unknown) => { specs.set(id, spec); },
    replaceSpec: async (id: string, spec: { grants: { workingUrl?: string } }) => { specs.set(id, spec); said.push(`${id} ${spec.grants.workingUrl ? "holds its layer" : "holds none"}`); },
    ensureWiki: async (id: string) => { if (!up.has(id)) { up.add(id); said.push(`${id} up`); } }, unmountWiki: async (id: string) => { up.delete(id); },
    forgetSpec: async (id: string) => { specs.delete(id); await settling; if (up.delete(id)) said.push(`${id} settled`); }, placeWikiVerb: async (id: string) => { ran.push(id); return {}; },
  };
  const daemon = {
    resolveBinding: async () => ({ personalUrl: null, workingUrl: layer.url, hat: { hearth: null } }),
    onEvictRequest: () => {}, onResidencyOp: () => {}, onWikiAlert: () => {}, onGrantedVerb: (fn: typeof granted) => { granted = fn; }, onWikiSeatsMoved: () => {}, daemonHandle: {},
  };
  const { wireToPool } = makeVesselResidency(() => pool as never, { wikiActivationCap: 4, wikiHoldBudget: 3 }, { onUndeliverableAlert: () => {} });
  const cap = wireToPool({ daemon: daemon as never, pool: pool as never, coreHash: "c0", islandUrl: url(), catalogHandle: { doc: () => catalog, url: url() } as never });
  return { cap, said, ran, ask: (verb: unknown) => granted(verb), hats: () => [...up].filter((id) => hatOfWikiId(id) !== null), hold: (p: Promise<void>) => { settling = p; } };
}

describe("a grant that opens one hat's daemon wiki", () => {
  const grantTo = (hat?: string) => wikiGrantOf({
    ground: groundOfRecipe({ wikiSlug: "daemon" }), place: { key: "place", cap: async () => ({ ok: false, reason: "a face holds it" }) },
    face: { group: `group-${hat}`, under: "reach", locked: false, presenter: "asker", cap: async () => ({ ok: true }) }, ...(hat === undefined ? {} : { hat }),
  });
  /** An island whose engine throws at a touch: a grant refused at the door reaches none of it. */
  const at = (wikiUri: string) => serveGranted(
    { recipe: { wikiSlug: "daemon" }, wikiUri, get tw5(): never { throw new Error("reached the engine"); } } as never,
    { ...makeGrantAsker(() => {}), standing: async () => "stands" }, "wiki-filter", {}, grant, {} as never);
  let grant: Awaited<ReturnType<typeof grantTo>>;

  test("RED: it serves in that hat's island alone, though every hat's daemon wiki carries one slug", async () => {
    grant = await grantTo("key1");
    expect(islandOfGrant(grant)).toBe(hatWikiId("key1"));
    await expect(at(hatWikiId("key2"))).rejects.toMatchObject({ reason: "wiki-grant-foreign" });
    await expect(at("daemon")).rejects.toMatchObject({ reason: "wiki-grant-foreign" });
    await expect(at(hatWikiId("key1"))).rejects.toThrow("reached the engine");
    grant = await grantTo();
    expect(islandOfGrant(grant)).toBe("daemon");
    await expect(at(hatWikiId("key1"))).rejects.toMatchObject({ reason: "wiki-grant-foreign" });
  });

  test.skipIf(!!wikiSkip)("RED: the worn face's own daemon wiki answers as `default`, as a hat's does; a wiki beside it still refuses `default`", async () => {
    const tw5 = await bootTestWiki({ tiddlers: [{ title: "Soup", text: "leek" },
      { title: "lar:///ha.ka.ba/lararium/config/current-wiki-bag", text: "lar:///ha.ka.ba/wikis/daemon/working" }] }), composite = new CompositeStore();
    const read = async (wikiSlug: string, wikiUri: string, recipe: string, hat?: string) => serveGranted(
      { recipe: { wikiSlug }, wikiUri, tw5, composite } as never, { ...makeGrantAsker(() => {}), standing: async () => "stands" },
      "wiki-filter", { recipe, filter: "[title[Soup]get[text]]" }, wikiSlug === "daemon" ? await grantTo(hat) : { ...await grantTo(hat), wiki: wikiSlug } as never, { requestId: "r", args: {} } as never).then((answer) => JSON.stringify(answer), (e: Error) => e.message);
    expect(await read("daemon", "daemon", "default"), "worn").toContain("leek");
    expect(await read("daemon", hatWikiId("key1"), "default", "key1"), "beside").toContain("leek");
    expect(await read("forge", "forge", "default")).toContain("wiki-not-anchored");
  });

  test("RED: its verb wakes that hat's island and runs there; a hat that closed refuses", async () => {
    const { cap, hats, ran, ask } = rig();
    await cap.hats.light("key1", { holds: false });
    await ask({ verb: "wiki-filter", args: {}, grant: await grantTo("key1") });
    expect([hats(), ran]).toEqual([[hatWikiId("key1")], [hatWikiId("key1")]]);
    await cap.hats.rest("key1");
    await expect(ask({ verb: "wiki-filter", args: {}, grant: await grantTo("key1") })).rejects.toMatchObject({ reason: "wiki-unreached" });
    expect(ran).toHaveLength(1);
  });
});

describe("a hat's light and close decide its island", () => {
  const H1 = hatWikiId("key1");

  test("a hat no light named mounts nothing; a held one stands at its light, a lazy one at its first call", async () => {
    const { cap, hats } = rig();
    expect(await cap.ensureActive(H1)).toMatchObject({ ok: false, detail: expect.stringContaining("face-not-open") });
    await cap.hats.light("key2", { holds: true });
    await cap.hats.light("key1", { holds: false });
    expect(hats()).toEqual([hatWikiId("key2")]);
    expect(await cap.ensureActive(H1)).toEqual({ ok: true });
  });

  test("RED: a wiki called awake for an unworn face rests once enough calls went elsewhere; one the wear holds stays, and rests after the wear leaves", async () => {
    const { cap, hats } = rig();
    const elsewhere = async (times: number): Promise<void> => { for (let i = 0; i < times; i++) await cap.ensureActive("daemon"); await new Promise((resolve) => setImmediate(resolve)); };
    await cap.hats.light("key1", { holds: false });
    await cap.hats.light("key2", { holds: true });
    await cap.ensureActive(H1);
    await elsewhere(UNWORN_RESTS_AFTER_CALLS - 1);
    expect(hats().sort(), "CONTROL: a few calls elsewhere rest nothing").toEqual([H1, hatWikiId("key2")].sort());
    await cap.ensureActive(H1);   // called again, it counts afresh
    await elsewhere(UNWORN_RESTS_AFTER_CALLS - 1);
    expect(hats()).toContain(H1);
    await elsewhere(1);
    expect(hats(), "the unworn face's rests; the worn one's stays").toEqual([hatWikiId("key2")]);
    expect(await cap.ensureActive(H1), "its next call wakes it").toEqual({ ok: true });
    await cap.hats.loose("key2");
    await elsewhere(UNWORN_RESTS_AFTER_CALLS);
    expect(hats(), "nobody wears either").toEqual([]);
  });

  test("RED: a hat that stands answers its first call before any light wakes it; one whose close still settles waits for that close; CONTROL: a rest shuts it again", async () => {
    const { cap, hats, hold } = rig();
    cap.hats.stand("key1");
    expect(hats(), "standing wakes nothing").toEqual([]);
    expect(await cap.ensureActive(H1)).toEqual({ ok: true });
    let settled!: () => void;
    hold(new Promise((resolve) => { settled = resolve; }));
    const rest = cap.hats.rest("key1");
    cap.hats.stand("key1");
    expect(await cap.ensureActive(H1), "its island still settles").toMatchObject({ ok: false });
    settled();
    await rest;
    await cap.hats.light("key1", { holds: false });
    expect(await cap.ensureActive(H1)).toEqual({ ok: true });
    hold(Promise.resolve());
    await cap.hats.rest("key1");
    expect(await cap.ensureActive(H1)).toMatchObject({ ok: false });
  });

  test("RED: a hat lit before it holds a working layer looks for one at each call, and stops once it stands", async () => {
    const layer: { url: string | null } = { url: null }, { cap, said } = rig(layer);
    const looks = () => said.filter((line) => line.startsWith(`${H1} holds`));
    await cap.hats.light("key1", { holds: true });
    await cap.ensureActive(H1);
    expect(looks()).toEqual([`${H1} holds none`]);
    layer.url = url();
    await cap.ensureActive(H1);
    await cap.ensureActive(H1);
    expect(looks()).toEqual([`${H1} holds none`, `${H1} holds its layer`]);
  });

  test("RED: a call that arrives while the hat's island settles wakes nothing; its next light does", async () => {
    const { cap, hats, said, hold } = rig();
    await cap.hats.light("key1", { holds: true });
    let settled!: () => void;
    hold(new Promise((resolve) => { settled = resolve; }));
    const rest = cap.hats.rest("key1"), late = cap.ensureActive(H1);
    settled();
    await rest;
    expect(await late).toMatchObject({ ok: false });
    expect([said.filter((line) => line.startsWith(H1)), hats()]).toEqual([[`${H1} up`, `${H1} settled`], []]);
    await cap.hats.light("key1", { holds: true });
    expect(hats()).toEqual([H1]);
  });
});
