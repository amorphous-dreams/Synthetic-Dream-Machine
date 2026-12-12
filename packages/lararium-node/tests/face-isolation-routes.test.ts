/**
 * K15's isolation red at the node's routes (Wave B, R2): unlock face A alone, go around every router, session and
 * UI, and try to open and replace face B's occupied atom record with every key A holds.
 *
 * What stands now MEASURES ROUTING: the face-atom door refuses a different seed over B's record, leaves B's bytes
 * unchanged, and every accessor A wears resolves A's atom and never B's. What it CANNOT measure yet is the key
 * class: today every hot record seals under the one vessel key, so the key that unlocks A opens B's record. Those two
 * readings stand as expected failures that name their cure, Wave D (k15-wave-d-lane: each face's custody records seal under its
 * own face custody key). Both readings stand as plain tests now.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { FaceAtomConflict } from "@lararium/mesh/face-atom-custody";
import { mintFaceAtomSeed } from "@lararium/mesh/face-atom";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { readCustodyRecord, seatedCustody, unseatCustody, writeCustodyRecord } from "../src/custody-seat.js";
import { faceAtomGroupFile, keepFaceAtom, loadFaceAtom, loadFaceAtomOfGroup } from "../src/face-atom-store.js";
import { FaceLocked } from "../src/custody-holder.js";
import { faceDir } from "../src/face-index.js";
import { personaGroupDigest } from "../src/persona-group-file.js";
import { larIdentityDir } from "../src/vessel-paths.js";
import { sealTestCustody } from "./found-route.js";
import { atomKeyOf, atomSeedOf, seedFaceAtom } from "./atom-fixture.js";

const root = mkdtempSync(join(tmpdir(), "lar-face-isolation-"));
const GROUP_A = "group-isolation-a";
const GROUP_B = "group-isolation-b";

afterAll(async () => {
  rmSync(root, { recursive: true, force: true });
});

/**
 * A vessel that holds A at h0 and B at h1, each atom resting under its own face's custody key. With `onlyA`, B rests
 * unopened afterwards: the vessel stands as it does once A alone has unlocked.
 */
async function twoFaces(act: (b: { recordB: string; bytesB: Buffer; seedB: Uint8Array }) => Promise<void>, onlyA = false): Promise<void> {
  const scratch = mkdtempSync(join(root, "vessel-"));
  await withLarRoot(scratch, async () => {
    await sealTestCustody();
    await seedFaceAtom(0, GROUP_A);
    await seedFaceAtom(1, GROUP_B);
    const holder = seatedCustody()!;
    const standingB = (await holder.faceStanding({ group: personaGroupDigest(GROUP_B) }))!;
    const recordB = join(faceDir(larIdentityDir(), standingB.custodyId), faceAtomGroupFile(GROUP_B));
    const seedB = await atomSeedOf(1);
    if (onlyA) await holder.lockFace(standingB.custodyId);
    try { await act({ recordB, bytesB: readFileSync(recordB), seedB }); } finally { await holder.lock(); unseatCustody(holder); }
  });
}

describe("face isolation at the node's routes", () => {
  test("ROUTING: B's atom record refuses another seed and keeps its bytes; the accessors A wears resolve A alone", async () => {
    await twoFaces(async ({ recordB, bytesB, seedB }) => {
      await expect(keepFaceAtom(GROUP_B, mintFaceAtomSeed())).rejects.toBeInstanceOf(FaceAtomConflict);
      expect(readFileSync(recordB)).toEqual(bytesB);
      expect(await keepFaceAtom(GROUP_B, Uint8Array.from(seedB))).toBe("kept");
      // CONTROL: B's own door opens B, and A's index reads A's atom, which differs from B's.
      expect(await loadFaceAtomOfGroup(GROUP_B)).toEqual(seedB);
      expect(await atomKeyOf(0)).not.toBe(await atomKeyOf(1));
      expect(await loadFaceAtom(0)).not.toEqual(seedB);
    });
  });

  test("the key that unlocks A refuses to open B's atom record (each face's records seal under its own custody key)", async () => {
    await twoFaces(async () => {
      await expect(readCustodyRecord("identity", faceAtomGroupFile(GROUP_B))).rejects.toBeInstanceOf(FaceLocked);
    }, true);
  });

  test("the key that unlocks A refuses to replace B's atom record around the face-atom door", async () => {
    await twoFaces(async ({ recordB, bytesB }) => {
      await expect(writeCustodyRecord("identity", faceAtomGroupFile(GROUP_B), mintFaceAtomSeed())).rejects.toBeInstanceOf(FaceLocked);
      expect(readFileSync(recordB)).toEqual(bytesB);
    }, true);
  });
});
