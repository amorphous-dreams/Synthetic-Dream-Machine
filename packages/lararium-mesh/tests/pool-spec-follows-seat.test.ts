/**
 * pool-spec-follows-seat — a kept mount spec that moves reaches the standing island and every later mount.
 *
 * The order rides the scripted island's own answers: it acks its teardown and answers its calls when the test says. No clock.
 */
import { describe, test, expect, vi } from "vitest";
import { VesselIslandPoolCore } from "../src/vessel-island-pool-core.js";
import { mkEa, mkTeardownAck, mkWikiVerbResult } from "../src/island-protocol.js";
import type { VesselIslandHost, VesselWorkerHandle } from "../src/vessel-host.js";
import type { WikiMountSpec } from "../src/wiki-recipe.js";

const WIKI = "garden";
const spec = (workingUrl: string, extra: Partial<WikiMountSpec["grants"]> = {}): WikiMountSpec =>
  ({ coreHash: null, recipe: { wikiSlug: WIKI }, grants: { islandUrl: "automerge:island", wikiUrl: "automerge:canon", workingUrl, ...extra } });

function scriptedHost(opts: { failMounts?: number[] } = {}) {
  type Island = { exit(): void; ack(): void; answer(): void; teardowns: number; terminated: boolean; grants: Record<string, unknown>; calls: string[]; say(m: unknown): void };
  const islands: Island[] = [];
  const host: VesselIslandHost = {
    spawnWorker(): VesselWorkerHandle {
      const listeners = new Set<(raw: unknown) => void>();
      const exits = new Set<(why: string) => void>();
      const nth = islands.length;
      const say = (m: unknown): void => { for (const l of [...listeners]) l(m); };
      const island: Island = { exit: () => { for (const x of [...exits]) x("late"); }, ack: () => say(mkTeardownAck()), answer: () => { for (const requestId of island.calls.splice(0)) say(mkWikiVerbResult({ requestId, result: { landed: true } })); }, teardowns: 0, terminated: false, grants: {}, calls: [], say };
      islands.push(island);
      return {
        post: (msg: unknown) => {
          const m = msg as { type?: string; requestId?: string; grants?: Record<string, unknown> };
          if (m.type === "teardown") { island.teardowns++; return; }
          if (m.type === "wiki:place-verb") { island.calls.push(m.requestId!); return; }
          if (m.grants) island.grants = m.grants;
          if (m.type !== "manifest") return;
          queueMicrotask(() => say(opts.failMounts?.includes(nth) ? { type: "fault", wikiUri: WIKI, error: "planted" } : mkEa(WIKI)));
        },
        listen: (h) => { listeners.add(h); return () => { listeners.delete(h); }; },
        onError: () => () => {},
        onExit: (h) => { exits.add(h); return () => { exits.delete(h); }; },
        terminate: () => { island.terminated = true; },
      };
    },
    newSyncChannel: () => { const { port1, port2 } = new MessageChannel(); return { mainPort: port1, syncPort: port2 }; },
  };
  const told: Array<{ binding: string; type: string; portId: string; reason?: string }> = [];
  const pool = new VesselIslandPoolCore({ host, resolvePluginCids: async () => ({ ok: true as const, pluginCids: [] }),
    portPolicy: () => ({ faceId: "face", actor: "page", edits: true, bags: [], admin: false }),
    onPortMessage: (binding, _key, msg) => { told.push({ binding, type: msg.type, portId: msg.portId, ...("reason" in msg && msg.reason ? { reason: msg.reason } : {}) }); } });
  const open = (binding: string, portId: string) => pool.placePort(WIKI, binding, { type: "port:open", portId, wikiUri: WIKI, width: "full", actor: "page", edits: true, maxRecordBytes: 4096, maxBatchBytes: 8192 });
  return { pool, islands, told, open };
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

const verb = { verb: "put", args: {}, requestedBy: "t" };
const PORT_WRITTEN = { type: "port:written", portId: "p", txId: "t1", status: "applied", applied: ["(default)"], failed: [] };

describe("calls that arrive while a seat moves", () => {
  test("steady traffic never starves the move: later calls wait for the new island, and it answers them in order", async () => {
    const { pool, islands } = scriptedHost();
    await pool.mountWiki(WIKI, spec("automerge:old"));
    const first = pool.placeWikiVerb(WIKI, verb);
    const moving = pool.replaceSpec(WIKI, spec("automerge:new"));
    await turns();
    const later = [pool.placeWikiVerb(WIKI, verb), pool.placeWikiVerb(WIKI, verb)];
    await turns();
    expect(islands[0]!.calls, "the old island takes no call past the move").toHaveLength(1);
    islands[0]!.answer();
    await first; await turns();
    expect(islands[0]!.teardowns).toBe(1);
    islands[0]!.ack();
    expect(await moving).toBe("remounted");
    await turns();
    expect(islands[1]!.calls).toHaveLength(2);
    islands[1]!.answer();
    expect(await Promise.all(later)).toEqual([{ landed: true }, { landed: true }]);
  });

  test("a wedged call shows what waits on it, and the person's end sends the held calls to the new island", async () => {
    const { pool, islands } = scriptedHost();
    await pool.mountWiki(WIKI, spec("automerge:old"));
    const wedged = pool.placeWikiVerb(WIKI, verb).catch((e: Error) => e.message);
    const moving = pool.replaceSpec(WIKI, spec("automerge:new"));
    await turns();
    const held = pool.placeWikiVerb(WIKI, verb);
    expect(pool.islandWaits()[0]!.waitsOn).toBe("1 call parked on it; 1 call held for its new island");
    expect(pool.endIsland(WIKI, "the person ended it")).toBe(true);
    expect(await wedged).toContain("went down with this call parked");
    await moving; await turns();
    islands[1]!.answer();
    expect(await held).toEqual({ landed: true });
  });

  test("a call held behind a parked one says so once a move, naming the wiki and both calls; a held call behind no parked one stays quiet", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { pool, islands } = scriptedHost();
    await pool.mountWiki(WIKI, spec("automerge:old"));
    const parked = pool.placeWikiVerb(WIKI, { ...verb, verb: "LOAD" });
    const moving = pool.replaceSpec(WIKI, spec("automerge:new"));
    await turns();
    const held = pool.placeWikiVerb(WIKI, { ...verb, verb: "MOVE" });
    const lines = () => warn.mock.calls.map((c) => String(c[0])).filter((l) => l.includes("held"));
    expect(lines()).toHaveLength(1);
    const second = pool.placeWikiVerb(WIKI, { ...verb, verb: "DROP" });
    expect(lines(), "one line a move, however many calls it holds").toHaveLength(1);
    for (const word of [WIKI, "LOAD", "MOVE", "endIsland"]) expect(lines()[0]).toContain(word);
    islands[0]!.answer();
    await parked; await turns();
    const quiet = pool.placeWikiVerb(WIKI, { ...verb, verb: "COPY" });   // the old island tears down: nothing parks on it
    expect(lines()).toHaveLength(1);
    islands[0]!.ack();
    await moving; await turns();
    islands[1]!.answer();
    await Promise.all([held, second, quiet]);
    warn.mockRestore();
  });

  test("a wiki that cooled while its move waited stays cold, on the moved spec", async () => {
    const { pool, islands } = scriptedHost();
    await pool.mountWiki(WIKI, spec("automerge:old"));
    const parked = pool.placeWikiVerb(WIKI, verb).catch(() => "rejected");
    const moving = pool.replaceSpec(WIKI, spec("automerge:new"));
    await turns();
    const cooling = pool.unmountWiki(WIKI);
    await turns();
    islands[0]!.ack();
    await cooling; await parked;
    expect(await moving).toBe("kept");
    expect(islands).toHaveLength(1);
    expect(pool.keptSpec(WIKI)!.grants.workingUrl).toBe("automerge:new");
  });

  test("the old worker's late exit rejects no call parked on its successor", async () => {
    const { pool, islands } = scriptedHost();
    await pool.mountWiki(WIKI, spec("automerge:old"));
    const moving = pool.replaceSpec(WIKI, spec("automerge:new"));
    await turns();
    islands[0]!.ack();
    await moving;
    const call = pool.placeWikiVerb(WIKI, verb).catch((e: Error) => e.message);
    islands[0]!.exit();
    islands[1]!.answer();
    expect(await call).toEqual({ landed: true });
  });
});

