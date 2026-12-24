/**
 * wiki-boots-beside-daemon.test.ts — the primary wiki island's body spawns while the daemon still boots.
 *
 * The wiki island's manifest names the slot bindings, and under a face composition the daemon island answers a binding
 * only once the face's keyhive and seat stand: a true data dependency. The body's spawn and engine load need none of it, so
 * the keel's pool cap spawns the body ahead (`prewarmWiki`), and the mount waits on the binding answer alone.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-seeding (#/waves "split")
 */

import { describe, test, expect, vi } from "vitest";

vi.mock("@lararium/mesh/open-vessel-core", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  assembleVessel: async () => ({
    repo: {}, composite: {}, laresHandle: null, larariumHandle: null, coreHash: null,
    islandHandle:  { url: "automerge:island",  doc: () => ({ tiddlers: {} }) },
    catalogHandle: { url: "automerge:catalog", doc: () => ({ tiddlers: {} }) },
  }),
  mountWikiSlot: async (_keel: unknown, _composite: unknown, _slot: unknown, resolveDraft: (canon: string) => Promise<string>) => {
    await resolveDraft("automerge:wiki");
    return { wikiHandle: null, canonAddress: "automerge:wiki", draftHandle: {} };
  },
}));

import { composeCoreVessel, type VesselDaemonVm, type VesselOrchestration, type VesselWikiSlot } from "../src/core-caps.js";
import type { PrimaryMountPool } from "../src/vessel-steps.js";

const SLOT: VesselWikiSlot = {
  activeWikiId: "lar:///ha.ka.ba/wikis/test", wikiSlug: "test", wikiKey: "wikis/test",
  wikiBagId: "lar:///ha.ka.ba/bags/test", draftBagId: "lar:///ha.ka.ba/bags/test/draft", workingBagId: "lar:///ha.ka.ba/bags/test/working",
};

describe("the keel boots the wiki island's body beside the daemon", () => {
  test("the body spawns at once; the mount waits on the binding answer alone, never the daemon's whole ea", async () => {
    const seen: string[] = [];
    let seatStands!: () => void;
    const seatReading = new Promise<void>((resolve) => { seatStands = () => { seen.push("seat-reading"); resolve(); }; });
    let prewarmed!: () => void;
    const prewarmSeen = new Promise<void>((resolve) => { prewarmed = resolve; });

    const daemon: VesselDaemonVm = {
      // The daemon's ea never arrives in this witness: nothing on the wiki's road may wait on it.
      workerEa: new Promise<void>(() => {}), answers: {} as never, mountMainVerbs: () => {},
      // The island answers a binding once the face's seat stands (`operatorDaemonOptions`, the seat reading).
      resolveBinding: { resolveBinding: async () => { await seatReading; return { personalUrl: "automerge:p", draftUrl: "automerge:d", workingUrl: null }; } },
    };
    const pool: PrimaryMountPool = {
      prewarmWiki: (id) => { seen.push(`prewarm ${id}`); prewarmed(); },
      mountWiki: async (id) => { seen.push(`mount ${id}`); return "mounted" as const; },
      replaceSpec: async () => "same", keptSpec: () => null,
    };
    const o: VesselOrchestration<PrimaryMountPool> = {
      keel: {} as never,
      wikiSlot: () => SLOT,
      openDaemon: async () => daemon,
      makePool: () => pool,
    };

    const booted = composeCoreVessel(o);
    await prewarmSeen;                                   // the body spawned before any binding stood
    expect(seen).toEqual([`prewarm ${SLOT.activeWikiId}`]);

    seatStands();
    await booted;                                        // lands with the daemon's ea still pending
    expect(seen).toEqual([`prewarm ${SLOT.activeWikiId}`, "seat-reading", `mount ${SLOT.activeWikiId}`]);
  });
});
