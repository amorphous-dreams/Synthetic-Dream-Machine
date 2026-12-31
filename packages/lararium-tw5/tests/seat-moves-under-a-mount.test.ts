/**
 * seat-moves-under-a-mount — the vessel's own wiring over a real pool and collector: a seat that moves reaches the wiki's kept
 * spec and its standing island by the daemon's word, the cap counts what stands, and a read mints nothing.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { deterministicDocUrl } from "@lararium/mesh/deterministic-doc";
import { standLitFaceCatalog } from "@lararium/mesh/catalog-view";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { VesselIslandPoolCore } from "@lararium/mesh/vessel-island-pool-core-door";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { NO_PLUGINS, islandRig, turns } from "../../lararium-mesh/tests/island-rig.js";
import { buildWikiMountSpec, mountPrimaryWiki } from "../src/vessel-steps.js";
import type { GrantedVerbRoad } from "../src/daemon-vm-core.js";
import { makeVesselResidency, type PlaceInHerm } from "../src/vessel-residency-wiring.js";

const WIKI = "garden", MORE = ["w1", "w2", "w3", "w4", "w5"], VERB = { verb: "put", args: {}, requestedBy: "t" };
const url = (name: string): string => deterministicDocUrl(`seat-moves-${name}`);
const HERM = { workingUrl: url("herm-working"), personalUrl: url("herm-personal"), recorded: true };
type Seat = { workingUrl: string | null; writeSlot?: "personal" };
const PRIVATE: Seat = { workingUrl: url("shared"), writeSlot: "personal" }, SHARED: Seat = { workingUrl: url("shared") };

function vessel(first: Seat | "waits", script: Parameters<typeof islandRig>[0] = {}, movesInMint?: Seat) {
  const rig = islandRig(script), pool = new VesselIslandPoolCore({ host: rig.host, resolvePluginCids: NO_PLUGINS });
  // The daemon's answers, as its own resolver gives them: each ask names every layer. `asks` counts them.
  const asks: string[] = [];
  let seat: Seat | "waits" = first;
  let granted!: GrantedVerbRoad;
  let moved!: (slugs: readonly string[], left: readonly string[]) => void, restarted!: () => void;
  const daemon = {
    resolveBinding: async (_f: string, _t: unknown, slug: string) => {
      // Every vessel stands a herm unasked (proven in seat-follow-scenario); this rig counts the garden's islands alone.
      if (slug === "herm") throw new Error("this rig stands no herm");
      const answer = seat;
      asks.push(slug);
      if (answer === "waits") throw Object.assign(new Error(`another person shared "${slug}" with this face`), { reason: "not-here-yet" });
      // The seat moves while the daemon still mints the caps, so its word overtakes its answer.
      if (movesInMint) { seat = movesInMint; movesInMint = undefined; moved([WIKI], []); }
      return { personalUrl: url("personal"), ...answer };
    },
    onEvictRequest: () => {}, onResidencyOp: () => {}, onWikiAlert: () => {}, onGrantedVerb: (fn: GrantedVerbRoad) => { granted = fn; }, daemonHandle: {}, onWikiSeatsMoved: (fn: typeof moved) => { moved = fn; },
  };
  const catalog = { tiddlers: Object.fromEntries([WIKI, ...MORE].map((slug) => [wikiBagUri(slug), storedLarRecord(wikiBagUri(slug), { text: url(slug === WIKI ? "canon" : slug) }, "lararium-seed")])) } as unknown as LarDoc;
  const { residency, wireToPool } = makeVesselResidency(() => pool as never, { wikiActivationCap: 4, wikiHoldBudget: 3 }, { onUndeliverableAlert: () => {} });
  const cap = wireToPool({ daemon: daemon as never, pool: pool as never, coreHash: "c0", islandUrl: url("island"), catalogHandle: { doc: () => catalog, url: url("catalog") } as never, onDaemonRestarted: (fn) => { restarted = fn; } });
  return { ...rig, pool, daemon, residency, cap, asks, wake: () => cap.ensureActive(WIKI), last: () => rig.islands.at(-1)!,
    seatMoves: (to: Seat, left: string[] = []) => { seat = to; moved([WIKI], left); }, daemonRestarts: () => restarted(),
    /** A verb the daemon's door hands over under its grant for one wiki. */
    door: (verb: string, wiki = WIKI, signal = new AbortController().signal, args: Record<string, unknown> = {}) => granted({ verb, args, requestedBy: "t", grant: { wiki } as never }, signal),
    /** The pool and the collector read one answer: what stands takes a place, and what went down leaves it. */
    counted: (): boolean => { expect(residency.tier(WIKI)).toBe(pool.has(WIKI) ? "wela" : "anu"); return pool.has(WIKI); } };
}
afterEach(() => { vi.restoreAllMocks(); });

