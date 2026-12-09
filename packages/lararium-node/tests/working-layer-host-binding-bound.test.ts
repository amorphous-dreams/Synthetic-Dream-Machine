/**
 * working-layer-host-binding-bound — the host's ask for the daemon working binding ends on an event, never on a clock.
 *
 * A worker that faults, errors or exits ends the mount at once in HostWorkingBindingRefusal, by name; a worker that answers
 * mounts. No clock answers absence.
 */
import { afterEach, describe, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { mkDaemonResolveBindingResult, mkEa, mkFault, type IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { HostWorkingBindingRefusal, openDaemonVmCore, type DaemonVmHost } from "@lararium/tw5";

const cleanups: Array<() => Promise<void> | void> = [];
afterEach(async () => { for (const cleanup of cleanups.splice(0)) await cleanup(); });
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function rig() {
  const repo = new Repo();
  const daemonHandle = repo.create<LarDoc>(emptyLarDoc());
  const workingHandle = repo.create<LarDoc>(emptyLarDoc());
  const listeners: Array<(message: unknown) => void> = [];
  const errorListeners: Array<(error: unknown) => void> = [];
  const exitListeners: Array<(why: string) => void> = [];
  const posted: Array<{ type?: string; requestId?: string }> = [];
  const worker = {
    post: (message: unknown) => { posted.push(message as never); },
    listen: (listener: (message: unknown) => void) => { listeners.push(listener); return () => {}; },
    onError: (listener: (error: unknown) => void) => { errorListeners.push(listener); return () => {}; },
    onExit: (listener: (why: string) => void) => { exitListeners.push(listener); return () => {}; },
    terminate: () => {},
  };
  const ports: MessagePort[] = [];
  const host: DaemonVmHost = {
    spawnWorker: () => worker,
    newSyncChannel: () => {
      const { port1, port2 } = new MessageChannel();
      ports.push(port1, port2);
      return { mainPort: port1 as unknown as IslandMsg_Manifest["syncPort"], syncPort: port2 as unknown as IslandMsg_Manifest["syncPort"] };
    },
  };
  const core = openDaemonVmCore(host, {
    repo, daemonHandle, standing: null, recipe: { wikiSlug: "daemon" }, grants: { islandUrl: daemonHandle.url }, coreHash: null,
    workerScriptUrl: new URL("file:///unused-fake-worker"),
  });
  cleanups.push(() => { core.dispose(); for (const port of ports) port.close(); return repo.shutdown().then(() => {}); });
  listeners.forEach((listener) => listener(mkEa(DAEMON_BAG_ID)));
  const answer = (requestId: string) => listeners.forEach((listener) => listener(mkDaemonResolveBindingResult({
    requestId, personalUrl: workingHandle.url, draftUrl: workingHandle.url, workingUrl: workingHandle.url,
  })));
  const asked = async () => { for (let i = 0; i < 50 && !posted.some((m) => m.type === "daemon:resolve-binding-request"); i++) await pause(2); return posted.find((m) => m.type === "daemon:resolve-binding-request")!; };
  return { core, listeners, errorListeners, exitListeners, answer, asked };
}

describe("the host's binding ask ends in a named refusal or a mount, never on a clock", () => {
  test("a worker that faults ends the ask at once, before any bound", async () => {
    const r = rig();
    const mounting = r.core.mountHostWorkingLayer();
    await r.asked();
    r.listeners.forEach((listener) => listener(mkFault("lar:///ha.ka.ba/wikis/daemon", "boom")));
    await expect(mounting).rejects.toBeInstanceOf(HostWorkingBindingRefusal);
  });

  test("a worker that errors ends the ask at once", async () => {
    const r = rig();
    const mounting = r.core.mountHostWorkingLayer();
    await r.asked();
    r.errorListeners.forEach((listener) => listener(new Error("worker exited")));
    await expect(mounting).rejects.toBeInstanceOf(HostWorkingBindingRefusal);
  });

  test("RED (clock-sweep): a worker that exits ends the ask at once by name", async () => {
    const r = rig();
    const mounting = r.core.mountHostWorkingLayer();
    await r.asked();
    r.exitListeners.forEach((listener) => listener("the island exited (code 1)"));
    const refusal = await mounting.then(() => null, (error: unknown) => error);
    expect(refusal).toBeInstanceOf(HostWorkingBindingRefusal);
    expect(String((refusal as { cause?: unknown }).cause)).toMatch(/the island exited \(code 1\)/);
  }, 3_000);

  test("RED (locked floor stands): an island whose floor key does not stand answers `floor-unavailable`, and the host stands with no working layer, never fatal", async () => {
    // A locked hearth fails closed but STANDS (operator ruling 2026-11-09): its island holds the daemon's working layer in
    // memory alone, so the host mounts none and each host write refuses by name until an unlock composes again.
    for (const refusal of ["vessel-locked", "floor-unkeyed"]) {
      const r = rig();
      const mounting = r.core.mountHostWorkingLayer();
      const ask = await r.asked();
      r.listeners.forEach((listener) => listener(mkDaemonResolveBindingResult({ requestId: ask.requestId!, error: `floor-unavailable: ${refusal}: the floor's rest key does not stand` })));
      await expect(mounting, refusal).resolves.toBeUndefined();
      expect(r.core.composite.hasBag(wikiSlotUri("daemon", "working")), refusal).toBe(false);
    }
  });

  test("CONTROL: a worker that answers mounts the working layer", async () => {
    const r = rig();
    const mounting = r.core.mountHostWorkingLayer();
    const ask = await r.asked();
    r.answer(ask.requestId!);
    await mounting;
    expect(r.core.composite.defaultWritableBagId()).toBe(wikiSlotUri("daemon", "working"));
  });
});
