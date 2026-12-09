/**
 * pool-prewarm-wiki.test.ts — a wiki island's body spawns ahead of its mount (`prewarmWiki`).
 *
 * The manifest needs the slot bindings the daemon answers; the spawn and the engine load need none. A body spawned
 * ahead hears its own `ready` from the spawn, the mount adopts it (one body, never two), and the manifest posts only at
 * the mount. A mount that refuses, or a pool that closes, terminates the body unadopted.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-seeding (#/waves "split")
 */

import { describe, test, expect } from "vitest";
import { VesselIslandPoolCore } from "../src/vessel-island-pool-core.js";
import { mkEa, mkReady, mkTeardownAck } from "../src/island-protocol.js";
import type { VesselIslandHost, VesselWorkerHandle } from "../src/vessel-host.js";
import type { WikiMountSpec } from "../src/wiki-recipe.js";

const WIKI_ID = "lar:///ha.ka.ba/bags/test/wiki";
const NO_OFFERINGS = async () => ({ ok: true as const, pluginCids: [] });

function spec(): WikiMountSpec {
  return { coreHash: null, recipe: { wikiSlug: "test" }, grants: { islandUrl: "automerge:fixture", wikiUrl: null } };
}

interface Body { posted: string[]; terminated: boolean; say(msg: unknown): void }

/** A host whose bodies hold many listeners, record each post, and answer a manifest with `ea`. `awaitReady` set, so a
 *  body's `ready` gates its manifest, as in the browser. */
function recordingHost(): { host: VesselIslandHost; bodies: Body[] } {
  const bodies: Body[] = [];
  const host: VesselIslandHost = {
    awaitReady: true,
    spawnWorker(): VesselWorkerHandle {
      const listeners = new Set<(raw: unknown) => void>();
      const body: Body = { posted: [], terminated: false, say: (msg) => { for (const h of [...listeners]) h(msg); } };
      bodies.push(body);
      return {
        post: (msg: unknown) => {
          const type = (msg as { type?: string } | null)?.type ?? "?";
          body.posted.push(type);
          queueMicrotask(() => body.say(type === "teardown" ? mkTeardownAck() : mkEa(WIKI_ID)));
        },
        listen: (h) => { listeners.add(h); return () => { listeners.delete(h); }; },
        onError: () => () => {},
        terminate: () => { body.terminated = true; },
      };
    },
    newSyncChannel: () => { const { port1, port2 } = new MessageChannel(); return { mainPort: port1, syncPort: port2 }; },
  };
  return { host, bodies };
}

describe("VesselIslandPoolCore — prewarmWiki", () => {
  test("the body spawns before the mount, hears its ready early, and the mount adopts it", async () => {
    const { host, bodies } = recordingHost();
    const pool = new VesselIslandPoolCore({ host, resolvePluginCids: NO_OFFERINGS });

    pool.prewarmWiki(WIKI_ID);
    expect(bodies).toHaveLength(1);
    expect(bodies[0]!.posted).toEqual([]);        // no manifest before the bindings stand
    bodies[0]!.say(mkReady());                     // the engine loads while no mount waits yet

    pool.prewarmWiki(WIKI_ID);                     // a second call spawns nothing
    expect(bodies).toHaveLength(1);

    await pool.mountWiki(WIKI_ID, spec(), { pinned: true });
    expect(bodies).toHaveLength(1);               // adopted, never a second body
    expect(bodies[0]!.posted).toEqual(["manifest"]);
    expect(pool.tier(WIKI_ID)).toBe("wela");

    pool.prewarmWiki(WIKI_ID);                     // a live slot takes no warm body
    expect(bodies).toHaveLength(1);
    await pool.disposeAll();
  });

  test("a refused plugin selection terminates the warm body unadopted", async () => {
    const { host, bodies } = recordingHost();
    const pool = new VesselIslandPoolCore({ host, resolvePluginCids: async () => ({ ok: false as const, error: "unknown offering" }) });

    pool.prewarmWiki(WIKI_ID);
    await expect(pool.mountWiki(WIKI_ID, spec())).rejects.toThrow(/plugin resolution refused/);
    expect(bodies).toHaveLength(1);
    expect(bodies[0]!.terminated).toBe(true);
    expect(bodies[0]!.posted).toEqual([]);
  });

  test("a pool that closes terminates a body no mount adopted", async () => {
    const { host, bodies } = recordingHost();
    const pool = new VesselIslandPoolCore({ host, resolvePluginCids: NO_OFFERINGS });

    pool.prewarmWiki(WIKI_ID);
    await pool.disposeAll();
    expect(bodies[0]!.terminated).toBe(true);
  });
});