describe("a shared wiki whose right to read is still on its way", () => {
  test("RED: answers `not-here-yet` to whoever asks, and stands by itself once the seat lands", async () => {
    const v = vessel("waits");
    expect(await v.wake()).toMatchObject({ ok: false, cause: "not-here-yet", detail: expect.stringContaining("another person shared") });
    expect([v.pool.has(WIKI), v.residency.has(WIKI)], "a refused wiki takes no place").toEqual([false, false]);
    v.seatMoves(SHARED);
    await expect.poll(() => v.pool.has(WIKI)).toBe(true);
    expect(v.pool.keptSpec(WIKI)?.grants.workingUrl).toBe(SHARED.workingUrl);
    expect(v.counted()).toBe(true);
  });

  test("CONTROL: a seat that lands on a wiki nobody asked for opens nothing", async () => {
    const v = vessel(SHARED);
    v.seatMoves(SHARED);
    await turns();
    expect([v.pool.has(WIKI), v.asks]).toEqual([false, []]);
  });
});

describe("the herm waits on no daemon", () => {
  // `joined`: a daemon that arrived and still boots, so it answers no binding yet.
  test.each([["a daemon that never arrives", false], ["a daemon that arrived and still boots", true]])("%s: the herm stands on the two layers the place holds", async (_name, joined) => {
    const rig = islandRig({}), pool = new VesselIslandPoolCore({ host: rig.host, resolvePluginCids: NO_PLUGINS });
    const shore = (): void => {};
    const booting = { resolveBinding: () => new Promise(() => {}), onWikiSeatsMoved: shore, onEvictRequest: shore, onResidencyOp: shore, onWikiAlert: shore, onGrantedVerb: shore };
    const { wireToPool } = makeVesselResidency(() => pool as never, { wikiActivationCap: 4, wikiHoldBudget: 3 }, { onUndeliverableAlert: () => {} });
    wireToPool({ daemon: (joined ? Promise.resolve(booting) : new Promise(() => {})) as never, hermLayers: async () => { await turns(); return HERM; }, pool: pool as never,
      coreHash: "c0", islandUrl: url("island"), catalogHandle: { doc: () => ({ tiddlers: {} }), url: url("catalog") } as never });
    await vi.waitFor(() => { expect(pool.has("herm")).toBe(true); });
    expect(rig.islands.at(-1)!.grants).toMatchObject({ workingUrl: HERM.workingUrl, personalUrl: HERM.personalUrl });
  });

  /** Stand the herm on what the place names, the daemon never arriving; answers the early door the vessel heard of. */
  const stoodOn = async (recorded: boolean) => {
    const rig = islandRig({}), pool = new VesselIslandPoolCore({ host: rig.host, resolvePluginCids: NO_PLUGINS });
    const doors: PlaceInHerm[] = [], edits: boolean[] = [], said = vi.spyOn(console, "info");
    const { wireToPool } = makeVesselResidency(() => pool as never, { wikiActivationCap: 4, wikiHoldBudget: 3 }, { onUndeliverableAlert: () => {} });
    wireToPool({ daemon: new Promise(() => {}) as never, hermLayers: async () => ({ ...HERM, recorded }), onHermStands: (place, held) => { doors.push(place); edits.push(held); }, pool: pool as never,
      coreHash: "c0", islandUrl: url("island"), catalogHandle: { doc: () => ({ tiddlers: {} }), url: url("catalog") } as never });
    await vi.waitFor(() => { expect(said).toHaveBeenCalledWith("[herm] the herm stands"); });
    await turns();
    return { doors, edits, rig };
  };

  // Canon alone would answer an edited page with canon's older words, so no early door stands on it.
  test("a herm that woke on fresh layers (a new house, whose disk may still hold its pages) says so", async () => {
    expect((await stoodOn(false)).edits).toEqual([false]);
  });

  test("a herm that woke on a layer the place already named says so, and its grant reads and never administers", async () => {
    const { doors, edits, rig } = await stoodOn(true);
    expect(edits).toEqual([true]);
    await doors[0]!({ verb: "call", args: {}, requestedBy: "t" });
    const [ran] = rig.islands.at(-1)!.heard("wiki:place-verb");
    const bags = Object.values((ran!["grant"] as { place: { bags: Record<string, { read: { ok: boolean }; edit: { ok: boolean } }> } }).place.bags);
    expect(bags.length).toBeGreaterThan(0);
    expect(bags.every((bag) => bag.read.ok && !bag.edit.ok)).toBe(true);
  });
});

