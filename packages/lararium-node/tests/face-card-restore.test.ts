/**
 * face-card-restore — one card re-lands a face's lineage and root, and opens nothing sealed before, on the real doors.
 *
 * Vessel A founds a hearth and a second face from one card and gets destroyed; the person keeps the paper. Vessel B founds fresh,
 * from a card of its own, and the reader restores.
 *
 *   C1  the card restores the face at a free index: the same root, the same fixed prefix, a NEW seat (another key group, another
 *       veil, a device edge for B's own key). The face holds no memory entry, proof key, name or handle-book record.
 *   C2  a malformed code, no face named, a wrong name and another person's card each refuse by name before any write.
 *       controls: the honest card lands each face under its own name, by key and by prefix.
 *   C3  a board that holds a rotation away from the root refuses `root-superseded` and moves nothing.
 *       control: a board that holds the inception alone lands.
 *
 * Scratch roots, synthetic names and keys. Canon: lar:///ha.ka.ba/lararium/mesh/custody#/the-restore
 */
import { listCardMarks } from "../src/identity-anchors.js";
import { coldKeySeedFromCode } from "@lararium/mesh/cold-key-card";
import { findFaceOnCard } from "@lararium/mesh/face-card";
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import * as ed from "@noble/ed25519";
import { attestAndRotate } from "@lararium/mesh/recovery-keel-core";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { FACE_PLANE, faceRelationOf } from "@lararium/mesh/face-relation";
import { personaActRecordsOfGroup } from "@lararium/mesh/persona-act-board";
import { personaScopedBagIds } from "@lararium/mesh/persona-scope";
import { hex } from "@lararium/mesh/crypto";
import { type PersonaKelEvent } from "@lararium/mesh/persona-kel";
import { faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { readSocialBootstrap } from "../src/social-bootstrap.js";
import { readFaceAddressSecret } from "../src/fleet-join-custody.js";
import * as init from "../src/commands/init.js";
import { seatedCustody, unseatCustody } from "../src/custody-seat.js";
import {
  CARD_REFUSALS, CardRestoreRefused, buildCardBody, restoreFaceFromCard, type FaceNamed,
} from "../src/face-card-restore.js";
import { FACE_PROOF_KEY_FILE } from "../src/face-key-custody.js";
import { faceRecordNames } from "./face-paths.js";
import { RestoreRefused } from "../src/face-bundle-restore.js";
import { loadIdentityAnchors } from "../src/identity-anchors.js";
import { homesOf } from "@lararium/keyhive";
import { hiveDir } from "../src/hive-files.js";
import { loadFaceAtomOfGroup } from "../src/face-atom-store.js";
import { loadNodeHandleBook } from "../src/node-circle-store.js";
import {
  listPersonaRosterLines, loadVesselVerifyingKey, makeNodePersonaDeclarationStore, makeNodePersonaPetnameStore,
} from "../src/node-vessel-identity.js";
import { ownedStore, vesselPlace } from "../src/owned-store.js";
import { readLocalPersonaKelChain, seatLocalPersonaKelChain } from "../src/local-persona-kel.js";
import { RESTORE_PENDING_FILE } from "../src/vault-carriers.js";
import { larBootstrapPath, larDataDir, larIdentityDir } from "../src/vessel-paths.js";
import { direct } from "./direct-store.js";
import { foundDirect, seatSeedCharter } from "./found-route.js";
import { grownFace, houseCardCode, testFaceCard } from "./support/test-face-card.js";
import { coldKeyCode } from "@lararium/mesh/cold-key-card";

const REPO_GENESIS = join(import.meta.dirname, "..", "..", "..", "genesis");
const foundFace = direct(init.runFoundTheFace);
const withRepo = async <T>(act: Parameters<typeof ownedStore<T>>[2]): Promise<T> => ownedStore(larDataDir(), await vesselPlace(), act);

/** The relation a face's own log pins, read from the record its founding signed. */
const relationOf = async (index: number): Promise<string | null> => {
  const group = (await loadIdentityAnchors(index))!.personaGroupId;
  const url = readSocialBootstrap(larBootstrapPath())[personaScopedBagIds(group).persona]!.text as never;
  return withRepo(async (repo) => {
    const seed = (await loadFaceAtomOfGroup(group))!;
    await homesOf(repo).light(faceAtomKeyFromSeed(seed, group).key, seed, group);   // the log rests sealed to the face's circle
    const acts = personaActRecordsOfGroup((await repo.find<LarDoc>(url)).doc(), group) as unknown as ReadonlyArray<{ body: Record<string, string> }>;
    const pins = acts.filter((r) => r.body["act"] === "plane" && r.body["plane"] === FACE_PLANE);
    return faceRelationOf({ planes: { [FACE_PLANE]: pins.length === 1 ? pins[0]!.body["url"] : undefined } });
  });
};

const roots: string[] = [];
const priorRoot = process.env["LAR_ROOT"];
async function leave(): Promise<void> {
  const holder = seatedCustody();
  if (holder) { await holder.lock(); unseatCustody(holder); }
}
/** Found a hearth (the place, its seed charter, persona zero's face) under a fresh scratch root and stand in it, unlocked. */
async function foundVessel(label: string): Promise<string> {
  await leave();
  const root = mkdtempSync(join(tmpdir(), `lar-cards-${label}-`));
  roots.push(root);
  process.env["LAR_ROOT"] = root;
  cpSync(REPO_GENESIS, join(root, "genesis"), { recursive: true });
  await foundDirect({ storageDir: larDataDir(), genesisDir: join(root, "genesis") });
  await seatSeedCharter({ name: `${label}-keeper` });
  await foundFace({ genesisDir: join(root, "genesis"), handleIndex: 0 });
  return root;
}
afterEach(async () => {
  vi.restoreAllMocks();
  await leave();
  if (priorRoot === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = priorRoot;
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

interface Faces {
  /** The card the person keeps, as they type it. */
  readonly code:  string;
  readonly keys:  ReadonlyMap<number, { readonly rootKey: string; readonly prefix: string; readonly group: string; readonly atomKey: string; readonly catalog: string; readonly relation: string | null }>;
  readonly vesselKey: string;
}
const named = (f: Faces, index: number): FaceNamed => ({ verifyingKey: f.keys.get(index)!.rootKey });

/**
 * Found vessel A, light persona zero and a second face, give the first face names, and DESTROY A: nothing of it survives but
 * the card in hand.
 */
async function cardOfDestroyedVessel(label: string): Promise<Faces> {
  const root = await foundVessel(label);
  await foundFace({ genesisDir: join(root, "genesis"), handleIndex: 1 });
  await (await makeNodePersonaPetnameStore()).set(0, "the gardener");
  await (await makeNodePersonaDeclarationStore()).set(0, { handle: "the-gardener-handle" });
  const keys = new Map<number, { rootKey: string; prefix: string; group: string; atomKey: string; catalog: string; relation: string | null }>();
  for (const index of [0, 1]) {
    const anchors = (await loadIdentityAnchors(index))!;
    keys.set(index, {
      rootKey: (await listPersonaRosterLines()).find((l) => l.handleIndex === index)!.verifyingKey,
      prefix: anchors.personaKelPrefix!, group: anchors.personaGroupId,
      atomKey: faceAtomKeyFromSeed((await loadFaceAtomOfGroup(anchors.personaGroupId))!, anchors.personaGroupId).key,
      catalog: faceCatalogDocUrl((await readFaceAddressSecret(anchors.personaGroupId))!),
      relation: await relationOf(index),
    });
  }
  const out: Faces = { code: houseCardCode(), keys, vesselKey: await loadVesselVerifyingKey() };
  await leave();
  rmSync(root, { recursive: true, force: true });
  expect(existsSync(root)).toBe(false);
  return out;
}

const refusalOf = async (p: Promise<unknown>): Promise<string> => {
  const e = await p.then(() => null, (err: unknown) => err);
  if (e === null) return "LANDED";
  if (e instanceof CardRestoreRefused || e instanceof RestoreRefused) return e.reason;
  return `threw: ${(e as Error).message.slice(0, 120)}`;
};
/** Every file under this root's identity and storage homes, by path, with a digest of its bytes. */
function homeTree(): string {
  const h = createHash("sha256");
  const walk = (dir: string): void => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir).sort()) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p); else if (!/claim|lock/i.test(name)) h.update(p).update(readFileSync(p));
    }
  };
  walk(larIdentityDir());
  walk(larDataDir());
  return h.digest("hex");
}
/** The identity home's files and every file in its indexed face directories. */
const identityNames = (): string[] => [...readdirSync(larIdentityDir()), ...faceRecordNames()].sort();
const pendingStands = (): boolean => faceRecordNames().some((n) => RESTORE_PENDING_FILE.test(n));

