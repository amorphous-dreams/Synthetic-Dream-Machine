/** The registered nexus-rekey verb reads the booted vessel's custody, charter and daemon board. */
import { afterAll, describe, expect, test } from "vitest";
import { EventEmitter } from "node:events";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as ed from "@noble/ed25519";
import { hex } from "@lararium/mesh/crypto";
import { leaseEpochPrefix } from "@lararium/mesh/epoch-lease";
import { quorumLeaseEpochOnBoard } from "@lararium/mesh/quorum-lease";
import { charterHandLineage } from "@lararium/mesh/charter-hand-lineage";
import { nexusAidOf } from "@lararium/mesh/nexus-seal-seed";
import { holdLarRoot, withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { heldCharter } from "../../../lararium-mesh/tests/charter-fixture.js";
import { direct } from "../direct-store.js";
import { TEST_CUSTODY, TEST_SLOT } from "../found-route.js";
import { runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, larSealHome, readNexusDoc, writeNexusDoc,
  carriedCharterHome, seatFaceCard, seatFaceRoute, seatWardGatherer } from "../../dist/src/index.js";
import { loadVesselVerifyingKey } from "../../dist/src/node-vessel-identity.js";
import { loadFaceAtomKey } from "../../dist/src/face-atom-store.js";
import { noteVesselRealm } from "../../dist/src/edge-board.js";
import { askIslandVerb } from "../../dist/src/island-verb-ask.js";
import { seatedCustody } from "../../dist/src/custody-seat.js";
import { openVesselSecretHome } from "../../dist/src/secret-home-store.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { houseFaceCard } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
// A root act this suite drives with no ward route asks its "person", who answers the same test route (seat-harness#/the-ward).
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));
const root = mkdtempSync(join(tmpdir(), "nexus-rekey-boot-"));
const genesisDir = join(root, "genesis");
const storageDir = join(root, "hearth", "vessel");
const source = join(import.meta.dirname, "..", "..", "..", "..", "genesis");
cpSync(source, genesisDir, { recursive: true });
let vessel: NodeVesselResult | null = null;
let release = (): void => {};
let call = 0;
afterAll(async () => { try { if (vessel) await vessel.teardown(); } finally { release(); } rmSync(root, { recursive: true, force: true }); });

// The ask hands the island the ports the host's own ask hands it (`islandAsk`): the answer store, where each outcome lands.
const ask = async (resource: string) => {
  const vm = vessel!.daemon;
  return withLarRoot(root, async () => askIslandVerb({ answers: vm.answers, placeVerb: (o) => vm.placeVerb({ ...o, origin: "channel" }),
    verb: "nexus-rekey", args: { resource }, requestedBy: `0x${await loadVesselVerifyingKey()}`, requestId: `rekey-${++call}` }).answer);
};

describe("nexus-rekey on a booted vessel", () => {
  test("a missing quorum changes no slot; held seats sign the nexus and a ledger-pinned realm", async () => {
    await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
    await withLarRoot(root, () => foundSeedCharter({ name: "rekey founder", readBack: async () => {} }));
    await withLarRoot(root, () => direct(runFoundTheFace)({ storageDir, genesisDir }));
    const primary = await withLarRoot(root, async () => readNexusDoc(larSealHome()));
    expect(primary?.sealLineage).toHaveLength(1);
    const foreignKeys = await Promise.all([91, 92].map((byte) => ed.getPublicKeyAsync(new Uint8Array(32).fill(byte)).then(hex)));
    const foreign = heldCharter({ keys: foreignKeys, threshold: 2 });
    await withLarRoot(root, async () => writeNexusDoc(carriedCharterHome(larSealHome(), foreign.aid), foreign.doc()));
    // The root holds for the vessel's whole life: islands spawn after `openNodeVessel` returns and copy the env at their spawn.
    const held = await holdLarRoot(root, () => openNodeVessel({ hostId: "rekey", wikiId: "rekey", storageDir, genesisDir,
      wss: new EventEmitter() as never }));
    vessel = held.value;
    release = held.release;
    // The vessel stands as the boot stands it (main.ts): the island's ea; the lease slots rest in the vessel's fixed-title state.
    await vessel.daemon.workerEa;
    const daemon = (await withLarRoot(root, () => openVesselSecretHome(vessel!.repo))).handle;
    await expect(ask(foreign.aid)).rejects.toThrow(/seats-not-held/);
    expect(Object.keys(daemon.doc()?.tiddlers ?? {}).filter((title) => title.startsWith(leaseEpochPrefix(foreign.aid)))).toEqual([]);

    const primaryAid = nexusAidOf(primary)!;
    const rolled = await ask(primaryAid);
    expect(rolled["rolled"]).toBe(1);
    const lineage = charterHandLineage(primary!.sealLineage!)!.lineage;
    expect(quorumLeaseEpochOnBoard(daemon.doc(), primaryAid, lineage)).toBe(1);
    const { leaseEpochOnBoard } = await import("../../dist/src/vessel-raise.js");
    expect(leaseEpochOnBoard(daemon, primaryAid, lineage)).toBe(1);

    const realm = "d7".repeat(32);
    await withLarRoot(root, async () => noteVesselRealm(vessel!.repo, (await loadFaceAtomKey())!, realm, primaryAid));
    expect((await ask(realm))["nexus"]).toBe(primaryAid);
    expect(quorumLeaseEpochOnBoard(daemon.doc(), realm, lineage)).toBe(1);

    await withLarRoot(root, async () => seatedCustody()!.lock());
    await expect(ask(primaryAid)).rejects.toThrow(/key rests unopened, so its sealed records stay shut/);
    expect(quorumLeaseEpochOnBoard(daemon.doc(), primaryAid, lineage)).toBe(1);
  });
});