describe("the boot's own mount meets a standing wiki", () => {
  test("a wiki that stood first with no working layer takes the one the boot brings, on the engine and role it stood with, and stays pinned", async () => {
    const v = vessel(SHARED);
    const inputs = { activeWikiId: WIKI, recipe: { wikiSlug: WIKI }, coreHash: "c0", islandUrl: url("island"), wikiUrl: url("canon"), catalogUrl: url("catalog") } as never;
    const place = { resolveBinding: async () => ({ personalUrl: null, workingUrl: null }) };
    await v.pool.mountWiki(WIKI, (await buildWikiMountSpec(place as never, { ...(inputs as object), coreHash: "served", floorJudge: true } as never)).spec);
    await mountPrimaryWiki(v.pool as never, v.daemon as never, inputs);
    expect(v.islands).toHaveLength(1);
    expect(v.last().heard("wiki:stand-again").map((m) => m["gained"])).toEqual([expect.objectContaining({ workingUrl: url("shared") })]);
    expect(v.pool.keptSpec(WIKI)).toMatchObject({ coreHash: "served", grants: { floorJudge: true } });
    expect(v.pool.isPinned(WIKI)).toBe(true);
  });
});

describe("a seat that moves reaches the wiki", () => {
  type Vessel = ReturnType<typeof vessel>;
  const boot = (v: Vessel) => mountPrimaryWiki(v.pool as never, v.daemon as never, { activeWikiId: WIKI, recipe: { wikiSlug: WIKI }, coreHash: "c0", islandUrl: url("island"), wikiUrl: url("canon"), catalogUrl: url("catalog") } as never);
  test.each<[string, boolean, (v: Vessel) => Promise<unknown>, boolean]>([
    ["while its island stands", false, async (v) => { await v.wake(); v.seatMoves(SHARED); await v.wake(); }, false],
    ["while it rests cold", false, async (v) => { await v.wake(); await v.residency.cool(WIKI); v.seatMoves(SHARED); await v.wake(); }, false],
    ["before its first island stands", true, (v) => v.wake(), false],
    ["before the boot's own pinned mount stands", true, boot, true],
  ])("%s", async (_name, inMint, act, pinned) => {
    const v = vessel(PRIVATE, {}, inMint ? SHARED : undefined);
    await act(v);
    await vi.waitFor(() => { expect(v.pool.has(WIKI)).toBe(true); expect(v.last().grants["writeSlot"]).toBeUndefined(); });
    expect([v.islands.length, v.pool.isPinned(WIKI)]).toEqual([2, pinned]);
    expect((v.last().heard("manifest")[0]!["recipe"] as { mirrorBags: string[] }).mirrorBags).toContain(wikiSlotUri(WIKI, "working"));
  });

  test("a daemon island that opened afresh is asked again, and a seat that held moves no island", async () => {
    const v = vessel(SHARED);
    await v.wake();
    v.daemonRestarts();
    await v.wake();
    expect([v.asks, v.islands.length]).toEqual([[WIKI, WIKI], 1]);
  });

  test("a retired wiki's kept spec drops with its island", async () => {
    const v = vessel(SHARED);
    await v.wake();
    v.seatMoves({ workingUrl: null }, [WIKI]);
    await vi.waitFor(() => expect([v.pool.has(WIKI), v.pool.keptWikis()]).toEqual([false, []]));
  });

  test("a reference answers while the move waits on a parked call, so the call may lead back to its own wiki", async () => {
    const v = vessel(PRIVATE, { held: ["wiki:place-verb"] });
    await v.wake();
    const call = v.pool.placeWikiVerb(WIKI, VERB);
    v.seatMoves(SHARED);
    expect(await v.wake()).toEqual({ ok: true });
    v.last().answer("wiki:place-verb");
    await call;
    await vi.waitFor(() => expect([v.islands.length, v.pool.has(WIKI)]).toEqual([2, true]));
  });
});

