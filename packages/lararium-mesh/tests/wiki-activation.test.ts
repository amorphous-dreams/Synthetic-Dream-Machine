/** wiki-activation — a reference wakes any wiki this vessel can resolve, within its cap, and a hold keeps one awake within its budget. */
import { describe, expect, test } from "vitest";
import { VesselIslandPoolCore } from "../src/vessel-island-pool-core.js";
import { openRepo } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { BagStowage } from "../src/bag-residency.js";
import { docsBeneath } from "../src/island-repo.js";
import { activationRefusal, makeWikiActivationCap } from "../src/wiki-activation.js";
import { NO_PLUGINS, islandRig, mountSpec, turns } from "./island-rig.js";

/** The cap, the collector and the pool joined as a vessel joins them; every wiki resolves but the stranger. */
function vessel(activationCap: number, holdBudget = 1) {
  const { host, islands } = islandRig(), pool = new VesselIslandPoolCore({ host, resolvePluginCids: NO_PLUGINS });
  const residency = new BagStowage({ typeCaps: { wiki: activationCap }, onHydrate: async (id) => { await pool.ensureWiki(id); }, onEvict: async (id) => { await pool.unmountWiki(id); } });
  const cap = makeWikiActivationCap(residency, pool, { activationCap, holdBudget }, async (id) =>
    id === "stranger" ? { ok: false, cause: "no-such-bag", detail: id } : { ok: true, spec: mountSpec({}, id) });
  const awake = (...ids: string[]): boolean[] => ids.map((id) => { expect(pool.has(id), "the pool and the collector agree").toBe(residency.tier(id) === "wela"); return pool.has(id); });
  return { cap, islands, residency, awake };
}

describe("a reference to a wiki", () => {
  test("wakes one island however many ask, cools the oldest at the cap, and wakes a cooled one again", async () => {
    const { cap, islands, awake } = vessel(1);
    const asked = await Promise.all(Array.from({ length: 6 }, () => cap.ensureActive("a")));
    expect(asked.map(activationRefusal)).toEqual(Array(6).fill(null));
    expect(islands).toHaveLength(1);
    await cap.ensureActive("b");
    expect(awake("a", "b")).toEqual([false, true]);
    await cap.ensureActive("a");
    expect([awake("a", "b"), islands.length]).toEqual([[true, false], 3]);
  });

  test("that nothing resolves answers its cause and takes no place", async () => {
    const { cap, residency } = vessel(1);
    for (const answer of [await cap.ensureActive("stranger"), await cap.hold("stranger", "f0")]) expect(answer).toMatchObject({ ok: false, cause: "no-such-bag" });
    expect([residency.has("stranger"), cap.held()]).toEqual([false, []]);
  });
});

describe("a wiki sought before it stands", () => {
  test("RED: names itself once when it stands; a wiki that stood from the first names nothing", async () => {
    const { host } = islandRig(), pool = new VesselIslandPoolCore({ host, resolvePluginCids: NO_PLUGINS });
    const residency = new BagStowage({ typeCaps: { wiki: 1 }, onHydrate: async (id) => { await pool.ensureWiki(id); }, onEvict: async (id) => { await pool.unmountWiki(id); } });
    const minted = new Set(["a"]), stood: string[] = [];
    const cap = makeWikiActivationCap(residency, pool, { activationCap: 1, holdBudget: 1 }, async (id) =>
      minted.has(id) ? { ok: true, spec: mountSpec({}, id) } : { ok: false, cause: "no-such-bag", detail: id }, undefined, (id) => { stood.push(id); });
    await cap.ensureActive("a");
    await cap.ensureActive("notes"); await cap.ensureActive("notes");
    expect(stood).toEqual([]);
    minted.add("notes");
    for (const id of ["notes", "a", "notes"]) await cap.ensureActive(id);
    expect(stood).toEqual(["notes"]);
  });
});

