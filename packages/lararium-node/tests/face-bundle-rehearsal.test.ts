/**
 * face-bundle-rehearsal — THE END-TO-END REHEARSAL of a face's backup bundle, on scratch roots and real doors.
 *
 *   found a vessel · light a face · cut the bundle · DESTROY the vessel's whole home · found a fresh vessel ·
 *   restore · (the restore re-admits: a new seat under the same fixed prefix) · refuse a second restore ·
 *   refuse another identity.
 *
 * Real founding (`runInit`), real face rite (`runFoundTheFace`), real cut, real restore, and the vessel's own key
 * island booted through the real `operatorDaemonOptions` over each root. The cut asks that island for its memory
 * section, as a standing vessel's door does (`sealed-memory-cut`).
 *
 * Also here, the bundle's own promise about what it never carries: every 32-byte secret an opened bundle holds
 * stands a Keyhive identity that holds no seat the lost vessel held, so nothing a bundle carries signs as an old seat.
 *
 * Scratch roots, synthetic names and keys. Canon: lar:///ha.ka.ba/lararium/mesh/custody
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { cpSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { InMemoryEventStore, KeyhiveProvider } from "@lararium/keyhive";
import { MEMORY_CUT_SHADOW_READ } from "@lararium/mesh/memory-section";
import { bundleMemoryKeypair, mintBundleKey, openFaceBundleBody, readFaceBundleBody } from "@lararium/mesh/face-bundle";
import { hex, hexToBytes } from "@lararium/mesh/crypto";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { runFoundTheFace } from "../src/commands/init.js";
import { seatedCustody, unseatCustody } from "../src/custody-seat.js";
import { loadFaceAtomOfGroup } from "../src/face-atom-store.js";
import { cutFaceBundle, type BackupDoor } from "../src/face-bundle-cut.js";
import { ImportRefused, RestoreRefused, importFaceBundleMemory, restoreFaceBundle } from "../src/face-bundle-restore.js";
import { loadIdentityAnchors } from "../src/identity-anchors.js";
import { IslandVerbRefused } from "../src/island-verb-ask.js";
import { listPersonaRosterLines, loadVesselVerifyingKey } from "../src/node-vessel-identity.js";
import { holdStore as ownedStore } from "./direct-store.js";
import { readLocalPersonaKelChain } from "../src/local-persona-kel.js";
import { direct } from "./direct-store.js";
import { larDataDir } from "../src/vessel-paths.js";
import { foundDirect, seatSeedCharter } from "./found-route.js";
import { standRootIsland, type RootIsland } from "./stand-root-island.js";

const REPO_GENESIS = join(import.meta.dirname, "..", "..", "..", "genesis");
const BAG = "lar:///ha.ka.ba/@test/bags/SEARCH-ME-garden-notes";
const foundFace = direct(runFoundTheFace);
const withRepo = <T>(act: Parameters<typeof ownedStore<T>>[1]): Promise<T> => ownedStore(larDataDir(), act);

const roots: string[] = [];
const priorRoot = process.env["LAR_ROOT"];
async function leave(): Promise<void> {
  const holder = seatedCustody();
  if (holder) { await holder.lock(); unseatCustody(holder); }
}
/** A fresh vessel under a fresh root: a HEARTH (place, seed charter, persona zero's face), or its seed charter alone. */
async function foundVessel(label: string, as: "hearth" | "charter" = "hearth"): Promise<string> {
  await leave();
  const root = mkdtempSync(join(tmpdir(), `lar-rehearsal-${label}-`));
  roots.push(root);
  process.env["LAR_ROOT"] = root;
  cpSync(REPO_GENESIS, join(root, "genesis"), { recursive: true });
  await foundDirect({ storageDir: larDataDir(), genesisDir: join(root, "genesis") });
  await seatSeedCharter({ name: `${label}-keeper` });
  if (as === "hearth") await foundFace({ genesisDir: join(root, "genesis"), handleIndex: 0 });
  return root;
}
afterEach(async () => {
  await leave();
  if (priorRoot === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = priorRoot;
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** Place one memory verb as the vessel's main thread does: a refusal of the island's rides out as `IslandVerbRefused`, its name in `reason`. */
async function ask(island: RootIsland, verb: string, act: "cut" | "door" | "import", facts: Record<string, unknown>): Promise<Record<string, unknown>> {
  try { return await island.run(verb, facts, { act, facts }); }
  catch (err) {
    if (isVerbRefusal(err)) throw new IslandVerbRefused(verb, err.message, err.reason);
    throw err;
  }
}

/** What a standing vessel lends a cut and an import, over one island the suite stood. */
function doorOver(island: RootIsland, repo: Parameters<Parameters<typeof ownedStore>[1]>[0], face = 0): BackupDoor {
  return {
    mountFace: () => face,
    ownEdgeShadowed: async () => false,
    cutMemory: async (to) => {
      const facts = { to: hex(to), shadow: MEMORY_CUT_SHADOW_READ };
      const out = await ask(island, "sealed-memory-cut", "cut", facts);
      return { section: String(out["section"]), holds: out["holds"] as Array<{ bagId: string; founding: string; keyVersion: string }> };
    },
    kel: (prefix) => readLocalPersonaKelChain(repo, prefix),
    memoryDoor: async () => hexToBytes(String((await ask(island, "sealed-memory-door", "door", {}))["door"])),
    importMemory: async (section, secret) => {
      const facts = { section, secret };
      return (await ask(island, "sealed-memory-import", "import", facts))["results"] as Array<{ bagId: string; keyVersion: string; outcome: string }>;
    },
  };
}
const said = async (p: Promise<unknown>): Promise<string> => {
  const e = await p.then(() => null, (err: unknown) => err);
  if (e === null) return "ANSWERED";
  if (e instanceof RestoreRefused || e instanceof ImportRefused) return e.reason;
  return isVerbRefusal(e) ? `island:${e.reason}` : `threw: ${(e as Error).constructor.name}: ${(e as Error).message.slice(0, 120)}`;
};
/** The Keyhive identifier a 32-byte seed stands as, read off a real provider. */
async function identityOf(seed: Uint8Array): Promise<string> {
  const p = new KeyhiveProvider();
  try {
    await p.init({ seed, eventStore: new InMemoryEventStore() });
    return String(await p.whoami()).toLowerCase();
  } finally { await p.dispose(); }
}

test("THE REHEARSAL — found, light, cut, destroy, found fresh, restore, re-admit; a second restore and another identity refuse", async () => {
  // ── VESSEL A: found, light a face, cut ─────────────────────────────────────────────────
  const rootA = await foundVessel("a");
  const rootKey = (await listPersonaRosterLines())[0]!.verifyingKey;
  const anchorsA = (await loadIdentityAnchors(0))!;
  const oldSeats = [
    await loadVesselVerifyingKey(),
    await identityOf((await loadFaceAtomOfGroup(anchorsA.personaGroupId))!),
  ];
  const vesselKeyA = await loadVesselVerifyingKey();
  const bundleKey = mintBundleKey();
  
  const a = await withRepo(async (repo) => {
    const island = await standRootIsland({ repo, handleIndex: 0, bags: [BAG] });
    try { return { cut: await cutFaceBundle({ face: 0, bundleKey, door: doorOver(island, repo) }) }; }
    finally { await island.down(); }
  });

  // ── THE BUNDLE HOLDS NO SEAT KEY ────────────────────────────────────────────────────────────────────────────
  // Every 32-byte secret an opened bundle carries, stood as a real Keyhive identity, holds no seat vessel A held.
  const body = readFaceBundleBody(openFaceBundleBody(a.cut.sealedBody, bundleKey)!)!;
  const pair = bundleMemoryKeypair(bundleKey);
  const carried: Uint8Array[] = [
    hexToBytes(body.root.signingKey), ...body.faceProofKeys.map((k) => hexToBytes(k.secret)), hexToBytes(body.addressSecret!), Uint8Array.from(bundleKey), Uint8Array.from(pair.secret),
  ];
  expect(carried.length).toBeGreaterThanOrEqual(4);
  const stood = await Promise.all(carried.map(identityOf));
  // CONTROL: the hunt finds a seat where one stands (the vessel's own seed stands as an old seat).
  expect(oldSeats).toContain(await loadVesselVerifyingKey());
  expect(stood.filter((id) => oldSeats.includes(id))).toEqual([]);
  // No word of the vessel's own seat rides the body: its place key, atom seed, group or device edge.
  const text = JSON.stringify(body).toLowerCase();
  for (const word of [vesselKeyA, hex((await loadFaceAtomOfGroup(anchorsA.personaGroupId))!), anchorsA.personaGroupId, anchorsA.meshCabalDocIdHex]) {
    expect(text.includes(word.toLowerCase()), `the body names ${word.slice(0, 16)}…`).toBe(false);
  }

  // ── DESTROY THE SCRATCH HOME ────────────────────────────────────────────────────────────────────────────────
  await leave();
  rmSync(rootA, { recursive: true, force: true });
  expect(existsSync(rootA)).toBe(false);

  // ── VESSEL B: a fresh hearth, restore beside its persona zero (the restore re-admits) ─────────────────────────
  await foundVessel("b");
  const restored = await restoreFaceBundle({ sealedBody: a.cut.sealedBody, bundleKey, as: 1, withRepo });
  expect(restored.face).toEqual({ handleIndex: 1, verifyingKey: rootKey });
  const anchorsB = (await loadIdentityAnchors(1))!;
  expect(anchorsB.personaKelPrefix).toBe(anchorsA.personaKelPrefix);
  expect(anchorsB.personaGroupId, "a NEW seat: another key group").not.toBe(anchorsA.personaGroupId);
  expect(await loadVesselVerifyingKey()).not.toBe(vesselKeyA);
  // ── A SECOND RESTORE OVER IT REFUSES ────────────────────────────────────────────────────────────────────────
  expect(await said(restoreFaceBundle({ sealedBody: a.cut.sealedBody, bundleKey, withRepo }))).toBe("face-already-held");

  // ── ANOTHER IDENTITY REFUSES ────────────────────────────────────────────────────────────────────────────────
  // A second face, cut on a vessel of its own, meets the vessel that mounts the restored face.
  await foundVessel("c");
  const otherKey = mintBundleKey();
  const other = await withRepo(async (repo) => {
    const island = await standRootIsland({ repo, handleIndex: 0, bags: [BAG] });
    try { return await cutFaceBundle({ face: 0, bundleKey: otherKey, door: doorOver(island, repo) }); } finally { await island.down(); }
  });
  expect(other.face.verifyingKey).not.toBe(rootKey);
  await leave();
  // Back on vessel B, which mounts the restored face.
  process.env["LAR_ROOT"] = roots.find((r) => r.includes("lar-rehearsal-b-"))!;
  const { openTestCustody } = await import("./found-route.js");
  await openTestCustody();
  await withRepo(async (repo) => {
    const island = await standRootIsland({ repo, handleIndex: 1, bags: [BAG] });
    try {
      expect(await said(importFaceBundleMemory({ sealedBody: other.sealedBody, bundleKey: otherKey, door: doorOver(island, repo, 1) }))).toBe("another-face");
      // Its lineage, too: the index holds persona zero, so the other face's restore names the roster line.
      expect(await said(restoreFaceBundle({ sealedBody: other.sealedBody, bundleKey: otherKey, withRepo: (act) => act(repo) }))).toBe("roster-names-another-key");
    } finally { await island.down(); }
  });
});
