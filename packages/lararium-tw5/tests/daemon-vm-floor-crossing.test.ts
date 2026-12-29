/** The daemon VM attaches exactly one sync crossing to the vessel's Repo; the island owns no document, so no second crossing stands. */
import { describe, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { type IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { makeMemeListReactor, type MemeVerbOptions } from "../src/meme-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { openDaemonVmCore, type DaemonVmHost } from "../src/daemon-vm-core.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";


describe("the daemon VM floor crossing", () => {
  test("the open mints exactly one docs channel for the island", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
    const ports: MessagePort[] = [];
    let minted = 0;
    const host: DaemonVmHost = {
      spawnWorker: () => ({ post: () => {}, listen: () => () => {}, onError: () => () => {}, terminate: () => {} }),
      newDocsChannel: () => { minted++; const { port1, port2 } = new MessageChannel(); ports.push(port1, port2); return { mainPort: port1 as IslandMsg_Manifest["docsPort"], docsPort: port2 as IslandMsg_Manifest["docsPort"] }; },
    };
    const core = openDaemonVmCore(host, { repo, daemonHandle, standing: null, recipe: { wikiSlug: "daemon" }, grants: { islandUrl: daemonHandle.url }, coreHash: null, workerScriptUrl: new URL("file:///unused-floor-island") });
    core.workerEa.catch(() => {});
    try {
      expect(minted).toBe(1);
    } finally {
      core.dispose();
      for (const port of ports) port.close();
      await repo.shutdown();
    }
  });
});

test("face drop waits for the island acknowledgement", async () => {
  const repo = openRepo({ backend: new MemoryBackend() });
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const ports: MessagePort[] = [];
  const listeners: Array<(msg: any) => void> = [];
  const host: DaemonVmHost = {
    spawnWorker: () => ({ post: () => {}, listen: (fn) => { listeners.push(fn); return () => {}; }, onError: () => () => {}, terminate: () => {} }),
    newDocsChannel: () => { const { port1, port2 } = new MessageChannel(); ports.push(port1, port2); return { mainPort: port1 as IslandMsg_Manifest["docsPort"], docsPort: port2 as IslandMsg_Manifest["docsPort"] }; },
  };
  const core = openDaemonVmCore(host, { repo, daemonHandle, standing: null, recipe: { wikiSlug: "daemon" }, grants: { islandUrl: daemonHandle.url }, coreHash: null, workerScriptUrl: new URL("file:///unused") });
  core.workerEa.catch(() => {});
  try {
    let settled = false;
    const pending = core.dropFace("abc").then(() => { settled = true; });
    await Promise.resolve(); expect(settled).toBe(false);
    for (const listener of listeners) listener({ type: "daemon:face-settled", atomKey: "abc", op: "dropped", ok: true });
    await pending; expect(settled).toBe(true);
  } finally { core.dispose(); ports.forEach((port) => port.close()); await repo.shutdown(); }
});

// A face the manifest carried lights inside the island's open, with no ask behind it: its refusal rides op `composed`, and
// the vessel (which adopted the face lit before the island opened) hears it by its atom key and its reason.
test("B4 — a manifest face the island's open refused reaches the vessel by name; CONTROL: an asked light's refusal rejects its ask and reaches no such hearing", async () => {
  const repo = openRepo({ backend: new MemoryBackend() });
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const ports: MessagePort[] = [];
  const listeners: Array<(msg: any) => void> = [];
  const host: DaemonVmHost = {
    spawnWorker: () => ({ post: () => {}, listen: (fn) => { listeners.push(fn); return () => {}; }, onError: () => () => {}, terminate: () => {} }),
    newDocsChannel: () => { const { port1, port2 } = new MessageChannel(); ports.push(port1, port2); return { mainPort: port1 as IslandMsg_Manifest["docsPort"], docsPort: port2 as IslandMsg_Manifest["docsPort"] }; },
  };
  const heard: Array<{ atomKey: string; reason: string }> = [];
  const core = openDaemonVmCore(host, { repo, daemonHandle, standing: null, recipe: { wikiSlug: "daemon" }, grants: { islandUrl: daemonHandle.url }, coreHash: null, workerScriptUrl: new URL("file:///unused"),
    onFaceRefused: (atomKey: string, reason: string) => { heard.push({ atomKey, reason }); } } as Parameters<typeof openDaemonVmCore>[1]);
  core.workerEa.catch(() => {});
  try {
    for (const listener of listeners) listener({ type: "daemon:face-settled", atomKey: "abc", op: "composed", ok: false, reason: "FaceHoldsNoPrekeySecret: it holds none" });
    expect(heard).toEqual([{ atomKey: "abc", reason: "FaceHoldsNoPrekeySecret: it holds none" }]);
    const asked = core.lightFace({ atom: { key: "def" } } as never);
    for (const listener of listeners) listener({ type: "daemon:face-settled", atomKey: "def", op: "lit", ok: false, reason: "refused" });
    await expect(asked).rejects.toThrow("refused");
    expect(heard, "an asked light answers its ask alone").toHaveLength(1);
  } finally { core.dispose(); ports.forEach((port) => port.close()); await repo.shutdown(); }
});

test("a face change asked before the island listens reaches it after its manifest", async () => {
  const repo = openRepo({ backend: new MemoryBackend() });
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const ports: MessagePort[] = [];
  const listeners: Array<(msg: any) => void> = [], posted: string[] = [];
  const host: DaemonVmHost = {
    awaitReady: true,
    spawnWorker: () => ({ post: (msg) => { posted.push((msg as { type: string }).type); }, listen: (fn) => { listeners.push(fn); return () => {}; }, onError: () => () => {}, terminate: () => {} }),
    newDocsChannel: () => { const { port1, port2 } = new MessageChannel(); ports.push(port1, port2); return { mainPort: port1 as IslandMsg_Manifest["docsPort"], docsPort: port2 as IslandMsg_Manifest["docsPort"] }; },
  };
  const core = openDaemonVmCore(host, { repo, daemonHandle, standing: null, recipe: { wikiSlug: "daemon" }, grants: { islandUrl: daemonHandle.url }, coreHash: null, workerScriptUrl: new URL("file:///unused") });
  core.workerEa.catch(() => {});
  try {
    const asked = core.registerFaceBags("abc", ["lar:///ha.ka.ba/bags/x"], []);
    asked.catch(() => {});
    await new Promise((r) => setTimeout(r, 20));
    expect(posted, "CONTROL: the island has said no ready, so nothing crosses yet").toEqual([]);
    for (const listener of [...listeners]) listener({ type: "ready" });
    for (let i = 0; i < 200 && !posted.includes("daemon:face-bags"); i++) await new Promise((r) => setTimeout(r, 5));
    expect(posted.filter((type) => type === "manifest" || type === "daemon:face-bags")).toEqual(["manifest", "daemon:face-bags"]);
  } finally { core.dispose(); ports.forEach((port) => port.close()); await repo.shutdown(); }
});

test("a face change asked after the island ended rejects at once", async () => {
  const repo = openRepo({ backend: new MemoryBackend() });
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const ports: MessagePort[] = [];
  const host: DaemonVmHost = {
    spawnWorker: () => ({ post: () => {}, listen: () => () => {}, onError: () => () => {}, terminate: () => {} }),
    newDocsChannel: () => { const { port1, port2 } = new MessageChannel(); ports.push(port1, port2); return { mainPort: port1 as IslandMsg_Manifest["docsPort"], docsPort: port2 as IslandMsg_Manifest["docsPort"] }; },
  };
  const core = openDaemonVmCore(host, { repo, daemonHandle, standing: null, recipe: { wikiSlug: "daemon" }, grants: { islandUrl: daemonHandle.url }, coreHash: null, workerScriptUrl: new URL("file:///unused") });
  core.workerEa.catch(() => {});
  try {
    core.dispose();
    await expect(core.dropFace("abc")).rejects.toThrow("disposed");
  } finally { ports.forEach((port) => port.close()); await repo.shutdown(); }
});

// The face's late bags (the bag its own catalog names past boot, open-node-vessel's `registerFaceBags`) settle under op `bags`;
// a composition awaits that answer inside `openDaemon`, so a dropped answer hangs the whole vessel short of its return.
test.each(["dropped", "bags"] as const)("B2 — a face change under op %s settles on the island's answer (dropped = CONTROL)", async (op) => {
  const repo = openRepo({ backend: new MemoryBackend() });
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const ports: MessagePort[] = [];
  const listeners: Array<(msg: any) => void> = [];
  const host: DaemonVmHost = {
    spawnWorker: () => ({ post: () => {}, listen: (fn) => { listeners.push(fn); return () => {}; }, onError: () => () => {}, terminate: () => {} }),
    newDocsChannel: () => { const { port1, port2 } = new MessageChannel(); ports.push(port1, port2); return { mainPort: port1 as IslandMsg_Manifest["docsPort"], docsPort: port2 as IslandMsg_Manifest["docsPort"] }; },
  };
  const core = openDaemonVmCore(host, { repo, daemonHandle, standing: null, recipe: { wikiSlug: "daemon" }, grants: { islandUrl: daemonHandle.url }, coreHash: null, workerScriptUrl: new URL("file:///unused") });
  core.workerEa.catch(() => {});
  try {
    let settled = false;
    const pending = (op === "bags" ? core.registerFaceBags("abc", ["lar:///ha.ka.ba/bags/late"]) : core.dropFace("abc")).then(() => { settled = true; });
    pending.catch(() => {}); // an unanswered ask ends at the dispose below; the assertion names it
    await Promise.resolve(); expect(settled).toBe(false);
    for (const listener of listeners) listener({ type: "daemon:face-settled", atomKey: "abc", op, ok: true });
    await new Promise((resolve) => setImmediate(resolve));
    expect(settled, `the ${op} answer settles the ask`).toBe(true);
    await pending;
  } finally { core.dispose(); ports.forEach((port) => port.close()); await repo.shutdown(); }
});

test("the persona plane stays outside the daemon composite", async () => {
  const repo = openRepo({ backend: new MemoryBackend() });
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const personaHandle = await repo.create<LarDoc>(emptyLarDoc());
  const ports: MessagePort[] = [];
  const host: DaemonVmHost = {
    spawnWorker: () => ({ post: () => {}, listen: () => () => {}, onError: () => () => {}, terminate: () => {} }),
    newDocsChannel: () => { const { port1, port2 } = new MessageChannel(); ports.push(port1, port2); return { mainPort: port1 as IslandMsg_Manifest["docsPort"], docsPort: port2 as IslandMsg_Manifest["docsPort"] }; },
  };
  const bagId = "lar:///ha.ka.ba/bags/private-group";
  const core = openDaemonVmCore(host, { repo, daemonHandle, standing: null, personaHandle, personaBagId: bagId, recipe: { wikiSlug: "daemon" }, grants: { islandUrl: daemonHandle.url }, coreHash: null, workerScriptUrl: new URL("file:///unused") });
  core.workerEa.catch(() => {});
  try {
    expect(core.composite.storeForBag(bagId)).toBeNull();
    expect(core.personaPlane).toEqual({ bagId, handle: personaHandle });
    const opts = { composite: core.composite, tw5: { $tw: { wiki: {} } } } as unknown as MemeVerbOptions;
    const ctx = { invocation: { requestId: "test" }, cap: async () => ({ ok: true }) } as unknown as VerbContext;
    await expect(makeMemeListReactor(opts)({ bag: bagId }, ctx)).rejects.toThrow(/wiki-layer-unstacked/);
  } finally { core.dispose(); ports.forEach((port) => port.close()); await repo.shutdown(); }
});
