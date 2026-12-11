/** A veil archive follows its PersonaGroup when a compartment index lands another face, and rests in its island's custody alone. */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { cpSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { personaScopedBagIds } from "@lararium/mesh/persona-scope";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { runFoundTheFace } from "../src/commands/init.js";
import { seatedCustody, unseatCustody } from "../src/custody-seat.js";
import { loadIdentityAnchors, type IdentityAnchors } from "../src/identity-anchors.js";
import { larBootstrapPath, larDataDir, larIdentityDir } from "../src/vessel-paths.js";
import { islandVeilRest, openCeremonyVeil } from "../src/veil-island-rest.js";
import { loadFaceAtomOfGroup } from "../src/face-atom-store.js";
import { veilRestName } from "@lararium/mesh/veil-rest";
import { readdirSync, mkdirSync } from "node:fs";
import { direct } from "./direct-store.js";
import { handleRecordPath } from "./face-paths.js";
import { foundDirect, seatSeedCharter } from "./found-route.js";

const foundFace = direct(runFoundTheFace);
const genesisSource = join(import.meta.dirname, "..", "..", "..", "genesis");
const roots: string[] = [];

async function rig() {
  const root = mkdtempSync(join(tmpdir(), "lar-archive-group-"));
  roots.push(root);
  return withLarRoot(root, async () => {
    const genesisDir = join(root, "genesis");
    cpSync(genesisSource, genesisDir, { recursive: true });
    await foundDirect({ storageDir: larDataDir(), genesisDir });
    await seatSeedCharter();
    await foundFace({ genesisDir, handleIndex: 0 });
    return { root, genesisDir };
  });
}

// The inventory holds anchors read while each group still occupies its compartment.
// It resolves a group's archive through that group's anchors, never through the currently worn index.
async function archiveOfGroup(group: string, inventory: ReadonlyMap<string, { index: number; anchors: IdentityAnchors }>): Promise<Uint8Array | null> {
  const stood = inventory.get(group);
  if (!stood || stood.anchors.personaGroupId !== group) return null;
  const seed = await loadFaceAtomOfGroup(group);
  if (!seed) return null;
  try { return await openCeremonyVeil(group, seed); } finally { seed.fill(0); }
}

/** Every veil-archive record the vessel's identity home holds, at any depth. */
function vesselVeilRecords(dir = larIdentityDir()): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true }).filter((e) => e.isFile() && e.name.startsWith("veil-archive")).map((e) => e.name);
}

async function remember(index: number, inventory: Map<string, { index: number; anchors: IdentityAnchors }>) {
  const anchors = await loadIdentityAnchors(index);
  if (!anchors) throw new Error(`h${index} holds no anchors`);
  inventory.set(anchors.personaGroupId, { index, anchors });
  return anchors.personaGroupId;
}