describe("several shares that land at once", () => {
  test("in a full house they leave the wikis a person has open standing", async () => {
    const { host } = islandRig(), pool = new VesselIslandPoolCore({ host, resolvePluginCids: NO_PLUGINS });
    const residency = new BagStowage({ typeCaps: { wiki: 2 }, onHydrate: async (id) => { await pool.ensureWiki(id); }, onEvict: async (id) => { await pool.unmountWiki(id); } });
    let landed = false;
    const cap = makeWikiActivationCap(residency, pool, { activationCap: 2, holdBudget: 1 }, async (id) =>
      id.startsWith("hers") && !landed ? { ok: false, cause: "not-here-yet", detail: id } : { ok: true, spec: mountSpec({}, id) }, async (_id, kept) => kept);
    const hers = ["hers-1", "hers-2", "hers-3"];
    for (const id of hers) await cap.ensureActive(id);
    for (const id of ["mine-1", "mine-2"]) await cap.ensureActive(id);
    landed = true;
    await cap.seatsMoved(hers);
    await residency.sweepsSettled();
    expect(["mine-1", "mine-2", ...hers].filter((id) => pool.has(id))).toEqual(["mine-1", "mine-2"]);
    expect(await cap.ensureActive("hers-2"), "asked for, it opens as any wiki does").toEqual({ ok: true });
  });

  test("they take the places that stand free, in turn", async () => {
    const { host } = islandRig(), pool = new VesselIslandPoolCore({ host, resolvePluginCids: NO_PLUGINS });
    const residency = new BagStowage({ typeCaps: { wiki: 3 }, onHydrate: async (id) => { await pool.ensureWiki(id); }, onEvict: async (id) => { await pool.unmountWiki(id); } });
    let landed = false;
    const cap = makeWikiActivationCap(residency, pool, { activationCap: 3, holdBudget: 1 }, async (id) =>
      id.startsWith("hers") && !landed ? { ok: false, cause: "not-here-yet", detail: id } : { ok: true, spec: mountSpec({}, id) }, async (_id, kept) => kept);
    const hers = ["hers-1", "hers-2", "hers-3"];
    for (const id of [...hers, "mine-1"]) await cap.ensureActive(id);
    await residency.holdLit("vessel", ["herm"], "wiki");   // a held wiki takes no place
    landed = true;
    await cap.seatsMoved(hers);
    await residency.sweepsSettled();
    expect(["mine-1", ...hers].filter((id) => pool.has(id))).toEqual(["mine-1", "hers-1", "hers-2"]);
  });
});

describe("a hold", () => {
  test("keeps its wiki awake past the cap until its last holder lets go", async () => {
    const { cap, awake } = vessel(1, 2);
    for (const face of ["f0", "f1"]) expect(await cap.hold("a", face)).toEqual({ ok: true });
    await cap.hold("b", "f0");
    await cap.ensureActive("c");
    expect(awake("a", "b", "c")).toEqual([true, true, true]);
    cap.releaseAll("f0");
    expect([cap.held("f0"), cap.held("f1")]).toEqual([[], ["a"]]);
    await cap.ensureActive("d");
    expect(awake("a", "b", "c", "d")).toEqual([true, false, false, true]);
    cap.release("a", "f1");
    await cap.ensureActive("e");
    expect(awake("a", "d", "e")).toEqual([false, false, true]);
  });

  test("past the budget refuses, though two faces ask at once; it wakes no wiki and names no other holder's", async () => {
    const { cap, islands } = vessel(4);
    const asked = await Promise.all([cap.hold("a-private-wiki", "f0"), cap.hold("b", "f1")]);
    expect(asked.map((said) => said.ok)).toEqual([true, false]);
    const woken = islands.length, refused = await cap.hold("c", "f1");
    expect(refused).toMatchObject({ ok: false, cause: "hold-full" });
    expect(JSON.stringify([asked[1], refused])).not.toMatch(/a-private-wiki|f0/);
    expect([cap.held(), islands.length]).toEqual([["a-private-wiki"], woken]);
  });
});

