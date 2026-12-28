/** A stopped founding must hand its atom from the ask to its group in one observable act. */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test, vi } from "vitest";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";

const fault = vi.hoisted(() => ({ throwAfterGroup: false, throwBeforeSeedMoves: false, group: "", throwAtTagSettle: false, tags: [] as string[] }));
// THE TAG SEAM: the founding's tag door records every tag it presents, and the settle can die once at its entry, after the
// atom moved onto the group's entry and before the ask's tag secret moves onto the group's.
vi.mock("../src/vessel-face-tag-store.js", async (importActual) => {
  const actual = await importActual<typeof import("../src/vessel-face-tag-store.js")>();
  return {
    ...actual,
    foundingVesselFaceTagDoor: (askDigest: string) => {
      const door = actual.foundingVesselFaceTagDoor(askDigest);
      return async (group: string, deviceKey: string) => {
        const fields = await door(group, deviceKey);
        fault.tags.push(fields.vesselTag);
        return fields;
      };
    },
    settleFoundingVesselFaceTag: async (...args: Parameters<typeof actual.settleFoundingVesselFaceTag>) => {
      if (fault.throwAtTagSettle) {
        fault.throwAtTagSettle = false;
        throw new Error("planted before the tag settle");
      }
      return actual.settleFoundingVesselFaceTag(...args);
    },
  };
});
// THE SEED SEAM: the settle can die once after the face took its group and before the seed leaves the ask's entry.
vi.mock("../src/face-atom-store.js", async (importActual) => {
  const actual = await importActual<typeof import("../src/face-atom-store.js")>();
  return {
    ...actual,
    keepAndRetireFoundingSeed: async (...args: Parameters<typeof actual.keepAndRetireFoundingSeed>) => {
      if (fault.throwBeforeSeedMoves) {
        fault.throwBeforeSeedMoves = false;
        fault.group = args[0];
        throw new Error("planted before the seed moves");
      }
      return actual.keepAndRetireFoundingSeed(...args);
    },
  };
});
vi.mock("../src/node-veil-lift.js", async (importActual) => {
  const actual = await importActual<typeof import("../src/node-veil-lift.js")>();
  return {
    ...actual,
    keepNodeVeilLift: async (...args: Parameters<typeof actual.keepNodeVeilLift>) => {
      if (fault.throwAfterGroup) {
        fault.group = args[0];
        fault.throwAfterGroup = false;
        throw new Error("planted after the group entry");
      }
      return actual.keepNodeVeilLift(...args);
    },
  };
});

import { runFoundTheFace } from "../src/commands/init.js";
import { seatedCustody, unseatCustody } from "../src/custody-seat.js";
import { hearthAid } from "../src/hearth-aid.js";
import { faceAtomGroupFile, loadFaceAtomOfGroup, loadPendingFoundingSeed, pendingFoundingFile, type FoundingAtomAsk } from "../src/face-atom-store.js";
import { faceRecordNames } from "./face-paths.js";
import { VESSEL_FACE_TAG_ASK_FILE, VESSEL_FACE_TAG_FILE, vesselFaceTagFile } from "../src/vessel-face-tag-store.js";
import { larDataDir } from "../src/vessel-paths.js";
import { direct } from "./direct-store.js";
import { foundDirect, seatSeedCharter } from "./found-route.js";

const foundFace = direct(runFoundTheFace);
const roots: string[] = [];
const genesisSource = join(import.meta.dirname, "..", "..", "..", "genesis");
const liveEntries = (ask: FoundingAtomAsk, group: string) => {
  const files = new Set(faceRecordNames());
  return Number(files.has(pendingFoundingFile(ask))) + Number(files.has(faceAtomGroupFile(group)));
};

async function rig() {
  const root = mkdtempSync(join(tmpdir(), "lar-atom-crash-"));
  roots.push(root);
  return withLarRoot(root, async () => {
    const genesisDir = join(root, "genesis");
    cpSync(genesisSource, genesisDir, { recursive: true });
    await foundDirect({ storageDir: larDataDir(), genesisDir });
    await seatSeedCharter();
    const hearthTrueName = hearthAid();
    if (!hearthTrueName) throw new Error("the charter names no hearth");
    return { root, genesisDir, ask: { hearthTrueName, bindingMode: "self-stood", personaKelPrefix: null, mount: true, handleIndex: 0 } as FoundingAtomAsk };
  });
}