function removePlaneEntry(group: string) {
  const plugin = JSON.parse(readFileSync(larBootstrapPath(), "utf8")) as { text: string };
  const packed = JSON.parse(plugin.text) as { tiddlers: Record<string, unknown> };
  const planes = personaScopedBagIds(group);
  for (const title of [planes.identities, planes.circles, planes.sessions, planes.persona]) delete packed.tiddlers[title];
  writeFileSync(larBootstrapPath(), JSON.stringify({ ...plugin, text: JSON.stringify(packed) }, null, 2));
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

describe("the veil archive follows its group", () => {
  // A RE-FOUND TAKES A NEW HANDLE (operator ruling): h1's face still stands in the floor index under A's group (only its anchors
  // file and plane entry were pulled off disk, no act retired it), so a new group refuses there and lands at the next handle, and
  // A's archive keeps its bytes either way.
  test("a new group never reuses A's standing h1: it refuses there, lands at h2 with its own archive, and A's bytes stay", async () => {
    const { root, genesisDir } = await rig();
    await withLarRoot(root, async () => {
      const inventory = new Map<string, { index: number; anchors: IdentityAnchors }>();
      await foundFace({ genesisDir, handleIndex: 1 });
      const a = await remember(1, inventory);
      const aBytes = Buffer.from((await archiveOfGroup(a, inventory))!);
      expect(aBytes.length).toBeGreaterThan(0);
      // The old compartment's anchor record and bootstrap plane leave the disk; its face still stands in the floor index.
      unlinkSync(handleRecordPath("anchors-h1.json"));
      removePlaneEntry(a);
      await expect(foundFace({ genesisDir, handleIndex: 1 })).rejects.toThrow(/anchors-face-mismatch: .*a re-found takes a new handle/);
      expect(Buffer.from((await archiveOfGroup(a, inventory))!).equals(aBytes), "the refusal left A's archive whole").toBe(true);
      const cFace = await foundFace({ genesisDir, handleIndex: 2 });
      const c = await remember(2, inventory);
      expect(c).not.toBe(a);
      expect(cFace.personaGroupId).toBe(c);
      const cBytes = await archiveOfGroup(c, inventory);
      expect(cBytes?.length).toBeGreaterThan(0);
      expect(Buffer.from(cBytes!).equals(aBytes)).toBe(false);
      expect(Buffer.from((await archiveOfGroup(a, inventory))!).equals(aBytes), "A's group still opens its original archive").toBe(true);
    });
  }, 180_000);

  test("control: groups founded at separate indexes keep both archives", async () => {
    const { root, genesisDir } = await rig();
    await withLarRoot(root, async () => {
      const inventory = new Map<string, { index: number; anchors: IdentityAnchors }>();
      await foundFace({ genesisDir, handleIndex: 1 });
      const a = await remember(1, inventory);
      const aBytes = Buffer.from((await archiveOfGroup(a, inventory))!);
      await foundFace({ genesisDir, handleIndex: 2 });
      const c = await remember(2, inventory);
      expect(c).not.toBe(a);
      expect(Buffer.from((await archiveOfGroup(a, inventory))!).equals(aBytes)).toBe(true);
      expect((await archiveOfGroup(c, inventory))?.length).toBeGreaterThan(0);
      const notes = islandVeilRest();
      expect(Buffer.from((await notes.get("own", veilRestName(a)))!).equals(Buffer.from((await notes.get("own", veilRestName(c)))!))).toBe(false);
      // THE VESSEL'S STORE HOLDS NO VEIL ARCHIVE: both foundings landed theirs at the island's rest alone.
      expect(vesselVeilRecords()).toEqual([]);
    });
  }, 180_000);

  test("an earlier custody's veil-archive records stay where they rest, unread: the island's own Archive answers, and the records never move", async () => {
    const { root, genesisDir } = await rig();
    await withLarRoot(root, async () => {
      const inventory = new Map<string, { index: number; anchors: IdentityAnchors }>();
      await foundFace({ genesisDir, handleIndex: 1 });
      const a = await remember(1, inventory);
      const aBytes = Buffer.from((await archiveOfGroup(a, inventory))!);
      // Records an earlier custody wrote (current, one back, a rehive's aside), at the identity root and in a face's directory.
      const faceDir = join(larIdentityDir(), "faces", "an-earlier-face");
      mkdirSync(faceDir, { recursive: true });
      const digest = "ab".repeat(32);
      const planted = [[larIdentityDir(), `veil-archive-g${digest}.bin`], [faceDir, `veil-archive-g${digest}.bin.prev`], [faceDir, `veil-archive-g${digest}.bin.mismatch-${"cd".repeat(8)}`]] as const;
      for (const [dir, name] of planted) writeFileSync(join(dir, name), "sealed under the vessel key");
      // A SECOND FOUNDING runs every vessel-side path a raise walks for the custody, and the island answers the face's Archive.
      await foundFace({ genesisDir, handleIndex: 2 });
      expect(Buffer.from((await archiveOfGroup(a, inventory))!).equals(aBytes), "the island's own Archive never moved").toBe(true);
      // THE RECORDS STAY, byte for byte: removing them stays the operator's hand act (founding-runbook#/veil-orphans).
      for (const [dir, name] of planted) expect(readFileSync(join(dir, name), "utf8"), name).toBe("sealed under the vessel key");
      expect(vesselVeilRecords().sort()).toHaveLength(3);
    });
  }, 180_000);
});
