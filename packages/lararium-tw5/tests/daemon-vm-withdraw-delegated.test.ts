/** A verb the island delegates to main holds until its ask leaves: the withdrawal reaches main's own run. */
import { createRequire } from "node:module";
import { afterEach, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { mkDaemonDelegateVerb, type IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { type Repo as RepoType } from "@lararium/mesh/automerge";
import { openDaemonVmCore, type DaemonVmHost } from "../src/daemon-vm-core.js";
import { VerbTable } from "../src/verb-dispatcher.js";

const Repo = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge-repo").Repo as new (options: { sharePolicy?: () => Promise<boolean> }) => RepoType;

const cleanups: Array<() => void | Promise<void>> = [];
afterEach(async () => { for (const c of cleanups.splice(0)) await c(); });

async function open() {
  const listeners = new Set<(raw: unknown) => void>();
  const crossed: unknown[] = [];
  const repo = new Repo();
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
  core.mountMainVerbs(registry);
  const say = (msg: unknown): void => { for (const l of [...listeners]) l(msg); };
  const delegate = async (requestId: string, requestedBy: string, verb: string, args: Record<string, unknown> = {}): Promise<unknown> => {
    const from = crossed.length;
    say(mkDaemonDelegateVerb({ requestId, verb, args, requestedBy }));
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
