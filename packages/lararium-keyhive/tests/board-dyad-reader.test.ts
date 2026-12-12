/** The gate reads its own signed fleet board and fails closed when that board cannot be read. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { deviceEdgeId } from "@lararium/mesh/dyad";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { fleetEdgeBoardDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { makeIslandRepo } from "@lararium/mesh/island-repo-door";
import { signEdgeKapae, writeEdgeKapae } from "@lararium/mesh/edge-kapae";
import { edgeKapaeKey } from "../../lararium-mesh/src/edge-kapae.js";
import { markRaiseRolled } from "../../lararium-mesh/src/edge-ledger.js";
import { signSeatRoll } from "../../lararium-mesh/src/seat-duties.js";
import { fleetFixture } from "./fleet-fixture.js";

async function reader() {
  const path = "../src/index.js";
  const module = await import(path).catch(() => null) as { boardDyadReader?: (repo: unknown) => (root: string, device: string) => Promise<string> } | null;
  expect(module?.boardDyadReader, "boardDyadReader stands at the keyhive door").toBeTypeOf("function");
  return module!.boardDyadReader!;
}

describe("the island's fleet board dyad reader", () => {
  test("a counted raise survives its omission from the same board replica", async () => {
    const rootSeed = new Uint8Array(32).fill(61);
    const root = await ed25519VerifyingKeyFromSeed(rootSeed);
    const device = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(62));
    const other = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(63));
    const repo = makeIslandRepo({ syncPort: new MessageChannel().port1 });
    try {
      const board = await materializeSharedLarDoc(repo, fleetEdgeBoardDocUrl(root), "board:edge-kapae");
      const fx = await fleetFixture(rootSeed);
      await fx.found(board);
      const act = await signEdgeKapae({ edgeId: deviceEdgeId(root, device), raised: true, hand: "holder", parents: [] },
        [{ signer: root, sign: ed25519SignerFromSeed(rootSeed) }]);
      const entry = edgeKapaeKey(act);
      board.change((draft) => writeEdgeKapae(draft, act));
      await fx.register(board, [act.actCid]);
      const ledger = repo.create(emptyLarDoc());
      const absentLedger = repo.create(emptyLarDoc());
      const makeRead = (await reader()) as unknown as (source: unknown, ownedLedger: unknown, rest?: unknown, own?: string, rolls?: unknown, scope?: string, lineage?: unknown) => (root: string, device: string) => Promise<string>;
      const read = makeRead(repo, ledger, undefined, undefined, undefined, undefined, fx.lineage);
      expect(await read(root, device), "the first read counts the signed raise into the island ledger").toBe("aside");
      expect(await read(root, other), "control: an untouched edge starts clear").toBe("clear");
      board.change((draft) => { delete draft.tiddlers[entry]; });
      expect(board.doc()?.tiddlers[entry], "the second replica omits the raise").toBeUndefined();
      expect(await makeRead(repo, absentLedger, undefined, other, undefined, undefined, fx.lineage)(root, device), "ABSENT EDGE: the frontier counts the raise the board omitted, so a reader with no local copy reads it unknown, never clear").toBe("unknown");
      expect(await read(root, other), "control: the untouched edge remains clear").toBe("clear");
      expect(await read(root, device), "the island ledger restores an omitted counted raise").toBe("aside");
      expect(board.doc()?.tiddlers[entry], "the reader writes its kept signed raise back to the board").toBeDefined();
    } finally { await repo.shutdown(); }
  });
  test("a fresh empty fleet board leaves both the own and a healthy peer edge clear", async () => {
    const rootSeed = new Uint8Array(32).fill(71);
    const root = await ed25519VerifyingKeyFromSeed(rootSeed);
    const own = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(72));
    const peer = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(73));
    const other = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(74));
    const repo = makeIslandRepo({ syncPort: new MessageChannel().port1 });
    try {
      const board = await materializeSharedLarDoc(repo, fleetEdgeBoardDocUrl(root), "board:edge-kapae");
      const ledger = repo.create(emptyLarDoc());
      const makeRead = await reader() as unknown as (r: unknown, l: unknown, rest: unknown, own: string, rolls: unknown, scope: unknown, lineage: unknown) => (r: string, d: string) => Promise<string>;
      const fx = await fleetFixture(rootSeed);
      const read = makeRead(repo, ledger, undefined, own, undefined, undefined, fx.lineage);
      expect(await read(root, own), "RED: with no signed frontier on the board even the device's own edge reads unknown").toBe("unknown");
      expect(await read(root, peer), "RED: an empty board with no frontier reads the peer unknown, never clear").toBe("unknown");
      await fx.found(board);
      expect(await read(root, own), "CONTROL: the founded fleet's signed genesis reads the own device clear").toBe("clear");
      expect(await read(root, peer), "CONTROL: and the healthy peer clear").toBe("clear");
      const signer = [{ signer: root, sign: ed25519SignerFromSeed(rootSeed) }];
      const otherRaise = await signEdgeKapae({ edgeId: deviceEdgeId(root, other), raised: true, hand: "holder", parents: [] }, signer);
      board.change((draft) => writeEdgeKapae(draft, otherRaise));
      await fx.register(board, [otherRaise.actCid]);
      expect(await read(root, peer), "CONTROL: an unrelated counted edge does not shadow this peer").toBe("clear");
      const raise = await signEdgeKapae({ edgeId: deviceEdgeId(root, peer), raised: true, hand: "holder", parents: [] }, signer);
      board.change((draft) => writeEdgeKapae(draft, raise));
      expect(await read(root, peer), "RED: a raise the root's frontier does not yet count shadows at once, for every reader that sees it").toBe("aside");
      await fx.register(board, [otherRaise.actCid, raise.actCid]);
      expect(await read(root, peer), "a registered verified raise shadows the peer").toBe("aside");
      expect(await read(root, other), "CONTROL: the other counted raise remains shadowed").toBe("aside");
    } finally { await repo.shutdown(); }
  });

  test("a lifted raise remains owing until the seat roll named by this vessel lands", async () => {
    const rootSeed = new Uint8Array(32).fill(81);
    const root = await ed25519VerifyingKeyFromSeed(rootSeed);
    const ownSeed = new Uint8Array(32).fill(82);
    const own = await ed25519VerifyingKeyFromSeed(ownSeed);
    const peer = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(83));
    const scope = "ab".repeat(32);
    const repo = makeIslandRepo({ syncPort: new MessageChannel().port1 });
    try {
      const board = await materializeSharedLarDoc(repo, fleetEdgeBoardDocUrl(root), "board:edge-kapae");
      const fx = await fleetFixture(rootSeed);
      await fx.found(board);
      const ledger = repo.create(emptyLarDoc());
      const seatLedger = emptyLarDoc();
      const signer = [{ signer: root, sign: ed25519SignerFromSeed(rootSeed) }];
      const up = await signEdgeKapae({ edgeId: deviceEdgeId(root, peer), raised: true, hand: "holder", parents: [] }, signer);
      const down = await signEdgeKapae({ edgeId: deviceEdgeId(root, peer), raised: false, hand: "holder", parents: [up.actCid] }, signer);
      board.change((draft) => { writeEdgeKapae(draft, up); writeEdgeKapae(draft, down); });
      await fx.register(board, [up.actCid]);
      // The reader needs the local seat-roll ledger and its scope in addition to the fleet ledger.
      const makeRead = await reader() as unknown as (r: unknown, l: unknown, rest: unknown, own: string, rolls: unknown, scope: string, lineage: unknown) => (r: string, d: string) => Promise<string>;
      const read = makeRead(repo, ledger, undefined, own, seatLedger, scope, fx.lineage);
      expect(await makeRead(repo, ledger, undefined, own, undefined, scope, fx.lineage)(root, peer),
        "a named vessel scope with no available seat ledger treats its rolled set as empty").toBe("owing");
      expect(await read(root, peer), "the lift does not return a seat whose raise still lacks a roll").toBe("owing");
      // A mark under another key answers nothing (road `T33`); the vessel's own receipt-signed roll returns the peer.
      markRaiseRolled(seatLedger, scope, up.actCid, await signSeatRoll({ kind: "seat-roll", scope, edgeId: deviceEdgeId(root, peer), raiseCids: [up.actCid], how: "gone" }, ed25519SignerFromSeed(new Uint8Array(32).fill(84))), own);
      expect(await read(root, peer), "a mark another key signed lifts nothing").toBe("owing");
      markRaiseRolled(seatLedger, scope, up.actCid, await signSeatRoll({ kind: "seat-roll", scope, edgeId: deviceEdgeId(root, peer), raiseCids: [up.actCid], how: "gone" }, ed25519SignerFromSeed(ownSeed)), own);
      expect(await read(root, peer), "CONTROL: a rolled lift returns the peer").toBe("returned");
    } finally { await repo.shutdown(); }
  });
  test("a root signed aside reads aside; another device with no event reads clear", async () => {
    const rootSeed = new Uint8Array(32).fill(31);
    const root = await ed25519VerifyingKeyFromSeed(rootSeed);
    const device = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(32));
    const other = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(33));
    const repo = makeIslandRepo({ syncPort: new MessageChannel().port1 });
    try {
      const board = await materializeSharedLarDoc(repo, fleetEdgeBoardDocUrl(root), "board:edge-kapae");
      const fx = await fleetFixture(rootSeed);
      await fx.found(board);
      const act = await signEdgeKapae({ edgeId: deviceEdgeId(root, device), raised: true, hand: "holder", parents: [] },
        [{ signer: root, sign: ed25519SignerFromSeed(rootSeed) }]);
      board.change((draft) => writeEdgeKapae(draft, act));
      await fx.register(board, [act.actCid]);
      const read = (await reader() as unknown as (r: unknown, l?: unknown, rest?: unknown, own?: string, rolls?: unknown, scope?: string, lineage?: unknown) => (r: string, d: string) => Promise<string>)(repo, undefined, undefined, undefined, undefined, undefined, fx.lineage);
      expect(await read(root, device), "the root's signed raise shadows this device").toBe("aside");
      expect(await read(root, other), "control: an untouched edge reads clear").toBe("clear");
    } finally { await repo.shutdown(); }
  });

  test("an unavailable board reads aside and the island imports no tab dyad asker", async () => {
    const root = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(41));
    const device = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(42));
    const unavailable = { find: async () => { throw new Error("board unavailable"); } };
    expect(await (await reader())(unavailable)(root, device), "an unreadable board fails closed").toBe("aside");
    const island = readFileSync(join(import.meta.dirname, "..", "..", "lararium-browser", "src", "daemon-island-start.ts"), "utf8");
    expect(island, "the island no longer delegates dyad reading to a tab").not.toMatch(/import\s*\{[^}]*browserDyadAsker/);
  });
});

describe("the intent door's standings fold the island's own replicas under a witness over them", () => {
  test("RED: a raise merged after the acquisition reads unknown in the next turn, a fresh acquisition reads it aside, and the board's change wakes the watch; CONTROL: an untouched edge stands, and a dropped watch hears nothing", async () => {
    const path = "../src/index.js";
    const module = await import(path).catch(() => null) as { intentDoorStandings?: unknown } | null;
    expect(module?.intentDoorStandings, "intentDoorStandings stands at the keyhive door").toBeTypeOf("function");
    type Doors = { standing: (atom: string) => string; acquisition: { acquire(atoms: ReadonlySet<string>): Promise<void>; holds(): boolean; watch?(wake: () => void): () => void } };
    const make = module!.intentDoorStandings as (input: Record<string, unknown>) => Doors;
    const rootSeed = new Uint8Array(32).fill(91);
    const root = await ed25519VerifyingKeyFromSeed(rootSeed);
    const device = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(92));
    const other = await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(93));
    const repo = makeIslandRepo({ syncPort: new MessageChannel().port1 });
    try {
      const board = await materializeSharedLarDoc(repo, fleetEdgeBoardDocUrl(root), "board:edge-kapae");
      const fx = await fleetFixture(rootSeed);
      await fx.found(board);
      const ledger = repo.create(emptyLarDoc());
      const doors = make({ repo, fleetRoot: root, ownKey: device, board, ledger, lineage: () => fx.lineage });
      const atoms = new Set([device, other]);
      await doors.acquisition.acquire(atoms);
      expect(doors.standing(device), "CONTROL: the founded fleet reads the device standing").toBe("stands");
      let woken = 0;
      const unwatch = doors.acquisition.watch!(() => { woken++; });
      const raise = await signEdgeKapae({ edgeId: deviceEdgeId(root, device), raised: true, hand: "holder", parents: [] }, [{ signer: root, sign: ed25519SignerFromSeed(rootSeed) }]);
      board.change((draft) => writeEdgeKapae(draft, raise));
      expect(doors.acquisition.holds(), "the raise moved the witness").toBe(false);
      expect(doors.standing(device), "a raise merged after the acquisition voids its answer in the next turn").toBe("unknown");
      expect(woken, "the board's change wakes the watch").toBeGreaterThan(0);
      // The root counts the raise into its next frontier, as the edge command does (an uncounted raise holds every clean edge unknown).
      await fx.register(board, [raise.actCid]);
      expect(doors.acquisition.holds(), "the registration moved the witness again").toBe(false);
      await doors.acquisition.acquire(atoms);
      expect(doors.standing(device), "a fresh acquisition reads the raise").toBe("aside");
      expect(doors.standing(other), "CONTROL: an untouched edge still stands").toBe("stands");
      unwatch();
      const seen = woken;
      const otherRaise = await signEdgeKapae({ edgeId: deviceEdgeId(root, other), raised: true, hand: "holder", parents: [] }, [{ signer: root, sign: ed25519SignerFromSeed(rootSeed) }]);
      board.change((draft) => writeEdgeKapae(draft, otherRaise));
      expect(woken, "CONTROL: a dropped watch hears nothing").toBe(seen);
    } finally { await repo.shutdown(); }
  });
});
