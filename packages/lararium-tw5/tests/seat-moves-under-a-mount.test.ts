/**
 * seat-moves-under-a-mount — the vessel's own wiring over a real pool and collector: a seat that moves after a wiki mounted
 * reaches the wiki's kept spec and its standing island by the daemon's word, and a read wakes a wiki without asking for a mint.
 */
import { describe, expect, test, vi } from "vitest";
import { deterministicDocUrl } from "@lararium/mesh/deterministic-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { VesselIslandPoolCore } from "@lararium/mesh/vessel-island-pool-core-door";
import { mkEa, mkTeardownAck, mkWikiVerbResult } from "@lararium/mesh/island-protocol";
import type { VesselIslandHost, VesselWorkerHandle } from "@lararium/mesh/vessel-host";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { mountPrimaryWiki } from "../src/vessel-steps.js";
import { makeVesselResidency } from "../src/vessel-residency-wiring.js";

const url = (name: string): string => deterministicDocUrl(`seat-moves-${name}`);
type Seat = { workingUrl: string | null; writeSlot?: "personal" };

function vessel(seat: Seat, opts: { failMounts?: number[]; movesInMint?: Seat } = {}) {
  const parked: (() => void)[] = [];
  const booted: { grants: Record<string, unknown>; mirrorBags: readonly string[] }[] = [];
  const host: VesselIslandHost = {
    spawnWorker(): VesselWorkerHandle {
      const heard = new Set<(raw: unknown) => void>();
      const on = (raw: unknown): void => { for (const h of [...heard]) h(raw); };
      return {
        post: (msg: unknown) => {
          const m = msg as { type?: string; grants?: Record<string, unknown>; recipe?: { mirrorBags?: readonly string[] } };
          if (m.grants) booted.push({ grants: m.grants, mirrorBags: m.recipe?.mirrorBags ?? [] });
          if (m.type === "wiki:place-verb") { parked.push(() => on(mkWikiVerbResult({ requestId: (m as { requestId: string }).requestId, result: {} }))); return; }
          const fails = m.type === "manifest" && opts.failMounts?.includes(booted.length - 1);
          queueMicrotask(() => on(m.type === "teardown" ? mkTeardownAck() : fails ? { type: "fault", wikiUri: "garden", error: "planted" } : mkEa("garden")));
        },
        listen: (h) => { heard.add(h); return () => { heard.delete(h); }; },
        onError: () => () => {},
        terminate: () => {},
      };
    },
    newSyncChannel: () => { const { port1, port2 } = new MessageChannel(); return { mainPort: port1, syncPort: port2 }; },
  };
  const pool = new VesselIslandPoolCore({ host, resolvePluginCids: async () => ({ ok: true as const, pluginCids: [] }) });
  // The daemon's answers, as its own resolver gives them: a mint stands every layer; a read names what stands.
  const stood = { minted: false };
  const asks: ("mint" | "read")[] = [];
  let moved: ((slugs: readonly string[], left: readonly string[]) => void) | null = null;
  let restarted: (() => void) | null = null;
  const daemon = {
    resolveBinding: async (_f: string, _t: unknown, _slug: string, opts2?: { mint?: boolean }) => {
      asks.push(opts2?.mint === false ? "read" : "mint");
      if (opts2?.mint !== false) stood.minted = true;
      const read = { ...seat };
      // The daemon recorded its answer; the seat moves while it still mints the caps, so its word overtakes the answer.
      if (opts2?.mint !== false && opts.movesInMint) { const to = opts.movesInMint; delete opts.movesInMint; Object.assign(seat, to); if (!to.writeSlot) delete seat.writeSlot; moved?.(["garden"], []); }
      return { personalUrl: stood.minted ? url("personal") : null, draftUrl: stood.minted ? url("draft") : null, ...read };
    },
    onEvictRequest: () => {}, onResidencyOp: () => {}, onWikiAlert: () => {}, daemonHandle: {},
    onWikiSeatsMoved: (fn: typeof moved) => { moved = fn; },
  };
  const catalog = { tiddlers: { [wikiBagUri("garden")]: storedLarRecord(wikiBagUri("garden"), { text: url("canon") }, "lararium-seed") } } as unknown as LarDoc;
  const { residency, wireToPool } = makeVesselResidency(() => pool as never, { wikiActivationCap: 4, wikiHoldBudget: 3 }, { onUndeliverableAlert: () => {} });
  const cap = wireToPool({ daemon: daemon as never, pool: pool as never, coreHash: "c0", islandUrl: url("island"),
    catalogHandle: { doc: () => catalog, url: url("catalog") } as never, onDaemonRestarted: (fn: () => void) => { restarted = fn; } });
  return { pool, daemon, parked, residency, cap, booted, asks, stood, seatMoves: (to: Seat, left: string[] = []) => { Object.assign(seat, to); if (!to.writeSlot) delete seat.writeSlot; moved?.(["garden"], left); },
    daemonRestarts: () => restarted?.() };
}
/** A reference that arrives behind a moving seat waits for it: the cap's own order, no clock. */
const settled = (v: ReturnType<typeof vessel>, need: "open" | "read" = "open"): Promise<unknown> => v.cap.ensureActive("garden", need);

