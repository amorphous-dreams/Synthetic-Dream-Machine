/**
 * face-bundle-restore — THE RESTORE: one face returns from its backup bundle onto a vessel that never held it,
 * as a RECOVERY ACT and never a record copy.
 *
 * ── WHAT A RESTORE DOES ─────────────────────────────────────────────────────────────────────────
 * The fresh vessel derives its OWN veil from its own custody root and takes a NEW seat. The bundle hands it the
 * face's root and the lines that let the face stand again; no seat of the lost vessel stands again, and nothing
 * in the bundle could make one (`face-bundle` gives a veil key no home).
 *
 *   1  OPEN        the body's tag verifies before any field reads.
 *   2  PREFLIGHT   every target record and every relation, before any write (each refusal below).
 *   3  COMMIT      ONE cold record, `restore-pending`, holds everything the restore will land. Before it nothing
 *                  moved; after it the restore completes, in this run or the next.
 *   4  LAND        each record from the pending record: the provisional mark, the proof keys, the names,
 *                  records, the recovery contact set, the root and its roster line. Each lands only where nothing stands or where the same bytes stand.
 *   5  RE-ADMIT    the carried key history seats on this vessel's own board, and the card seats this device in the circle
 *                  the face already had: the same group, the same planes, a new device edge the root signs, and the
 *                  face's own address secret, landed from the bundle and never minted
 *                  (a body that names none refuses `no-address-secret` before any write). The pending record leaves
 *                  once the face stands lit.
 *
 * ── THE KEY HISTORY CHECK ───────────────────────────────────────────────────────────────────────
 * The root must derive the bundle's own inception, and the carried log must verify whole from it. Then every event
 * this vessel reads for the face, off its own board and off the carried log, folds through the one KEL reader, and
 * the NEWEST event of that lineage must still name the root as the operating key and still commit recovery to the
 * root's own recovery key; any other head, a rotation still open to contest among them, refuses `root-superseded`,
 * and so does a history that forks. A vessel reads no head it never received: the answer names the head the check
 * read and where it read it, and every honest reader that holds a newer head refuses the edge a superseded root
 * signed, at its own gate.
 *
 * ── AFTER RECOVERY CONTACT ENROLMENT ───────────────────────────────────────────────────────────────────
 * A face's own bundle restores after it enrols recovery contacts (stable-founding-road#/rulings, "A restore after recovery contact
 * enrolment"), so long as the newest event still reads as the typed first enrolment the root itself signed: the
 * root still operates, and the rolling commitment names the set that event committed. A recovery contacts' rotation that
 * moves the set ends that reach for every earlier bundle (`root-superseded`). A bundle cut after the enrolment
 * carries the set, and its own log must commit it; the restore checks its keys against this vessel's other faces
 * (no key guards two faces) and lands the face's sealed set record. A bundle cut before the enrolment still restores
 * where the board holds the event, and says the set rode no bundle.
 *
 * ── A RESTORE LANDS ADDITIVELY ──────────────────────────────────────────────────────────────────
 * It never replaces a name, a label, a record or a key the vessel holds. A name fills only where the vessel holds
 * none.
 *
 * ── A STOPPED RESTORE COMPLETES ─────────────────────────────────────────────────────────────────
 * A pending record that names this same root resumes at step 4, from the record and never from the bundle handed in. The
 * key history check runs again first, over the record's log, the handed bundle's log and the board. A pending record that
 * names another face refuses `restore-pending`, and so does another index named over a restore that stands pending.
 *
 * Node-main only: a worker never imports this module.
 * Canon: lar:///ha.ka.ba/lararium/mesh/custody#/the-restore
 */
