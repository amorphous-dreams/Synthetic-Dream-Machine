/**
 * One real vessel that holds two lit faces, Ana (h0) and Ben (h1), each asking by the terminal's own road.
 */
import { expect, vi } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, larSealHome, seatWardGatherer, seatFaceCard, seatFaceRoute,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import { retireFaceLabels } from "../../dist/src/face-labels.js";
import { unlockedFaceOrdinals } from "../../dist/src/custody-seat.js";
import { setMountedFace } from "../../dist/src/node-vessel-identity.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { holdLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import { houseCardByName } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseCardByName);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

const ROOT = mkdtempSync(join(tmpdir(), "a-guest-leaves-"));
const STORAGE = join(ROOT, "hearth", "vessel"), GENESIS = join(ROOT, "genesis");

export interface TwoFaces {
  readonly vessel: NodeVesselResult;
  readonly root: string;
  /** One call through the tiddler door's one verb; answers the line as it crossed. */
  /** One call over the door, as the face of that ordinal where it names one. */
  call(params: Record<string, unknown>, verb?: string, face?: number): Promise<string>;
  /** One verb placed by its own name, as the terminal places it. */
  place(verb: string, args: Record<string, unknown>): Promise<string>;
  wear(face: number): Promise<void>;
  /** The seat follows the worn face, as an act only the seat carries brings it. */
  seat(): Promise<void>;
  /** The face's custody key drops, or every key opens again, as the lock door and the unlock door do it. */
  dropKey(face?: number): Promise<void>;
  openKeys(): Promise<void>;
  /** The same house stood again over the same store, by the same process; `vessel` names the new one. */
  standAgain(): Promise<void>;
  /** The house goes down and stands again with its keys still open; `between` runs while it rests. */
  restand(between?: () => void): Promise<void>;
  close(): Promise<void>;
  /** The hearth clears as a re-founding clears it (the faces, realms and share file stay), and the same two people found again. `wornOnce`:
   *  the second face takes the seat as the house stands, as a founding by the runbook seats each one; false leaves it unworn. */
  refound(order?: readonly string[], opts?: { readonly wornOnce?: boolean }): Promise<void>;
}