describe("one card re-lands a face's lineage and root, and opens nothing sealed before", () => {
  test("C1 — the card restores the face onto a fresh hearth at a free index, under a new seat, holding no key and no memory", async () => {
    const a = await cardOfDestroyedVessel("a");
    await foundVessel("b");
    const own = (await listPersonaRosterLines())[0]!;
    const heldBefore = identityNames();
    expect(own.handleIndex, "CONTROL: the fresh hearth holds persona zero's root alone").toBe(0);
    expect(await loadIdentityAnchors(1)).toBeNull();
    const face = a.keys.get(0)!;

    const restored = await restoreFaceFromCard({ code: a.code, face: named(a, 0), as: 1, withRepo });
    expect(restored.face).toEqual({ handleIndex: 1, verifyingKey: face.rootKey });
    const grown = await findFaceOnCard(coldKeySeedFromCode(a.code), { verifyingKey: face.rootKey });
    expect(listCardMarks(0), "the restored face keeps the mark its card reads, so a later name grows no second face over it").toEqual([grown!.mark]);
    expect(restored.prefix).toBe(face.prefix);
    expect(restored.resumed).toBe(false);
    expect(restored.recoveryContactSet).toBe("none");
    // PAPER LANDED THE ROOT AND NOTHING ELSE: no proof key, no name, no handle-book record. The face founds a fresh circle under its old name.
    expect(restored.landed).toEqual({ faceProofKeys: 0, petname: false, handle: false, handleBook: { landed: 0, kept: 0 } });
    expect(faceRecordNames().filter((n) => FACE_PROOF_KEY_FILE.test(n))).toHaveLength(0);
    expect(await (await makeNodePersonaPetnameStore()).get(1)).toBeUndefined();
    expect((await loadNodeHandleBook(1)).snapshotFor(face.rootKey).records).toEqual([]);

    // THE LINEAGE RETURNED: the same root, the same fixed prefix, the same signer name, at a NEW seat.
    expect(await listPersonaRosterLines()).toEqual([own, { handleIndex: 1, verifyingKey: face.rootKey }]);
    const anchors = (await loadIdentityAnchors(1))!;
    expect(anchors.personaKelPrefix).toBe(face.prefix);
    expect(anchors.signerDid?.toLowerCase().replace(/^0x/, "")).toBe(face.rootKey);
    expect(anchors.personaGroupId).not.toBe(face.group);
    expect(faceCatalogDocUrl((await readFaceAddressSecret(anchors.personaGroupId))!), "the card alone finds the face's catalog").toBe(face.catalog);
    expect(face.relation, "setup: the first founding pinned a relation").toMatch(/^[0-9a-f-]{36}$/);
    expect(await relationOf(1), "the wikis it shared go on answering to their names, which grow from the relation").toBe(face.relation);
    expect(a.keys.get(1)!.relation, "CONTROL: another face of the same card pins another").not.toBe(face.relation);
    const atomKey = faceAtomKeyFromSeed((await loadFaceAtomOfGroup(anchors.personaGroupId))!, anchors.personaGroupId).key;
    expect(atomKey).not.toBe(face.atomKey);
    expect(existsSync(join(hiveDir(larDataDir(), atomKey), "archive")), "its archive rests in its own hive").toBe(true);
    const here = await loadVesselVerifyingKey();
    expect(here).not.toBe(a.vesselKey);
    expect(JSON.stringify(anchors.deviceEdge).toLowerCase()).toContain(atomKey.toLowerCase());
    expect(JSON.stringify(anchors.deviceEdge).toLowerCase()).not.toContain(here.toLowerCase());
    expect(JSON.stringify(anchors.deviceEdge).toLowerCase()).not.toContain(face.atomKey.toLowerCase());
    expect(JSON.stringify(anchors.deviceEdge).toLowerCase()).not.toContain(a.vesselKey.toLowerCase());
    // The board holds the inception alone: the card grows the root's own first event and no later one.
    expect((await withRepo((repo) => readLocalPersonaKelChain(repo, face.prefix))).map((e) => e.seq)).toEqual([0]);
    expect(pendingStands(), "the pending record leaves once the face stands lit").toBe(false);
    // THE NEW FILES ARE THE FACE'S OWN RECORDS: the root, its roster line, its anchors and its veil; no record of a key bag.
    const landed = identityNames().filter((n) => !heldBefore.includes(n));
    expect(landed.length, "setup: the restore landed records").toBeGreaterThan(0);
    expect(landed.filter((n) => /content|memory|bag|key-version|keyversion|wrap/i.test(n)), `landed records: ${landed.join(", ")}`).toEqual([]);

    // A second restore over it refuses, and moves nothing.
    const before = homeTree();
    expect(await refusalOf(restoreFaceFromCard({ code: a.code, face: named(a, 0), as: 2, withRepo }))).toBe("face-already-held");
    expect(homeTree()).toBe(before);
  });

  test("C2 — a malformed code, no name, a wrong name and another card each refuse before any write; each face lands under its own name", async () => {
    const a = await cardOfDestroyedVessel("a");
    await foundVessel("b");
    const before = homeTree();
    const restore = (code: string, face: FaceNamed, as = 1): Promise<string> => refusalOf(restoreFaceFromCard({ code, face, as, withRepo }));
    const [zero, one] = [a.keys.get(0)!, a.keys.get(1)!];
    // A slipped character: the checksum catches it.
    const slipped = (a.code[0] === "0" ? "1" : "0") + a.code.slice(1);
    expect(await restore(slipped, named(a, 0))).toBe("card-malformed");
    expect(await restore("not a card", named(a, 0))).toBe("card-malformed");
    expect(await restore(a.code, {})).toBe("face-unnamed");
    expect(await restore(a.code, named(a, 0), -1)).toBe("face-unnamed");
    expect(await restore(coldKeyCode(new Uint8Array(32).fill(3)), named(a, 0))).toBe("card-another-face");
    expect(await restore(a.code, { verifyingKey: (await testFaceCard(3)).root.verifyingKey })).toBe("card-another-face");
    // A name with a prefix of one face and a key of the other.
    expect(await restore(a.code, { verifyingKey: zero.rootKey, prefix: one.prefix })).toBe("card-another-face");
    expect(homeTree()).toBe(before);
    expect(pendingStands()).toBe(false);
    expect([...CARD_REFUSALS]).toEqual(["card-malformed", "face-unnamed", "card-another-face"]);

    // CONTROLS: by key (with the 0x spelling and the capitals a transcription adds), and by prefix.
    expect(await restore(` ${a.code.toUpperCase()} `, { verifyingKey: `0x${zero.rootKey.toUpperCase()}` })).toBe("LANDED");
    expect(await restore(a.code, { prefix: one.prefix }, 2)).toBe("LANDED");
    expect((await loadIdentityAnchors(1))?.personaKelPrefix).toBe(zero.prefix);
    expect((await loadIdentityAnchors(2))?.personaKelPrefix).toBe(one.prefix);
  });

  test("C3 — a board that holds a rotation away from the root refuses `root-superseded` and moves nothing", async () => {
    const a = await cardOfDestroyedVessel("a");
    const face = a.keys.get(0)!;
    // The face's own recovery key (off the same card) rotates a fresh operating key in beneath the fixed prefix.
    await foundVessel("b");
    const body = await buildCardBody({ code: a.code, face: named(a, 0), as: 1 });
    expect(body.addressSecret).toBe(grownFace(face.rootKey).name.replace(/^0x/, ""));
    const { recovery } = grownFace(face.rootKey);
    const fresh = Uint8Array.from({ length: 32 }, (_, i) => (i * 7 + 41) & 0xff);
    const rotated = await attestAndRotate({
      head: body.kel[0]!, freshOpKeyDid: `0x${hex(await ed.getPublicKeyAsync(fresh))}`, recoveryContactKeys: [recovery.verifyingKey], recoveryThreshold: 1,
      recoveryContactSigners: [{ signer: recovery.verifyingKey, sign: (bytes) => ed.signAsync(bytes, recovery.seed).then(hex) }],
    });
    if (!rotated.ok) throw new Error(`setup: the rotation refused: ${rotated.reason}`);
    const newer: PersonaKelEvent[] = [body.kel[0]!, rotated.event];
    expect(newer[1]!.prefix, "setup: the rotation stands under the card's own prefix").toBe(face.prefix);

    await withRepo((repo) => seatLocalPersonaKelChain(repo, newer));
    const boarded = homeTree();
    expect(await refusalOf(restoreFaceFromCard({ code: a.code, face: named(a, 0), as: 1, withRepo }))).toBe("root-superseded");
    expect(homeTree()).toBe(boarded);
    expect(pendingStands()).toBe(false);
    expect((await listPersonaRosterLines()).length).toBe(1);
    expect(await loadIdentityAnchors(1)).toBeNull();

    // CONTROL: a board that holds the inception alone lands, and says its head came off the board.
    await foundVessel("c");
    await withRepo((repo) => seatLocalPersonaKelChain(repo, [body.kel[0]!]));
    const landed = await restoreFaceFromCard({ code: a.code, face: named(a, 0), as: 1, withRepo });
    expect(landed.checked).toEqual({ seq: 0, from: "board" });
  });
});