import { wardCredentialOfRoute, type WardCredential } from "./ward-credential.js";
import { existsSync } from "node:fs";
import type { Repo } from "@automerge/automerge-repo";
import { readFaceBundleBody, type FaceBundleBody } from "@lararium/mesh/face-bundle";
import { canonicalJsonBytes } from "@lararium/mesh/crypto";
import { recoveryContactCompartmentCheck } from "@lararium/mesh/recovery-keel-core";
import { RestoreRefused, bodyAgrees, cardGrewBody, openRestoreBody, rootStillAnswers, type CheckedHead, type RestoreCard, type RestoreRefusal } from "@lararium/keyhive/face-restore-read";
import { faceStands, runFoundTheFace } from "./commands/init.js";
import { rejoinFaceByCard } from "./face-rejoin.js";
import { CustodyRecordUnavailable } from "./custody-holder.js";
import { openColdCustodyRecord, removeColdCustodyRecord, updateColdCustodyRecord, updateCustodyRecord } from "./custody-seat.js";
import { recoveryContactKeysOfOtherFaces, recoveryContactSetFile, readRecoveryContactSet, type RecoveryContactSetRecord } from "./recovery-contact-enrolment.js";
import { couldConfirm, markProvisional } from "./face-provisional.js";
import { faceProofKeyStanding, landFaceProofKey } from "./face-key-custody.js";
import { loadIdentityAnchors } from "./identity-anchors.js";
import {
  landPersonaRoot, listPersonaRosterLines, makeNodePersonaDeclarationStore, makeNodePersonaPetnameStore, orphanPersonaRootKey,
} from "./node-vessel-identity.js";
import { readLocalPersonaKelEvents, seatLocalPersonaKelChain } from "./local-persona-kel.js";
import { RESTORE_PENDING_FILE, restorePendingFile } from "./vault-carriers.js";
import { faceFileNames } from "./face-index.js";
import { ensureFaceCustodyAtHandle } from "./face-route.js";
import { larIdentityDir } from "./vessel-paths.js";
import { hearthAid } from "./hearth-aid.js";
import { larBootstrapPath } from "./vessel-paths.js";

/** What a restore answers its one caller. Nothing secret. */
export interface FaceBundleRestored {
  readonly face:     { readonly handleIndex: number; readonly verifyingKey: string };
  readonly prefix:   string;
  /** True where this run found a pending record of this same face and completed it. */
  readonly resumed:  boolean;
  /** The head the key history check read: its sequence, and whether this vessel's own board held a history for the face. */
  readonly checked:  CheckedHead;
  /**
   * The face's recovery contact set: `none` where its log still stands one-of-one; `landed` where the bundle carried the set
   * the log commits and its record landed here; `held` where this vessel already held that same record; `absent` where the
   * log commits a set no part of this bundle carried (a bundle cut before the enrolment).
   */
  readonly recoveryContactSet: "none" | "landed" | "held" | "absent";
  /** The face stands PROVISIONAL (custody#/the-restore): who could confirm it, in words a person reads. */
  readonly provisional: { readonly couldConfirm: readonly string[] };
  readonly landed:   {
    readonly faceProofKeys: number; readonly petname: boolean; readonly handle: boolean;
  };
}

/** The pending record's plaintext: the target index and the whole body the restore lands. */
interface Pending { readonly target: number; readonly body: FaceBundleBody }

const refuse = (reason: RestoreRefusal, message: string): never => { throw new RestoreRefused(reason, message); };

/** Read the pending record, or null where none stands. A record that stands and reads as no pending record refuses by name. */
async function readPending(): Promise<Pending | null> {
  // The pending record rests in its target face: the one file name any face holds names the target.
  const standing = faceFileNames(larIdentityDir()).filter((n) => RESTORE_PENDING_FILE.test(n));
  if (standing.length === 0) return null;
  if (standing.length > 1) throw new RestoreRefused("restore-pending", "more than one face holds a restore pending on this vessel; run each face's own restore again, lowest handle index first. Nothing moved.");
  const file = standing[0]!;
  return await openColdCustodyRecord("identity", file, (bytes) => {
    let raw: { target?: unknown; body?: unknown };
    try { raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as typeof raw; }
    catch { throw new CustodyRecordUnavailable("identity", file, "malformed"); }
    const body = raw.body === undefined ? null : readFaceBundleBody(canonicalJsonBytes(raw.body));
    if (!Number.isSafeInteger(raw.target) || (raw.target as number) < 0 || body === null || restorePendingFile(raw.target as number) !== file) throw new CustodyRecordUnavailable("identity", file, "malformed");
    return { target: raw.target as number, body };
  });
}

/** The root key of the face whose restore stands pending on this vessel, or null where none stands. Writes nothing. */
export async function restorePendingRoot(): Promise<string | null> {
  return (await readPending())?.body.root.verifyingKey ?? null;
}