afterAll(async () => {
  for (const root of roots) {
    await withLarRoot(root, async () => {
      const holder = seatedCustody();
      if (holder) { await holder.lock(); unseatCustody(holder); }
    });
    rmSync(root, { recursive: true, force: true });
  }
});

describe("the founding seed moves in one act", () => {
  test("a crash after the group write leaves one live seed and re-entry keeps it", async () => {
    const { root, genesisDir, ask } = await rig();
    await withLarRoot(root, async () => {
      fault.throwAfterGroup = true;
      await expect(foundFace({ storageDir: larDataDir(), genesisDir })).rejects.toThrow("planted after the group entry");
      const groupEntries = faceRecordNames().filter((f) => /^face-atom-g[0-9a-f]{64}\.bin$/.test(f));
      expect(groupEntries).toHaveLength(1);
      const askEntry = faceRecordNames().filter((f) => f === pendingFoundingFile(ask));
      const stoppedSeed = await loadFaceAtomOfGroup(fault.group);
      expect(stoppedSeed).toHaveLength(32);
      expect(await loadPendingFoundingSeed(ask)).toBeNull();
      expect(groupEntries.length + askEntry.length, "one entry holds the seed after the interrupted handoff").toBe(1);
      const resumed = await foundFace({ storageDir: larDataDir(), genesisDir });
      expect(resumed.alreadyStood).toBe(false);
      expect(await loadFaceAtomOfGroup(resumed.personaGroupId)).toEqual(stoppedSeed);
      expect(liveEntries(ask, resumed.personaGroupId)).toBe(1);
    });
  });

  test("RED: a crash after the face took its group and before the seed moved resumes that same group", async () => {
    const { root, genesisDir, ask } = await rig();
    await withLarRoot(root, async () => {
      fault.throwBeforeSeedMoves = true;
      await expect(foundFace({ storageDir: larDataDir(), genesisDir })).rejects.toThrow("planted before the seed moves");
      expect(await loadPendingFoundingSeed(ask), "the seed still rests under the ask").toHaveLength(32);
      const resumed = await foundFace({ storageDir: larDataDir(), genesisDir });
      expect(resumed.personaGroupId).toBe(fault.group);
      expect(liveEntries(ask, resumed.personaGroupId)).toBe(1);
    });
  });

  test("a crash between the tag's mint in the ask entry and its settle onto the group entry resumes on the SAME tag and settles one group entry", async () => {
    const { root, genesisDir } = await rig();
    await withLarRoot(root, async () => {
      fault.tags = [];
      fault.throwAtTagSettle = true;
      await expect(foundFace({ storageDir: larDataDir(), genesisDir })).rejects.toThrow("planted before the tag settle");
      const stopped = [...fault.tags];
      expect(stopped.length, "the stopped founding presented a tag").toBeGreaterThan(0);
      expect(new Set(stopped).size).toBe(1);
      expect(faceRecordNames().filter((f) => VESSEL_FACE_TAG_ASK_FILE.test(f)), "the stopped founding left its tag under the ask").toHaveLength(1);
      expect(faceRecordNames().filter((f) => VESSEL_FACE_TAG_FILE.test(f)), "and none on a group entry yet").toEqual([]);
      fault.tags = [];
      const resumed = await foundFace({ storageDir: larDataDir(), genesisDir });
      expect(fault.tags.length, "the resumed founding presented a tag").toBeGreaterThan(0);
      expect(new Set(fault.tags), "the resumed founding presents the stopped one's tag").toEqual(new Set(stopped));
      expect(faceRecordNames().filter((f) => VESSEL_FACE_TAG_FILE.test(f)), "one group entry holds the tag").toEqual([vesselFaceTagFile(resumed.personaGroupId)]);
      expect(faceRecordNames().filter((f) => VESSEL_FACE_TAG_ASK_FILE.test(f)), "no ask entry outlives the settle").toEqual([]);
    });
  });

  test("control: an uninterrupted founding leaves only its group entry", async () => {
    const { root, genesisDir, ask } = await rig();
    await withLarRoot(root, async () => {
      const face = await foundFace({ storageDir: larDataDir(), genesisDir });
      expect(liveEntries(ask, face.personaGroupId)).toBe(1);
      expect(faceRecordNames()).toContain(faceAtomGroupFile(face.personaGroupId));
    });
  });
});
