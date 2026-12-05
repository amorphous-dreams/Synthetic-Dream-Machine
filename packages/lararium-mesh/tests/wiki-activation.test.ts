/**
 * wiki-activation.test.ts — the activation-on-reference CAP over the ONE collector.
 *
 * Wires makeWikiActivationCap the way a vessel does: a real BagStowage
 * (per-grain-type dials) driving a real VesselIslandPoolCore through onHydrate
 * (→ ensureWiki) / onEvict (→ unmountWiki). Proves the whole F2+F3 loop — a
 * reference reactivates a cold KNOWN grain; a never-opened grain refuses without
 * stranding a phantom resident; the collector drives eviction, not the pool.
 */

import { describe, test, expect } from "vitest";
import { activationRefusal } from "../src/wiki-activation.js";
import { VesselIslandPoolCore } from "../src/vessel-island-pool-core.js";
import { BagStowage } from "../src/bag-residency.js";
import { makeWikiActivationCap, type ResolveWikiSpec } from "../src/wiki-activation.js";
import { mkEa, mkTeardownAck } from "../src/island-protocol.js";
import type { VesselIslandHost, VesselWorkerHandle } from "../src/vessel-host.js";
import type { WikiMountSpec } from "../src/wiki-recipe.js";

const W1 = "lar:///wiki/one", W2 = "lar:///wiki/two";
function spec(): WikiMountSpec {
  return { coreHash: null, recipe: { wikiSlug: "t" }, grants: { islandUrl: "automerge:x", wikiUrl: null } };
}

function countingHost(): { host: VesselIslandHost; spawns: () => number } {
  let spawns = 0;
  const host: VesselIslandHost = {
    spawnWorker(): VesselWorkerHandle {
      spawns++;
      let on: ((raw: unknown) => void) | null = null;
      return {
        post: (msg: unknown) => {
          const type = (msg as { type?: string } | null)?.type;
          queueMicrotask(() => on?.(type === "teardown" ? mkTeardownAck() : mkEa(W1)));
        },
        listen: (h) => { on = h; return () => { on = null; }; },
        onError: () => () => {},
        terminate: () => {},
      };
    },
    newSyncChannel: () => { const { port1, port2 } = new MessageChannel(); return { mainPort: port1, syncPort: port2 }; },
  };
  return { host, spawns: () => spawns };
}

/** Wire the pool + collector + cap exactly as a vessel does. */
// This activation-cap witness cares about hydrate/evict wiring, never plugin selection — R4/M6
// requires every pool to carry a resolver, so a no-offerings floor stands in.
const NO_OFFERINGS = async () => ({ ok: true as const, pluginCids: [] });

function makeVesselTrio(wikiCap: number, resolveSpec?: ResolveWikiSpec, holdBudget = 1) {
  const { host, spawns } = countingHost();
  const pool = new VesselIslandPoolCore({ host, resolvePluginCids: NO_OFFERINGS });
  const residency = new BagStowage({
    typeCaps: { wiki: wikiCap },
    onHydrate: async (id, t) => { if (t === "wiki") await pool.ensureWiki(id); },
    onEvict:   async (id, t) => { if (t === "wiki") await pool.unmountWiki(id); },
  });
  const cap = makeWikiActivationCap(residency, pool, { activationCap: wikiCap, holdBudget }, resolveSpec);
  return { pool, residency, cap, spawns };
}