/** PREFLIGHT every target record and relation. Writes nothing. */
async function preflight(body: FaceBundleBody, target: number, founding: boolean, ward: WardCredential | undefined): Promise<void> {
  if (!existsSync(larBootstrapPath())) refuse("place-unfounded", "no founded place stands here: a restore lands a face onto a vessel `lares found` already stood. Nothing moved.");
  // A RESTORED FACE BINDS THE HEARTH IT LANDS ON: its device edge names this vessel's seed charter, so a place with
  // none holds no hearth for it. The person founds the fresh hearth first (`lares found hearth=true`), and the
  // restore lands beside persona zero at a free index.
  // The founding act's own restore seats that charter itself, after the root lands and before the face lights.
  if (founding && hearthAid() !== null) refuse("hearth-stands", "a seed charter already stands on this vessel, so the founding act lands no restored face as its persona zero here. Nothing moved; restore beside persona zero with `lares vault restore <file> as=<N>`.");
  if (!founding && hearthAid() === null) refuse("no-hearth", "no seed charter stands on this vessel, so no hearth stands for the restored face to bind to. Nothing moved; found the hearth FROM this bundle, its face as persona zero (`lares found hearth=true restore=<file>`), or found it with `lares found hearth=true name='<label>'`, then restore at a free index (as=<N>).");
  const roster = await listPersonaRosterLines();
  if (roster.some((l) => l.verifyingKey === body.root.verifyingKey)) {
    refuse("face-already-held", "this vessel already holds this face's root, and no restore of it stands pending: a second restore over it. Nothing moved.");
  }
  const line = roster.find((l) => l.handleIndex === target);
  if (line) refuse("roster-names-another-key", `this vessel's roster names another root at h${target}. Nothing moved; name a free index with as=<N>.`);
  const orphan = await orphanPersonaRootKey(target, ward!);
  if (orphan !== null && orphan !== body.root.verifyingKey) refuse("orphan-names-another-key", `a root record stands at h${target} under another key, with no roster line. Nothing moved.`);
  if ((await loadIdentityAnchors(target)) !== null || (target === 0 && faceStands())) refuse("index-held", `a face already stands lit at h${target}. Nothing moved; name a free index with as=<N>.`);
  if (target > 0 && !faceStands()) refuse("founding-face-unlit", `no founding face stands on this vessel, and a face at h${target} rides beside one. Nothing moved; restore at index 0 (as=0), or light the founding face first.`);
  // EVERY RECORD THE LANDING WILL READ, read now: a names record that stands and does not read whole
  // refuses here, by its own name, before the commit record. The landing then meets no record it has not already read.
  await (await makeNodePersonaPetnameStore()).get(target);
  await (await makeNodePersonaDeclarationStore()).get(target);
  for (const key of body.faceProofKeys) {
    const secret = Uint8Array.from(Buffer.from(key.secret, "hex"));
    try {
      if ((await faceProofKeyStanding(key.scope, secret, target)) === "conflict") refuse("record-conflict", "a face proof key record the restore would write stands under other bytes, or under another face. Nothing moved.");
    } finally { secret.fill(0); }
  }
  // THE RECOVERY CONTACT SET: no key guards two faces of one vessel (persona-policy#/distinct-recovery), and a set record at the
  // target stands only for this same set.
  if (body.recoveryContactSet !== null) {
    const apart = recoveryContactCompartmentCheck({ offered: body.recoveryContactSet.recoveryContacts.map((g) => g.recoveryPubKey), heldByOtherFaces: await recoveryContactKeysOfOtherFaces(target) });
    if (!apart.ok) refuse("recovery-contact-key-serves-another-face", `the carried recovery contact key ${apart.key.slice(0, 16)}… already guards the face at h${apart.handleIndex} on this vessel: a recovery contact holds a fresh key for each face. Nothing moved.`);
  }
  const standing = await readRecoveryContactSet(target);
  if (standing !== null && (body.recoveryContactSet === null || standing.recoveryContactSetHash !== body.recoveryContactSet.recoveryContactSetHash || standing.prefix !== body.anchors.personaKelPrefix)) {
    refuse("record-conflict", `a recovery-contact-set record stands at h${target} for another set or another face. Nothing moved.`);
  }
}

/** The face's set record as the restore lands it: the carried set under the face's own prefix. */
function recoveryContactRecordOf(body: FaceBundleBody): RecoveryContactSetRecord | null {
  const set = body.recoveryContactSet;
  return set === null ? null : { prefix: body.anchors.personaKelPrefix, recoveryContactSetHash: set.recoveryContactSetHash, threshold: set.threshold, recoveryContacts: set.recoveryContacts };
}