describe("a verb under a grant runs in its wiki's own island", () => {
  test("a sleeping wiki wakes for it: it starts whole for a read, a write finds it standing, and a wiki nobody names refuses by name", async () => {
    const v = vessel(PRIVATE);
    expect(await v.door("tiddler-get")).toEqual({ landed: true });
    expect(v.last().grants).toMatchObject({ workingUrl: url("shared"), personalUrl: url("personal") });
    expect(v.last().heard("wiki:place-verb")[0]).toMatchObject({ verb: "tiddler-get", grant: { wiki: WIKI } });
    await v.door("tiddler-put");
    expect([v.asks, v.islands.length]).toEqual([[WIKI], 1]);
    await expect(v.door("tiddler-get", "nowhere")).rejects.toMatchObject({ reason: "wiki-unreached" });
  });

  test("an asker that holds the carriers never waits on a wake: a sleeping wiki refuses it at once and wakes for the next; one that holds none waits", async () => {
    const v = vessel(SHARED), ask = (args = {}) => v.door("wiki-carriers", WIKI, undefined, args);
    await expect(ask({ as: "held" })).rejects.toMatchObject({ reason: "wiki-unreached" });
    await vi.waitFor(() => expect(v.pool.has(WIKI)).toBe(true));
    expect(await ask({ as: "held" })).toEqual({ landed: true });
    await v.residency.cool(WIKI);
    expect(await ask()).toEqual({ landed: true });
  });

  test("its wiki stays awake while the verb runs, and one that lets it go lets it cool", async () => {
    const v = vessel(SHARED, { held: ["wiki:place-verb"] });
    const run = v.door("tiddler-get");
    await vi.waitFor(() => expect(v.last().heard("wiki:place-verb")).toHaveLength(1));
    expect(await v.residency.cool(WIKI)).toBe(false);
    v.last().answer("wiki:place-verb");
    await run;
    expect(await v.residency.cool(WIKI)).toBe(true);
  });

  test("a verb that arrives while its wiki falls asleep waits the teardown out and wakes it again", async () => {
    const v = vessel(SHARED, { held: ["teardown"] });
    await v.wake();
    const cooling = v.residency.cool(WIKI);
    await vi.waitFor(() => expect(v.islands[0]!.heard("teardown")).toHaveLength(1));
    const asked = v.door("tiddler-get");
    await turns();
    v.islands[0]!.answer("teardown");
    await cooling;
    expect(await asked).toEqual({ landed: true });
    expect([v.islands.length, v.counted()]).toEqual([2, true]);
  });

  test("wikis left with a watch outlast their quiet, and one more wiki opens on the place of the one idle longest; a watch that listens and a wiki in use keep theirs", async () => {
    const v = vessel(SHARED), awake = () => MORE.filter((slug) => v.pool.has(slug));
    for (const slug of MORE.slice(0, 4)) await v.door("filter-watch", slug);
    for (let i = 0; i < 20; i++) await v.door("tiddler-get", "w4");
    await v.residency.sweepsSettled();
    expect(awake()).toEqual(["w1", "w2", "w3", "w4"]);
    v.held.add("wiki:place-verb");
    const listening = v.door("filter-watch", "w1");
    await vi.waitFor(() => expect(v.islands[0]!.heard("wiki:place-verb")).toHaveLength(2));
    v.held.clear();
    await v.residency.holdLit("page:w2", ["w2"], "wiki");
    // The two in use take no place, so two more wikis fill the four and the next one asks for a place.
    await v.door("tiddler-get", WIKI);
    await v.door("tiddler-get", "w5");
    await v.residency.sweepsSettled();
    expect([awake(), v.pool.has(WIKI)]).toEqual([["w1", "w2", "w3", "w4", "w5"], true]);
    v.residency.dropLit("page:w2");
    await v.residency.sweepsSettled();
    expect(awake()).toEqual(["w1", "w3", "w4", "w5"]);
    v.islands[0]!.answer("wiki:place-verb");
    await listening;
    await v.residency.sweepsSettled();
    expect(awake()).toEqual(["w1", "w4", "w5"]);
  });

  test("a caller that leaves withdraws its verb from the island", async () => {
    const v = vessel(SHARED, { held: ["wiki:place-verb"] }), left = new AbortController();
    const run = v.door("filter-watch", WIKI, left.signal);
    await vi.waitFor(() => expect(v.last().heard("wiki:place-verb")).toHaveLength(1));
    left.abort();
    expect(v.last().heard("daemon:withdraw-verb")).toEqual([{ type: "daemon:withdraw-verb", requestId: v.last().heard("wiki:place-verb")[0]!["requestId"] }]);
    v.last().answer("wiki:place-verb");
    await run;
  });
});