describe("a page's port hears its island leave", () => {
  test("a remount delivers the last receipts, then tells each holder by name once the new island stands", async () => {
    const { pool, islands, told, open } = scriptedHost();
    await pool.mountWiki(WIKI, spec("automerge:old"));
    expect(open("tab-a", "p").ok && open("tab-b", "q").ok).toBe(true);
    const moving = pool.replaceSpec(WIKI, spec("automerge:new"));
    await turns();
    islands[0]!.say(PORT_WRITTEN);
    expect(told, "a write that settled in the teardown still reaches its page").toEqual([{ binding: "tab-a", type: "port:written", portId: "p" }]);
    islands[0]!.ack();
    await moving;
    expect(told.slice(1)).toEqual([
      { binding: "tab-a", type: "port:gone", portId: "p", reason: "island-remounted" },
      { binding: "tab-b", type: "port:gone", portId: "q", reason: "island-remounted" },
    ]);
    expect(open("tab-a", "p2").ok, "the new island takes a fresh open at the notice").toBe(true);
  });

  test("a cooled island tells its holders, and one that exits on its own does too", async () => {
    const { pool, islands, told, open } = scriptedHost();
    await pool.mountWiki(WIKI, spec("automerge:old"));
    open("tab-a", "p");
    const cooling = pool.unmountWiki(WIKI, "island-cooled");
    await turns();
    islands[0]!.ack();
    await cooling;
    expect(told).toEqual([{ binding: "tab-a", type: "port:gone", portId: "p", reason: "island-cooled" }]);
    await pool.ensureWiki(WIKI);
    open("tab-a", "p2");
    islands[1]!.exit();
    expect(told.at(-1)).toEqual({ binding: "tab-a", type: "port:gone", portId: "p2", reason: "island-failed" });
  });
});

