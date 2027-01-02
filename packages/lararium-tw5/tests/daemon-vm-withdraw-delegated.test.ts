/** A verb the island delegates to main holds until its ask leaves: the withdrawal reaches main's own run. */
import { afterEach, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { mkDaemonDelegateVerb, type IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { openDaemonVmCore, type DaemonVmHost } from "../src/daemon-vm-core.js";
import { VerbTable } from "../src/verb-dispatcher.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";


const cleanups: Array<() => void | Promise<void>> = [];
afterEach(async () => { for (const c of cleanups.splice(0)) await c(); });

async function open() {
  const listeners = new Set<(raw: unknown) => void>();
  const crossed: unknown[] = [];
  const repo = openRepo({ backend: new MemoryBackend() });
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const ports: MessagePort[] = [];
  const host: DaemonVmHost = {
    spawnWorker: () => ({
      post: (msg: unknown) => { crossed.push(msg); },
      listen: (h: (raw: unknown) => void): (() => void) => { listeners.add(h); return () => { listeners.delete(h); }; },
      onError: (): (() => void) => () => {},
      terminate: () => {},
    }),
    newDocsChannel: () => {
      const { port1, port2 } = new MessageChannel();
      ports.push(port1, port2);
      return { mainPort: port1 as unknown as IslandMsg_Manifest["docsPort"], docsPort: port2 as unknown as IslandMsg_Manifest["docsPort"] };
    },
  };
  const core = openDaemonVmCore(host, {
    repo, daemonHandle, standing: null, recipe: { wikiSlug: "daemon" }, grants: { islandUrl: daemonHandle.url }, coreHash: null,
    workerScriptUrl: new URL("file:///unused-scripted-island"),
  });
  core.workerEa.catch(() => {});
  cleanups.push(() => core.dispose());
  cleanups.push(() => { for (const p of ports) p.close(); });
  cleanups.push(() => repo.shutdown().then(() => {}));
  const registry = new VerbTable();
  // A HELD PLACE ENTRY (the floor settle door): it holds until its ask's signal aborts, and answers how it ended.
  registry.register("probe-hold", (_args, ctx) => new Promise((resolve) => {
    if (!ctx.signal) { resolve({ ended: "no-signal" }); return; }
    ctx.signal.addEventListener("abort", () => resolve({ ended: "withdrawn" }), { once: true });
  }));
  registry.register("who-asks", async (_args, ctx) => ({ worn: ctx.worn?.presenter ?? null, local: ctx.local === true }));
  core.mountMainVerbs(registry);
  const say = (msg: unknown): void => { for (const l of [...listeners]) l(msg); };
  const delegate = async (requestId: string, requestedBy: string, verb: string, args: Record<string, unknown> = {}, servesFor?: string): Promise<unknown> => {
    const from = crossed.length;
    say(mkDaemonDelegateVerb({ requestId, verb, args, requestedBy, ...(servesFor ? { servesFor } : {}) }));
    for (let i = 0; i < 50; i++) {
      const r = crossed.slice(from).find((m) => (m as { type?: string; requestId?: string }).type === "daemon:verb-result" && (m as { requestId?: string }).requestId === requestId);
      if (r) return r;
      await new Promise((r) => setTimeout(r, 5));
    }
    throw new Error(`no verb-result for ${requestId}`);
  };
  return { core, delegate, say, crossed };
}

test("RED: withdrawing a held ask aborts the delegated run main still holds, so a closed port ends a held place entry", async () => {
  const { core, delegate } = await open();
  const held = delegate("h-1", "0xabc", "probe-hold");
  await new Promise((r) => setTimeout(r, 5));
  core.withdrawAsk("h-1");
  const answer = await held as { result?: { ended?: string } };
  expect(answer.result?.ended).toBe("withdrawn");
});

/** A card's page asks the house under the house's own name (`lar:///engine.wiki.holds` asks `wiki-hold`), so the act it runs differs from the act its session placed. */
test("RED: a card that asks the house keeps the face of the session it serves, for each ask, until that session's ask ends", async () => {
  const { core, delegate } = await open();
  const ask = async (id: string, servesFor?: string): Promise<unknown> => (await delegate(id, "0xface", "who-asks", { slug: "notes" }, servesFor) as { result?: unknown }).result;
  core.placeVerb({ origin: "channel", requestId: "c-1", requestedBy: "0xface", ordinal: 2, verb: "lar:///engine.wiki.holds", args: { slug: "notes" } });
  expect(await ask("c-1", "0xface")).toEqual({ worn: "0xface", local: true });
  expect(await ask("c-1", "0xface"), "a second ask of the same card").toEqual({ worn: "0xface", local: true });
  expect(await ask("c-1", "0xother"), "CONTROL: another presenter's name opens nothing").toEqual({ worn: null, local: false });
  expect(await ask("c-1"), "CONTROL: an ask that serves nobody by name wears no face").toEqual({ worn: null, local: false });
  expect(await ask("c-9", "0xface"), "CONTROL: no session placed this ask").toEqual({ worn: null, local: false });
  core.retireAsk("c-1");
  expect(await ask("c-1", "0xface"), "the session's ask ended").toEqual({ worn: null, local: false });
});