describe("the cap counts what stands", () => {
  test("a wiki that cools while its move waits, with a call held for it, comes back counted", async () => {
    const v = vessel(PRIVATE, { held: ["wiki:place-verb"] });
    await v.wake();
    const parked = v.pool.placeWikiVerb(WIKI, VERB).catch(() => "went down");
    v.seatMoves(SHARED);
    await v.wake();
    const held = v.pool.placeWikiVerb(WIKI, VERB);
    v.held.clear();
    await v.residency.cool(WIKI);
    expect([await parked, await held]).toEqual(["went down", { landed: true }]);
    expect(v.counted()).toBe(true);
  });

  test("a wiki the collector cools while its old island tears down comes back counted", async () => {
    const v = vessel(PRIVATE, { held: ["teardown"] });
    await v.wake();
    v.seatMoves(SHARED);
    await vi.waitFor(() => expect(v.islands[0]!.heard("teardown")).toHaveLength(1));
    const cooling = v.residency.cool(WIKI);
    await turns();
    v.islands[0]!.answer("teardown");
    await cooling; await v.wake();
    expect([v.counted(), v.islands.length]).toEqual([true, 2]);
  });

  test.each([["one mount for a wiki nobody holds", false, [1]], ["two for a held one", true, [1, 2]]] as const)("a move that fails gets %s, reads as down, and wakes on the next reference", async (_name, holds, failMounts) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const v = vessel(PRIVATE, { failMounts: [...failMounts] });
    if (holds) await v.cap.hold(WIKI, "face-ada"); else await v.wake();
    v.seatMoves(SHARED);
    const said = await vi.waitFor(() => { const line = warn.mock.calls.map(String).find((words) => words.startsWith("[wiki-activation]")); expect(line).toBeDefined(); return line!; });
    expect(said).toContain("stands down");
    expect([v.islands.length, said.includes("face-ada")]).toEqual([1 + failMounts.length, holds]);
    v.cap.release(WIKI, "face-ada");
    await vi.waitFor(() => expect(v.counted(), "its place leaves with its last holder").toBe(false));
    expect(await v.wake()).toEqual({ ok: true });
    expect([v.counted(), v.last().grants["writeSlot"]]).toEqual([true, undefined]);
  });
});