describe("a seat moves after the mount", () => {
  test("the standing island mounts again on the new write slot, and so does the wiki after an eviction", async () => {
    const v = vessel({ workingUrl: url("shared"), writeSlot: "personal" });
    expect((await v.cap.ensureActive("garden")).ok).toBe(true);
    expect(v.booted.at(-1)!.grants["writeSlot"]).toBe("personal");
    v.seatMoves({ workingUrl: url("shared") });
    await settled(v);
    expect(v.booted, "one fresh island").toHaveLength(2);
    expect(v.booted.at(-1)!.grants["writeSlot"]).toBeUndefined();
    expect(v.booted.at(-1)!.mirrorBags).toContain(wikiSlotUri("garden", "working"));
    await v.residency.cool("garden", "reclaimed");
    await v.cap.ensureActive("garden");
    expect(v.booted.at(-1)!.grants["writeSlot"]).toBeUndefined();
    await v.pool.disposeAll();
  });

  test("a cold wiki whose seat moved wakes on the new working layer", async () => {
    const v = vessel({ workingUrl: url("mine") });
    await v.cap.ensureActive("garden");
    await v.residency.cool("garden", "reclaimed");
    v.seatMoves({ workingUrl: url("shared"), writeSlot: "personal" });
    await v.cap.ensureActive("garden");
    expect(v.booted).toHaveLength(2);
    expect(v.booted.at(-1)!.grants).toMatchObject({ workingUrl: url("shared"), writeSlot: "personal" });
    await v.pool.disposeAll();
  });

  test("a daemon island that opened afresh is asked again for every kept wiki, and a seat that held moves no island", async () => {
    const v = vessel({ workingUrl: url("mine") });
    await v.cap.ensureActive("garden");
    const asked = v.asks.length;
    v.daemonRestarts();
    await settled(v);
    expect(v.asks.length).toBe(asked + 1);
    expect(v.booted).toHaveLength(1);
    await v.pool.disposeAll();
  });

  test("a retired wiki's kept spec drops with its island", async () => {
    const v = vessel({ workingUrl: url("mine") });
    await v.cap.ensureActive("garden");
    v.seatMoves({ workingUrl: null }, ["garden"]);
    await vi.waitFor(() => expect(v.pool.has("garden")).toBe(false));
    expect(v.pool.keptWikis()).toEqual([]);
    expect(v.pool.has("garden")).toBe(false);
    await v.pool.disposeAll();
  });
});

