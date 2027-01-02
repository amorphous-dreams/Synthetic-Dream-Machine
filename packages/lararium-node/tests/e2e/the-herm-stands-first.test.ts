/**
 * the-herm-stands-first: A HOUSE OPENS ON THE HERM ALONE, two faces stand unlocked beneath it, and each lights, writes and reads back
 * with nobody seated for it.
 *
 *   H1  RED: each unlocked face lights, and the other's light waits on neither
 *   H2  RED: each face worn in turn reads the page it wrote, and none of the other's
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, larSealHome, seatWardGatherer, seatFaceCard, seatFaceRoute,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import { clearDaemonMount, setMountedFace } from "../../dist/src/node-vessel-identity.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { holdLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import { houseFaceCard } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

const ROOT = mkdtempSync(join(tmpdir(), "the-herm-stands-first-"));
const STORAGE = join(ROOT, "hearth", "vessel"), GENESIS = join(ROOT, "genesis");
const PAGE = "lar:///ha.ka.ba/memory/the-same-title";
describe("a house with two unlocked faces and nobody seated", () => {
  let vessel: NodeVesselResult, requestedBy: string, front: ReturnType<typeof serveUdsFront>;
  let release = (): void => {};
  let asks = 0;
  const call = (params: Record<string, unknown>, verb = "get"): Promise<string> => new Promise((resolve, reject) => {
    const sock = createConnection(vessel.storeClaim.socketPath);
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify({ verb: "call", args: { verb, params, surface: "cli" }, requestedBy, requestId: `point-${++asks}` }) + "\n"));
    sock.on("data", (chunk: string) => { buf += chunk; const nl = buf.indexOf("\n"); if (nl !== -1) { sock.end(); resolve(buf.slice(0, nl)); } });
    sock.on("error", reject);
  });
  const reads = (title = PAGE): Promise<string> => call({ title });
  const wear = async (face: number): Promise<number> => {
    const startedAt = performance.now();
    setMountedFace(face);
    expect(await vessel.wearMounted()).toEqual({ turned: true });
    const took = Math.round(performance.now() - startedAt);
    console.log(`[measured] a wear of h${face} took ${took} ms`);
    return took;
  };

  beforeAll(async () => {
    mkdirSync(STORAGE, { recursive: true });
    cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), GENESIS, { recursive: true, filter: (src) => !src.endsWith("social-bootstrap.json") });
    release = (await holdLarRoot(ROOT, async () => {
      await direct(runInit)({ storageDir: STORAGE, genesisDir: GENESIS, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } });
      await foundSeedCharter({ name: "two hats", readBack: async () => {} });
      for (const [handleIndex, petname] of [[0, "one"], [1, "two"]] as const) await direct(runFoundTheFace)({ storageDir: STORAGE, genesisDir: GENESIS, handleIndex, petname });
      const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
      const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
      seatCustody(holder);
      await holder.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
      await holder.unlockFaces([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
      requestedBy = `0x${await loadVesselVerifyingKey()}`;
      clearDaemonMount();   // both faces stand unlocked, and nobody names one to sit
      vessel = await openNodeVessel({
        hostId: "lararium-node", wikiId: "lararium", storageDir: STORAGE, genesisDir: GENESIS,
        seatAsked: () => { void vessel.seatWorn(); },
      });
      front = serveUdsFront({ claim: vessel.storeClaim });
      front.attach(makeUdsSeat({
        standing: vessel.daemon.standing, answers: vessel.daemon.answers, placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo,
        floorVerbs: floorVerbsFor(vessel.floorKey === "stands"), faceLife: vessel.faceLife, peerKind: async () => "hand", siblingFaceOf: (p) => vessel.siblingFaceOf(p),
        mountOrdinal: () => vessel.mountOrdinal(), composedOrdinals: () => vessel.composedOrdinals(),
        wornOrdinal: () => vessel.wornOrdinal(), wornBeside: () => vessel.wornBeside(),
        wornCarries: (slug) => vessel.wornCarries(slug),
        seatWorn: async () => { const out = await vessel.seatWorn(); if (!("turned" in out && out.turned)) throw new Error(`face-not-seated: ${JSON.stringify(out)}`); },
      }));
    })).release;
  });
  afterAll(async () => {
    try { await front?.close(); await vessel?.teardown(); }
    finally { release(); rmSync(ROOT, { recursive: true, force: true }); }
  });

  test("H1 RED: each unlocked face lights with nobody seated", async () => {
    expect(vessel.daemon.standing, "CONTROL: the house stands").toBeTruthy();
    for (const face of [1, 0]) expect(await vessel.lightFace(face), `face ${face}`).toBe("lit");
  });

  test("H2 RED: each face worn in turn reads the page it wrote, and none of the other's", async () => {
    for (const face of [1, 0]) {
      await wear(face);
      const put = await call({ title: PAGE, text: `written by ${face}` }, "put");
      expect(put, put.slice(0, 600)).toContain('"status":"done"');
    }
    for (const face of [1, 0]) {
      await wear(face);
      const said = await reads();
      expect(said).toContain(`written by ${face}`);
      expect(said).not.toContain(`written by ${1 - face}`);
    }
  });
});