describe("the worn face's wikis turn with it", () => {
  const FLOOR = url("turn-catalog"), ada = { face: url("ada-catalog"), personal: url("ada-personal") }, bo = { face: url("bo-catalog"), personal: url("bo-personal") };
  async function worn() {
    const rig = islandRig({}), pool = new VesselIslandPoolCore({ host: rig.host, resolvePluginCids: NO_PLUGINS });
    let now = ada, off = standLitFaceCatalog(FLOOR, ada.face), restarted!: () => void;
    const shore = (): void => {};
    const daemon = { resolveBinding: async () => ({ personalUrl: now.personal, workingUrl: url("place") }), daemonHandle: {},
      onWikiSeatsMoved: shore, onEvictRequest: shore, onResidencyOp: shore, onWikiAlert: shore, onGrantedVerb: shore };
    const catalog = { tiddlers: { [wikiBagUri(WIKI)]: storedLarRecord(wikiBagUri(WIKI), { text: url("canon") }, "lararium-seed") } } as unknown as LarDoc;
    const { wireToPool } = makeVesselResidency(() => pool as never, { wikiActivationCap: 4, wikiHoldBudget: 3 }, { onUndeliverableAlert: () => {} });
    const cap = wireToPool({ daemon: daemon as never, hermLayers: async () => ({ workingUrl: url("place"), personalUrl: url("place-personal"), recorded: true }), pool: pool as never, coreHash: "c0", islandUrl: url("island"),
      catalogHandle: { doc: () => catalog, url: FLOOR } as never, onDaemonRestarted: (fn) => { restarted = fn; } });
    await vi.waitFor(() => { expect(pool.has("herm")).toBe(true); });
    await cap.seatsMoved(["herm"]);
    await cap.ensureActive(WIKI);
    const grants = (wiki: string) => rig.islands.filter((i) => i.grants && (i as { wikiUri?: string }).wikiUri === wiki).at(-1)?.grants;
    return { rig, pool, cap, grants, unbind: () => { off(); }, bind: () => { now = bo; off = standLitFaceCatalog(FLOOR, bo.face); }, restarted: () => { restarted(); }, off: () => off() };
  }

  test("a rest takes every wiki of the face down and leaves the herm standing: it names no face's catalog, so it boots once however often a face turns", async () => {
    const v = await worn();
    const herms = () => v.rig.islands.filter((i) => i.grants?.["workingUrl"] === url("place") && i.grants["personalUrl"] === url("place-personal"));
    const herm = herms().at(-1)!, booted = herms().length;
    expect(herm.grants["faceCatalogUrl"], "the herm serves every face alike").toBeUndefined();
    await v.cap.worn.rest();
    expect([v.pool.has("herm"), v.pool.has(WIKI)]).toEqual([true, false]);
    expect(await v.cap.ensureActive("herm"), "it answers between two faces").toEqual({ ok: true });
    expect(await v.cap.ensureActive(WIKI), "a wiki waits for the next face, by name").toMatchObject({ ok: false, detail: expect.stringMatching(/^face-turning: /) });
    v.unbind(); v.bind(); v.cap.worn.stand(); v.restarted();
    await v.cap.seatsMoved();
    expect([herms().length, herm.heard("wiki:stand-again"), herm.heard("teardown")]).toEqual([booted, [], []]);
    expect(await v.cap.ensureActive(WIKI)).toEqual({ ok: true });
    expect(v.rig.islands.at(-1)!.grants).toMatchObject({ personalUrl: bo.personal, faceCatalogUrl: bo.face });
    v.off();
  });
});