export async function standTwoFaces(): Promise<TwoFaces> {
  let vessel: NodeVesselResult, requestedBy: string, front: ReturnType<typeof serveUdsFront>;
  let release = (): void => {}, custody: ReturnType<typeof makeCustodyHolder>;
  let asks = 0;
  const call = (params: Record<string, unknown>, verb = "get", face?: number): Promise<string> => new Promise((resolve, reject) => {
    const sock = createConnection(vessel.storeClaim.socketPath);
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify({ verb: "call", args: { verb, params, surface: "cli", ...(face === undefined ? {} : { face }) }, requestedBy, requestId: `point-${++asks}` }) + "\n"));
    sock.on("data", (chunk: string) => { buf += chunk; const nl = buf.indexOf("\n"); if (nl !== -1) { sock.end(); resolve(buf.slice(0, nl)); } });
    sock.on("error", reject);
  });
  /** One verb placed by its own name, as the terminal places it. */
  const place = (verb: string, args: Record<string, unknown>): Promise<string> => new Promise((resolve, reject) => {
    const sock = createConnection(vessel.storeClaim.socketPath);
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify({ verb, args, requestedBy, requestId: `place-${++asks}` }) + "\n"));
    sock.on("data", (chunk: string) => { buf += chunk; const nl = buf.indexOf("\n"); if (nl !== -1) { sock.end(); resolve(buf.slice(0, nl)); } });
    sock.on("error", reject);
  });
  // One turn at a time, as the vessel's own process runs them (`main`), and a seat that stands with the worn face moves nothing.
  let turning: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(turn: () => Promise<T>): Promise<T> => { const run = turning.then(turn); turning = run.catch(() => undefined); return run; };
  const seat = (): Promise<void> => inTurn(async () => {
    if (vessel.wornOrdinal() === vessel.mountOrdinal()) return;
    const out = await vessel.seatWorn();
    if (!("turned" in out && out.turned)) throw new Error(`face-not-seated: ${JSON.stringify(out)}`);
  });
  const wear = (face: number): Promise<void> => inTurn(async () => {
    setMountedFace(face);
    expect(await vessel.wearMounted()).toEqual({ turned: true });
  });
  /** Open the house and serve its door. */
  const stand = async (): Promise<void> => {
    vessel = await openNodeVessel({
      hostId: "lararium-node", wikiId: "lararium", storageDir: STORAGE, genesisDir: GENESIS,
      seatAsked: () => { void seat().catch((e: unknown) => console.warn(`[wear] the seat stays: ${String(e)}`)); },
    });
    front = serveUdsFront({ claim: vessel.storeClaim });
    front.attach(makeUdsSeat({
      standing: vessel.daemon.standing, answers: vessel.daemon.answers, placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo,
      floorVerbs: floorVerbsFor(vessel.floorKey === "stands"), faceLife: vessel.faceLife, peerKind: async () => "hand", siblingFaceOf: (p) => vessel.siblingFaceOf(p),
      mountOrdinal: () => vessel.mountOrdinal(), litOrdinals: () => unlockedFaceOrdinals(), composedOrdinals: () => vessel.composedOrdinals(),
      wornOrdinal: () => vessel.wornOrdinal(), wornBeside: () => vessel.wornBeside(),
      wornCarries: (slug) => vessel.wornCarries(slug),
      seatWorn: seat,
    }));
  };

    mkdirSync(STORAGE, { recursive: true });
    cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), GENESIS, { recursive: true, filter: (src) => !src.endsWith("social-bootstrap.json") });
    const foundIt = async (order: readonly string[] = ["ana", "ben"], wornOnce = true): Promise<void> => {
      await direct(runInit)({ storageDir: STORAGE, genesisDir: GENESIS, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } });
      await foundSeedCharter({ name: "two hats", readBack: async () => {} });
      // No face stands yet, so each label kept from before belongs to an earlier hearth: the founding command's own step.
      retireFaceLabels(ROOT);
      for (const [handleIndex, petname] of order.entries()) await direct(runFoundTheFace)({ storageDir: STORAGE, genesisDir: GENESIS, handleIndex, petname });
      const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
      const holder = custody = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
      seatCustody(holder);
      await holder.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
      await holder.unlockFaces([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
      requestedBy = `0x${await loadVesselVerifyingKey()}`;
      setMountedFace(0);
      await stand();
      if (!wornOnce) return;
      // The second face takes the seat once, so its daemon wiki holds a layer of its own from here on.
      await wear(1);
      expect(vessel.mountOrdinal(), "a face no wear ever seated takes the seat").toBe(1);
      await vi.waitFor(() => { expect(vessel.composedOrdinals()).toEqual([0]); }, { timeout: 60_000 });
    };
    release = (await holdLarRoot(ROOT, () => foundIt())).release;
    const refound = async (order?: readonly string[], { wornOnce = true }: { readonly wornOnce?: boolean } = {}): Promise<void> => {
      await front?.close(); await vessel.teardown(); seatCustody(null);
      for (const gone of ["hearth", "genesis", "config/last-worn-face", "run", "lock"]) rmSync(join(ROOT, gone), { recursive: true, force: true });
      mkdirSync(STORAGE, { recursive: true });
      cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), GENESIS, { recursive: true, filter: (src) => !src.endsWith("social-bootstrap.json") });
      await foundIt(order, wornOnce);
    };
  const openKeys = async (): Promise<void> => {
    await custody.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
    await custody.unlockFaces([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
  };
  return {
    get vessel() { return vessel; }, root: ROOT, call, place, wear, seat, openKeys,
    dropKey: async (face) => { if (face === undefined) await custody.lock(); else await custody.lockFace((await custody.faceStanding({ ordinal: face }))!.custodyId); },
    standAgain: stand, refound,
    restand: async (between) => { await front.close(); await vessel.teardown(); between?.(); await stand(); },
    close: async () => { try { await front?.close(); await vessel?.teardown(); } finally { release(); rmSync(ROOT, { recursive: true, force: true }); } },
  };
}