/** LAND each record a pending restore holds. Each lands only where nothing stands or where the same bytes stand. */
async function land(pending: Pending, head: { readonly seq: number; readonly eventCid: string; readonly from: "board" | "bundle" }, ward: WardCredential | undefined): Promise<FaceBundleRestored["landed"] & { readonly recoveryContactSet: "landed" | "held" | null }> {
  const { body, target } = pending;
  // THE PROVISIONAL MARK lands first among the records: a face never stands restored here without it.
  await markProvisional(target, { prefix: body.anchors.personaKelPrefix, head: { seq: head.seq, eventCid: head.eventCid }, from: head.from });
  for (const key of body.faceProofKeys) {
    const secret = Uint8Array.from(Buffer.from(key.secret, "hex"));
    try { await landFaceProofKey(key.scope, secret, target); } finally { secret.fill(0); }
  }
  // A NAME FILLS ONLY WHERE THE VESSEL HOLDS NONE.
  let petname = false, handle = false;
  if (body.names.petname !== undefined) {
    const store = await makeNodePersonaPetnameStore();
    if ((await store.get(target)) === undefined) { await store.set(target, body.names.petname); petname = true; }
  }
  if (body.names.handle !== undefined) {
    const store = await makeNodePersonaDeclarationStore();
    const standing = await store.get(target);
    if (standing?.handle === undefined) { await store.set(target, { ...(standing ?? {}), handle: body.names.handle }); handle = true; }
  }
  // THE RECOVERY CONTACT SET lands where none stands; the same set there stays as it stands.
  let recoveryContactSet: "landed" | "held" | null = null;
  const record = recoveryContactRecordOf(body);
  if (record !== null) {
    recoveryContactSet = await updateCustodyRecord("identity", recoveryContactSetFile(target), (standing) => {
      if (standing === null) return { plaintext: new TextEncoder().encode(JSON.stringify(record)), value: "landed" as const };
      const held = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(standing)) as RecoveryContactSetRecord;
      if (held.recoveryContactSetHash !== record.recoveryContactSetHash || held.prefix !== record.prefix) {
        throw new RestoreRefused("record-conflict", `a recovery-contact-set record appeared at h${target} for another set while this restore landed; the pending record stays for a person to read`);
      }
      return { plaintext: null, value: "held" as const };
    });
  }
  // THE ROOT AND ITS ROSTER LINE LAND LAST among the records: every reader that asks "does this vessel hold the face"
  // reads the roster, so a restore that stopped sooner still reads as one that owes.
  await landPersonaRoot(target, { signingKey: body.root.signingKey, verifyingKey: body.root.verifyingKey }, ward!);
  return { faceProofKeys: body.faceProofKeys.length, petname, handle, recoveryContactSet };
}

/**
 * Restore one face from its bundle. `withRepo` runs one act against the store's one holder: the standing vessel's
 * own Repo, or the one a command holds for the moment of its act. The caller owns `bundleKey` and zero-fills it.
 */
export async function restoreFaceBundle(args: {
  readonly sealedBody: Uint8Array;
  readonly bundleKey:  Uint8Array;
  /** The handle-index the face lands at here; absent, the index the bundle's own roster line named. */
  readonly as?:        number;
  readonly withRepo:   <T>(act: (repo: Repo) => Promise<T>) => Promise<T>;
  readonly genesisDir?: string;
  readonly founding?:   () => Promise<void>;
  readonly ward?:       WardCredential;
  readonly card?:       RestoreCard;
}): Promise<FaceBundleRestored> {
  const { sealedBody, bundleKey, ...rest } = args;
  return restoreFaceBody({ body: openRestoreBody(sealedBody, bundleKey), ...rest });
}

/**
 * Restore one face from a body already opened: the steps after OPEN, for every door that hands the restore a
 * face (a bundle's sealed body, or a body another reader built). The body still passes every check a bundle's
 * body passes, and lands through the same one commit record.
 */