describe("a wiki whose words no linked device holds", () => {
  /** A vessel whose one Repo says of every document what `see` last said. */
  function lacking(why: () => string | null = () => null) {
    const { host, islands, held } = islandRig({ held: ["manifest"] }), hears = new Set<(s: { state: string }) => void>();
    let at = { state: "loading" };
    const see = (state: string): void => { at = { state }; for (const hear of [...hears]) hear(at); };
    const query = { subscribe: (hear: (s: { state: string }) => void) => { hears.add(hear); return () => { hears.delete(hear); }; }, peek: () => at, whenReady: () => new Promise<never>(() => {}) };
    const mainRepo = Object.assign(openRepo({ backend: new MemoryBackend() }), { findWithProgress: () => query as never });
    const pool = new VesselIslandPoolCore({ host, resolvePluginCids: NO_PLUGINS, mainRepo, docBooks: { bagOf: () => null, vesselOnly: () => false }, docsOf: () => ({ ...docsBeneath(mainRepo), why }) });
    const residency = new BagStowage({ typeCaps: { wiki: 2 }, onHydrate: async (id) => { await pool.ensureWiki(id); }, onEvict: async (id) => { await pool.unmountWiki(id); } });
    const cap = makeWikiActivationCap(residency, pool, { activationCap: 2, holdBudget: 1 }, async (id) => ({ ok: true, spec: mountSpec({}, id) }));
    const asks = (askId: string, slot: string): void => islands[0]!.say({ type: "slot:ask", askId, slot, docUrl: "automerge:canon" });
    const settled = async (work: Promise<unknown>): Promise<boolean> => { let done = false; void work.then(() => { done = true; }); await turns(); return done; };
    return { cap, pool, islands, held, see, asks, settled };
  }

  test("answers a door at once by name, keeps waking behind it, and opens once the words come", async () => {
    const { cap, pool, islands, see, asks, settled } = lacking();
    const door = cap.ensureActive("garden", { now: true }), patient = cap.ensureActive("garden");
    while (islands.length === 0) await turns();
    asks("one", "the canon of garden");
    expect(await settled(door), "still loading says nothing yet").toBe(false);
    see("unavailable");
    expect(await door).toMatchObject({ ok: false, cause: "not-here-yet", detail: expect.stringContaining("the canon of garden") });
    expect(await cap.ensureActive("garden", { now: true }), "a second ask hears the same, on the same island").toMatchObject({ cause: "not-here-yet" });
    expect(await cap.hold("garden", "f0"), "a hold waits for no absent wiki").toMatchObject({ ok: false, cause: "not-here-yet" });
    expect([await settled(patient), pool.has("garden"), islands.length]).toEqual([false, false, 1]);
    see("ready");
    const next = cap.ensureActive("garden", { now: true });
    expect(await settled(next), "the words came: the door waits for the wake again").toBe(false);
    islands[0]!.answer("manifest");
    expect([await next, await patient, pool.has("garden")]).toEqual([{ ok: true }, { ok: true }, true]);
  });

  test("RED the wait board names the missing layer and its home's own reason, and a door says the same", async () => {
    let why: string | null = null;
    const { cap, pool, islands, see, asks } = lacking(() => why), blocker = (): (string | null)[] => pool.waitRoad().map((wait) => wait.blocker);
    void cap.ensureActive("garden");
    while (islands.length === 0) await turns();
    asks("one", "the working layer of garden");
    expect(blocker(), "a layer still loading blocks nothing yet").toEqual([null]);
    let moved = 0; pool.onWaitsMoved(() => { moved++; });
    see("unavailable");
    expect([blocker(), moved]).toEqual([["no device linked to this one now holds the working layer of garden"], 1]);
    why = "its words rest on this device, and nobody here has said whose lock guards them";
    expect(blocker()).toEqual([`the working layer of garden: ${why}`]);
    expect(await cap.ensureActive("garden", { now: true })).toMatchObject({ cause: "not-here-yet", detail: expect.stringContaining(why) });
    see("ready");
    expect(blocker(), "the words came").toEqual([null]);
  });
});
