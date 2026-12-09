/**
 * wiki-boots-beside-daemon.test.ts — the primary wiki island's body spawns while the daemon still boots.
 *
 * The wiki island's manifest names the slot bindings, and the daemon island answers a binding only once its keyhive
 * stands (its `ea`): a true data dependency. The body's spawn and engine load need none of it, so the keel's pool cap
 * spawns the body ahead (`prewarmWiki`), and only the mount, which carries the bindings, waits on the daemon's ea.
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
  test("the pool spawns the primary body before the daemon's ea; the mount waits on the ea alone", async () => {
    const seen: string[] = [];
    let wake!: () => void;
    const workerEa = new Promise<void>((resolve) => { wake = () => { seen.push("daemon-ea"); resolve(); }; });
    let prewarmed!: () => void;
    const prewarmSeen = new Promise<void>((resolve) => { prewarmed = resolve; });

    const daemon: VesselDaemonVm = {
      workerEa, answers: {} as never, mountMainVerbs: () => {},
      resolveBinding: { resolveBinding: async () => ({ personalUrl: "automerge:p", draftUrl: "automerge:d", workingUrl: null }) },
    };
    const pool: PrimaryMountPool = {
      prewarmWiki: (id) => { seen.push(`prewarm ${id}`); prewarmed(); },
      mountWiki: async (id) => { seen.push(`mount ${id}`); },
    };
    const o: VesselOrchestration<PrimaryMountPool> = {
      keel: {} as never,
      wikiSlot: () => SLOT,
      openDaemon: async () => daemon,
      makePool: () => pool,
    };

    const booted = composeCoreVessel(o);
    await prewarmSeen;                                   // the body spawned with the daemon's ea still pending
    expect(seen).toEqual([`prewarm ${SLOT.activeWikiId}`]);

    wake();
    await booted;
    expect(seen).toEqual([`prewarm ${SLOT.activeWikiId}`, "daemon-ea", `mount ${SLOT.activeWikiId}`]);
  });
});