export async function restoreFaceBody(args: {
  readonly body:     FaceBundleBody;
  /** The target face's ward route (seat-harness#/the-ward): landing a root is a ward act. Absent, the route the target face is born under. */
  readonly ward?:    WardCredential;
  readonly as?:      number;
  /** The person's card, for this face. Absent, the restore refuses: a backup's file seats nobody by itself. */
  readonly card?:    RestoreCard;
  readonly withRepo: <T>(act: (repo: Repo) => Promise<T>) => Promise<T>;
  /** The genesis the face's rite reads (the founding's own, where a founding act runs the restore). */
  readonly genesisDir?: string;
  /**
   * THE FOUNDING ACT'S OWN STEP (a restore as persona zero, `found hearth=true` from a bundle). Present, the face lands
   * at h0 on a place that holds no seed charter yet, and this step runs after the records land and the history seats
   * and before the face lights: it seats the seed charter over the restored root, so the face lights bound to that
   * charter's AID. A resumed restore runs it again, and it answers what an earlier run already wrote.
   */
  readonly founding?: () => Promise<void>;
}): Promise<FaceBundleRestored> {
  const { body } = args;
  const agreed = await bodyAgrees(body), { signerDid, recoveryCommit } = agreed;
  const card = args.card ?? refuse("card-absent", "a backup file brings a face back only beside its card, since the card alone seats a new device in the face's circle. Nothing moved. Two ways on: run this again with the card or any two of its sheets, or join this device from one that still wears the face (`lares fleet join`).");
  await cardGrewBody(body, agreed, card);

  let pending = await readPending();
  const resumed = pending !== null;
  if (pending !== null && pending.body.root.verifyingKey !== body.root.verifyingKey) {
    refuse("restore-pending", "another face's restore stands pending on this vessel. Run that face's own restore again first: it completes, and this one follows. Nothing moved.");
  }

  let ward: WardCredential | undefined = args.ward;
  return args.withRepo(async (repo) => {
    // The head check runs on every run, a resumed one too, over EVERY event in reach: this vessel's board, the
    // pending record's log, and the log of the bundle handed in now (another cut of the face may carry a newer head).
    const checked = await rootStillAnswers(body, [...(pending?.body.kel ?? []), ...body.kel], await readLocalPersonaKelEvents(repo, body.anchors.personaKelPrefix), signerDid, recoveryCommit);
    if (pending !== null && args.as !== undefined && args.as !== pending.target) {
      refuse("restore-pending", `a restore of this face already stands pending at h${pending.target}: run the same restore again with no other index, and it completes there. Nothing moved.`);
    }
    if (pending === null) {
      const target = args.as ?? body.rosterLine.handleIndex;
      if (args.founding && target !== 0) refuse("index-held", `the founding act lands its restored face as persona zero, at h0, never at h${target}. Nothing moved.`);
      await preflight(body, target, args.founding !== undefined, ward);
      // ONE DURABLE COMMIT. Before this write nothing moved; after it the restore completes, in this run or the next.
      pending = { target, body };
      const rec = canonicalJsonBytes(pending);
      // THE TARGET FACE'S CUSTODY COMES FIRST: its slot and owner binding stand (reserved at the handle index, under the route
      // the face asks for), and the pending record rests under that face's own key.
      await ensureFaceCustodyAtHandle(target, `h${target}`, (slots) => { ward ??= wardCredentialOfRoute(slots) ?? undefined; }, card.mark);
      try {
        await updateColdCustodyRecord("identity", restorePendingFile(target), (standing) => {
          if (standing !== null) throw new RestoreRefused("restore-pending", "a restore's commit record appeared while this one checked its records. Run the restore again.");
          return { plaintext: rec, value: undefined };
        });
      } finally { rec.fill(0); }
    }
    const { recoveryContactSet: setLanded, ...landed } = await land(pending, checked, ward);
    // RE-ADMIT. The carried history seats on this vessel's own board. Then the card seats this device in the circle the face
    // already had (`face-rejoin`); a face brought back from its card alone founds a fresh circle under its old name.
    await seatLocalPersonaKelChain(repo, pending.body.kel);
    if (args.founding) await args.founding();
    const carried = pending.body.addressSecret ? Uint8Array.from(Buffer.from(pending.body.addressSecret, "hex")) : null;
    try {
      const { personaGroup: circle, kel, anchors } = pending.body, genesis = args.genesisDir ? { genesisDir: args.genesisDir } : {};
      if (circle) {
        await rejoinFaceByCard({ repo, handleIndex: pending.target, circle, kel, prefix: anchors.personaKelPrefix, signerDid, circleSeed: card.circle, addressSecret: carried, hearthTrueName: hearthAid()!, ...genesis, ...(ward ? { ward } : {}) });
      } else {
        const lit = await runFoundTheFace({ repo, restoredBy: card, handleIndex: pending.target, ...(carried ? { addressSecret: carried } : {}), ...genesis, ...(ward ? { ward } : {}) });
        if (!lit.alreadyStood && lit.personaKelPrefix !== anchors.personaKelPrefix) {
          throw new Error(`face-bundle-restore: the face lit under prefix ${lit.personaKelPrefix}, and the card grew ${anchors.personaKelPrefix}; the pending record stays for a person to read`);
        }
      }
    } finally { carried?.fill(0); }
    await removeColdCustodyRecord("identity", restorePendingFile(pending.target));
    return {
      face: { handleIndex: pending.target, verifyingKey: pending.body.root.verifyingKey },
      prefix: pending.body.anchors.personaKelPrefix, resumed, checked: { seq: checked.seq, from: checked.from }, landed,
      recoveryContactSet: checked.enrolledSet === null ? "none" : setLanded ?? "absent",
      provisional: { couldConfirm: await couldConfirm(pending.target) },
    };
  });
}