describe("a seat moves before the wiki first stands", () => {
  test("on a first reference: the wiki ends on the moved seat", async () => {
    const v = vessel({ workingUrl: url("shared"), writeSlot: "personal" }, { movesInMint: { workingUrl: url("shared") } });
    await v.cap.ensureActive("garden");
    await vi.waitFor(() => expect(v.booted.at(-1)!.grants["writeSlot"]).toBeUndefined());
    expect(v.pool.keptSpec("garden")!.grants.writeSlot).toBeUndefined();
    await v.pool.disposeAll();
  });

  test("on the boot's own mount: the pinned wiki ends on the moved seat, still pinned", async () => {
    const v = vessel({ workingUrl: url("shared"), writeSlot: "personal" }, { movesInMint: { workingUrl: url("shared") } });
    await mountPrimaryWiki(v.pool as never, v.daemon as never, { activeWikiId: "garden", recipe: { wikiSlug: "garden" }, coreHash: "c0", islandUrl: url("island"), wikiUrl: url("canon"), catalogUrl: url("catalog") } as never);
    await vi.waitFor(() => { expect(v.pool.has("garden")).toBe(true); expect(v.booted.at(-1)!.grants["writeSlot"]).toBeUndefined(); });
    expect(v.pool.isPinned("garden")).toBe(true);
    await v.pool.disposeAll();
  });
});

describe("a move that waits, and one that fails", () => {
  test("a reference to the wiki answers while the move waits on a parked call, so the call may lead back to it", async () => {
    const v = vessel({ workingUrl: url("shared"), writeSlot: "personal" });
    await v.cap.ensureActive("garden");
    const call = v.pool.placeWikiVerb("garden", { verb: "put", args: {}, requestedBy: "t" });
    v.seatMoves({ workingUrl: url("shared") });
    const reference = await Promise.race([v.cap.ensureActive("garden"), new Promise((r) => setTimeout(() => r("locked"), 500))]);
    expect(reference).toEqual({ ok: true });
    v.parked[0]!();
    await call;
    await vi.waitFor(() => { expect(v.booted).toHaveLength(2); expect(v.pool.has("garden")).toBe(true); });
    await v.pool.disposeAll();
  });

  test("a wiki whose new island failed reads as down, never as keeping its seat", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const v = vessel({ workingUrl: url("shared"), writeSlot: "personal" }, { failMounts: [1] });
    await v.cap.ensureActive("garden");
    v.seatMoves({ workingUrl: url("shared") });
    const words = await vi.waitFor(() => { const line = warn.mock.calls.map((c) => String(c[0])).find((l) => l.startsWith("[wiki-activation]")); expect(line).toBeDefined(); return line!; });
    expect(v.pool.has("garden")).toBe(false);
    expect(words).toContain("stands down");
    expect(words).not.toContain("keeps the seat");
    warn.mockRestore();
    expect(v.residency.tier("garden"), "and the cap counts it no more").toBe("anu");
    expect((await v.cap.ensureActive("garden")).ok, "the next reference mounts it on the moved seat").toBe(true);
    expect(v.booted.at(-1)!.grants["writeSlot"]).toBeUndefined();
    await v.pool.disposeAll();
  });
});

