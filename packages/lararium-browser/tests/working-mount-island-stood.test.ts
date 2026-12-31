/**
 * working-mount-island-stood — A NAME CROSSES ALONE, AND THE HOST MOUNTS WHAT ITS ISLAND STOOD.
 *
 * A wiki mounts through two Repos over one backend: the island (the daemon worker), on a port, answers the binding, and the host
 * (the vessel) lays the layers (`mountWikiSlot`). The working slot reads a layer at a DERIVED address. The host may have asked for
 * that address already and heard `unavailable`. The island stands the layer, rests it, and answers its name; the host's next ask
 * meets the words in the one store both read.
 *
 *   R1  RED: the host asked too early; the name alone then mounts the working layer, writable, holding what the island stood.
 *   C1  CONTROL: the faceless floor names no working document; the host mounts with no default writable.
 *   C2  CONTROL: the island never rested its layer; the host refuses by name and mounts no blank layer.
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/cabal-realm#/the-working-layer
 */
import { afterEach, describe, expect, test } from "vitest";
import { openRepo, type Repo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { makeIslandRepo, serveIsland } from "@lararium/mesh/island-repo-door";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { materializeSharedLarDoc, realmWorkingLayerDocUrl } from "@lararium/mesh/deterministic-doc";
import { WorkingDocumentUnavailableRefusal } from "@lararium/mesh/find-or-throw";
import { mkDaemonResolveBindingResult } from "@lararium/mesh/island-protocol";
import { mountWikiSlot } from "@lararium/mesh/open-vessel-core";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { MemoryTiddlerStore } from "@lararium/tw5";

const WORKING = realmWorkingLayerDocUrl("ab".repeat(32), "lararium");
const leaving: Array<() => Promise<void> | void> = [];
afterEach(async () => { while (leaving.length) await leaving.pop()!(); });

/** The vessel's Repo and its island's, as the browser joins them: the island opens its Repo over a port onto the vessel's backend. */
function vesselPair(): { host: Repo; island: Repo } {
  const { port1, port2 } = new MessageChannel();
  const host = openRepo({ backend: new MemoryBackend() });
  const stop = serveIsland(host, port1, () => true);
  const island = makeIslandRepo({ docsPort: port2 });
  leaving.push(async () => { await island.shutdown(); stop(); await host.shutdown(); port1.close(); port2.close(); });
  return { host, island };
}

/** The island's answer under a face: stand the lares working layer, rest it, and name it. */
async function islandAnswer(island: Repo) {
  const stood = await materializeSharedLarDoc(island, WORKING, "board:working-layer");
  await stood.change((doc) => { doc.tiddlers["lar:///weld/stood"] = { tiddler: { title: "lar:///weld/stood", text: "the island stood it" } } as never; });
  await island.flush([stood.documentId]);
  const personal = await island.create<LarDoc>(emptyLarDoc());
  return mkDaemonResolveBindingResult({ requestId: "r1", personalUrl: personal.url, workingUrl: WORKING });
}

/** The host's mount of the lares wiki over a settled answer. */
async function hostMount(host: Repo, answer: ReturnType<typeof mkDaemonResolveBindingResult>): Promise<CompositeStore> {
  const wikiHandle = await host.create<LarDoc>(emptyLarDoc());
  const composite = new CompositeStore();
  const keel = {
    repo: host,
    catalogHandle: await host.create<LarDoc>(emptyLarDoc()),
    waitHandle: async () => null,
    tempStore: () => new MemoryTiddlerStore(),
  } as never;
  await mountWikiSlot(keel, composite,
    { wikiSlug: "lararium", wikiKey: wikiHandle.url, wikiBagId: wikiBagUri("lararium") },
    async () => answer.workingUrl ?? null, wikiHandle);
  return composite;
}

describe("a name crosses alone", () => {
  test("R1 RED: the host asked too early, and the name alone still mounts what the island stood", async () => {
    const { host, island } = vesselPair();
    await expect(host.find(WORKING as never)).rejects.toThrow(/unavailable/);
    const composite = await hostMount(host, await islandAnswer(island));
    const working = wikiSlotUri("lararium", "working");
    expect(composite.defaultWritableBagId()).toBe(working);
    expect((await composite.storeForBag(working)!.get("lar:///weld/stood"))?.tiddler.text).toBe("the island stood it");
  });

  test("C1 CONTROL: the faceless floor names no working document, and mounts with no default writable", async () => {
    const { host, island } = vesselPair();
    const personal = await island.create<LarDoc>(emptyLarDoc());
    const composite = await hostMount(host, mkDaemonResolveBindingResult({ requestId: "r0", personalUrl: personal.url }));
    expect(composite.hasBag(wikiSlotUri("lararium", "working"))).toBe(false);
    expect(composite.defaultWritableBagId()).toBeNull();
  });

  test("C2 CONTROL: a name whose layer never rested refuses by name, and mounts no blank layer", async () => {
    const { host } = vesselPair();
    await expect(hostMount(host, mkDaemonResolveBindingResult({ requestId: "r2", personalUrl: "automerge:none", workingUrl: WORKING })))
      .rejects.toBeInstanceOf(WorkingDocumentUnavailableRefusal);
  });
});
