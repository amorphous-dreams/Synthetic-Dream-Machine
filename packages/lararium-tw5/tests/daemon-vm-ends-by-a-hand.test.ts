/**
 * daemon-vm-ends-by-a-hand — an island wedged alive answers no wake, ask or teardown, and no event says never
 * (lar:///waits.end-by-a-hand/island; sol-deep B-H3/H4/H5). The VM names what it waits on, and the supervisor's `dispose`
 * ends every wait by name; an asker's signal withdraws one ask; a reply that lands after either end lands nowhere.
 *
 *   W1 RED  the wake stands named in `waits()`; a person's dispose ends it by the person's words, and `waits()` reads null.
 *   W2 RED  a gate ask whose asker withdraws ends by name, leaves `waits()`, and the island's late answer runs no act.
 *   W3 RED  a teardown the island never acks stands named; dispose answers it unacked (never flushed), and a late ack
 *           changes nothing.
 *   W4 RED  through the holder's facade too: a shutdown already begun still ends at the person's dispose, unacked, and the
 *           facade reads the island's waits in every state.
 *   W5 RED  an island whose body never loads: an ask made after its wake ended ends by name, and its shutdown waits on no ack.
 *
 * A scripted island stands in for the worker; each assertion reads what crossed, never a clock.
 */
import { createRequire } from "node:module";
import { afterEach, describe, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { type IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { type Repo as RepoType } from "@lararium/mesh/automerge";
import { openDaemonVmCore, type DaemonVmHost } from "../src/daemon-vm-core.js";
import { VerbTable } from "../src/verb-dispatcher.js";
import { holdDaemonVm } from "../src/daemon-vm-holder.js";

const Repo = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge-repo").Repo as new (options: { sharePolicy?: () => Promise<boolean> }) => RepoType;

function scriptedIsland() {
  const listeners = new Set<(raw: unknown) => void>();
  const exits = new Set<(why: string) => void>();
  const crossed: Array<{ type?: string; requestId?: string }> = [];
  return {
    handle: {
      post: (msg: unknown) => { crossed.push(msg as { type?: string }); },
      listen: (h: (raw: unknown) => void): (() => void) => { listeners.add(h); return () => { listeners.delete(h); }; },
      onError: (): (() => void) => () => {},
      onExit: (h: (why: string) => void): (() => void) => { exits.add(h); return () => { exits.delete(h); }; },
      terminate: () => { const heard = [...exits]; exits.clear(); for (const h of heard) h("the island exited (terminated)"); },
    },
    say: (msg: unknown): void => { for (const l of [...listeners]) l(msg); },
    crossed,
  };
}

describe("an island wedged alive ends by a person's hand", () => {
  const cleanups: Array<() => void | Promise<void>> = [];
  afterEach(async () => { for (const c of cleanups.splice(0)) await c(); });

  function open(awaitReady = false) {
    const repo = new Repo({ sharePolicy: async () => true });
    const daemonHandle = repo.create<LarDoc>(emptyLarDoc());
    const island = scriptedIsland();
    const ports: MessagePort[] = [];
    const host: DaemonVmHost = {
      ...(awaitReady ? { awaitReady } : {}),
      spawnWorker: () => island.handle,
      newSyncChannel: () => {
        const { port1, port2 } = new MessageChannel();
        ports.push(port1, port2);
        return { mainPort: port1 as unknown as IslandMsg_Manifest["syncPort"], syncPort: port2 as unknown as IslandMsg_Manifest["syncPort"] };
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
    return { core, island };
  }
  const flush = () => new Promise((r) => setImmediate(r));

  test("W1 RED: the wake stands named, and the person's dispose ends it by the person's words", async () => {
    const { core } = open();
    const heard: Array<string | null> = [];
    core.onWaits((w) => heard.push(w));
    expect(core.waits()).toContain("the island's wake");
    const woke = core.workerEa.then(() => "woke", (e: unknown) => (e as Error).message);
    core.dispose("a person ended the daemon island's waits");
    expect(await woke).toContain("exited");
    await flush();
    expect(core.waits()).toBeNull();
    expect(heard.at(-1)).toBeNull();
  });

  test("W2 RED: a withdrawn gate ask ends by name, and the island's late answer runs no act — CONTROL: an unwithdrawn ask runs", async () => {
    const { core, island } = open();
    const registry = new VerbTable();
    let ran = 0;
    registry.register("probe", async () => { ran++; return { ok: true }; });
    core.mountMainVerbs(registry);
    island.say({ type: "ea" });
    await core.workerEa;
    const worn = { ordinal: 0, presenter: "did:key:z-probe" };
    const asker = new AbortController();
    const asked = core.runAsFace({ verb: "probe", args: {}, worn, signal: asker.signal }).then(() => "ran", (e: unknown) => (e as Error).message);
    await flush(); await flush();
    expect(core.waits()).toMatch(/1 ask of the island \(gate-\d+\)/);
    const gate = island.crossed.find((m) => m.type === "daemon:gate-verb-request")!;
    asker.abort();
    expect(await asked).toContain("the asker withdrew");
    expect(core.waits()).toBeNull();
    island.say({ type: "daemon:gate-verb-result", requestId: gate.requestId });
    await flush();
    expect(ran).toBe(0);
    // CONTROL: an ask nobody withdrew runs its act on the island's answer.
    const kept = core.runAsFace({ verb: "probe", args: {}, worn });
    await flush(); await flush();
    const second = island.crossed.filter((m) => m.type === "daemon:gate-verb-request").at(-1)!;
    island.say({ type: "daemon:gate-verb-result", requestId: second.requestId });
    await kept;
    expect(ran).toBe(1);
  });

  test("W3 RED: an unacked teardown stands named; dispose answers it unacked and a late ack changes nothing", async () => {
    const { core, island } = open();
    island.say({ type: "ea" });
    await core.workerEa;
    const down = core.shutdown();
    await flush();
    expect(core.waits()).toContain("teardown ack");
    core.dispose("a person ended the daemon island's teardown; its owed writes rest unsaved");
    expect(await down).toEqual({ acked: false });
    island.say({ type: "teardown:ack" });
    expect(await core.shutdown()).toEqual({ acked: false });
    expect(core.waits()).toBeNull();
  });

  test("W5 RED: an island whose body never loads answers a later ask by name, and its shutdown waits on nothing", async () => {
    const { core, island } = open(true);
    const registry = new VerbTable();
    registry.register("probe", async () => ({ ok: true }));
    core.mountMainVerbs(registry);
    island.say({ type: "fault", error: "the body never loaded" });
    await expect(core.workerEa).rejects.toThrow("the body never loaded");
    const worn = { ordinal: 0, presenter: "did:key:z-probe" };
    await expect(core.runAsFace({ verb: "probe", args: {}, worn })).rejects.toThrow("the island never woke");
    expect(await core.shutdown()).toEqual({ acked: false });
    expect(island.crossed).toEqual([]);
  });

  test("W4 RED: the holder's dispose ends a shutdown it already began, unacked", async () => {
    const { core, island } = open();
    island.say({ type: "ea" });
    await core.workerEa;
    const held = holdDaemonVm({ vm: core, reopen: async () => { throw new Error("no reopen in this witness"); } });
    const down = held.vm.shutdown();
    await flush();
    expect(held.vm.waits()).toContain("teardown ack");
    held.vm.dispose("a person ended the daemon island's waits");
    expect(await down).toEqual({ acked: false });
    expect(held.vm.waits()).toBeNull();
  });
});
