/**
 * browser-island-dyad-ask — the browser daemon island keeps no edge ledger and asks its vessel for each device's standing,
 * as the node island does (custody follows the keys: the vessel keeps the documents; the island keeps keys and what they seal).
 *
 *   A1 the island's behavior takes the vessel's reader (`dyadReading`) and no ledger of its own; its rest grant opens the
 *      holder's shelves alone, and no `<prefix>:island-edge-ledger:<atom>` database stands after the island stands.
 *   A2 a dyad read answers through the vessel's record: the vessel folds the fleet board into the edge ledger its own Repo
 *      keeps, and its floor's `dyad` member (`browserDyadDoor`) answers the island's `dyad:ask`. A raised edge reads aside,
 *      an edge never raised reads clear under the signed frontier. CONTROL: a fleet the vessel reads no board for reads aside.
 *
 * Runs in the chromium project (IndexedDB stands there alone).
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { Repo } from "@automerge/automerge-repo";

const captured = vi.hoisted(() => ({
  factory: null as null | ((manifest: unknown) => unknown),
  options: null as null | Record<string, unknown>,
}));
vi.mock("../src/browser-sovereign-island-model.js", () => ({
  runBrowserSovereignWorker: (factory: (manifest: unknown) => unknown) => { captured.factory = factory; },
}));
vi.mock("@lararium/keyhive/operator-daemon-behavior", () => ({
  islandSessionDoor: () => ({}),
  makeOperatorDaemonBehavior: (_manifest: unknown, options: Record<string, unknown>) => { captured.options = options; return {}; },
}));

import { answerIslandAsks } from "@lararium/mesh/capability-record";
import { composeVessel } from "@lararium/mesh/cap-compose";
import { islandFloorStack, larVesselOf } from "@lararium/mesh/lar-vessel";
import { edgeLedgerDocUrl, fleetEdgeBoardDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { deviceEdgeId, fleetEdgeAuthority } from "@lararium/mesh/dyad";
import { readLedgeredEdgeBoard, raisesSeenThrough } from "@lararium/mesh/edge-ledger";
import { signEdgeKapae, writeEdgeKapae } from "@lararium/mesh/edge-kapae";
import { readFleetFrontier, fleetRaiseCids } from "@lararium/mesh/fleet-frontier";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { fleetFixture } from "../../lararium-keyhive/tests/fleet-fixture.js";
import { browserDyadDoor, type BrowserFleetShadows } from "../src/browser-dyad-door.js";
import { startIsland } from "../src/daemon-island-start.js";

/** A vessel-to-island wire in one thread: what the island posts reaches the vessel's listeners, and back. */
function wire() {
  const toVessel = new Set<(m: unknown) => void>();
  const toIsland = new Set<(m: unknown) => void>();
  return {
    vesselSide: {
      post: (m: unknown) => { queueMicrotask(() => { for (const l of toIsland) l(structuredClone(m)); }); },
      listen: (cb: (m: unknown) => void) => { toVessel.add(cb); return () => toVessel.delete(cb); },
    },
    islandSide: {
      post: (m: unknown) => { queueMicrotask(() => { for (const l of toVessel) l(structuredClone(m)); }); },
      listen: (cb: (m: unknown) => void) => { toIsland.add(cb); },
      ready: () => {},
    },
  };
}

const databaseNames = async (): Promise<string[]> => (await indexedDB.databases()).map((db) => db.name ?? "");
const bare = (key: string): string => key.trim().toLowerCase().replace(/^0x/, "");

