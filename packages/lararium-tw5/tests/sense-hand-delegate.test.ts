/**
 * sense-hand-delegate — the sense hand verbs answer a terminal's session through the vessel's real route (hitl-reads-a-hand).
 *
 * The island delegates `promote`, `retire`, `un-retire` and `purge` back to main (`daemon:delegate-verb`), where the reactors
 * stand. The hand the UDS door read rides beside the delegate, as the island booked it with the exact act (`asker-threads` holds that
 * book), while the door still waits: a terminal's (`cli`) delegate lands, a seat's refuses `sense-needs-hand`, and one that carries no hand refuses.
 */
import { createRequire } from "node:module";
import { afterEach, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { mkDaemonDelegateVerb, type IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { type Repo as RepoType } from "@lararium/mesh/automerge";
import { openDaemonVmCore, type DaemonVmHost } from "../src/daemon-vm-core.js";
import { captureVerbCap, type DaemonVerbProvider, type VerbContribution } from "../src/verb-caps.js";
import { VerbTable } from "../src/verb-dispatcher.js";

const Repo = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge-repo").Repo as new (options: { sharePolicy?: () => Promise<boolean> }) => RepoType;

const cleanups: Array<() => void | Promise<void>> = [];
afterEach(async () => { for (const c of cleanups.splice(0)) await c(); });

const ATOM = `0x${"b1".repeat(32)}`;

function open() {
  const listeners = new Set<(raw: unknown) => void>();
  const crossed: unknown[] = [];
  const repo = new Repo({ sharePolicy: async () => true });
  const daemonHandle = repo.create<LarDoc>(emptyLarDoc());
  const ports: MessagePort[] = [];
  const host: DaemonVmHost = {
    spawnWorker: () => ({
      post: (msg: unknown) => { crossed.push(msg); },
      listen: (h: (raw: unknown) => void): (() => void) => { listeners.add(h); return () => { listeners.delete(h); }; },
      onError: (): (() => void) => () => {},
      terminate: () => {},
    }),
    newSyncChannel: () => {
      const { port1, port2 } = new MessageChannel();
      ports.push(port1, port2);
      return { mainPort: port1 as unknown as IslandMsg_Manifest["syncPort"], syncPort: port2 as unknown as IslandMsg_Manifest["syncPort"] };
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
  const calls: Array<{ verb: string; input: Record<string, unknown> }> = [];
  const answer = (verb: string) => async (input: Record<string, unknown> = {}) => { calls.push({ verb, input }); return { landed: verb }; };
  const provider = {
    senseRoster: answer("roster"), senseInspect: answer("inspect"), senseBuild: answer("build"), senseReconcile: answer("reconcile"),
    sensePromote: answer("promote"), senseRetire: answer("retire"), senseUnRetire: answer("un-retire"), sensePurge: answer("purge"),
  } as unknown as DaemonVerbProvider;
  const registry = new VerbTable();
  registry.register("wiki-act", async (_args, ctx) => ({ asker: ctx.asker ?? null, worn: ctx.worn ?? null }));
  core.onGrantedVerb(async ({ verb, args: _args, requestedBy: _by, ...beside }) => ({ inWiki: verb, ...beside }));
  (captureVerbCap().build(<T>() => provider as unknown as T) as VerbContribution)(registry);
  core.mountMainVerbs(registry);
  const say = (msg: unknown): void => { for (const l of [...listeners]) l(msg); };
  const delegate = async (requestId: string, verb: string, args: Record<string, unknown>, beside: Partial<Parameters<typeof mkDaemonDelegateVerb>[0]> = {}, gaveUp = false): Promise<{ result?: unknown; error?: string }> => {
    core.placeVerb({ origin: "channel", verb, args, requestedBy: ATOM, requestId, ...(beside.asker ? { asker: beside.asker } : {}) });
    if (gaveUp) core.retireAsk(requestId);
    const from = crossed.length;
    say(mkDaemonDelegateVerb({ requestId, verb, args, requestedBy: ATOM, ...beside }));
    for (let i = 0; i < 200; i++) {
      const r = crossed.slice(from).find((m) => (m as { type?: string; requestId?: string }).type === "daemon:verb-result" && (m as { requestId?: string }).requestId === requestId);
      if (r) return r as { result?: unknown; error?: string };
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    throw new Error(`no verb-result for ${requestId}`);
  };
  return { delegate, calls };
}

const VERBS: ReadonlyArray<readonly [string, Record<string, unknown>]> = [
  ["promote", { name: "alpha" }], ["retire", { name: "alpha", grounds: "superseded" }], ["un-retire", { name: "alpha" }], ["purge", { name: "alpha" }],
];

for (const [verb, args] of VERBS) {
  test(`RED: a terminal's session ${verb} lands through the delegate route; a seat's refuses; CONTROL: a delegate that carries none refuses`, async () => {
    const { delegate, calls } = open();
    const landed = await delegate(`cli-${verb}`, verb, args, { asker: "cli" });
    expect(landed.error, `${verb} from a terminal`).toBeUndefined();
    expect(calls.at(-1)).toMatchObject({ verb, input: { hand: "hand" } });

    expect((await delegate(`seat-${verb}`, verb, args, { asker: "seat" })).error).toMatch(/sense-needs-hand/);
    expect((await delegate(`never-${verb}`, verb, { ...args, asker: "cli" })).error).toMatch(/sense-needs-hand/);
    expect(calls).toHaveLength(1);
  });
}

/** A one-shot line rides no session, and its hand still reaches the wiki's hand gate. */
test("RED: a one-shot line's wiki-act delegate carries its hand, and no face; CONTROL: one that carries no hand reads none", async () => {
  const { delegate } = open();
  const take = { verb: "shore", args: { op: "remove", uris: ["$:/StoryList"] } };
  expect((await delegate("one-shot", "wiki-act", take, { asker: "cli" })).result).toEqual({ asker: "cli", worn: null });
  expect((await delegate("bare", "wiki-act", { ...take, asker: "cli" })).result).toEqual({ asker: null, worn: null });
});

/** Main's own table holds `promote`, so an answer from the wiki's road shows the grant chose it. */
test("RED: a verb that rides with a grant runs on the wiki's road, with the hand its door still holds, and as a seat once that door stopped waiting; CONTROL: a grant in the args opens no road", async () => {
  const { delegate, calls } = open();
  const grant = { wiki: "notes", asker: "cli" } as never;
  expect((await delegate("granted", "promote", {}, { asker: "cli", grant })).result).toEqual({ inWiki: "promote", asker: "cli", grant });
  expect((await delegate("gave-up", "promote", {}, { asker: "cli", grant }, true)).result).toEqual({ inWiki: "promote", asker: "seat", grant: { wiki: "notes", asker: "seat" } });
  expect(calls).toEqual([]);
  expect((await delegate("bare", "wiki-act", { grant })).result).toEqual({ asker: null, worn: null });
});
