/**
 * face-cell-lights-proved — THE NODE LIGHTS THE FACE THIS VESSEL PROVED, WHICHEVER ROAD PROVED IT.
 *
 * A face stands when it stands proved on this vessel (the operator's unlock), never only when a dial's anchor names it.
 * A sovereign node with no Nexus to dial still wears its face.
 *
 *   C1  RED: a founded, sovereign node that dials nothing mounts its face lit.
 *   C0  CONTROL: a floor node (no face founded) on the default wiki (`lares`, a floor tiddler) lights none.
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-slices (slice 5b, red 6's shore wiring)
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { direct } from "./direct-built.js";
import { TEST_CUSTODY, TEST_SLOT } from "./found-route.js";
import { runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceCard, seatFaceRoute, seatWardGatherer } from "../dist/src/index.js";
import type { NodeVesselResult } from "../dist/src/open-node-vessel.js";
import { houseFaceCard } from "./support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

const leaving: Array<() => Promise<void>> = [];
afterEach(async () => { while (leaving.length) await leaving.pop()!(); vi.restoreAllMocks(); });

/** A vessel composed by `openNodeVessel` with no dial: founded with its face, or left at its floor. */
async function compose(founded: boolean, wikiId: string): Promise<{ root: string; vessel: NodeVesselResult }> {
  const root = mkdtempSync(join(tmpdir(), "face-cell-proved-"));
  const genesisDir = join(root, "genesis");
  const storageDir = join(root, "hearth", "vessel");
  cpSync(join(import.meta.dirname, "..", "..", "..", "genesis"), genesisDir, { recursive: true });
  let vessel: NodeVesselResult | null = null;
  leaving.push(async () => { if (vessel) await withLarRoot(root, () => vessel!.teardown()); rmSync(root, { recursive: true, force: true }); });
  await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
  if (founded) {
    await withLarRoot(root, () => foundSeedCharter({ name: "face cell founder", readBack: async () => {} }));
    await withLarRoot(root, () => direct(runFoundTheFace)({ storageDir, genesisDir }));
  }
  vessel = await withLarRoot(root, () => openNodeVessel({ hostId: "face-cell", wikiId, storageDir, genesisDir, }));
  await withLarRoot(root, () => vessel!.daemon.workerEa);
  return { root, vessel };
}

describe("the node lights the proved face", () => {
  test("C1 RED: a sovereign node that dials nothing lights its face", async () => {
    const { vessel } = await compose(true, "lararium");
    await expect.poll(() => [...vessel.composedOrdinals()], { timeout: 60_000 }).toEqual([0]);
    await vessel.homeWikiSettled();
  });

  test("C0 CONTROL: a floor node lights no face", async () => {
    const { vessel } = await compose(false, "lararium");
    await vessel.homeWikiSettled();
    expect([...vessel.composedOrdinals()]).toEqual([]);
  });
});
