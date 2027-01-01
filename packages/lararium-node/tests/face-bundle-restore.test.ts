/**
 * face-bundle-restore — a face returns from its bundle onto a fresh vessel as a RECOVERY ACT, on the real doors.
 *
 * Every act runs the real founding (`runInit`), the real face rite (`runFoundTheFace`), the real cut and the real
 * restore over real stores under scratch roots. Vessel A founds, lights a face and cuts; A's whole home gets
 * destroyed; vessel B founds fresh and restores.
 *
 *   R1  the restored face stands on B under the SAME fixed prefix and signer name, at a NEW seat: another key
 *       group, another veil, a device edge for B's own key. The carried records land; the pending record leaves.
 *   R2  a second restore over the face refuses `face-already-held`, and moves nothing.
 *   R3  an altered body, and another bundle's key, refuse `bundle-refused` before any field reads.
 *   R4  a body whose own parts disagree refuses `bundle-inconsistent`: a roster line for another key, a signer
 *       name for another key, a prefix the root does not derive, a key history from another root.
 *   R5  `root-superseded`: a carried history whose head names another operating key; and a board that holds a
 *       newer head than the bundle carried.          control: the same bundle over a board that holds none lands
 *   R6  every preflight refusal lands before any write: a roster line for another key at the index, an orphan
 *       root under another key, a lit face at the index, a proof key record under other bytes, no founded place.
 *   R7  a restore that stops after its commit record completes when the same restore runs again, from the record.
 *       A pending record of another face refuses `restore-pending`.
 *   R8  a restore lands additively: a name this vessel holds stays.
 *   R9  a history longer than its inception seats whole on the fresh vessel's board: a contested rotation the
 *       face vetoed stays vetoed.                    control: the open contest alone refuses `root-superseded`
 *   R10 a restore after recovery contact enrolment: a bundle cut after the face enrolled carries its set, lands, and seats
 *       the face's sealed set record at the target index; a bundle cut BEFORE the enrolment still restores over a
 *       board that holds the enrolment, and says the set rode no bundle. A recovery contacts' rotation that moves the set
 *       cuts both off (`root-superseded`); a carried set its own log does not commit refuses `bundle-inconsistent`;
 *       a carried key another face of this vessel guards with refuses `recovery-contact-key-serves-another-face`; a set
 *       record at the target under another set refuses `record-conflict`. Each refusal lands before any write.
 *   R11 a restored face stands PROVISIONAL: the restore lands the mark beside the root, an enrolment refuses
 *       `face-provisional` on its own door and through the sealed act door, and names who could confirm. A view
 *       refuses by name where it reads as none, names another face, fails its signature, names a key that stands as
 *       no such party (a chair this vessel holds among them), names a sibling (owed), or disagrees with the head;
 *       each refusal keeps the mark. A recovery contact's own agreeing view lifts it.
 *                                                    control: a face this vessel founded carries no mark
 *
 * Scratch roots, synthetic names and keys. Canon: lar:///ha.ka.ba/lararium/mesh/custody#/the-restore
 */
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
import { faceLogViewLine, signFaceLogView } from "@lararium/mesh/face-log-view";
import { canonicalJsonBytes, hex } from "@lararium/mesh/crypto";
import { coldKeySeedFromCode } from "@lararium/mesh/cold-key-card";
import { sealKeySetHash } from "@lararium/mesh/wax-stamp";
import {
  recoverySetCommitment,
  foldPersonaContests,
  mintPersonaInception,
  mintVeto,
  type PersonaKelEvent,
} from "@lararium/mesh/persona-kel";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { recoveryContactRegistrationCard } from "@lararium/mesh/recovery-registration";
import { mintBundleKey, openFaceBundleBody, readFaceBundleBody, sealFaceBundleBody, type FaceBundleBody } from "@lararium/mesh/face-bundle";
import { mintHandleInception, type HandleKelEvent } from "@lararium/mesh/handle-kel";
import { faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { signHandleCard, type HandleCard } from "@lararium/mesh/handle-card";
import { closedCircleOf } from "@lararium/mesh/face-devices";
import { faceDevicesRecord } from "@lararium/mesh/face-devices-record";
import * as init from "../src/commands/init.js";
import * as rejoin from "../src/face-rejoin.js";
import { facePlaneUrl, loadFaceFold } from "../src/commands/intent.js";
import { removeCustodyRecord, seatedCustody, unseatCustody, writeCustodyRecord } from "../src/custody-seat.js";
import { cutFaceBundle } from "@lararium/keyhive/face-bundle-cut";
import { cutShoreHere } from "../src/cut-shore-here.js";
import { RESTORE_REFUSALS, RestoreRefused, type RestoreCard } from "@lararium/keyhive/face-restore-read";
import { restoreFaceBundle as restoreBeside } from "../src/face-bundle-restore.js";
import { FACE_PROOF_KEY_FILE, storeFaceProofKey } from "../src/face-key-custody.js";
import { faceRecordNames } from "./face-paths.js";
import { recoveryContactOffer, recoveryContactSetFile, readRecoveryContactSet, recoveryContactStanding, runRecoveryContactEnrolment, signRecoveryContactEnrolment } from "../src/recovery-contact-enrolment.js";
import { ConfirmRefused, FaceProvisional, chairLogView, confirmProvisional, readProvisionalMark, refuseWhileProvisional } from "../src/face-provisional.js";
import { readNexusDoc } from "../src/nexus-doc.js";
import { readFaceAddressSecret } from "../src/fleet-join-custody.js";
import { SealedActRefused, runSealedAct } from "../src/sealed-acts.js";
import { loadIdentityAnchors, persistIdentityAnchors } from "../src/identity-anchors.js";
import { loadFaceAtomOfGroup } from "../src/face-atom-store.js";
import {
  listPersonaRosterLines, loadVesselVerifyingKey, makeNodePersonaDeclarationStore,
  makeNodePersonaPetnameStore,
} from "../src/node-vessel-identity.js";
import { ownedStore, vesselPlace } from "../src/owned-store.js";
import { readLocalPersonaKelChain, readLocalPersonaKelEvents, seatLocalPersonaKelChain } from "../src/local-persona-kel.js";
import { RESTORE_PENDING_FILE } from "../src/vault-carriers.js";
import { larDataDir, larIdentityDir, larSealHome } from "../src/vessel-paths.js";
import { direct } from "./direct-store.js";
import { foundDirect, seatSeedCharter, TEST_PASSPHRASE } from "./found-route.js";
import { FsCustodyIo } from "../src/custody-io.js";
import { unlockCustody } from "../src/custody-session.js";
import { openFaceTree } from "../src/face-custody.js";
import { FIXTURE_PASSPHRASE, seatScratchCustody } from "./custody-seat-fixture.js";
import { nodeSessionDoor } from "../src/uds-session-door.js";
import { SessionTable, sessionBinding } from "@lararium/mesh/session-contract";
import { addressOfDocument } from "@lararium/mesh/automerge-repo";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import { homesOf } from "@lararium/keyhive/repo-homes";
import { save } from "@automerge/automerge";
import type { AutomergeUrl, Repo } from "@automerge/automerge-repo";
import { bytesToBase64 } from "@lararium/mesh/keeper-wire";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { landStoodDocument } from "@lararium/mesh/stood-document";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { writeHandleAnnounce } from "@lararium/mesh/handle-announce";
import { followIn } from "@lararium/mesh/people-book";
import { chainHeard } from "@lararium/mesh/people-heard";
import type { FaceBook } from "@lararium/keyhive/face-book";
import { grownFace } from "./support/test-face-card.js";
import { backupDoorHere, bookHere, cardOfRoot, hiveHere } from "./support/face-circle-here.js";

const REPO_GENESIS = join(import.meta.dirname, "..", "..", "..", "genesis");
const foundFace = direct(init.runFoundTheFace);
/** A restore beside the card that grew the bundle's face; `card: null` hands none. */
const restoreFaceBundle = (args: Omit<Parameters<typeof restoreBeside>[0], "card"> & { readonly card?: RestoreCard | null }) => {
  const { card, ...rest } = args, plain = openFaceBundleBody(args.sealedBody, args.bundleKey), body = plain && readFaceBundleBody(plain);
  const held = card === undefined && body ? cardOfRoot(body.root.verifyingKey) : card;
  return restoreBeside({ ...rest, ...(held ? { card: held } : {}) });
};
const withRepo = async <T>(act: Parameters<typeof ownedStore<T>>[2]): Promise<T> => ownedStore(larDataDir(), await vesselPlace(), act);
const secretOf = (fill: number): Uint8Array => Uint8Array.from({ length: 32 }, (_, i) => (i * 7 + fill) & 0xff);
const publicOf = async (secret: Uint8Array): Promise<string> => hex(await ed.getPublicKeyAsync(secret));

const roots: string[] = [];
const priorRoot = process.env["LAR_ROOT"];
/** Leave the standing root: lock and unseat its custody. The root's files stay until `destroy`. */
async function leave(): Promise<void> {
  const holder = seatedCustody();
  if (holder) { await holder.lock(); unseatCustody(holder); }
}
/**
 * Found a fresh vessel under a fresh scratch root and stand in it, unlocked: a HEARTH by default (the place, its
 * seed charter and persona zero's face, as the Stable founding act stands one), its seed charter alone with no face
 * lit yet (`"charter"`), or a bare place (`"place"`).
 */
async function foundVessel(label: string, as: "hearth" | "charter" | "place" = "hearth"): Promise<string> {
  await leave();
  const root = mkdtempSync(join(tmpdir(), `lar-restore-${label}-`));
  roots.push(root);
  process.env["LAR_ROOT"] = root;
  cpSync(REPO_GENESIS, join(root, "genesis"), { recursive: true });
  await foundDirect({ storageDir: larDataDir(), genesisDir: join(root, "genesis") });
  if (as !== "place") await seatSeedCharter({ name: `${label}-keeper` });
  if (as === "hearth") await foundFace({ genesisDir: join(root, "genesis"), handleIndex: 0 });
  return root;
}
afterEach(async () => {
  vi.restoreAllMocks();
  await leave();
  if (priorRoot === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = priorRoot;
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

async function cardOf(fill: number, glamour: string): Promise<HandleCard> {
  const seed = new Uint8Array(32).fill(fill);
  const did = `0x${await publicOf(seed)}`;
  const chain: HandleKelEvent[] = [mintHandleInception(did, did, "ab".repeat(32), `hkeynext-${"cd".repeat(32)}`)];
  return signHandleCard({ nym: chain[0]!.prefix, chain, glamour, parents: [], standing: null, fleetProof: null }, (b) => ed.signAsync(b, seed).then(hex));
}

interface Cut {
  readonly sealedBody: Uint8Array; readonly bundleKey: Uint8Array; readonly body: FaceBundleBody;
  readonly rootKey: string; readonly prefix: string; readonly group: string; readonly atomKey: string; readonly vesselKey: string;
  /** The working address the face derived on A for one wiki, from the address secret A held. */
  readonly workingUrl: string;
  /** The custody keys of A as A held them, read before A was destroyed: the face's FCK and the node key (S). */
  readonly heldKeys: { readonly fck: Uint8Array; readonly nodeKey: Uint8Array; readonly custodyId: string };
  /** Where the face enrolled recovery contacts before the cut: the bundle cut BEFORE that enrolment, each recovery contact's own half, and A's board after it. */
  readonly enrolled?: {
    readonly early: { readonly sealedBody: Uint8Array; readonly bundleKey: Uint8Array; readonly body: FaceBundleBody };
    readonly recoveryContacts: readonly { readonly code: string; readonly recoveryPubKey: string }[];
    readonly kel: readonly PersonaKelEvent[];
  };
}
/** The face's FCK and the node key as the standing vessel's trees open them under the test route: what a bundle must never carry. */
async function readHeldKeys(): Promise<{ fck: Uint8Array; nodeKey: Uint8Array; custodyId: string }> {
  const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
  const io = new FsCustodyIo(homes);
  const creds = [{ kind: "passphrase" as const, passphrase: TEST_PASSPHRASE }, { kind: "passphrase" as const, passphrase: FIXTURE_PASSPHRASE }];
  const standing = (await seatedCustody()!.faceStanding({ ordinal: 0 }))!;
  const face = await openFaceTree({ io, homes, custodyId: standing.custodyId, credentials: creds });
  const node = await unlockCustody({ io, homes, credentials: creds });
  if (face.reading !== "opens" || node.reading !== "opens") throw new Error(`the fixture's trees do not open under the test routes: face ${face.reading}, node ${node.reading}`);
  return { fck: Uint8Array.from(face.fck), nodeKey: Uint8Array.from(node.treeKey), custodyId: standing.custodyId };
}

/** Cut face 0's bundle on the standing vessel under a fresh key, its circle read off its own hive. */
async function cutHere(): Promise<{ sealedBody: Uint8Array; bundleKey: Uint8Array; body: FaceBundleBody; people: number | null }> {
  const bundleKey = mintBundleKey();
  const cut = await cutFaceBundle({
    face: 0, bundleKey,
    door: backupDoorHere(withRepo), shore: cutShoreHere(undefined),
  });
  return { people: cut.carries.people, sealedBody: cut.sealedBody, bundleKey, body: readFaceBundleBody(openFaceBundleBody(cut.sealedBody, bundleKey)!)! };
}
/**
 * Found vessel A, light a face, give it names, a proof key and a recognised friend, cut its bundle, and DESTROY A.
 * With `recovery contacts` above zero the face first cuts an early bundle, then enrols that many recovery contacts at that
 * threshold by its typed first event, and cuts after.
 */
async function cutOnDestroyedVessel(label: string, faceLabel = "the gardener", proofFill = 3, recoveryContacts = 0): Promise<Cut> {
  const root = await foundVessel(label);
  const rootKey = (await listPersonaRosterLines()).find((l) => l.handleIndex === 0)!.verifyingKey;
  await (await makeNodePersonaPetnameStore()).set(0, faceLabel);
  await (await makeNodePersonaDeclarationStore()).set(0, { handle: `${faceLabel}-handle`, seat: true, chair: "CHAIR-ON-A" });
  const proof = secretOf(proofFill);
  await storeFaceProofKey({ faceKey: await publicOf(proof), nexus: "nexus-test-one" }, proof, 0);
  const anchors = (await loadIdentityAnchors(0))!;
  let enrolled: Cut["enrolled"];
  if (recoveryContacts > 0) {
    const early = await cutHere();
    const offers = await Promise.all(Array.from({ length: recoveryContacts }, () => recoveryContactOffer(anchors.personaKelPrefix!)));
    const lines = offers.map((o) => o.offer);
    await withRepo(async (repo) => {
      const head = (await recoveryContactStanding(repo, 0)).head!;
      const recovery = await signRecoveryContactEnrolment({ head, offers: lines, threshold: 2, recoverySeed: grownFace(rootKey).recovery.seed });
      return runRecoveryContactEnrolment({ repo, handleIndex: 0, offers: lines, threshold: 2, recovery });
    });
    enrolled = {
      early, recoveryContacts: offers.map((o) => ({ code: o.code, recoveryPubKey: o.recoveryPubKey })),
      kel: await withRepo((repo) => readLocalPersonaKelChain(repo, anchors.personaKelPrefix!)),
    };
  }
  const cut = await cutHere();
  const heldKeys = await readHeldKeys();
  const out: Cut = {
    ...cut, heldKeys, rootKey, prefix: anchors.personaKelPrefix!, group: anchors.personaGroupId,
    atomKey: faceAtomKeyFromSeed((await loadFaceAtomOfGroup(anchors.personaGroupId))!, anchors.personaGroupId).key,
    vesselKey: await loadVesselVerifyingKey(), workingUrl: await workingUrlOf(anchors.personaGroupId), ...(enrolled ? { enrolled } : {}),
  };
  // DESTROY THE SCRATCH HOME: nothing of vessel A survives but the bundle in hand.
  await leave();
  rmSync(root, { recursive: true, force: true });
  expect(existsSync(root)).toBe(false);
  return out;
}
/** The catalog address a face derives from the address secret this vessel holds for its group (a wiki's working layer rests in
 *  its realm working layer and derives from no face secret, cabal-realm#/the-working-layer). */
async function workingUrlOf(group: string): Promise<string> {
  const secret = await readFaceAddressSecret(group);
  if (!secret) throw new Error(`no address secret stands for ${group.slice(0, 12)}`);
  try { return faceCatalogDocUrl(secret); } finally { secret.fill(0); }
}
/** Seal `body` under a fresh key, as a bundle a cut would carry. */
function sealed(body: FaceBundleBody): { sealedBody: Uint8Array; bundleKey: Uint8Array } {
  const bundleKey = mintBundleKey();
  return { sealedBody: sealFaceBundleBody(canonicalJsonBytes(body), bundleKey), bundleKey };
}
const refusalOf = async (p: Promise<unknown>): Promise<string> => {
  const e = await p.then(() => null, (err: unknown) => err);
  return e === null ? "LANDED" : e instanceof RestoreRefused ? e.reason : `threw: ${(e as Error).message.slice(0, 120)}`;
};
/**
 * Every file under this root's identity home AND its storage home, by path, with a digest of its bytes: a refused
 * restore moves no sealed record and writes no document. A store's claim file comes and goes with each holder.
 */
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
const pendingStands = (): boolean => faceRecordNames().some((n) => RESTORE_PENDING_FILE.test(n));

describe("a face returns from its bundle onto a fresh vessel", () => {
  test("R1 + R2 — the restored face stands under the same prefix at a NEW seat; a second restore refuses", async () => {
    const a = await cutOnDestroyedVessel("a");
    await foundVessel("b");
    const own = (await listPersonaRosterLines())[0]!;
    expect(own.handleIndex, "CONTROL: the fresh hearth holds persona zero's root alone").toBe(0);
    expect(await loadIdentityAnchors(1)).toBeNull();

    // The fresh hearth's persona zero holds h0; the restored face lands beside it.
    const restored = await restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo });
    expect(restored.face).toEqual({ handleIndex: 1, verifyingKey: a.rootKey });
    expect(restored.prefix).toBe(a.prefix);
    expect(restored.resumed).toBe(false);
    expect(restored.checked).toEqual({ seq: 0, from: "bundle" });
    expect(restored.landed).toEqual({ faceProofKeys: 1, petname: true, handle: true });

    // THE LINEAGE RETURNED: the same root, the same fixed prefix, the same signer name.
    expect(await listPersonaRosterLines()).toEqual([own, { handleIndex: 1, verifyingKey: a.rootKey }]);
    const anchors = (await loadIdentityAnchors(1))!;
    expect(anchors.personaKelPrefix).toBe(a.prefix);
    expect(anchors.signerDid?.toLowerCase().replace(/^0x/, "")).toBe(a.rootKey);
    // The face keeps its circle; the new device stands in it under an atom and an edge of its own.
    expect(anchors.personaGroupId).toBe(a.group);
    const atomKey = faceAtomKeyFromSeed((await loadFaceAtomOfGroup(anchors.personaGroupId))!, anchors.personaGroupId).key;
    expect(atomKey).not.toBe(a.atomKey);
    // The restored face binds THIS hearth: its edge names the seed charter this vessel founded.
    expect(anchors.deviceEdge!.hearthTrueName).toBe((await loadIdentityAnchors(0))!.deviceEdge!.hearthTrueName);
    const here = await loadVesselVerifyingKey();
    expect(here).not.toBe(a.vesselKey);
    expect(JSON.stringify(anchors.deviceEdge).toLowerCase()).toContain(atomKey.toLowerCase());
    expect(JSON.stringify(anchors.deviceEdge).toLowerCase()).not.toContain(here.toLowerCase());
    expect(JSON.stringify(anchors.deviceEdge).toLowerCase()).not.toContain(a.atomKey.toLowerCase());
    expect(JSON.stringify(anchors.deviceEdge).toLowerCase()).not.toContain(a.vesselKey.toLowerCase());
    // The board holds the face's key history.
    expect((await withRepo((repo) => readLocalPersonaKelChain(repo, a.prefix))).map((e) => e.eventCid)).toEqual(a.body.kel.map((e) => e.eventCid));
    // THE CARRIED RECORDS LANDED: the names, the proof key. The seat claim and the chair label stayed behind.
    expect(await (await makeNodePersonaPetnameStore()).get(1)).toBe("the gardener");
    expect(await (await makeNodePersonaDeclarationStore()).get(1)).toEqual({ handle: "the gardener-handle" });
    expect(faceRecordNames().filter((n) => FACE_PROOF_KEY_FILE.test(n))).toHaveLength(1);
    expect(pendingStands(), "the pending record leaves once the face stands lit").toBe(false);

    // R2: a second restore over it refuses, and moves nothing.
    const before = homeTree();
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, withRepo }))).toBe("face-already-held");
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo }))).toBe("face-already-held");
    expect(homeTree()).toBe(before);
    expect(pendingStands()).toBe(false);
  });

  test("R17 — the restored face stands in the circle it had, and a word sealed before the backup opens with no other device near", async () => {
    const root = await foundVessel("a");
    const rootKey = (await listPersonaRosterLines())[0]!.verifyingKey, anchors = (await loadIdentityAnchors(0))!;
    const word = await withRepo(async (repo) => {
      const { hive } = await hiveHere(repo, 0), store = await hive.storeBorn(anchors.personaGroupId);
      return { store, sealed: (await hive.seal(store, new TextEncoder().encode("before the backup"))).bytes };
    });
    const planeAt = (ordinal: number) => withRepo(async (repo) => {
      await hiveHere(repo, ordinal);
      const url = await facePlaneUrl(await loadFaceFold(repo, undefined, { index: ordinal }, { foundingBootstrap: true })) as import("@automerge/automerge-repo").AutomergeUrl;
      return { url, heads: (await repo.find(url)).heads() };
    });
    const plane = await planeAt(0);
    const cut = await cutHere();
    const carried = [cut.body.root.signingKey, ...cut.body.faceProofKeys.map((k) => k.secret), cut.body.addressSecret!];
    expect(carried, "no device's own seed rides").not.toContain(hex((await loadFaceAtomOfGroup(anchors.personaGroupId))!));
    await leave();
    rmSync(root, { recursive: true, force: true });

    await foundVessel("b");
    const before = homeTree();
    expect(await refusalOf(restoreFaceBundle({ ...cut, as: 1, withRepo, card: null })), "the file alone seats nobody").toBe("card-absent");
    const stranger = (await listPersonaRosterLines())[0]!.verifyingKey;
    expect(await refusalOf(restoreFaceBundle({ ...cut, as: 1, withRepo, card: cardOfRoot(stranger) }))).toBe("card-another-face");
    expect(homeTree()).toBe(before);

    await restoreFaceBundle({ ...cut, as: 1, withRepo });
    const back = (await loadIdentityAnchors(1))!;
    expect(back.personaGroupId).toBe(anchors.personaGroupId);
    expect(back.circle, "the closed circle key rests on the new device, so its next backup carries it on").toMatchObject({ key: anchors.circle!.key });
    const kept = await withRepo(async (repo) => { await hiveHere(repo, 1); return closedCircleOf((await faceDevicesRecord(repo, anchors.personaGroupId)).doc()); });
    expect(kept, "and in the face's own record, so no older copy speaks before it").toEqual(back.circle);
    expect(await withRepo(async (repo) => new TextDecoder().decode((await (await hiveHere(repo, 1)).hive.open(word.store, word.sealed))!.plain))).toBe("before the backup");
    expect(await planeAt(1), "the persona plane came back as the document it was, so a device that returns merges with it").toEqual(plane);
    // CONTROL: another face of the same place opens nothing of it.
    expect(await withRepo(async (repo) => (await hiveHere(repo, 0)).hive.open(word.store, word.sealed).catch(() => null))).toBeNull();
    expect(rootKey).toBe((await listPersonaRosterLines())[1]!.verifyingKey);
  });

  test("R18 — Ana's only laptop dies: the people she follows, her word for each and the proof behind it come back with her, and she goes on from there", async () => {
    const root = await foundVessel("a"), ben = await cardOf(11, "Kiln"), cara = await cardOf(12, "Lamp");
    const follows = (nym: string, petname: string) => (mine: Parameters<Parameters<FaceBook["turnPeople"]>[0]>[0]) => followIn(mine, { nym, circle: "following", petname });
    const people = (ordinal: number) => withRepo(async (repo) => (await (await bookHere(repo, ordinal)).people("following"))!.flatMap((one) => one.people.map(({ nym, petname }) => [nym, petname])));
    const proof = emptyLarDoc();
    writeHandleAnnounce(proof, ben);
    await withRepo(async (repo) => { await (await bookHere(repo, 0)).turnPeople(follows(ben.nym, "Benny"), proof.tiddlers); });
    expect(await people(0)).toEqual([[ben.nym, "Benny"]]);
    const cut = await cutHere();
    expect(cut.people, "the cut counts who it carries").toBe(1);
    await leave();
    rmSync(root, { recursive: true, force: true });

    await foundVessel("b");
    await restoreFaceBundle({ ...cut, as: 1, withRepo });
    expect(await people(1)).toEqual([[ben.nym, "Benny"]]);
    expect(await withRepo(async (repo) => chainHeard(ben.nym, [await (await bookHere(repo, 1)).copies()]))).toEqual(ben.chain);
    const book = addressOfDocument(documentIdOfUrl(wikiLayers((await readFaceAddressSecret((await loadIdentityAnchors(1))!.personaGroupId))!, DAEMON_WIKI_SLUG).personal)!);
    const rests = await withRepo(async (repo) => { const mine = (await hiveHere(repo, 1)).key, other = (await hiveHere(repo, 0)).key, { hives } = homesOf(repo); return { mine: await hives.face(mine)!.backend.holds(book), other: await hives.face(other)!.backend.holds(book), place: await hives.place.backend.holds(book) }; });
    expect(rests, "a private book rests sealed with its own face, never at the place nor with a sister").toEqual({ mine: true, other: false, place: false });
    await withRepo(async (repo) => { await (await bookHere(repo, 1)).turnPeople(follows(cara.nym, "Cara")); });
    expect((await people(1)).map(([, petname]) => petname).sort(), "a book that came back goes on taking words").toEqual(["Benny", "Cara"]);
    expect(await people(0), "CONTROL: the other face of this place heard of nobody").toEqual([]);
  });

  test("R19 — a device asked for a backup before the names book reached it still keeps the face safe, and says the file brings nobody back", async () => {
    await foundVessel("a");
    expect((await cutHere()).people, "a book that came and names nobody").toBe(0);
    const url = wikiLayers((await readFaceAddressSecret((await loadIdentityAnchors(0))!.personaGroupId))!, DAEMON_WIKI_SLUG).personal as AutomergeUrl;
    await withRepo(async (repo) => {
      await hiveHere(repo, 0);
      const layer = await repo.find<LarDoc>(url);
      layer.change((doc) => { for (const title of Object.keys(doc.tiddlers)) delete doc.tiddlers[title]; });
      await repo.flush([layer.documentId]);
    });
    const cut = await cutHere();
    expect(cut.people, "a layer whose pages have not come").toBeNull();
    await foundVessel("b");
    await restoreFaceBundle({ ...cut, as: 1, withRepo });
    expect((await loadIdentityAnchors(1))!.signerDid).toBe(cut.body.anchors.signerDid);
    // No other device may ever come, so the restored face opens a book of its own: it follows somebody, and a wiki it makes gets a name.
    const ben = await cardOf(11, "Kiln");
    const told = await withRepo(async (repo) => { const book = await bookHere(repo, 1); return [await book.turnPeople((mine) => followIn(mine, { nym: ben.nym, circle: "following" })), await book.make("garden")]; });
    expect(told).toMatchObject([{ moved: true }, { id: expect.stringMatching(/^id-/) }]);
  });

  test("R20 — the laptop that held the book comes back later: one book says both friends and leads to both wikis", async () => {
    await foundVessel("a");
    const ben = await cardOf(11, "Kiln"), cara = await cardOf(12, "Lamp"), url = wikiLayers((await readFaceAddressSecret((await loadIdentityAnchors(0))!.personaGroupId))!, DAEMON_WIKI_SLUG).personal as AutomergeUrl;
    const layerAt = async (repo: Repo, ordinal: number) => { await hiveHere(repo, ordinal); return repo.find<LarDoc>(url); };
    await withRepo(async (repo) => { const book = await bookHere(repo, 0); await book.turnPeople((mine) => followIn(mine, { nym: ben.nym, circle: "following", petname: "Benny" })); await book.make("garden"); });
    const laptop = await withRepo(async (repo) => save((await layerAt(repo, 0)).doc()!));
    // The phone that cut this backup had joined a moment before: its layer stood blank, as a joining device begins it.
    const { body } = await cutHere(), circle = body.personaGroup!;
    const blank = { ...body, personaGroup: { ...circle, planes: { ...circle.planes, [url]: bytesToBase64(save(pinnedDoc(emptyLarDoc() as unknown as Record<string, unknown>))) } } };
    await foundVessel("b");
    await restoreFaceBundle({ ...sealed(blank), as: 1, withRepo });
    await withRepo(async (repo) => { const book = await bookHere(repo, 1); await book.turnPeople((mine) => followIn(mine, { nym: cara.nym, circle: "following" })); await book.make("orchard"); });
    await withRepo(async (repo) => { const layer = await layerAt(repo, 1); await landStoodDocument(repo, url, laptop); await repo.flush([layer.documentId]); });
    const both = await withRepo(async (repo) => { const book = await bookHere(repo, 1); return { people: (await book.people("following"))!.flatMap((one) => one.people.map(({ nym }) => nym)).sort(), wikis: [...(await book.words()).values()].sort() }; });
    expect(both).toEqual({ people: [ben.nym, cara.nym].sort(), wikis: ["garden", "orchard"] });
  });

  test("R16 — the bundle carries the face's address secret, so the face restored on B derives the working address it derived on A; CONTROL: a second face derives another; a bundle without the secret refuses no-address-secret before any write", async () => {
    const a = await cutOnDestroyedVessel("a");
    const other = await cutOnDestroyedVessel("other", "the potter", 5);
    expect(other.workingUrl, "CONTROL: a second face derives another secret-derived address").not.toBe(a.workingUrl);
    await foundVessel("b");
    // A bundle cut without the secret refuses by name, and moves nothing.
    const before = homeTree();
    const { addressSecret: _carried, ...bare } = a.body as FaceBundleBody & { addressSecret?: string };
    expect(await refusalOf(restoreFaceBundle({ ...sealed(bare as FaceBundleBody), as: 1, withRepo }))).toBe("no-address-secret");
    expect(homeTree()).toBe(before);
    expect(pendingStands()).toBe(false);
    // The bundle as cut lands the secret: B derives A's address for the same face, and never mints a fresh one.
    await restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo });
    const group = (await loadIdentityAnchors(1))!.personaGroupId;
    expect(await workingUrlOf(group), "one face, one secret-derived address on every device that wears it").toBe(a.workingUrl);
    expect(await workingUrlOf((await loadIdentityAnchors(0))!.personaGroupId), "CONTROL: B's own persona zero derives its own").not.toBe(a.workingUrl);
  });

  test("R12 — a bundle carries no bare face key and no node key, in any form; the scan proves itself on a planted key first", async () => {
    const a = await cutOnDestroyedVessel("a");
    const forms = (k: Uint8Array): string[] => [Buffer.from(k).toString("hex"), Buffer.from(k).toString("base64")];
    const bodyText = JSON.stringify(a.body);
    const rawBytes = Buffer.from(a.sealedBody).toString("latin1");
    const carries = (k: Uint8Array): boolean => forms(k).some((f) => bodyText.includes(f)) || rawBytes.includes(Buffer.from(k).toString("latin1"));
    // KNOWN POSITIVE: the same scan over a body that carries the key finds it.
    const planted = JSON.stringify({ ...a.body, planted: Buffer.from(a.heldKeys.fck).toString("hex") });
    expect(forms(a.heldKeys.fck).some((f) => planted.includes(f))).toBe(true);
    expect(carries(a.heldKeys.fck)).toBe(false);
    expect(carries(a.heldKeys.nodeKey)).toBe(false);
    expect(bodyText).not.toContain(a.heldKeys.custodyId);
  });

  test("R13 — a restore opens no sibling: with the sibling face LOCKED the face still returns, and the sibling's ciphertext stays byte-identical", async () => {
    const a = await cutOnDestroyedVessel("a");
    await foundVessel("b");
    const holder = seatedCustody()!;
    const sibling = (await holder.faceStanding({ ordinal: 0 }))!;
    const siblingBytes = (): string => {
      const h = createHash("sha256");
      const dir = join(larIdentityDir(), "faces", sibling.custodyId);
      for (const name of readdirSync(dir).sort()) h.update(name).update(readFileSync(join(dir, name)));
      return h.digest("hex");
    };
    const before = siblingBytes();
    await holder.lockFace(sibling.custodyId);                                     // the sibling rests shut for the whole restore
    expect(holder.unlockedFaces()).toEqual([]);
    const restored = await restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo });
    expect(restored.face).toEqual({ handleIndex: 1, verifyingKey: a.rootKey });
    expect(holder.unlockedFaces().includes(sibling.custodyId)).toBe(false);       // the restore opened nothing of the sibling
    expect(siblingBytes()).toBe(before);                                     // and moved nothing of it
  });

  test("R3 + R4 — an altered body, another key, and a body whose own parts disagree each refuse by name before any write", async () => {
    const a = await cutOnDestroyedVessel("a");
    const other = await cutOnDestroyedVessel("other", "the potter", 5);
    await foundVessel("b");
    const before = homeTree();
    // R3: one altered bit; another bundle's key.
    const bent = Uint8Array.from(a.sealedBody);
    bent[bent.length - 1] = bent[bent.length - 1]! ^ 0x01;
    expect(hex(bent)).not.toBe(hex(a.sealedBody));
    expect(await refusalOf(restoreFaceBundle({ sealedBody: bent, bundleKey: a.bundleKey, withRepo }))).toBe("bundle-refused");
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: other.bundleKey, withRepo }))).toBe("bundle-refused");
    // R4: each relation, bent one at a time, under a body that still seals and reads as a body.
    const bends: Array<[string, (b: FaceBundleBody) => FaceBundleBody]> = [
      ["a roster line for another key", (b) => ({ ...b, rosterLine: { ...b.rosterLine, verifyingKey: other.rootKey } })],
      ["a root key its seed does not derive", (b) => ({ ...b, root: { ...b.root, verifyingKey: other.rootKey }, rosterLine: { ...b.rosterLine, verifyingKey: other.rootKey } })],
      ["a signer name for another key", (b) => ({ ...b, anchors: { ...b.anchors, signerDid: `0x${other.rootKey}` } })],
      ["a prefix the root does not derive", (b) => ({ ...b, anchors: { ...b.anchors, personaKelPrefix: other.prefix } })],
      ["a key history from another root", (b) => ({ ...b, kel: other.body.kel })],
      ["no key history", (b) => ({ ...b, kel: [] })],
      // A body made to agree with itself around a key its seed does not derive: the key rides the root, the roster
      // line and the signer's name, and the prefix and the inception derive from that claimed key. The seed alone tells.
      ["a claimed key the seed does not derive, with every other part made to agree", (b) => {
        const inception = mintPersonaInception(`0x${other.rootKey}`, b.kel[0]!.recoverySetHash);
        return {
          ...b, root: { ...b.root, verifyingKey: other.rootKey }, rosterLine: { ...b.rosterLine, verifyingKey: other.rootKey },
          anchors: { signerDid: `0x${other.rootKey}`, personaKelPrefix: inception.prefix }, kel: [inception],
        };
      }],
    ];
    for (const [name, bend] of bends) {
      expect(await refusalOf(restoreFaceBundle({ ...sealed(bend(a.body)), withRepo })), name).toBe("bundle-inconsistent");
    }
    expect(homeTree()).toBe(before);
    expect(pendingStands()).toBe(false);
    // CONTROL: the unbent body, sealed the same way, lands.
    expect(await refusalOf(restoreFaceBundle({ ...sealed(a.body), as: 1, withRepo }))).toBe("LANDED");
  });

  test("R14 — an old mixed archive (one body that carries a second face's section) refuses before any write; the single-face body lands", async () => {
    const a = await cutOnDestroyedVessel("a");
    const other = await cutOnDestroyedVessel("other", "the potter", 5);
    await foundVessel("b");
    const before = homeTree();
    const mixed = { ...a.body, siblings: [other.body], petnames: [...(a.body as unknown as { petnames?: unknown[] }).petnames ?? [], other.rootKey] } as unknown as FaceBundleBody;
    const reason = await refusalOf(restoreFaceBundle({ ...sealed(mixed), withRepo }));
    expect(["bundle-refused", "bundle-inconsistent"]).toContain(reason);
    expect(homeTree()).toBe(before);
    expect(pendingStands()).toBe(false);
    expect(await refusalOf(restoreFaceBundle({ ...sealed(a.body), as: 1, withRepo }))).toBe("LANDED");   // CONTROL
  });

  test("R5 — a root the face's key history superseded refuses `root-superseded`: in the carried log, and on this vessel's own board", async () => {
    const a = await cutOnDestroyedVessel("a");
    // The face's own recovery key rotates a fresh operating key in beneath the fixed prefix.
    const recovery = grownFace(a.rootKey).recovery;
    const fresh = secretOf(41);
    const rotated = await attestAndRotate({
      head: a.body.kel[0]!, freshOpKeyDid: `0x${await publicOf(fresh)}`, recoveryContactKeys: [recovery.verifyingKey], recoveryThreshold: 1,
      recoveryContactSigners: [{ signer: recovery.verifyingKey, sign: (bytes) => ed.signAsync(bytes, recovery.seed).then(hex) }],
    });
    if (!rotated.ok) throw new Error(`setup: the rotation refused: ${rotated.reason}`);
    const newer: PersonaKelEvent[] = [...a.body.kel, rotated.event];

    await foundVessel("b");
    const before = homeTree();
    // The carried log itself names the newer head.
    expect(await refusalOf(restoreFaceBundle({ ...sealed({ ...a.body, kel: newer }), withRepo }))).toBe("root-superseded");
    expect(homeTree()).toBe(before);
    // This vessel's own board learned the newer head; the bundle carries only the history as far as its cut.
    await withRepo((repo) => seatLocalPersonaKelChain(repo, newer));
    const boarded = homeTree();
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, withRepo }))).toBe("root-superseded");
    expect(homeTree()).toBe(boarded);
    expect(pendingStands()).toBe(false);
    expect((await listPersonaRosterLines()).length).toBe(1);
    // A RECOVERY CONTACT SET GRAFTED IN: the rotation keeps the root as the operating key and commits recovery to another
    // key set. The root no longer satisfies the face's current recovery commitment, and the restore refuses.
    const grafted = await attestAndRotate({
      head: a.body.kel[0]!, freshOpKeyDid: `0x${a.rootKey}`, recoveryContactKeys: [recovery.verifyingKey], recoveryThreshold: 1,
      recoveryContactSigners: [{ signer: recovery.verifyingKey, sign: (bytes) => ed.signAsync(bytes, recovery.seed).then(hex) }],
      next: { recoveryContacts: [recoveryContactRegistrationCard("contact-a", await publicOf(secretOf(51)), "a recovery contact")], threshold: 1 },
    });
    if (!grafted.ok) throw new Error(`setup: the graft refused: ${grafted.reason}`);
    await foundVessel("grafted");
    expect(await refusalOf(restoreFaceBundle({ ...sealed({ ...a.body, kel: [...a.body.kel, grafted.event] }), withRepo }))).toBe("root-superseded");

    // A FORK: two verified rotations claim one seat. The one reader settles no fork by order and stops before the
    // seat, so its lineage still heads at the inception; the restore refuses the forked history all the same.
    const rival = await attestAndRotate({
      head: a.body.kel[0]!, freshOpKeyDid: `0x${await publicOf(secretOf(47))}`, recoveryContactKeys: [recovery.verifyingKey], recoveryThreshold: 1,
      recoveryContactSigners: [{ signer: recovery.verifyingKey, sign: (bytes) => ed.signAsync(bytes, recovery.seed).then(hex) }],
    });
    if (!rival.ok) throw new Error(`setup: the rival rotation refused: ${rival.reason}`);
    await foundVessel("forked");
    await withRepo((repo) => seatLocalPersonaKelChain(repo, [...newer, rival.event]));
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, withRepo }))).toBe("root-superseded");
    expect((await listPersonaRosterLines()).length).toBe(1);
    // An event that does not verify moves nothing: a rotation no recovery key signed, planted on the board, refuses
    // nobody. The board holds no event of the lineage, so the check says it read its head off the bundle.
    await foundVessel("planted");
    await withRepo((repo) => seatLocalPersonaKelChain(repo, [{ ...rotated.event, rotationSigs: [] }]));
    expect((await restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo })).checked).toEqual({ seq: 0, from: "bundle" });
    // A board that holds the lineage's own head says so.
    await foundVessel("boarded");
    await withRepo((repo) => seatLocalPersonaKelChain(repo, [a.body.kel[0]!]));
    expect((await restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo })).checked).toEqual({ seq: 0, from: "board" });
    // CONTROL: the same bundle on a vessel whose board holds no newer head lands.
    await foundVessel("c");
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo }))).toBe("LANDED");
  });

  test("R6 — every preflight refusal lands before any write", async () => {
    const a = await cutOnDestroyedVessel("a");
    const other = await cutOnDestroyedVessel("other", "the potter", 5);

    // No founded place: custody stands seated under a scratch root, and no vessel got founded there.
    await leave();
    const bare = await seatScratchCustody("restore-unfounded");
    try {
      expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, withRepo: () => { throw new Error("no store opens for an unfounded place"); } }))).toMatch(/^(place-unfounded|threw: no store opens)/);
    } finally { await bare.drop(); }

    // A PLACE WITH NO SEED CHARTER holds no hearth for the restored face to bind to.
    await foundVessel("place", "place");
    let before = homeTree();
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, withRepo }))).toBe("no-hearth");
    expect(homeTree()).toBe(before);

    // A roster line for another key at the index: persona zero's own root, which the seed charter's seat claim stands for.
    await foundVessel("b", "charter");
    before = homeTree();
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, withRepo }))).toBe("roster-names-another-key");
    expect(homeTree()).toBe(before);

    // A lit face at the index (another face, restored there first, beside persona zero).
    await foundVessel("c");
    expect(await refusalOf(restoreFaceBundle({ sealedBody: other.sealedBody, bundleKey: other.bundleKey, as: 1, withRepo }))).toBe("LANDED");
    before = homeTree();
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo }))).toBe("roster-names-another-key");
    // CONTROL: beside the lit faces, at a free index, the same bundle lands as a compartment.
    expect(homeTree()).toBe(before);
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 2, withRepo }))).toBe("LANDED");
    expect((await loadIdentityAnchors(2))?.personaKelPrefix).toBe(a.prefix);

    // AN ADMITTED FACE holds anchors at its index and no root: the index stands lit, with no roster line to name.
    await foundVessel("lit");
    await persistIdentityAnchors({ personaGroupId: "an-admitted-group", meshCabalDocIdHex: "an-admitted-cabal" }, 1);
    before = homeTree();
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo }))).toBe("index-held");
    expect(homeTree()).toBe(before);

    // AN ORPHAN ROOT under another key: a root record with no roster line (an act that stopped between its two writes).
    await foundVessel("orphan", "charter");
    expect(await removeCustodyRecord("identity", ".persona-roster-h0.json")).toBe(true);
    expect(await listPersonaRosterLines()).toEqual([]);
    before = homeTree();
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, withRepo }))).toBe("orphan-names-another-key");
    expect(homeTree()).toBe(before);

    // A NAMES RECORD THAT STANDS AND DOES NOT READ WHOLE refuses by its own name before the commit record: the landing
    // meets no record the preflight has not already read.
    await foundVessel("torn");
    await seatedCustody()!.writeRecord("identity", ".persona-petnames-h1.json", new TextEncoder().encode("{ this record reads as no map"));
    before = homeTree();
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo }))).toMatch(/^threw: custody record identity\/\.persona-petnames.*reads malformed/);
    expect(homeTree()).toBe(before);
    expect(pendingStands()).toBe(false);

    // A face at an index above zero on a hearth whose founding face never lit (its seed charter stands alone).
    await foundVessel("d", "charter");
    before = homeTree();
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 2, withRepo }))).toBe("founding-face-unlit");
    // A proof key record under other bytes for the same face at the same Nexus.
    await foundVessel("e");
    const clash = secretOf(9);
    await storeFaceProofKey({ faceKey: await publicOf(clash), nexus: "nexus-test-one" }, clash, 1);
    before = homeTree();
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo }))).toBe("record-conflict");
    expect(homeTree()).toBe(before);
    expect(pendingStands()).toBe(false);
    expect([...RESTORE_REFUSALS]).toEqual([
      "bundle-refused", "bundle-inconsistent", "root-superseded", "face-already-held", "restore-pending", "place-unfounded",
      "founding-face-unlit", "no-hearth", "index-held", "roster-names-another-key", "orphan-names-another-key", "record-conflict",
      "recovery-contact-key-serves-another-face", "hearth-stands", "no-address-secret", "card-absent", "card-another-face",
    ]);
  });

  test("R9 — a history that holds more than its inception seats whole on the fresh vessel's board: a contested rotation the face vetoed stays vetoed", async () => {
    const a = await cutOnDestroyedVessel("a");
    const seed = Uint8Array.from(Buffer.from(a.body.root.signingKey, "hex"));
    const recovery = grownFace(a.rootKey).recovery;
    // A rotation lands provisional, open to contest; the standing operating key (the root) vetoes it.
    const contested = await attestAndRotate({
      head: a.body.kel[0]!, freshOpKeyDid: `0x${await publicOf(secretOf(43))}`, recoveryContactKeys: [recovery.verifyingKey], recoveryThreshold: 1,
      recoveryContactSigners: [{ signer: recovery.verifyingKey, sign: (bytes) => ed.signAsync(bytes, recovery.seed).then(hex) }],
      provisional: true,
    });
    if (!contested.ok) throw new Error(`setup: the provisional rotation refused: ${contested.reason}`);
    const veto = await mintVeto({ contested: contested.event, standing: a.body.kel[0]!, sign: (bytes) => ed.signAsync(bytes, seed).then(hex) });

    // CONTROL: the open contest alone, with no veto, refuses: its newest event names another operating key.
    await foundVessel("open");
    expect(await refusalOf(restoreFaceBundle({ ...sealed({ ...a.body, kel: [...a.body.kel, contested.event] }), withRepo }))).toBe("root-superseded");

    // A cut carries the LINEAGE its board's fold verified: the inception, then the veto that took the contested seat.
    await foundVessel("b");
    const restored = await restoreFaceBundle({ ...sealed({ ...a.body, kel: [...a.body.kel, veto] }), as: 1, withRepo });
    expect(restored.checked.seq).toBe(1);
    // The fresh vessel's board holds the WHOLE carried lineage, the veto among it.
    expect((await withRepo((repo) => readLocalPersonaKelEvents(repo, a.prefix))).map((e) => e.eventCid).sort()).toEqual([a.body.kel[0]!.eventCid, veto.eventCid].sort());
    // So a copy of the killed rotation arriving later moves nothing here: the fold still heads at the veto, under the root.
    await withRepo((repo) => seatLocalPersonaKelChain(repo, [contested.event]));
    const fold = foldPersonaContests((await withRepo((repo) => readLocalPersonaKelEvents(repo, a.prefix))).sort((x, y) => x.seq - y.seq));
    expect(fold.fork).toBeNull();
    expect(fold.kel[fold.kel.length - 1]!.eventCid).toBe(veto.eventCid);
    expect(fold.kel[fold.kel.length - 1]!.opKeyDid.toLowerCase().replace(/^0x/, "")).toBe(a.rootKey);
  });

  test("R7 — a restore that stops after its commit record completes when it runs again; another face's pending record refuses", async () => {
    const a = await cutOnDestroyedVessel("a");
    const other = await cutOnDestroyedVessel("other", "the potter", 5);
    await foundVessel("b");
    // The face rite fails once, after the commit record and the records landed.
    const real = rejoin.rejoinFaceByCard;
    const rite = vi.spyOn(rejoin, "rejoinFaceByCard").mockImplementationOnce(async () => { throw new Error("the rite stopped"); });
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo }))).toBe("threw: the rite stopped");
    expect(pendingStands(), "the commit record stands: this restore owes its rest").toBe(true);
    expect(await loadIdentityAnchors(1)).toBeNull();
    // Another face's restore refuses while this one stands pending.
    expect(await refusalOf(restoreFaceBundle({ sealedBody: other.sealedBody, bundleKey: other.bundleKey, as: 2, withRepo }))).toBe("restore-pending");
    // The same face under ANOTHER index refuses too: the pending restore completes where it committed.
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 3, withRepo }))).toBe("restore-pending");
    expect(pendingStands()).toBe(true);
    // ANOTHER CUT of the same face that carries a newer head refuses the resume: the check reads the handed
    // bundle's log beside the record's own.
    const recovery = grownFace(a.rootKey).recovery;
    const rotated = await attestAndRotate({
      head: a.body.kel[0]!, freshOpKeyDid: `0x${await publicOf(secretOf(53))}`, recoveryContactKeys: [recovery.verifyingKey], recoveryThreshold: 1,
      recoveryContactSigners: [{ signer: recovery.verifyingKey, sign: (bytes) => ed.signAsync(bytes, recovery.seed).then(hex) }],
    });
    if (!rotated.ok) throw new Error(`setup: the rotation refused: ${rotated.reason}`);
    expect(await refusalOf(restoreFaceBundle({ ...sealed({ ...a.body, kel: [...a.body.kel, rotated.event] }), withRepo }))).toBe("root-superseded");
    expect(await loadIdentityAnchors(1)).toBeNull();
    // The same restore again completes, from the record.
    rite.mockImplementation(real);
    const again = await restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, withRepo });
    expect(again.resumed).toBe(true);
    expect(again.face).toEqual({ handleIndex: 1, verifyingKey: a.rootKey });
    expect(pendingStands()).toBe(false);
    expect((await loadIdentityAnchors(1))?.personaKelPrefix).toBe(a.prefix);
  });

  test("R8 — a restore lands additively: a name this vessel already holds stays", async () => {
    const a = await cutOnDestroyedVessel("a");
    await foundVessel("b");
    await (await makeNodePersonaPetnameStore()).set(1, "a name kept here");
    const restored = await restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo });
    expect(restored.landed.petname).toBe(false);
    expect(restored.landed.handle).toBe(true);
    expect(await (await makeNodePersonaPetnameStore()).get(1)).toBe("a name kept here");
  });

  test("R10 — a restore after recovery contact enrolment carries the face's set, and an earlier bundle still restores", async () => {
    const a = await cutOnDestroyedVessel("a", "the gardener", 3, 3);
    const { early, recoveryContacts, kel } = a.enrolled!;
    const setHash = recoverySetCommitment(a.prefix, recoveryContacts.map((g) => g.recoveryPubKey), 2);
    expect(kel.map((e) => e.kind ?? "plain"), "CONTROL: A's board heads at the typed first enrolment").toEqual(["plain", "recovery-contact-enrolment"]);
    expect(early.body.recoveryContactSet, "the early cut carries no set: its log stood one-of-one").toBeNull();
    expect(a.body.recoveryContactSet?.recoveryContactSetHash, "the later cut carries the set its log commits").toBe(setHash);
    expect(a.body.recoveryContactSet?.recoveryContacts.map((g) => g.recoveryPubKey)).toEqual(recoveryContacts.map((g) => g.recoveryPubKey));

    // THE LATER BUNDLE lands, and seats the face's sealed set record at the target index.
    await foundVessel("b");
    const restored = await restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo });
    expect(restored.checked).toEqual({ seq: 1, from: "bundle" });
    expect(restored.recoveryContactSet).toBe("landed");
    expect(await readRecoveryContactSet(1)).toEqual({ prefix: a.prefix, ...a.body.recoveryContactSet });
    expect((await loadIdentityAnchors(1))?.personaKelPrefix).toBe(a.prefix);

    // THE EARLY BUNDLE restores over a board that holds the enrolment the root itself signed; the set rode no bundle.
    await foundVessel("c");
    await withRepo((repo) => seatLocalPersonaKelChain(repo, kel));
    const late = await restoreFaceBundle({ sealedBody: early.sealedBody, bundleKey: early.bundleKey, as: 1, withRepo });
    expect(late.checked).toEqual({ seq: 1, from: "board" });
    expect(late.recoveryContactSet).toBe("absent");
    expect(await readRecoveryContactSet(1)).toBeNull();

    // A RECOVERY CONTACTS' ROTATION that moves the set cuts every earlier bundle off.
    const moved = await attestAndRotate({
      head: kel[1]!, freshOpKeyDid: `0x${a.rootKey}`, recoveryContactKeys: recoveryContacts.map((g) => g.recoveryPubKey), recoveryThreshold: 2,
      recoveryContactSigners: recoveryContacts.map((g) => ({ signer: g.recoveryPubKey, sign: (bytes: Uint8Array) => ed.signAsync(bytes, coldKeySeedFromCode(g.code)).then(hex) })),
      next: { recoveryContacts: [recoveryContactRegistrationCard("contact-a", await publicOf(secretOf(61)), "a new recovery contact")], threshold: 1 },
    });
    if (!moved.ok) throw new Error(`setup: the recovery contacts' rotation refused: ${moved.reason}`);
    await foundVessel("d");
    await withRepo((repo) => seatLocalPersonaKelChain(repo, [...kel, moved.event]));
    let before = homeTree();
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo }))).toBe("root-superseded");
    expect(await refusalOf(restoreFaceBundle({ sealedBody: early.sealedBody, bundleKey: early.bundleKey, as: 1, withRepo }))).toBe("root-superseded");
    expect(homeTree()).toBe(before);

    // A CARRIED SET ITS OWN LOG DOES NOT COMMIT: another digest beside the enrolment, and a set beside a one-of-one log.
    await foundVessel("e");
    before = homeTree();
    const other = { ...a.body.recoveryContactSet!, recoveryContactSetHash: recoverySetCommitment(a.prefix, [recoveryContacts[0]!.recoveryPubKey], 1), threshold: 1, recoveryContacts: [a.body.recoveryContactSet!.recoveryContacts[0]!] };
    expect(await refusalOf(restoreFaceBundle({ ...sealed({ ...a.body, recoveryContactSet: other }), as: 1, withRepo }))).toBe("bundle-inconsistent");
    expect(await refusalOf(restoreFaceBundle({ ...sealed({ ...early.body, recoveryContactSet: a.body.recoveryContactSet }), as: 1, withRepo }))).toBe("bundle-inconsistent");
    // A set whose registrations do not recompute the digest it names.
    const bent = { ...a.body.recoveryContactSet!, recoveryContacts: [a.body.recoveryContactSet!.recoveryContacts[1]!, a.body.recoveryContactSet!.recoveryContacts[1]!] };
    expect(await refusalOf(restoreFaceBundle({ ...sealed({ ...a.body, recoveryContactSet: bent }), as: 1, withRepo }))).toBe("bundle-inconsistent");
    expect(homeTree()).toBe(before);

    // A CARRIED KEY ANOTHER FACE OF THIS VESSEL GUARDS WITH refuses, naming that face.
    const shared = { prefix: "persona-" + "00".repeat(32), recoveryContactSetHash: sealKeySetHash([recoveryContacts[1]!.recoveryPubKey], 1), threshold: 1, recoveryContacts: [a.body.recoveryContactSet!.recoveryContacts[1]!] };
    await writeCustodyRecord("identity", recoveryContactSetFile(0), new TextEncoder().encode(JSON.stringify(shared)));
    before = homeTree();
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo }))).toBe("recovery-contact-key-serves-another-face");
    expect(homeTree()).toBe(before);

    // A SET RECORD AT THE TARGET under another set refuses `record-conflict`; the same set there lands beside it.
    await foundVessel("f");
    const fresh = await publicOf(secretOf(71));
    const stale = { prefix: a.prefix, recoveryContactSetHash: sealKeySetHash([fresh], 1), threshold: 1, recoveryContacts: [recoveryContactRegistrationCard("contact-a", fresh, null)] };
    await writeCustodyRecord("identity", recoveryContactSetFile(1), new TextEncoder().encode(JSON.stringify(stale)));
    before = homeTree();
    expect(await refusalOf(restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo }))).toBe("record-conflict");
    expect(homeTree()).toBe(before);
    expect(pendingStands()).toBe(false);
    await writeCustodyRecord("identity", recoveryContactSetFile(1), new TextEncoder().encode(JSON.stringify({ prefix: a.prefix, ...a.body.recoveryContactSet })));
    expect((await restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo })).recoveryContactSet).toBe("held");
  });
  test("R15 — a restored face standing provisional, and a face this vessel founded, each open a session at the place through the production door, so persona.confirm and the recovery contact enrolment ride it", async () => {
    const a = await cutOnDestroyedVessel("a");
    await foundVessel("b");
    await restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo });
    expect(await readProvisionalMark(1)).not.toBeNull();                       // h1 stands provisional
    expect(await readProvisionalMark(0)).toBeNull();                           // h0, founded here, stands whole
    // The production door with its real ports: the face's anchors, its atom record, the place KEL. No dial pin stands, so
    // each session anchors at this vessel's own place.
    const door = nodeSessionDoor({ pin: () => null, sealHome: larSealHome() });
    const anchor = await door.anchorNow("");
    expect(anchor.kind).toBe("place");
    for (const face of [0, 1]) {
      const opened = await door.open({ faceRef: `h${face}`, hand: "cli" });
      if (!opened.ok) throw new Error(`h${face} refused: ${opened.refusal}`);
      const group = (await loadIdentityAnchors(face))!.personaGroupId;
      const atomKey = faceAtomKeyFromSeed((await loadFaceAtomOfGroup(group))!, group).key;
      expect(opened.supply).toMatchObject({ ordinal: face, presenter: `0x${atomKey}`, anchor, face: { personaGroup: group } });
      // The atom certifies the session's signer once the table holds the session live.
      const table = new SessionTable("owner");
      const binding = sessionBinding("socket");
      const live = table.open(binding, opened.supply.face, opened.supply.profile);
      if (!live.ok) throw new Error(live.refusal);
      const minted = await opened.supply.mint({ table, binding, session: live.session });
      expect(minted.ok, `h${face} mints its signer`).toBe(true);
      if (minted.ok) minted.signer.drop();
    }
    // CONTROL: a face this vessel does not hold refuses by name.
    expect(await door.open({ faceRef: "h2", hand: "cli" })).toEqual({ ok: false, refusal: "face-absent" });
  });

  test("R11 — a restored face stands provisional until a party's own view agrees with its head", async () => {
    const a = await cutOnDestroyedVessel("a", "the gardener", 3, 3);
    const { recoveryContacts, kel } = a.enrolled!;
    await foundVessel("b");
    expect(await readProvisionalMark(0), "CONTROL: the face this vessel founded carries no mark").toBeNull();
    await expect(refuseWhileProvisional(0, "a control act")).resolves.toBeUndefined();

    const restored = await restoreFaceBundle({ sealedBody: a.sealedBody, bundleKey: a.bundleKey, as: 1, withRepo });
    const head = { seq: 1, eventCid: kel[1]!.eventCid };
    expect(await readProvisionalMark(1)).toEqual({ prefix: a.prefix, head, from: "bundle" });
    expect(restored.provisional.couldConfirm.some((l) => l.includes(recoveryContacts[0]!.recoveryPubKey.slice(0, 16)))).toBe(true);

    // AN ENROLMENT REFUSES by name, on its own door and through the sealed act door; nothing lands on the board.
    const offer = (await recoveryContactOffer(a.prefix)).offer;
    const provisionalOf = async (p: Promise<unknown>): Promise<string> => {
      const e = await p.then(() => null, (err: unknown) => err);
      return e instanceof FaceProvisional ? `provisional:${e.act}` : e instanceof SealedActRefused ? `sealed:${e.reason}` : `other:${String(e)}`;
    };
    expect(await provisionalOf(withRepo((repo) => runRecoveryContactEnrolment({ repo, handleIndex: 1, offers: [offer], threshold: 1, recovery: { signer: "ab".repeat(32), sig: "cd".repeat(64) } })))).toBe("provisional:recovery contact enrolment");
    const ctx = { kelHead: null, personaSelves: null, walk: null, hosting: { withRepo } } as unknown as Parameters<typeof runSealedAct>[2];
    expect(await provisionalOf(runSealedAct("persona.recovery-contact.enrol", { handleIndex: 1, offers: offer, threshold: 1, recoveryKey: "ab".repeat(32), recoverySig: "cd".repeat(64) }, ctx))).toBe("sealed:face-provisional");
    expect((await withRepo((repo) => readLocalPersonaKelChain(repo, a.prefix))).length).toBe(2);
    expect(await runSealedAct("persona.provisional", { handleIndex: 1 }, ctx)).toMatchObject({ provisional: true, head, from: "bundle" });

    // EVERY VIEW THAT DOES NOT CONFIRM refuses by name and keeps the mark.
    const recoveryContactSeed = coldKeySeedFromCode(recoveryContacts[0]!.code);
    const strangerSeed = secretOf(91);
    const confirmOf = async (view: string): Promise<string> => {
      const e = await confirmProvisional({ handleIndex: 1, view }).then(() => null, (err: unknown) => err);
      return e === null ? "CONFIRMED" : e instanceof ConfirmRefused ? e.reason : `threw: ${String(e)}`;
    };
    const viewOf = async (over: Partial<{ prefix: string; seq: number; eventCid: string; party: "recovery-contact" | "chair" | "sibling"; seed: Uint8Array }>): Promise<string> =>
      faceLogViewLine(await signFaceLogView({ prefix: a.prefix, ...head, party: "recovery-contact", seed: recoveryContactSeed, ...over }));
    const ownSeatKey = readNexusDoc(larSealHome())!.kahu.find((k) => k.verifyingKey)!.verifyingKey!;
    expect(await confirmOf("lar-log-view:not-a-view")).toBe("view-malformed");
    expect(await confirmOf(await viewOf({ prefix: "persona-" + "00".repeat(32) }))).toBe("view-other-face");
    const signed = await signFaceLogView({ prefix: a.prefix, ...head, party: "recovery-contact", seed: recoveryContactSeed });
    expect(await confirmOf(faceLogViewLine({ ...signed, seq: 0 }))).toBe("view-unsigned");
    expect(await confirmOf(await viewOf({ seed: strangerSeed }))).toBe("party-not-standing");
    expect(await confirmOf(await viewOf({ party: "chair", seed: strangerSeed }))).toBe("party-not-standing");
    const ownChair = await withRepo((repo) => chairLogView({ repo, prefix: a.prefix, seatKey: ownSeatKey }));
    expect(ownChair).toMatchObject({ ...head, party: "chair" });
    expect(await confirmOf(faceLogViewLine(ownChair)), "a chair this vessel holds speaks for this vessel, never as another party").toBe("party-not-standing");
    expect(await confirmOf(await viewOf({ party: "sibling" }))).toBe("party-unread");
    expect(await confirmOf(await viewOf({ seq: 0, eventCid: kel[0]!.eventCid }))).toBe("view-disagrees");
    expect(await readProvisionalMark(1), "every refusal keeps the mark").toEqual({ prefix: a.prefix, head, from: "bundle" });

    // A RECOVERY CONTACT'S OWN AGREEING VIEW lifts the mark: the head its view names comes off a board (`persona.head`), and
    // its card signs it; a second confirm finds none.
    const boardHead = await runSealedAct("persona.head", { prefix: a.prefix }, ctx);
    expect(boardHead).toEqual({ prefix: a.prefix, ...head });
    const recoveryContactView = await viewOf({ seq: Number(boardHead["seq"]), eventCid: String(boardHead["eventCid"]) });
    expect(await runSealedAct("persona.confirm", { handleIndex: 1, view: recoveryContactView }, ctx)).toMatchObject({ handleIndex: 1, party: "recovery-contact", head });
    expect(await readProvisionalMark(1)).toBeNull();
    expect(await confirmOf(await viewOf({}))).toBe("not-provisional");
    await expect(refuseWhileProvisional(1, "recovery contact enrolment")).resolves.toBeUndefined();
  });
});