describe("the browser daemon island asks its vessel for each dyad", () => {
  let repo: Repo | null = null;
  afterEach(async () => { await repo?.shutdown(); repo = null; captured.factory = null; captured.options = null; });

  test("A1 + A2: the island keeps no ledger, opens no ledger database, and a dyad read answers through the vessel", async () => {
    const rootSeed = new Uint8Array(32).fill(201);
    const root = await ed25519VerifyingKeyFromSeed(rootSeed);
    const own = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(202));
    const setAside = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(203));
    const otherRoot = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(204));
    const prefix = `lares-dyad-ask-${crypto.randomUUID()}`;

    // THE VESSEL: it founds the fleet board, raises one edge, and folds the board into the edge ledger its own Repo keeps.
    repo = new Repo({});
    const fx = await fleetFixture(rootSeed);
    const board = await materializeSharedLarDoc(repo, fleetEdgeBoardDocUrl(root), "board:edge-kapae");
    await fx.found(board);
    const raise = await signEdgeKapae({ edgeId: deviceEdgeId(root, setAside), raised: true, hand: "holder", parents: [] },
      [{ signer: root, sign: ed25519SignerFromSeed(rootSeed) }]);
    board.change((draft) => { writeEdgeKapae(draft, raise); });
    await fx.register(board, [raise.actCid]);
    const scope = bare(root);
    let shadows: BrowserFleetShadows | null = null;
    const readFleet = async (): Promise<void> => {
      const read = await readLedgeredEdgeBoard({
        repo: repo!, scope, kind: "fleet", boardUrl: fleetEdgeBoardDocUrl(root), label: "board:edge-kapae",
        vesselKey: own, authorityFor: fleetEdgeAuthority(root),
      });
      expect(read.ledger.url, "the edge ledger rests in the vessel's Repo").toBe(edgeLedgerDocUrl(own));
      const frontier = readFleetFrontier({ fleetRoot: scope, board: read.handle.doc(), lineage: fx.lineage, seenRaises: fleetRaiseCids(read.counted.acts), pinned: null });
      shadows = { root, readings: read.readings, rolled: raisesSeenThrough(read.ledger.doc(), scope, own), frontier };
    };
    const fleetRead = readFleet();
    const floor = larVesselOf(await composeVessel(islandFloorStack({
      dyad: browserDyadDoor(() => [{ root: () => root, shadows: () => shadows, read: () => fleetRead }]),
    })));
    const w = wire();
    answerIslandAsks(w.vesselSide, floor.record);

    // THE ISLAND: it stands over the wire, and its manifest grants the rest prefix and names the worn atom.
    const before = await databaseNames();
    startIsland(w.islandSide as never);
    expect(captured.factory, "the island hands its behavior factory to the kernel").toBeTypeOf("function");
    captured.factory!({ daemonAuth: { atom: { key: own } }, rest: { type: "idb", prefix } });
    const options = captured.options!;

    // A1: the vessel's reader, no ledger of the island's own; the holder's shelves stand beneath the grant.
    expect(options["dyadReading"]).toBeTypeOf("function");
    for (const gone of ["readDyadFromBoard", "dyadLedger", "restDyadLedger"]) expect(options, gone).not.toHaveProperty(gone);
    expect(options["sealedStore"], "CONTROL: the rest grant still stands the holder's shelves").toBeDefined();

    // A2: each read crosses the port and the vessel answers off its fold.
    const read = options["dyadReading"] as (fleetRoot: string, deviceKey: string) => Promise<string>;
    expect(await read(root, setAside), "a raised edge reads aside, answered by the vessel").toBe("aside");
    expect(await read(root, own), "an edge never raised reads clear under the signed frontier").toBe("clear");
    expect(await read(otherRoot, own), "CONTROL: a fleet the vessel reads no board for reads aside").toBe("aside");

    const after = await databaseNames();
    expect(after.filter((name) => name.includes("island-edge-ledger")), "the island opened no edge-ledger database").toEqual([]);
    expect(after.filter((name) => !before.includes(name) && name.startsWith(`${prefix}:`) && !name.startsWith(`${prefix}:sealed-store:`)),
      "the rest grant opens the holder's shelves alone").toEqual([]);
  }, 30_000);

  test("CONTROL: with no vessel answer standing (no `dyad` member), the island's read stands aside, never clear", async () => {
    const w = wire();
    answerIslandAsks(w.vesselSide, larVesselOf(await composeVessel(islandFloorStack({}))).record);
    startIsland(w.islandSide as never);
    captured.factory!({ daemonAuth: { atom: { key: "ab".repeat(32) } }, rest: { type: "idb", prefix: `lares-dyad-ask-${crypto.randomUUID()}` } });
    const read = captured.options!["dyadReading"] as (fleetRoot: string, deviceKey: string) => Promise<string>;
    expect(await read("cd".repeat(32), "ab".repeat(32))).toBe("aside");
  });
});
