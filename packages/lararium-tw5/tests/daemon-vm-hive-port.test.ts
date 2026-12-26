/**
 * The daemon island's handshake carries two ports in one message: the document port, and the port its hive answers on. A real
 * MessageChannel stands between the host and the far side, so both ports cross by transfer or not at all.
 */
import { expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import type { IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { openDaemonVmCore, type DaemonVmHost } from "../src/daemon-vm-core.js";

type Crossed = IslandMsg_Manifest & { hivePort: MessagePort };
const next = (port: MessagePort): Promise<unknown> => new Promise((got) => { port.addEventListener("message", (e: MessageEvent) => got(e.data), { once: true }); port.start(); });

test("the far side of the handshake receives the document port and the hive port", async () => {
  const repo = openRepo({ backend: new MemoryBackend() });
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const wire = new MessageChannel(), docs = new MessageChannel(), hive = new MessageChannel();
  const arrived = next(wire.port2);
  const host: DaemonVmHost = {
    spawnWorker: () => ({
      post: (msg: unknown, transfer?: unknown) => { wire.port1.postMessage(msg, (transfer ?? []) as Transferable[]); },
      listen: () => () => {},
      onError: () => () => {},
      terminate: () => {},
    }),
    newDocsChannel: () => ({ mainPort: docs.port1 as unknown as IslandMsg_Manifest["docsPort"], docsPort: docs.port2 as unknown as IslandMsg_Manifest["docsPort"] }),
  };
  const core = openDaemonVmCore(host, {
    repo, daemonHandle, standing: null, recipe: { wikiSlug: "daemon" }, grants: { islandUrl: daemonHandle.url }, coreHash: null,
    workerScriptUrl: new URL("file:///unused-scripted-island"),
    hivePort: hive.port2 as unknown as IslandMsg_Manifest["docsPort"],
  });
  core.workerEa.catch(() => {});

  const manifest = await arrived as Crossed;
  // A transferred port answers on the far side: a word sent from the vessel's end of each lands on the port that crossed.
  const heard = next(manifest.hivePort);
  hive.port1.postMessage("from the hive");
  expect(await heard).toBe("from the hive");
  const answered = next(docs.port1);
  (manifest.docsPort as unknown as MessagePort).postMessage("from the island");
  expect(await answered).toBe("from the island");

  core.dispose();
  for (const port of [wire.port1, wire.port2, docs.port1, hive.port1, manifest.hivePort]) port.close();
  await repo.shutdown();
});
