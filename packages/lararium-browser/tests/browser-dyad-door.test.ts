/**
 * browser-dyad-door — the vessel reads each device's standing off the fleet board it folds.
 *
 *   D1 the vessel folds the board into the edge ledger its own Repo keeps: a raised edge reads aside, an edge never raised reads
 *      clear under the signed frontier. CONTROL: a fleet the vessel reads no board for reads aside, never clear.
 *
 * Runs in the chromium project (IndexedDB stands there alone).
 */
import { afterEach, describe, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { edgeLedgerDocUrl, fleetEdgeBoardDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { deviceEdgeId, fleetEdgeAuthority } from "@lararium/mesh/dyad";
import { readLedgeredEdgeBoard, raisesSeenThrough } from "@lararium/mesh/edge-ledger";
import { signEdgeKapae, writeEdgeKapae } from "@lararium/mesh/edge-kapae";
import { readFleetFrontier, fleetRaiseCids } from "@lararium/mesh/fleet-frontier";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { fleetFixture } from "../../lararium-keyhive/tests/fleet-fixture.js";
import { browserDyadDoor, type BrowserFleetShadows } from "../src/browser-dyad-door.js";

const bare = (key: string): string => key.trim().toLowerCase().replace(/^0x/, "");

describe("the browser vessel reads each dyad", () => {
  let repo: Repo | null = null;
  afterEach(async () => { await repo?.shutdown(); repo = null; });

  test("D1: a raised edge reads aside, one never raised reads clear, and an unread fleet reads aside", async () => {
    const rootSeed = new Uint8Array(32).fill(201);
    const root = await ed25519VerifyingKeyFromSeed(rootSeed);
    const own = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(202));
    const setAside = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(203));
    const otherRoot = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(204));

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
    const read = browserDyadDoor(() => [{ root: () => root, shadows: () => shadows, read: () => fleetRead }]);
    expect(await read(root, setAside), "a raised edge reads aside").toBe("aside");
    expect(await read(root, own), "an edge never raised reads clear under the signed frontier").toBe("clear");
    expect(await read(otherRoot, own), "CONTROL: a fleet the vessel reads no board for reads aside").toBe("aside");
  });
});
