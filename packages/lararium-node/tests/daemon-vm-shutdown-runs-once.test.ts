/**
 * daemon-vm-shutdown-runs-once — the daemon island's teardown handshake runs ONCE, and every later
 * call reads the first one's answer.
 *
 * A composition's teardown reaches the daemon VM's `shutdown` by more than one road (its own dispose,
 * then the list of what it stood). The first call sends `teardown`, the island flushes and answers
 * `teardown:ack`, and the vessel terminates the worker. A second call that sent `teardown` again asked a
 * terminated worker, waited out its whole bound for an ack no island stood to give, and logged a failed
 * shutdown over one that had completed.
 *
 * The order here rides a HANDSHAKE between the two parties, never a clock: the scripted island answers
 * when the test tells it to, and each assertion reads what crossed the boundary.
 */

import { describe, test, expect, afterEach, vi } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { mkTeardownAck, type IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { openDaemonVmCore, type DaemonVmHost } from "@lararium/tw5";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

/** A scripted island: it records what crosses its boundary, in order, and answers when told. */
function scriptedIsland() {
  const listeners = new Set<(raw: unknown) => void>();
  const crossed: string[] = [];
  return {
    handle: {
      post:      (msg: unknown) => { crossed.push(`vessel→island ${(msg as { type?: string })?.type ?? "unknown"}`); },
      listen:    (h: (raw: unknown) => void): (() => void) => { listeners.add(h); return () => { listeners.delete(h); }; },
      onError:   (): (() => void) => () => {},
      terminate: () => { crossed.push("vessel terminates the worker"); },
    },
    /** The island answers its teardown. */
    ack: (): void => { crossed.push("island→vessel teardown:ack"); for (const l of [...listeners]) l(mkTeardownAck()); },
    crossed,
    teardownsSent: (): number => crossed.filter((c) => c === "vessel→island teardown").length,
    terminations:  (): number => crossed.filter((c) => c === "vessel terminates the worker").length,
  };
}

describe("the daemon VM's shutdown handshake runs once", () => {
  const cleanups: Array<() => void | Promise<void>> = [];
  afterEach(async () => {
    vi.clearAllTimers();
    vi.useRealTimers();
    for (const c of cleanups.splice(0)) await c();
  });

  /** A core whose manifest crossed: only then does an island hold anything to tear down. */
  async function open() {
    const repo = openRepo({ backend: new MemoryBackend() });
    const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
    const island = scriptedIsland();
    // The global channel: this vector stands no worker of any kind, only a scripted handle.
    const ports: MessagePort[] = [];
    const host: DaemonVmHost = {
      spawnWorker: () => island.handle,
      newDocsChannel: () => {
        const { port1, port2 } = new MessageChannel();
        ports.push(port1, port2);
        return { mainPort: port1 as unknown as IslandMsg_Manifest["docsPort"], docsPort: port2 as unknown as IslandMsg_Manifest["docsPort"] };
      },
    };
    const core = openDaemonVmCore(host, {
      repo, daemonHandle, standing: null,
      recipe: { wikiSlug: "daemon" }, grants: { islandUrl: daemonHandle.url }, coreHash: null,
      workerScriptUrl: new URL("file:///unused-scripted-island"),
    });
    core.workerEa.catch(() => {});
    cleanups.push(() => core.dispose());
    cleanups.push(() => { for (const p of ports) p.close(); });
    cleanups.push(() => repo.shutdown().then(() => {}));
    await vi.waitFor(() => expect(island.crossed).toContain("vessel→island manifest"));
    return { core, island };
  }

  test("CONTROL: one shutdown sends one teardown, hears the ack, then terminates, in that order", async () => {
    const { core, island } = await open();
    const down = core.shutdown();
    expect(island.teardownsSent()).toBe(1);
    expect(island.terminations()).toBe(0);   // the worker stands until its ack arrives
    island.ack();
    expect(await down).toEqual({ acked: true });
    expect(island.crossed.filter((c) => /teardown|terminates/.test(c))).toEqual([
      "vessel→island teardown", "island→vessel teardown:ack", "vessel terminates the worker",
    ]);
  });

  test("a second shutdown after the first completed sends NO second teardown and reads the first answer", async () => {
    const { core, island } = await open();
    const first = core.shutdown();
    island.ack();
    expect(await first).toEqual({ acked: true });
    // The second road reaches the same VM: its worker stands terminated and can answer nothing.
    const second = core.shutdown();
    expect(island.teardownsSent()).toBe(1);
    expect(await second).toEqual({ acked: true });
    expect(island.teardownsSent()).toBe(1);
    expect(island.terminations()).toBe(1);
  });

  test("two shutdowns in flight share one handshake: one teardown, one ack, one termination", async () => {
    const { core, island } = await open();
    const first = core.shutdown();
    const second = core.shutdown();
    expect(island.teardownsSent()).toBe(1);
    island.ack();
    expect(await Promise.all([first, second])).toEqual([{ acked: true }, { acked: true }]);
    expect(island.terminations()).toBe(1);
  });

  test("a shutdown after a hard dispose asks nothing of the terminated worker and answers unacked", async () => {
    const { core, island } = await open();
    core.dispose();
    const down = core.shutdown();
    expect(island.teardownsSent()).toBe(0);
    expect(await down).toEqual({ acked: false });
  });


});