describe("wiki-activation cap — activation-on-reference over the one collector", () => {
  test("a never-opened grain refuses without stranding a phantom resident", async () => {
    const { residency, cap } = makeVesselTrio(2);
    expect(await cap.ensureActive("lar:///wiki/never")).toMatchObject({ ok: false, cause: "no-such-bag" });
    expect(residency.tier("lar:///wiki/never")).toBeNull();   // no phantom wela in the collector
  });

  test("a refusal names its cause line and a live grain names none: a result object never reads as a boolean", async () => {
    const { cap } = makeVesselTrio(2);
    expect(activationRefusal(await cap.ensureActive("lar:///wiki/never"))).toMatch(/^no-such-bag: /);
    expect(activationRefusal({ ok: true })).toBeNull();
  });

  test("a NEVER-opened grain resolves its spec and activates (the true multi-wiki swap)", async () => {
    const W3 = "lar:///wiki/three";
    let resolvedFor = "";
    // The resolver knows W3 (a wiki the pool never mounted) but not others.
    const resolveSpec: ResolveWikiSpec = async (id) => {
      if (id !== W3) return { ok: false, cause: "no-such-bag", detail: id };
      resolvedFor = id;
      return { ok: true, spec: spec() };
    };
    const { pool, residency, cap, spawns } = makeVesselTrio(2, resolveSpec);

    // A bare reference to a never-opened wiki: resolveSpec → registerSpec → touch → mount.
    expect(pool.knowsSpec(W3)).toBe(false);
    expect(await cap.ensureActive(W3)).toEqual({ ok: true });
    expect(resolvedFor).toBe(W3);
    expect(pool.tier(W3)).toBe("wela");
    expect(residency.tier(W3)).toBe("wela");
    expect(spawns()).toBe(1);                       // one clean activation

    // An unknown reference the resolver refuses → false, no phantom.
    expect(await cap.ensureActive("lar:///wiki/unknown")).toMatchObject({ ok: false, cause: "no-such-bag" });
    expect(residency.tier("lar:///wiki/unknown")).toBeNull();

    await pool.disposeAll();
  });

  test("concurrent references to a never-opened grain resolve + spawn exactly ONE worker", async () => {
    const W3 = "lar:///wiki/three";
    let resolveCalls = 0;
    const resolveSpec: ResolveWikiSpec = async (id) => {
      resolveCalls++;
      return id === W3 ? { ok: true, spec: spec() } : { ok: false, cause: "no-such-bag", detail: id };
    };
    const { pool, cap, spawns } = makeVesselTrio(4, resolveSpec);

    // Fire six references at one never-opened grain in one tick — single-owner holds.
    const results = await Promise.all(Array.from({ length: 6 }, () => cap.ensureActive(W3)));
    expect(results.every((r) => r.ok)).toBe(true);
    expect(pool.tier(W3)).toBe("wela");
    expect(spawns()).toBe(1);                       // never two sovereign workers for one stream

    await pool.disposeAll();
  });

  test("an already-live grain short-circuits to true", async () => {
    const { pool, cap } = makeVesselTrio(2);
    await pool.mountWiki(W1, spec());
    expect(await cap.ensureActive(W1)).toEqual({ ok: true });
    await pool.disposeAll();
  });

  test("a reference reactivates a cold KNOWN grain (the full loop)", async () => {
    const { pool, residency, cap, spawns } = makeVesselTrio(2);

    // Boot the grain the vessel way: mount (pool retains spec) + register in the collector.
    await pool.mountWiki(W1, spec());
    await residency.touch(W1, "wiki");
    expect(spawns()).toBe(1);

    // Cool THROUGH the collector — onEvict unmounts the pool; both agree it is anu.
    await residency.cool(W1);
    expect(pool.tier(W1)).toBe("anu");
    expect(residency.tier(W1)).toBe("anu");

    // A REFERENCE reactivates it: ensureActive → collector.touch → onHydrate → ensureWiki.
    expect(await cap.ensureActive(W1)).toEqual({ ok: true });
    expect(pool.tier(W1)).toBe("wela");
    expect(residency.tier(W1)).toBe("wela");
    expect(spawns()).toBe(2);   // one original + one reactivation, never a double-spawn

    await pool.disposeAll();
  });

  test("the collector drives eviction at the wiki cap; the pool does not self-bound", async () => {
    const { pool, residency, cap } = makeVesselTrio(1);   // wiki cap 1
    await pool.mountWiki(W1, spec());
    await residency.touch(W1, "wiki");                    // collector: W1 wela (1/1)

    // A second grain references in: pool knows its spec, the cap touches it → the
    // collector enforces cap 1 → evicts W1 (onEvict → unmountWiki). One live wiki.
    await pool.mountWiki(W2, spec());
    await pool.unmountWiki(W2);                           // make W2 cold+known, then activate on reference
    expect(await cap.ensureActive(W2)).toEqual({ ok: true });

    expect(pool.tier(W2)).toBe("wela");
    expect(residency.tier(W1)).toBe("anu");              // W1 evicted by the collector's wiki cap
    expect(pool.tier(W1)).toBe("anu");

    await pool.disposeAll();
  });
});

