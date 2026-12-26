/**
 * working-layer-host-composite — the host's daemon composite mounts the daemon bag alone, and the outcome ledger (a write's
 * verdict entry) rests in no wiki layer.
 *
 * The worker attaches the daemon wiki's working layer through the real `operatorDaemonOptions` boot. The host opens no
 * store over that document: after the island's `ea` it asks no binding, its composite holds no working layer, and a
 * bagless host write refuses by name. A verdict entry written through the host's ANSWER store waits there in memory and
 * lands in neither the worker's working document, the daemon bag nor the persona layer, with and without a persona layer
 * on the host.
 */
import { memoryEventRest } from "./memory-event-rest.js";
import { afterEach, describe, expect, test } from "vitest";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { OUTCOME_URI_PREFIX } from "@lararium/mesh/verb-tiddler";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { mkEa, type IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { openDaemonVmCore, type DaemonVmHost } from "@lararium/tw5";
import { standFoundedIsland } from "./stand-founded-island.js";

const teardown: Array<() => void> = [];
afterEach(() => { while (teardown.length) { try { teardown.pop()!(); } catch { /* best-effort */ } } });

describe("daemon VM host composite working binding", () => {
  test.each([false, true])("the host mounts no working layer, and a verdict entry on its answer store waits there (persona layer on the host: %s)", async (seated) => {
    const st = await standFoundedIsland(teardown);
    const opts = operatorDaemonOptions({ daemonAuth: st.daemonAuth } as never, { dyadReading: () => "clear", eventRest: memoryEventRest() });
    const kh = await opts.verifierFactory!(st.ctx);
    teardown.push(() => { void (kh as { dispose?: () => Promise<void> }).dispose?.(); });
    const working = wikiSlotUri("daemon", "working");
    const workerHandle = (st.ctx as unknown as { handles: Map<string, { url: string }> }).handles.get(working)!;
    expect(workerHandle, "the worker attached no working layer").toBeDefined();

    const personaHandle = seated ? st.vesselRepo.create<LarDoc>(emptyLarDoc()) : undefined;
    const listeners: Array<(message: unknown) => void> = [];
    const posted: Array<{ type?: string }> = [];
    const worker = {
      post: (message: unknown) => { posted.push(message as never); },
      listen: (listener: (message: unknown) => void) => { listeners.push(listener); return () => {}; },
      onError: () => () => {},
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
      repo: st.vesselRepo, daemonHandle: st.daemonHandle, standing: null,
      ...(personaHandle ? { personaHandle, personaBagId: "lar:///ha.ka.ba/personas/test" } : {}),
      recipe: { wikiSlug: "daemon" }, grants: { islandUrl: st.daemonHandle.url }, coreHash: null,
      workerScriptUrl: new URL("file:///unused-fake-worker"),
    });
    teardown.push(() => { core.dispose(); for (const port of ports) port.close(); });

    listeners.forEach((listener) => listener(mkEa(DAEMON_BAG_ID)));
    await core.workerEa;
    for (let turn = 0; turn < 20; turn++) await new Promise((r) => setTimeout(r, 0));

    expect(posted.filter((m) => m.type === "daemon:resolve-binding-request"), "the host asked the island for a working binding").toEqual([]);
    expect(core.composite.hasBag(working), "the host mounted the daemon wiki's working document").toBe(false);
    expect(core.composite.layerIds).toEqual([DAEMON_BAG_ID]);
    await expect(core.composite.put({ tiddler: { title: "a-bagless-host-write", text: "x" } }, { kind: "lares-verb", requestId: "bagless" })).rejects.toThrow(/NoWorkingLayer|no working layer|working layer/i);

    const requestId = `host-entry-${seated}`;
    const title = `${OUTCOME_URI_PREFIX}${requestId}`;
    await core.answers.put({ tiddler: { title, "request-id": requestId, verb: "nexus-kapae", status: "done", "input-digest": "digest-1" } }, { kind: "lares-verb", requestId });
    expect((workerHandle as unknown as { doc(): LarDoc | undefined }).doc()?.tiddlers[title], "the verdict entry reached the worker's working document").toBeUndefined();
    expect(st.daemonHandle.doc()?.tiddlers[title]).toBeUndefined();
    expect(personaHandle?.doc()?.tiddlers[title]).toBeUndefined();
    expect((await core.answers.get(title))?.tiddler, "the verdict entry waits in the answer store").toMatchObject({ "request-id": requestId });
  });
});