describe("a moved wiki comes back through the collector", () => {
  test("one that cooled mid-move with a call held for it counts as resident again, so it can cool", async () => {
    const v = vessel({ workingUrl: url("shared"), writeSlot: "personal" });
    await v.cap.ensureActive("garden");
    const parked = v.pool.placeWikiVerb("garden", { verb: "put", args: {}, requestedBy: "t" }).catch(() => "went down");
    v.seatMoves({ workingUrl: url("shared") });
    await v.cap.ensureActive("garden");
    const held = v.pool.placeWikiVerb("garden", { verb: "put", args: {}, requestedBy: "t" });
    await v.residency.cool("garden", "reclaimed");
    expect(await parked).toBe("went down");
    await vi.waitFor(() => expect(v.parked).toHaveLength(2));
    v.parked[1]!();
    await held;
    expect(v.pool.has("garden")).toBe(true);
    expect(await v.residency.cool("garden", "reclaimed"), "the collector still holds it").toBe(true);
    expect(v.pool.has("garden")).toBe(false);
    await v.pool.disposeAll();
  });

  test("one the collector cools while its old island tears down counts too", async () => {
    const v = vessel({ workingUrl: url("shared"), writeSlot: "personal" });
    await v.cap.ensureActive("garden");
    const unmount = v.pool.unmountWiki.bind(v.pool);
    let cooling: Promise<boolean> | null = null, first = true;
    v.pool.unmountWiki = (id, why) => { const end = unmount(id, why); if (first) { first = false; cooling = v.residency.cool("garden", "reclaimed"); } return end; };
    v.seatMoves({ workingUrl: url("shared") });
    await v.cap.ensureActive("garden");
    await cooling;
    expect(v.booted).toHaveLength(2);
    expect(v.pool.has("garden")).toBe(true);
    expect(await v.residency.cool("garden", "reclaimed")).toBe(true);
    await v.pool.disposeAll();
  });
});

describe("a held wiki whose new island fails", () => {
  test("comes back on a second mount", async () => {
    const v = vessel({ workingUrl: url("shared"), writeSlot: "personal" }, { failMounts: [1] });
    expect((await v.cap.hold("garden", "face-ada")).ok).toBe(true);
    v.seatMoves({ workingUrl: url("shared") });
    await vi.waitFor(() => { expect(v.booted).toHaveLength(3); expect(v.pool.has("garden")).toBe(true); });
    expect(v.booted[2]!.grants["writeSlot"]).toBeUndefined();
    await v.pool.disposeAll();
  });

  test("where both mounts fail, the words name who holds it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const v = vessel({ workingUrl: url("shared"), writeSlot: "personal" }, { failMounts: [1, 2] });
    await v.cap.hold("garden", "face-ada");
    v.seatMoves({ workingUrl: url("shared") });
    const words = await vi.waitFor(() => { const line = warn.mock.calls.map((c) => String(c[0])).find((l) => l.startsWith("[wiki-activation]")); expect(line).toBeDefined(); return line!; });
    warn.mockRestore();
    expect(words).toContain("stands down");
    expect(words).toContain("face-ada");
    v.cap.release("garden", "face-ada");
    await vi.waitFor(() => expect(v.residency.tier("garden"), "its place leaves with its last holder").toBe("anu"));
    expect((await v.cap.ensureActive("garden")).ok).toBe(true);
    expect(v.residency.tier("garden"), "and the next reference counts it again").toBe("wela");
    await v.pool.disposeAll();
  });
});

describe("a read wakes a wiki and mints nothing", () => {
  test("the wake asks no mint and lays only what stands; a person's opening then mints, and the island lays every layer", async () => {
    const v = vessel({ workingUrl: null });
    expect((await v.cap.ensureActive("garden", "read")).ok).toBe(true);
    expect(v.asks).toEqual(["read"]);
    expect(v.stood.minted).toBe(false);
    expect(v.booted[0]!.grants["draftUrl"]).toBeUndefined();
    expect(v.booted[0]!.grants["personalUrl"]).toBeUndefined();
    v.seatMoves({ workingUrl: url("shared") });
    await settled(v, "read");
    expect(v.asks, "a seat that moves under a read-woken wiki still mints nothing").toEqual(["read", "read"]);
    expect((await v.cap.ensureActive("garden")).ok).toBe(true);
    expect(v.asks.at(-1)).toBe("mint");
    expect(v.booted.at(-1)!.grants).toMatchObject({ draftUrl: url("draft"), personalUrl: url("personal"), workingUrl: url("shared") });
    const islands = v.booted.length;
    await v.cap.ensureActive("garden", "read");
    expect(v.booted, "a read over an opened wiki finds it standing").toHaveLength(islands);
    await v.pool.disposeAll();
  });
});