describe("wiki-activation cap — the hold budget over every face's hold list", () => {
  const W1 = "lar:///wiki/one", W2 = "lar:///wiki/two", W3 = "lar:///wiki/three";
  const anySpec: ResolveWikiSpec = async () => ({ ok: true, spec: spec() });

  test("hold pins a live wiki for its holder; release unpins it; held() tracks the holder's set", async () => {
    const { residency, cap } = makeVesselTrio(4, anySpec);
    expect(cap.grant.holdBudget).toBe(1);
    expect(await cap.hold(W1, "face-0")).toEqual({ ok: true });
    expect(residency.isPinned(W1)).toBe(true);           // exempt from collection
    expect([...cap.held("face-0")]).toEqual([W1]);

    cap.release(W1, "face-0");
    expect(residency.isPinned(W1)).toBe(false);
    expect([...cap.held()]).toEqual([]);
  });

  test("a full budget refuses hold-full by name and moves no hold", async () => {
    const { residency, cap } = makeVesselTrio(4, anySpec);
    await cap.hold(W1, "face-0");
    const refused = await cap.hold(W2, "face-1");
    expect(refused).toMatchObject({ ok: false, cause: "hold-full" });
    const said = refused.ok ? "" : refused.detail;
    expect(said).toContain("1/1");
    expect(said).not.toContain("face-0");
    expect(said).not.toContain(W1);               // another holder's wiki never rides the refusal
    expect(said).toContain("this face holds none");
    expect(residency.isPinned(W1)).toBe(true);
    expect(residency.isPinned(W2)).toBe(false);
    expect([...cap.held()]).toEqual([W1]);
  });

  test("a second holder shares a held grain; it unpins only when the last holder lets go", async () => {
    const { residency, cap } = makeVesselTrio(4, anySpec);
    await cap.hold(W1, "face-0");
    expect(await cap.hold(W1, "face-1")).toEqual({ ok: true });   // the same grain costs no second slot
    cap.release(W1, "face-0");
    expect(residency.isPinned(W1)).toBe(true);
    expect([...cap.held("face-0")]).toEqual([]);
    expect([...cap.held("face-1")]).toEqual([W1]);
    cap.release(W1, "face-1");
    expect(residency.isPinned(W1)).toBe(false);
  });

  test("releaseAll frees every hold a holder carries and leaves another holder's", async () => {
    const { residency, cap } = makeVesselTrio(4, anySpec, 3);
    await cap.hold(W1, "face-0");
    await cap.hold(W2, "face-0");
    await cap.hold(W3, "face-1");
    cap.releaseAll("face-0");
    expect(residency.isPinned(W1)).toBe(false);
    expect(residency.isPinned(W2)).toBe(false);
    expect(residency.isPinned(W3)).toBe(true);
    expect([...cap.held()]).toEqual([W3]);
  });

  test("a hold on a grain that will not activate refuses with the activation cause and holds nothing", async () => {
    const { cap } = makeVesselTrio(4, async () => ({ ok: false, cause: "no-such-bag", detail: W1 }));
    expect(await cap.hold(W1, "face-0")).toMatchObject({ ok: false, cause: "no-such-bag" });
    expect([...cap.held()]).toEqual([]);
  });

  test("held(holder) lists that holder's holds alone", async () => {
    const { cap } = makeVesselTrio(4, anySpec, 3);
    await cap.hold(W1, "face-0");
    await cap.hold(W2, "face-1");
    expect([...cap.held("face-0")]).toEqual([W1]);
    expect([...cap.held("face-1")]).toEqual([W2]);
  });
});