describe("a remount whose new island fails", () => {
  test("a pinned wiki comes back on a second mount", async () => {
    const { pool, islands } = scriptedHost({ failMounts: [1] });
    await pool.mountWiki(WIKI, spec("automerge:old"), { pinned: true });
    const moving = pool.replaceSpec(WIKI, spec("automerge:new"));
    await turns();
    islands[0]!.ack();
    expect(await moving).toBe("remounted");
    expect(pool.has(WIKI)).toBe(true);
    expect(islands[2]!.grants["workingUrl"]).toBe("automerge:new");
  });

  test("one that does not come back reads as down, by name, and its port hears so", async () => {
    const { pool, islands, told, open } = scriptedHost({ failMounts: [1, 2] });
    await pool.mountWiki(WIKI, spec("automerge:old"), { pinned: true });
    open("tab-a", "p");
    const moving = pool.replaceSpec(WIKI, spec("automerge:new")).catch((e: Error) => e.message);
    await turns();
    islands[0]!.ack();
    expect(await moving).toMatch(/pinned wiki stands down.*planted/s);
    expect(pool.has(WIKI)).toBe(false);
    expect(told.at(-1)).toMatchObject({ type: "port:gone", reason: "island-down" });
  });

  test("a failed move spends none of the wiki's mount tries: three references may still try", async () => {
    const { pool, islands } = scriptedHost({ failMounts: [1, 2, 3, 4] });
    await pool.mountWiki(WIKI, spec("automerge:old"), { pinned: true });
    const moving = pool.replaceSpec(WIKI, spec("automerge:new")).catch((e: Error) => e.message);
    await turns();
    islands[0]!.ack();
    expect(await moving).toContain("stands down");
    for (const _ of [1, 2]) await expect(pool.ensureWiki(WIKI)).rejects.toThrow(/planted/);
    expect(await pool.ensureWiki(WIKI)).toBe(true);
  });
});
