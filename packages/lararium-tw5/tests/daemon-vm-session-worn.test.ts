/**
 * Main books the face each session ask wears. The UDS seat places a session's verb with its verified presenter and the
 * face's ordinal; when the island delegates that verb back, main hands the handler that booking (`VerbContext.worn`),
 * read from what main itself placed and never from the island's delegate. A delegate main never placed for a session
 * carries no worn face, whatever presenter it names.
 */
import { createRequire } from "node:module";
import { afterEach, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { mkDaemonDelegateVerb, type IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { type Repo as RepoType } from "@lararium/mesh/automerge";
import { openDaemonVmCore, type DaemonVmHost } from "../src/daemon-vm-core.js";
import { VerbTable } from "../src/verb-dispatcher.js";
import { repoReach } from "@lararium/mesh/repo-wear";

const Repo = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge-repo").Repo as new (options: { sharePolicy?: () => Promise<boolean> }) => RepoType;

const cleanups: Array<() => void | Promise<void>> = [];
afterEach(async () => { for (const c of cleanups.splice(0)) await c(); });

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
  const registry = new VerbTable();
  registry.register("probe-worn", async (_args, context) => ({ worn: (context as { worn?: unknown }).worn ?? null }));
  registry.register("probe-context", async (_args, context) => ({ worn: { presenter: context.presenter, local: context.local === true } }));
  core.mountMainVerbs(registry);
  const say = (msg: unknown): void => { for (const l of [...listeners]) l(msg); };
  const delegate = async (requestId: string, requestedBy: string, verb = "probe-worn", args: Record<string, unknown> = {}, parent?: { verb: string; args: Record<string, unknown> }): Promise<unknown> => {
    const from = crossed.length;
    say(mkDaemonDelegateVerb({ requestId, verb, args, requestedBy, ...(parent ? { parent } : {}) }));
    for (let i = 0; i < 50; i++) {
      const r = crossed.slice(from).find((m) => (m as { type?: string; requestId?: string }).type === "daemon:verb-result" && (m as { requestId?: string }).requestId === requestId);
      if (r) { const m = r as { result?: { worn?: unknown }; error?: string }; return m.result ? m.result.worn : m.error; }
      await Promise.resolve();
    }
    throw new Error(`no verb-result for ${requestId}`);
  };
  return { core, delegate, repo, say };
}

const ATOM_1 = `0x${"b1".repeat(32)}`;
const ATOM_0 = `0x${"a0".repeat(32)}`;

test("RED: a session's delegated verb reaches main's handler wearing the face main booked; CONTROL: an unbooked delegate wears none", async () => {
  const { core, delegate } = open();
  core.placeVerb({ origin: "channel", verb: "probe-worn", args: {}, requestedBy: ATOM_1, face: "subject-1", requestId: "s-1", ordinal: 1 } as never);
  expect(await delegate("s-1", ATOM_1)).toEqual({ ordinal: 1, presenter: ATOM_1 });
  // The island's delegate names a presenter; main reads its own booking, never that name.
  core.placeVerb({ origin: "channel", verb: "probe-worn", args: {}, requestedBy: ATOM_1, face: "subject-1", requestId: "s-2", ordinal: 1 } as never);
  expect(await delegate("s-2", ATOM_0)).toEqual({ ordinal: 1, presenter: ATOM_1 });
  // CONTROL: a delegate main never placed, and a channel ask that rode no session, wear no face.
  expect(await delegate("never-placed", ATOM_1)).toBeNull();
  core.placeVerb({ origin: "channel", verb: "probe-worn", args: {}, requestedBy: ATOM_1, requestId: "m-1" });
  expect(await delegate("m-1", ATOM_1)).toBeNull();
  // A page's call names the face the vessel booted worn by its ordinal alone, and speaks as it.
  core.placeVerb({ origin: "channel", verb: "probe-worn", args: {}, requestedBy: ATOM_1, requestId: "g-1", ordinal: 1 });
  expect(await delegate("g-1", ATOM_1)).toEqual({ ordinal: 1, presenter: ATOM_1 });
  core.placeVerb({ origin: "surface", verb: "probe-worn", args: {}, requestedBy: ATOM_1, face: "subject-1", requestId: "p-1", ordinal: 1 } as never);
  expect(await delegate("p-1", ATOM_1)).toBeNull();
});

test("a card's daemon verb wears only the face booked for its exact outer call", async () => {
  const { core, delegate } = open();
  const args = { verb: "lar:///engine.wiki.holds", params: { slug: "works" }, surface: "mcp" };
  core.placeVerb({ origin: "channel", verb: "call", args, requestedBy: ATOM_1, requestId: "card-1", ordinal: 1 });
  expect(await delegate("card-1", ATOM_0, "probe-worn", { slug: "works" }, { verb: "call", args: { ...args, surface: "cli" } })).toBeNull();
  expect(await delegate("card-1", ATOM_0, "probe-worn", { slug: "works" }, { verb: "call", args })).toEqual({ ordinal: 1, presenter: ATOM_1 });
  expect(await delegate("card-1", ATOM_0, "probe-worn", { slug: "works" }, { verb: "call", args })).toBeNull();
});

test("RED: a booked session's delegate presents as the booked presenter and reads local; CONTROL: an unbooked delegate keeps its claim and reads non-local", async () => {
  const { core, delegateContext } = openWithContext();
  core.placeVerb({ origin: "channel", verb: "probe-context", args: {}, requestedBy: ATOM_1, face: "subject-1", requestId: "c-1", ordinal: 1 } as never);
  expect(await delegateContext("c-1", ATOM_0)).toEqual({ presenter: ATOM_1, local: true });
  expect(await delegateContext("c-unbooked", ATOM_0)).toEqual({ presenter: ATOM_0, local: false });
});

function openWithContext() {
  const { core, delegate } = open();
  return { core, delegateContext: (requestId: string, requestedBy: string) => delegate(requestId, requestedBy, "probe-context") };
}

test("RED: a booking serves one delegate of the verb it booked: a second delegate under its id, or another verb, wears none", async () => {
  const { core, delegate } = open();
  core.placeVerb({ origin: "channel", verb: "probe-worn", args: {}, requestedBy: ATOM_1, face: "subject-1", requestId: "o-1", ordinal: 1 } as never);
  expect(await delegate("o-1", ATOM_1)).toEqual({ ordinal: 1, presenter: ATOM_1 });
  expect(await delegate("o-1", ATOM_1)).toBeNull();
  core.placeVerb({ origin: "channel", verb: "another-verb", args: {}, requestedBy: ATOM_1, face: "subject-1", requestId: "o-2", ordinal: 1 } as never);
  expect(await delegate("o-2", ATOM_1)).toBeNull();
});

test("RED (Sol's delta read): a booking lends its face only to the very args it booked, and none once its ask concluded; CONTROL: the booked args wear it", async () => {
  const { core, delegate } = open();
  core.placeVerb({ origin: "channel", verb: "probe-worn", args: { x: 1 }, requestedBy: ATOM_1, face: "subject-1", requestId: "a-1", ordinal: 1 } as never);
  expect(await delegate("a-1", ATOM_1, "probe-worn", { x: 2 })).toBeNull();
  core.placeVerb({ origin: "channel", verb: "probe-worn", args: { x: 1 }, requestedBy: ATOM_1, face: "subject-1", requestId: "a-2", ordinal: 1 } as never);
  expect(await delegate("a-2", ATOM_1, "probe-worn", { x: 1 })).toEqual({ ordinal: 1, presenter: ATOM_1 });
  core.placeVerb({ origin: "channel", verb: "probe-worn", args: {}, requestedBy: ATOM_1, face: "subject-1", requestId: "a-3", ordinal: 1 } as never);
  (core as unknown as { retireAsk(id: string): void }).retireAsk("a-3");
  expect(await delegate("a-3", ATOM_1)).toBeNull();
});

test("RED (K20 booking LOW): a delegate whose act differs from the booking leaves the booking standing for the session's own delegate; CONTROL: the matching delegate consumes it", async () => {
  const { core, delegate } = open();
  core.placeVerb({ origin: "channel", verb: "probe-worn", args: { x: 1 }, requestedBy: ATOM_1, face: "subject-1", requestId: "m-2", ordinal: 1 } as never);
  // Another verb, then other args, under the booked id: each wears no face and consumes nothing.
  expect(await delegate("m-2", ATOM_1, "probe-context", { x: 1 })).toEqual({ presenter: ATOM_1, local: false });
  expect(await delegate("m-2", ATOM_1, "probe-worn", { x: 2 })).toBeNull();
  // The session's own delegate still wears the face it booked.
  expect(await delegate("m-2", ATOM_1, "probe-worn", { x: 1 })).toEqual({ ordinal: 1, presenter: ATOM_1 });
  // CONTROL: that matching delegate consumed the booking; a second one wears none.
  expect(await delegate("m-2", ATOM_1, "probe-worn", { x: 1 })).toBeNull();
});

test("RED: main seats the reach its daemon island names, a face that leaves turns its own mark there, and a daemon that goes leaves none", () => {
  const { core, repo, say } = open();
  expect(repoReach(repo, ATOM_0)).toBeNull();
  say({ type: "daemon:reach-stands", mark: "life-1" });
  const [mounted, sibling] = [repoReach(repo, ATOM_0), repoReach(repo, ATOM_1)];
  say({ type: "daemon:reach-stands", mark: "life-1", left: ATOM_1 });
  expect(repoReach(repo, ATOM_0)).toBe(mounted);
  expect(repoReach(repo, ATOM_1)).not.toBe(sibling);
  say({ type: "daemon:reach-stands", mark: "life-2" });
  expect(repoReach(repo, ATOM_0)).not.toBe(mounted);
  core.dispose();
  expect(repoReach(repo, ATOM_0)).toBeNull();
});
