/**
 * pool-island-ends-by-a-hand — a wiki island wedged alive (a tight wasm loop) gives no `ea`, no ack, no fault, error or exit,
 * and no event says never (lar:///waits.end-by-a-hand/pool-island; sol-deep A11). The pool names each island's wait
 * (`islandWaits`) and the person ends it (`endIsland`) from the supervising host, outside the worker.
 *
 *   P1 RED  a mount waiting on its wake stands named; the person's end refuses the mount by the person's words, kills the
 *           worker, and the island's late `ea` lands nowhere (the slot stays unmounted).
 *   P2 RED  a teardown waiting on its ack stands named; the person's end answers it unacked (never flushed), and a late ack
 *           changes nothing.
 *   P3 RED  the pool's road stands each wait on the one wait board (lar:///waits.stand-on-one-board): the mount's wake shows
 *           as `wiki/<wikiId>`, the board's end door ends it with its named outcome, and the board clears as it settles.
 *   CONTROL nothing but the person's word ends either wait, and an island that waits on nothing reads no end.
 */
import { describe, expect, test } from "vitest";
import { VesselIslandPoolCore } from "../src/vessel-island-pool-core.js";
import { waitBoard } from "../src/nalu/waits.js";
import { mkEa, mkTeardownAck } from "../src/island-protocol.js";
import type { VesselIslandHost, VesselWorkerHandle } from "../src/vessel-host.js";
import type { WikiMountSpec } from "../src/wiki-recipe.js";

const NO_OFFERINGS = async () => ({ ok: true as const, pluginCids: [] });
const WIKI_ID = "lar:///ha.ka.ba/bags/test/wiki";
const spec = (): WikiMountSpec => ({ coreHash: null, recipe: { wikiSlug: "test" }, grants: { islandUrl: "automerge:fixture", wikiUrl: null } });
const turns = async (n = 16) => { for (let i = 0; i < n; i++) await Promise.resolve(); };

/** A wedged island: it answers only when the test says so, and its terminate counts. */
function wedgedHost(answersManifest: boolean) {
  const listeners = new Set<(raw: unknown) => void>();
  let terminations = 0;
  const host: VesselIslandHost = {
    spawnWorker(): VesselWorkerHandle {
      return {
        post: (msg: unknown) => {
          if ((msg as { type?: string }).type === "manifest" && answersManifest) queueMicrotask(() => { for (const l of [...listeners]) l(mkEa(WIKI_ID)); });
        },
        listen: (h) => { listeners.add(h); return () => { listeners.delete(h); }; },
        onError: () => () => {},
        terminate: () => { terminations++; },
      };
    },
    newSyncChannel: () => { const { port1, port2 } = new MessageChannel(); return { mainPort: port1, syncPort: port2 }; },
  };
  return { host, terminations: () => terminations, say: (m: unknown) => { for (const l of [...listeners]) l(m); } };
}

describe("a wedged wiki island ends by a person's hand", () => {
  test("P1 RED: a mount waiting on its wake stands named, and the person's end refuses it and kills the worker", async () => {
    const island = wedgedHost(false);
    const pool = new VesselIslandPoolCore({ host: island.host, resolvePluginCids: NO_OFFERINGS });
    let settled = false;
    const mount = pool.mountWiki(WIKI_ID, spec()).then(() => "mounted", (e: unknown) => (e as Error).message).finally(() => { settled = true; });
    await turns();
    expect(pool.islandWaits()).toEqual([{ wikiId: WIKI_ID, waitsOn: "its wake (ready, then ea)" }]);
    expect(settled, "nothing but the person ends the wake").toBe(false);
    expect(pool.endIsland(WIKI_ID, "a person ended this island's wake")).toBe(true);
    expect(await mount).toContain("a person ended this island's wake");
    expect(island.terminations()).toBe(1);
    island.say(mkEa(WIKI_ID));
    await turns();
    expect(pool.tier(WIKI_ID)).not.toBe("wela");
    expect(pool.islandWaits()).toEqual([]);
    expect(pool.endIsland(WIKI_ID, "again"), "CONTROL: an island that waits on nothing reads no end").toBe(false);
  });

  test("P2 RED: a teardown waiting on its ack stands named; the person's end answers it unacked and a late ack changes nothing", async () => {
    const island = wedgedHost(true);
    const pool = new VesselIslandPoolCore({ host: island.host, resolvePluginCids: NO_OFFERINGS });
    await pool.mountWiki(WIKI_ID, spec());
    const down = pool.unmountWiki(WIKI_ID);
    await turns();
    expect(pool.islandWaits()).toEqual([{ wikiId: WIKI_ID, waitsOn: "its teardown ack" }]);
    expect(island.terminations()).toBe(0);
    pool.endIsland(WIKI_ID, "a person ended this island's teardown");
    expect(await down).toEqual({ wikiId: WIKI_ID, acked: false });
    expect(island.terminations()).toBe(1);
    island.say(mkTeardownAck());
    expect(await pool.unmountWiki(WIKI_ID)).toEqual({ wikiId: WIKI_ID, acked: true });   // the island already stands cold
    expect(island.terminations()).toBe(1);
  });

  test("P3 RED: the pool's road stands the wake on the wait board, the end door ends it by name, and the board clears", async () => {
    const island = wedgedHost(false);
    const pool = new VesselIslandPoolCore({ host: island.host, resolvePluginCids: NO_OFFERINGS });
    const board = waitBoard();
    board.stand(() => pool.waitRoad());
    const heard: number[] = [];
    board.onMoved((now) => heard.push(now.length));
    pool.onWaitsMoved(() => board.moved());
    const mount = pool.mountWiki(WIKI_ID, spec()).then(() => "mounted", (e: unknown) => (e as Error).message);
    await turns();
    expect(board.standing()).toEqual([{ wait: `wiki/${WIKI_ID}`, waitsOn: "its wake (ready, then ea)", blocker: null, ends: "its wait ends by name; owed writes rest unsaved (never flushed)" }]);
    expect(board.end(`wiki/${WIKI_ID}`, "a person ended this wait at the board")?.outcome).toEqual({ stood: true });
    expect(await mount).toContain("a person ended this wait at the board");
    expect(island.terminations()).toBe(1);
    await turns();
    expect(board.standing()).toEqual([]);
    expect(heard).toEqual([1, 0]);
  });
});
