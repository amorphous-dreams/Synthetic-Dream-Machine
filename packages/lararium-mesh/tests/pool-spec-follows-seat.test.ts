/**
 * pool-spec-follows-seat — a kept mount spec that moves reaches the standing island and every later mount.
 *
 * The order rides the scripted island's own answers: it acks its teardown and answers its calls when the test says. No clock.
 */
import { describe, test, expect } from "vitest";
import { VesselIslandPoolCore } from "../src/vessel-island-pool-core.js";
import { mkEa, mkTeardownAck, mkWikiVerbResult } from "../src/island-protocol.js";
import type { VesselIslandHost, VesselWorkerHandle } from "../src/vessel-host.js";
import type { WikiMountSpec } from "../src/wiki-recipe.js";

const WIKI = "garden";
const spec = (workingUrl: string, extra: Partial<WikiMountSpec["grants"]> = {}): WikiMountSpec =>
  ({ coreHash: null, recipe: { wikiSlug: WIKI }, grants: { islandUrl: "automerge:island", wikiUrl: "automerge:canon", workingUrl, ...extra } });

function scriptedHost() {
  type Island = { ack(): void; answer(): void; teardowns: number; terminated: boolean; grants: Record<string, unknown>; calls: string[] };
  const islands: Island[] = [];
  const host: VesselIslandHost = {
    spawnWorker(): VesselWorkerHandle {
      const listeners = new Set<(raw: unknown) => void>();
      const say = (m: unknown): void => { for (const l of [...listeners]) l(m); };
      const island: Island = { ack: () => say(mkTeardownAck()), answer: () => { for (const requestId of island.calls.splice(0)) say(mkWikiVerbResult({ requestId, result: { landed: true } })); }, teardowns: 0, terminated: false, grants: {}, calls: [] };
      islands.push(island);
      return {
        post: (msg: unknown) => {
          const m = msg as { type?: string; requestId?: string; grants?: Record<string, unknown> };
          if (m.type === "teardown") { island.teardowns++; return; }
          if (m.type === "wiki:place-verb") { island.calls.push(m.requestId!); return; }
          if (m.grants) island.grants = m.grants;
          queueMicrotask(() => say(mkEa(WIKI)));
        },
        listen: (h) => { listeners.add(h); return () => { listeners.delete(h); }; },
        onError: () => () => {},
        terminate: () => { island.terminated = true; },
      };
    },
    newSyncChannel: () => { const { port1, port2 } = new MessageChannel(); return { mainPort: port1, syncPort: port2 }; },
  };
  const pool = new VesselIslandPoolCore({ host, resolvePluginCids: async () => ({ ok: true as const, pluginCids: [] }) });
  return { pool, islands };
}
/** Let every turn already queued run. */
const turns = async (): Promise<void> => { for (let i = 0; i < 40; i++) await Promise.resolve(); };

describe("a kept spec that moves", () => {
  test("a standing island answers its parked call, settles its teardown, and mounts again on the new seat", async () => {
    const { pool, islands } = scriptedHost();
    await pool.mountWiki(WIKI, spec("automerge:old"), { pinned: true });
    const write = pool.placeWikiVerb(WIKI, { verb: "put", args: {}, requestedBy: "t" });
    const moving = pool.replaceSpec(WIKI, spec("automerge:new"));
    await turns();
    expect(islands[0]!.teardowns, "the teardown waits for the call already placed").toBe(0);
    islands[0]!.answer();
    expect(await write).toEqual({ landed: true });
    await turns();
    expect(islands[0]!.teardowns).toBe(1);
    expect(islands, "no island mounts before the old one settled what it owes").toHaveLength(1);
    islands[0]!.ack();
    expect(await moving).toBe("remounted");
    expect(islands[0]!.terminated).toBe(true);
    expect(islands[1]!.grants["workingUrl"]).toBe("automerge:new");
  });

  test("a spec that mounts the same island moves nothing", async () => {
    const { pool, islands } = scriptedHost();
    await pool.mountWiki(WIKI, spec("automerge:old"));
    expect(await pool.replaceSpec(WIKI, spec("automerge:old"))).toBe("same");
    expect(islands).toHaveLength(1);
    expect(islands[0]!.teardowns).toBe(0);
  });

  test("a cold wiki's next mount reads the moved spec, and a wiki the pool never learned keeps nothing", async () => {
    const { pool, islands } = scriptedHost();
    pool.registerSpec(WIKI, spec("automerge:old"));
    expect(await pool.replaceSpec(WIKI, spec("automerge:new", { writeSlot: "personal" }))).toBe("kept");
    expect(islands).toHaveLength(0);
    await pool.ensureWiki(WIKI);
    expect(islands[0]!.grants).toMatchObject({ workingUrl: "automerge:new", writeSlot: "personal" });
    expect(await pool.replaceSpec("stranger", spec("automerge:x"))).toBe("unknown");
    expect(pool.knowsSpec("stranger")).toBe(false);
  });

  test("a re-mount that waits out a teardown reads the spec as it stands after it, never as it stood before", async () => {
    const { pool, islands } = scriptedHost();
    await pool.mountWiki(WIKI, spec("automerge:old"));
    const ending = pool.unmountWiki(WIKI);
    const waking = pool.ensureWiki(WIKI);
    const moving = pool.replaceSpec(WIKI, spec("automerge:new"));
    await turns();
    islands[0]!.ack();
    await ending; await waking; await moving;
    expect(islands).toHaveLength(2);
    expect(islands[1]!.grants["workingUrl"]).toBe("automerge:new");
    expect(pool.keptSpec(WIKI)!.grants.workingUrl).toBe("automerge:new");
  });

  test("a wiki that left drops its spec and its island", async () => {
    const { pool, islands } = scriptedHost();
    await pool.mountWiki(WIKI, spec("automerge:old"));
    const leaving = pool.forgetSpec(WIKI);
    await turns();
    islands[0]!.ack();
    await leaving;
    expect(pool.keptWikis()).toEqual([]);
    expect(await pool.ensureWiki(WIKI)).toBe(false);
    expect(islands).toHaveLength(1);
  });
});
