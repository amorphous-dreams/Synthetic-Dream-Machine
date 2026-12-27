/**
 * face-seat-wake-fixture — the joinee island's seat standing through the PRODUCTION composition (`operatorDaemonOptions`'
 * verifierFactory) over a real Repo, a real CompositeStore, a real catalog entry and persona plane, and a fleet board founded
 * and signed the way a founding signs it. Two seams stand in for what a face-join would have minted: the face's hive at the
 * vessel (a recording one behind a real port, whose seat flips when a grant's events land) and the grant's signature check
 * (it reads the founder's standing alone). Each test file mocks the identity gate and the grant check itself, so the fixture
 * takes the composition it drives as an argument.
 */
import type { DocHandle } from "@lararium/mesh/automerge";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { deviceEdgeId } from "@lararium/mesh/dyad";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { fleetEdgeBoardDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { openRepo, type Repo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { personaBagIdFor } from "@lararium/mesh/persona-scope";
import { signEdgeKapae, writeEdgeKapae } from "@lararium/mesh/edge-kapae";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { fleetFixture } from "./fleet-fixture.js";
import { FACE_GRANT_PREFIX } from "../src/face-grant-record.js";
import { serveHives } from "../src/hive-port.js";

/** The recording hive the island reaches over its port: the face's seat flips when a grant's events land. */
export interface RecordingKeyhive {
  known: boolean;
  ingests: number;
  /** Runs inside `hear`, before the seat flips: a test lands a proof change mid-mutation here. */
  duringIngest?: () => void;
  disposers: (() => void)[];
}

export function recordingKeyhive(): RecordingKeyhive {
  return { known: false, ingests: 0, disposers: [] };
}

/** The vessel's side of the hive port over one recording hive, answering for the face `key` names. */
function recordingHivePort(kh: RecordingKeyhive, key: string): MessagePort {
  const hive = {
    id: key, card: async () => new Uint8Array(), meet: async () => key, knows: async () => kh.known,
    hear: async () => { kh.ingests++; kh.duringIngest?.(); kh.known = true; },
    onMoved: () => () => {},
  };
  const home = { hive, backend: { locks: async () => [], holds: async () => false, news: async () => {}, handed: async () => {} } };
  const { port1, port2 } = new MessageChannel();
  const stop = serveHives({ place: home, face: (asked: string) => asked === key ? home : null, begins: () => {}, onDark: () => () => {} } as never, port1 as unknown as MessagePort);
  kh.disposers.push(() => { stop(); port1.close(); });
  return port2 as unknown as MessagePort;
}

type Options = (manifest: never, extra: never) => { verifierFactory?: (ctx: never) => Promise<unknown> };

export async function standJoineeSeat(input: {
  readonly operatorDaemonOptions: Options;
  /** The shore's dyad reading: the vessel-side reader every island asks (`dyadReading`). */
  readonly extra: (stood: { repo: Repo; root: string; joinee: string; lineage: unknown }) => Promise<Record<string, unknown>> | Record<string, unknown>;
  readonly seedByte: number;
  /** The face's hive at the vessel, recording what the seat lands in it. */
  readonly kh: RecordingKeyhive;
  /** The board stands nowhere at boot: it is founded later on a peer Repo over the island's backend, with the founder clear. */
  readonly boardArrivesLater?: boolean;
}) {
  const rootSeed = new Uint8Array(32).fill(input.seedByte);
  const root = await ed25519VerifyingKeyFromSeed(rootSeed);
  const founder = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(input.seedByte + 1));
  const joinee = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(input.seedByte + 2));
  const group = `group-${input.seedByte}`;
  const backend = new MemoryBackend();
  const repo = openRepo({ backend });
  const peer = input.boardArrivesLater ? openRepo({ backend }) : null;
  const fx = await fleetFixture(rootSeed);
  const signer = [{ signer: root, sign: ed25519SignerFromSeed(rootSeed) }];
  const edgeId = deviceEdgeId(root, founder);
  let board: DocHandle<LarDoc> | null = null;
  let raise: Awaited<ReturnType<typeof signEdgeKapae>> | null = null;
  if (!peer) {
    board = await materializeSharedLarDoc(repo, fleetEdgeBoardDocUrl(root), "board:edge-kapae");
    await fx.found(board);
    // THE FOUNDER STANDS ASIDE when the joinee boots: a counted raise on its device-face dyad.
    raise = await signEdgeKapae({ edgeId, raised: true, hand: "holder", parents: [] }, signer);
    const counted = raise;
    board.change((draft) => { writeEdgeKapae(draft, counted); });
    await fx.register(board, [raise.actCid]);
  }

  // The face's persona plane holds the joinee's grant record; the catalog maps the plane's bag to it.
  const plane = await repo.create<LarDoc>(emptyLarDoc());
  const grantTitle = `${FACE_GRANT_PREFIX}${group}/${joinee}`;
  const record = { sig: `grant-${input.seedByte}`, capEvents: [], founderEdge: { deviceVerifyingKey: founder } };
  plane.change((d) => { d.tiddlers[grantTitle] = storedLarRecord(grantTitle, { text: JSON.stringify(record) }, "test"); });
  const catalog = await repo.create<LarDoc>(emptyLarDoc());
  const planeBag = personaBagIdFor(group);
  catalog.change((d) => { d.tiddlers[planeBag] = storedLarRecord(planeBag, { text: plane.url }, "test"); });

  const composite = new CompositeStore();
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const daemonStore = new AutomergeDocStore(daemonHandle as never, DAEMON_BAG_ID);
  composite.addLayer({ bagId: DAEMON_BAG_ID, store: daemonStore, writable: true });
  daemonStore.markSyncComplete();
  const working = wikiSlotUri("daemon", "working");
  composite.addLayer({ bagId: working, store: new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), working), writable: true, defaultWritable: true });
  const ctx = { composite, repo, recipe: { wikiSlug: "daemon" }, handles: new Map(), post: () => {}, catalogUrl: String(catalog.url), faceCatalogUrl: null };
  const daemonAuth = {
    placeVerifyingKey: "ab".repeat(32), registerBags: [DAEMON_BAG_ID], archiveOpens: false,
    personaGroupId: group, atom: { seed: "00".repeat(32), key: joinee },
    deviceEdge: { personaRootDid: root, deviceVerifyingKey: joinee },
    personaKel: { prefix: fx.prefix, chain: fx.chain },
  };
  const extra = await input.extra({ repo, root, joinee, lineage: fx.lineage });
  const options = input.operatorDaemonOptions({ daemonAuth } as never, { ...extra, hivePort: recordingHivePort(input.kh, joinee) } as never);
  return {
    repo, ctx, root, founder, joinee, group,
    /** The founding reaches the island: the peer founds the board (no raise: the founder stands clear) into the backend both read. */
    arrive: async () => {
      const founded = await materializeSharedLarDoc(peer!, fleetEdgeBoardDocUrl(root), "board:edge-kapae");
      await fx.found(founded);
    },
    shutdown: async () => { await Promise.all([repo.shutdown(), peer?.shutdown()]); },
    boot: () => options.verifierFactory!(ctx as never),
    /** The founder's dyad lifts: a holder act on the same edge, parented on the raise (the lift owes its roll). */
    lift: async () => {
      const down = await signEdgeKapae({ edgeId, raised: false, hand: "holder", parents: [raise!.actCid] }, signer);
      board!.change((draft) => { writeEdgeKapae(draft, down); });
    },
    /** A daemon-layer change: the wake the composition already carried before the fleet watch. */
    daemonTouch: () => { daemonHandle.change((d) => { d.tiddlers["$:/test/touch"] = storedLarRecord("$:/test/touch", { text: String(Math.random()) }, "test"); }); },
    /** A board move that leaves the founder's standing as it was. */
    noise: () => { board!.change((d) => { (d.tiddlers as Record<string, unknown>)["a-foreign-entry"] = { tiddler: { text: "noise" }, meta: {} }; }); },
  };
}

/** Waits on a condition the composition reaches by its own causal wakes; the bound names a hang, never decides an outcome. */
export async function until(cond: () => boolean, rounds = 200): Promise<boolean> {
  for (let i = 0; i < rounds && !cond(); i++) await new Promise((r) => setTimeout(r, 10));
  return cond();
}

/** Lets every queued wake run out: N macrotask turns with nothing left to change. */
export async function quiesce(turns = 30): Promise<void> {
  for (let i = 0; i < turns; i++) await new Promise((r) => setTimeout(r, 5));
}
