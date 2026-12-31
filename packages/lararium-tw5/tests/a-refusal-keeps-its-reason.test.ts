/** A binding refused by name reaches the vessel with that name in a field of its own, whatever its sentence says. */
import { expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import type { IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { reasonOf } from "@lararium/mesh/verb-refusal";
import { makeDaemonBehavior } from "../src/daemon-behavior.js";
import { openDaemonVmCore, type DaemonVmHost } from "../src/daemon-vm-core.js";
import type { ComposedIslandContext } from "../src/island-context.js";

/** The daemon's own answer over a port that clones each message, as a worker's does. */
async function bindingRefusedBy(fault: Error): Promise<unknown> {
  const hearers = new Set<(raw: unknown) => void>(), channel = new MessageChannel(), repo = openRepo({ backend: new MemoryBackend() });
  const behavior = makeDaemonBehavior({ resolveBinding: async () => { throw fault; } });
  const ctx = { post: (msg: unknown) => { for (const hear of [...hearers]) hear(structuredClone(msg)); } } as unknown as ComposedIslandContext;
  const host: DaemonVmHost = {
    spawnWorker: () => ({
      post: (msg: unknown) => { const { type } = msg as { type: string }; if (type === "daemon:resolve-binding-request") behavior.onComposedSignal?.(type, structuredClone(msg), ctx); },
      listen: (hear: (raw: unknown) => void) => { hearers.add(hear); return () => { hearers.delete(hear); }; },
      onError: () => () => {}, terminate: () => {},
    }),
    newDocsChannel: () => ({ mainPort: channel.port1 as unknown as IslandMsg_Manifest["docsPort"], docsPort: channel.port2 as unknown as IslandMsg_Manifest["docsPort"] }),
  };
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const core = openDaemonVmCore(host, { repo, daemonHandle, standing: null, recipe: { wikiSlug: "daemon" }, grants: { islandUrl: daemonHandle.url }, coreHash: null, workerScriptUrl: new URL("file:///unused") });
  core.workerEa.catch(() => {});
  try { return await core.resolveBinding("f", { wikiDocId: "w", libraryBagDocIds: [] }, "garden").then(() => null, (error: unknown) => error); }
  finally { await core.dispose(); channel.port1.close(); channel.port2.close(); await repo.shutdown(); }
}

test("RED: the refusal's name crosses beside its sentence; a fault with no name crosses with none", async () => {
  const named = await bindingRefusedBy(Object.assign(new Error("Ana's garden has not arrived"), { reason: "not-here-yet" }));
  expect([(named as Error).message, reasonOf(named)]).toEqual(["Ana's garden has not arrived", "not-here-yet"]);
  const plain = await bindingRefusedBy(new Error("not-here-yet: words alone name nothing"));
  expect([(plain as Error).message, reasonOf(plain)]).toEqual(["not-here-yet: words alone name nothing", null]);
});
