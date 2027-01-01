/**
 * custody-holder — THE ONE HOLDER OF THE OPENED VESSEL KEY in a standing vessel.
 *
 * The vessel key (S key) and the opened custody root rest in this module's closure for as long as the vessel stays
 * unlocked, and nowhere else: no field, no log line, no refusal and no reading carries the key, the root, a
 * credential or a digest of one. Every hot record a standing vessel reads or writes passes through `readRecord` /
 * `writeRecord`; a cold record opens for one act (`openColdRecord`) and its plaintext zero-fills when the act settles.
 *
 * ── THE FLOOR HOLDS NOTHING ─────────────────────────────────────────────────────────────────────
 * A fresh holder holds no key. Locked, a read answers `locked` and a write refuses `CustodyLocked`. `lock` waits
 * out every read and write in flight, then zero-fills and drops both secrets; nothing an unlock did touches disk,
 * so a restart always returns to the floor.
 *
 * ── A TORN RECORD NEVER READS EMPTY ────────────────────────────────────────────────────────────────
 * `readRecord` answers `opens`, `absent`, `locked`, or `unavailable` with the sealed reader's own name for what
 * stands (`torn`, `key-fails`, `bare`, `unopenable`). No caller may mint over `unavailable`.
 *
 * ── THE UNLOCK BOUND ────────────────────────────────────────────────────────────────────────────
 * Any process of the vessel's own user reaches the unlock door. An offering that opens no slot spends one of
 * `UNLOCK_ATTEMPTS_PER_BOOT` attempts for EACH distinct passphrase it carries (NFKC-equal spellings count once), and one
 * for its other routes together (a paper route's sheets make up one route); an empty offering spends one. Passphrases
 * past the attempts left never reach a derivation, and the call answers `attempts-spent`. A route that opens spends
 * nothing. Once spent, every later unlock answers `attempts-spent` before any key derivation runs. Nothing resets the count but a restart: no success, no lock. Unlocks run one at a time, so
 * parallel guesses never outrun the bound.
 *
 * ── A FOUNDING HANDS ITS KEY STRAIGHT IN ────────────────────────────────────────────────────────
 * The act that minted the vessel key holds it already; `adopt` takes that key, opens the custody root and the
 * serving key (SK) under it and holds all three, as an unlock does. It asks no credential and spends no attempt, and it refuses a key the custody root does not open
 * under, so a stranger key never sits here.
 *
 * ── THE WARD STAYS SEALED WHILE THE FACE STANDS OPEN ───────────────────────────────────────────
 * A face's root seed rests `ward-cold`, under the face's WARD key (`ward-slots`), never under its FCK. No door of an unlocked
 * holder reads, writes, moves or removes such a record: each refuses `ward-needs-fresh-unlock`. `withWardKey` opens the ward key
 * fresh from a human route for ONE act, spending the face's own unlock attempts on a miss, runs the act over that face's warded
 * records, and zeroes the key when the act settles; the key never enters `faces` and a lock zeroes one in flight. A face's founding
 * binds its ward tree over the same human routes as its face tree; a face whose ward tree stands absent refuses `ward-absent`,
 * and its restore (`lares vault restore`) founds the ward again.
 *
 * Node-main only: a worker never imports this module.
 */
import { createHash, randomBytes } from "node:crypto";
import {
  openSealedCarrier,
  writeSealedCarrier,
  updateSealedCarrier,
  removeSealedCarrier,
  CustodyRefusal,
  openFaceCarrier,
  writeFaceCarrier,
  updateFaceCarrier,
  removeFaceCarrier,
  commitFaceTree,
  commitWardTree,
  openWardCarrier,
  updateWardCarrier,
  type CustodyIo,
} from "@lararium/mesh/sealed-writer";
import type { FaceActs } from "@lararium/mesh/named-act";
import { serialLane } from "@lararium/mesh/nalu";
import { treeKeyEquals, type TreeKey } from "@lararium/mesh/tree-key-door";
import { bindSlot, decodeSlotTree, type Credential, type SlotSpec, type SlotTree } from "@lararium/mesh/keyslot-door";
import { mintFck, type FaceCarrier, type FaceCustodyKey } from "@lararium/mesh/fck";
import { bindWardSlot, mintWardKey, openWardKey, WardRefused, type WardKey } from "@lararium/mesh/ward-slots";
import { ATTEMPT_BUDGET, attemptWarning } from "@lararium/mesh/attempt-budget";
import { wardSigningSeed, wardPublicKeyOf, isWardKey } from "@lararium/mesh/ward-answer";
import { ed25519SignerFromSeed } from "@lararium/mesh/ed25519-door";
import { type ServingKey } from "@lararium/mesh/serving-key";
import { nativeKdf } from "@lararium/mesh/node";
import { faceCarrierFor, openFaceTree } from "./face-custody.js";
import { appendFaceEntry, bindFaceAsk, cardMarkPath, FaceIndexRefused, bindFaceGroup, faceTreePath, findFace, listFaceFiles, readFaceIndex, retireFaceAsk, tombstoneFaceEntry, wardTreePath } from "./face-index.js";
import { custodyDerive, custodyRootFromBytes, openCustodyRootCarrier, type CustodyRoot } from "./custody-root.js";
import { openCustodyNodeKey, unlockCustody } from "./custody-session.js";
import { carrierTable, sSlotsPath, type CarrierSpec, type CustodyHome, type CustodyHomes, type FaceSelector } from "./vault-carriers.js";

export type HolderUnlock =
  /** `opener` names, by index into the credentials the unlock received, the ones the custody open proved. */
  | { readonly reading: "opens"; readonly slot: string; readonly opener: readonly number[]; readonly proved?: ReadonlyArray<{ readonly slot: string; readonly t: number; readonly pins: number; readonly opener: readonly number[] }> }
  | { readonly reading: "already-unlocked" }
  | { readonly reading: "no-slot-opens"; readonly attemptsLeft: number }
  | { readonly reading: "attempts-spent" }
  | { readonly reading: "tree-absent" }
  | { readonly reading: "tree-unreadable"; readonly why: string }
  | { readonly reading: "root-unopenable"; readonly why: string };

/** What `proves` answers: whether a person presented a route of the tree this holder's own key rests in. */
export type HolderProof =
  /** `opener` names, by index into the credentials presented, the ones the custody open proved. */
  | { readonly reading: "proves"; readonly opener: readonly number[]; readonly proved?: ReadonlyArray<{ readonly slot: string; readonly t: number; readonly pins: number; readonly opener: readonly number[] }> }
  | { readonly reading: "locked"; readonly custodyId?: string }
  | { readonly reading: "no-slot-opens"; readonly attemptsLeft: number }
  | { readonly reading: "attempts-spent" }
  | { readonly reading: "tree-absent" }
  | { readonly reading: "tree-unreadable"; readonly why: string };

/** A record's reading: one shape on every vessel kind (`@lararium/mesh/keeper-wire`). */
import type { RecordReading } from "@lararium/mesh/keeper-wire";
export type { RecordReading };

/** What `updateRecord`'s decision answers: the record's next plaintext (`null` writes nothing) and the caller's answer. */
export interface RecordUpdate<T> { readonly plaintext: Uint8Array | null; readonly value: T }

export class CustodyLocked extends Error {
  override readonly name: string = "CustodyLocked";
  constructor(message = "this vessel's key rests unopened, so its sealed records stay shut: open it with `lares wear`") { super(message); }
}
/** A face's records were asked for while that face rests unopened: the other faces' keys open none of them. */
export class FaceLocked extends CustodyLocked {
  override readonly name = "FaceLocked";
  constructor(readonly custodyId: string) {
    super(`face ${custodyId.slice(0, 8)} rests unopened, so its sealed records stay shut: open it with \`lares pulama light <N>\``);
  }
}
/** A face record was asked for and the floor index names no face that owns it. */
export class FaceCustodyAbsent extends Error {
  override readonly name = "FaceCustodyAbsent";
  constructor(file: string) { super(`custody record identity/${file} names a face this node holds no custody for; found or admit the face first`); }
}
/** A cold record that stands and does not open: the act never runs over anything but the record's own plaintext. */
export class CustodyRecordUnavailable extends Error {
  override readonly name = "CustodyRecordUnavailable";
  constructor(readonly home: CustodyHome, readonly file: string, readonly reading: string) {
    super(`custody record ${home}/${file} reads ${reading}`);
  }
}
export class CustodyRecordUnknown extends Error {
  override readonly name = "CustodyRecordUnknown";
  constructor(home: CustodyHome, file: string, detail = "no hot or cold carrier record matches") {
    super(`custody record ${home}/${file}: ${detail}`);
  }
}

/** A warded record was asked for through a door of unlocked custody: only a fresh ward unlock (`withWardKey`) reaches it. */
export class WardNeedsFreshUnlock extends Error {
  override readonly name = "WardNeedsFreshUnlock";
  readonly reading = "ward-needs-fresh-unlock";
  constructor(what: string) { super(`ward-needs-fresh-unlock: ${what} rests under the face's ward, which opens only fresh from the face's own route for one act; unlocked custody never reaches it`); }
}
/** A face whose ward tree stands absent: no ward act runs, and the face's restore (`lares vault restore`) founds its ward again. */
export class WardAbsent extends Error {
  override readonly name = "WardAbsent";
  readonly reading = "ward-absent";
  constructor(custodyId: string) { super(`ward-absent: face ${custodyId.slice(0, 8)} holds no ward tree, so its root opens to no ward act; restore the face (\`lares vault restore\`)`); }
}

/** What a ward act holds: its face's warded records, under the ward key opened for this act alone. */
export interface WardSeat {
  /** Open one warded record for the act; a record with nothing at its path, or one that does not open, refuses by name. */
  open<T>(file: string, act: (plaintext: Uint8Array) => Promise<T> | T): Promise<T>;
  /** Read one warded record, decide, and write it, under the ward key, as ONE custody holder. The plaintext zero-fills once `decide` returns. */
  update<T>(file: string, decide: (plaintext: Uint8Array | null) => RecordUpdate<T>): Promise<T>;
  /** Whether a warded record stands at `file` (it opens nothing). */
  stands(file: string): Promise<boolean>;
  /** Sign `bytes` with this face's ward key on this device (`wardSigningSeed` over the ward key opened for this act), zeroing the
   *  seed after: the key whose public half this device's admission into the face carries (`wardKey`). */
  wardSign(bytes: Uint8Array): Promise<string>;
}

/** Which face a call means: its local ordinal in the floor index, its group's digest, or its custody id. */
export type FaceRef = { readonly ordinal: number } | { readonly group: string } | { readonly custodyId: string } | { readonly ask: string };

export type FaceUnlock =
  | { readonly reading: "opens"; readonly custodyId: string; readonly ordinal: number; readonly slot: string }
  | { readonly reading: "already-unlocked"; readonly custodyId: string; readonly ordinal: number }
  | { readonly reading: "no-slot-opens"; readonly custodyId: string; readonly attemptsLeft: number }
  | { readonly reading: "attempts-spent"; readonly custodyId: string; readonly attemptsLeft: 0 }
  | { readonly reading: "face-absent" }
  | { readonly reading: "tree-absent"; readonly custodyId: string }
  | { readonly reading: "tree-unreadable"; readonly custodyId: string; readonly why: string }
  /** The floor index routed to a tree whose own D `face-owner` record names another face (or none): nothing seats. */
  | { readonly reading: "index-mismatch"; readonly custodyId: string; readonly why: string };

/** A face's key opened for one act (`openFaceForAct`), bound to the custody id and group digest its checks read; or the refusal. */
export type FaceActOpening =
  | { readonly reading: "opens"; readonly custodyId: string; readonly ordinal: number; readonly groupDigest: string | null; readonly fck: FaceCustodyKey }
  | Exclude<FaceUnlock, { readonly reading: "opens" }>;

/** The D record a face's directory keeps to authenticate the floor index entry that routed to it. */
export interface FaceOwnerRecord { readonly custodyId: string; readonly group: string | null }

/** The vessel's, each face's and each ward's unlock bound per boot: the house's one attempt budget (attempt-budget.ts, @lararium/mesh). */
export const UNLOCK_ATTEMPTS_PER_BOOT = ATTEMPT_BUDGET;

/** Charge an offering against the attempts `left` (THE UNLOCK BOUND): what reaches the open, what a miss costs, and
 *  whether passphrases past the bound stayed unread. */
function chargeOffering(credentials: readonly Credential[], left: number): { readonly offered: readonly Credential[]; readonly cost: number; readonly short: boolean } {
  const others = credentials.filter((c) => c.kind !== "passphrase");
  const seen = new Set<string>();
  const passphrases: Credential[] = [];
  for (const c of credentials) {
    if (c.kind !== "passphrase") continue;
    const route = c.passphrase.normalize("NFKC");
    if (!seen.has(route)) { seen.add(route); passphrases.push(c); }
  }
  const floor = others.length > 0 || passphrases.length === 0 ? 1 : 0;
  const kept = passphrases.slice(0, Math.max(0, left - floor));
  return { offered: [...others, ...kept], cost: floor + kept.length, short: kept.length < passphrases.length };
}

export interface CustodyHolder {
  /** The homes this holder's records rest in. */
  readonly homes: CustodyHomes;
  unlock(credentials: readonly Credential[]): Promise<HolderUnlock>;
  /**
   * PROVE A PERSON STANDS HERE, on a holder that already holds its key: the credentials open a slot of this
   * vessel's tree, and the key that slot yields equals the key held. An act that hands a face's root off the
   * vessel asks this first. A miss spends one of the boot's unlock attempts, exactly as an unlock's miss does,
   * and spent attempts refuse before any key derivation runs. Opens nothing new and holds nothing new.
   */
  proves(credentials: readonly Credential[]): Promise<HolderProof>;
  /** Hold a vessel key the caller already opened (a founding's own mint). Refuses a key the custody root does not open under. */
  adopt(treeKey: TreeKey): Promise<void>;
  lock(): Promise<void>;
  isUnlocked(): boolean;
  /**
   * Hear each time a key this holder holds opens (an unlock, an adoption, a face's own unlock): a reader that refused
   * while the key rested unopened asks again on this event, never on a timer. Returns the unsubscribe.
   */
  onOpened?(listener: () => void): () => void;
  attemptsLeft(): number;
  openedSlot(): string | null;
  readRecord(home: CustodyHome, file: string): Promise<RecordReading>;
  writeRecord(home: CustodyHome, file: string, plaintext: Uint8Array): Promise<void>;
  /**
   * Read a hot record, decide, and write it as ONE custody holder: no other writer in any process lands between the
   * read and the write. `decide` answers the record's next plaintext, or `null` to leave it as it stands.
   */
  updateRecord<T>(home: CustodyHome, file: string, decide: (standing: RecordReading) => RecordUpdate<T>): Promise<T>;
  /** Move one hot record's bytes under one holder claim; a matching destination completes a stopped move. */
  moveRecord(home: CustodyHome, source: string, destination: string, expected: Uint8Array): Promise<void>;
  /** Run a scan and its decisions under the same claim as a founding record move. */
  withRecords<T>(act: (records: { read(home: CustodyHome, file: string): Promise<Uint8Array | null>; remove(home: CustodyHome, file: string, when?: (bytes: Uint8Array) => boolean): Promise<boolean> }) => Promise<T>): Promise<T>;
  /**
   * Remove one hot record as ONE custody holder; answers whether a record stood. The holder removes only a record its own
   * key opens: a record that stands and does not open refuses `CustodyRecordUnavailable` and stays.
   */
  removeRecord(home: CustodyHome, file: string, when?: (plaintext: Uint8Array) => boolean): Promise<boolean>;
  /**
   * Remove one COLD record as ONE custody holder; answers whether a record stood. As `removeRecord` does for a hot record,
   * the holder removes only a record its own key opens: a record that stands and does not open refuses
   * `CustodyRecordUnavailable` and stays. An act removes a cold record once what the record committed stands done. `when`,
   * where given, reads the standing plaintext under the same hold: a record it declines stays, and the removal
   * answers false. The plaintext zero-fills once `when` returns.
   */
  removeColdRecord(home: CustodyHome, file: string, when?: (plaintext: Uint8Array) => boolean): Promise<boolean>;
  openColdRecord<T>(home: CustodyHome, file: string, act: (plaintext: Uint8Array) => Promise<T> | T): Promise<T>;
  /**
   * Read a cold record, decide, and write it as ONE custody holder, for a cold record whose mint must never land over a
   * standing one. `decide` receives the record's standing reading and answers its next plaintext, or `null` to leave
   * it as it stands. The standing plaintext zero-fills once the decision returns, so the decision keeps a copy of
   * what it needs and nothing else.
   */
  updateColdRecord<T>(home: CustodyHome, file: string, decide: (standing: RecordReading) => RecordUpdate<T>): Promise<T>;
  /**
   * Run `act` as ONE custody holder, while this holder holds its key: no sealed write in any process lands while it
   * runs, and no other `exclusive` act either. For a floor record whose mint must land once and never over another
   * act's (the vessel key and its inception): `act` writes those bytes itself, outside the vessel key, and touches
   * no sealed record, since a sealed write inside it would wait on the claim it already holds. Locked refuses
   * `CustodyLocked` before `act` runs.
   */
  exclusive<T>(act: () => Promise<T>): Promise<T>;
  derive(domain: string): Uint8Array;
  // ── faces: each face's custody key (FCK) opens that face's records alone ─────────────────────────────
  /**
   * Found one face's custody: a fresh custody id enters the floor index (under the group's digest or the founding's ask), a
   * fresh FCK is bound in the face's own slot tree under `slots`, and the face's `face-owner` record seals under it. The
   * founding hands the key straight in; the face stands unlocked.
   */
  foundFace(args: { readonly ask?: string | null; readonly group?: string | null; readonly ordinal?: number; readonly slots: readonly SlotSpec[]; readonly cardMark?: string }): Promise<{ readonly ordinal: number; readonly custodyId: string }>;
  /** Bind the group's digest to a face founded under its ask: the index entry and the `face-owner` record take it together. */
  bindFace(custodyId: string, groupDigest: string): Promise<void>;
  /** Open one face with the presented credentials. Spends one of the boot's attempts for that face on a miss. */
  unlockFace(face: FaceRef, credentials: readonly Credential[]): Promise<FaceUnlock>;
  /**
   * Open one SHUT face's key for ONE act, without seating it: the same per-face attempt budget, the same `face-owner` and anchors
   * checks against the floor index as `unlockFace`, and no open event, so no composition hears the face open. The key and its
   * custody id come back bound together; the caller zero-fills the key when its act settles. A face already open answers
   * `already-unlocked` and hands no key, unless the act reads a face that stands open (`whileOpen`: a backup proves the face's
   * own route while its key stands open, the same budget and checks, the held key untouched). Absent on a holder that serves its
   * custody from elsewhere (a pūlama).
   */
  openFaceForAct?(face: FaceRef, credentials: readonly Credential[], act?: { readonly whileOpen?: boolean }): Promise<FaceActOpening>;
  /** Try the credentials against every face's tree and open each one they fit; a face they do not fit stays shut and spends nothing. */
  unlockFaces(credentials: readonly Credential[]): Promise<readonly FaceUnlock[]>;
  /** A reserved face takes the founding ask whose digest could not stand before its first record. */
  bindFaceAsk(custodyId: string, askDigest: string): Promise<void>;
  /** The founding ask leaves a face's entry once its records moved under the group. */
  retireFaceAsk(custodyId: string): Promise<void>;
  /** An open face leaves the floor index for the open face that took it over: its place names that one, no other face moves, and its sealed files rest where they lie. */
  retireFace(custodyId: string, into: string): Promise<void>;
  /** What the floor index names for a face, and whether it stands unlocked here. Opens nothing. */
  faceStanding(face: FaceRef): Promise<{ readonly ordinal: number; readonly custodyId: string; readonly group: string | null; readonly ask: string | null; readonly unlocked: boolean } | null>;
  lockFace(custodyId: string): Promise<void>;
  /** The custody ids of the faces standing unlocked. */
  unlockedFaces(): readonly string[];
  /**
   * Which opening of the face stands, or null while it stands shut: each open of a face takes a fresh name, `<boot>:<n>`, where
   * `<boot>` is a nonce this holder minted when it stood and `n` counts its opens. A reader that captured one opening tells a
   * lock and re-open of the same face (same custody id) from the opening it read under, and a restarted holder whose count
   * starts over never repeats a name an earlier boot handed out.
   */
  faceOpening?(custodyId: string): string | null;
  /** Hear each time one face this holder held open shuts (`lockFace`; a whole-holder `lock` drops every session instead). Returns the unsubscribe. */
  onClosed?(listener: () => void): () => void;
  /**
   * TWO-PHASE CLOSE, FIRST PHASE (a pūlama's holder alone): hear the pūlama ask a lit face to close, naming its custody id and
   * the opening it closes; the key stays until this vessel answers `faceClosed`. Returns the unsubscribe. A local holder closes in
   * process (its lock door runs the face's close before `lockFace`), so it carries none.
   */
  onClosing?(listener: (custodyId: string, opening: string | null) => void): () => void;
  /** The faces the pūlama names closing now, by custody id (a pūlama's holder alone). */
  closingFaces?(): readonly string[];
  /** TWO-PHASE CLOSE, SECOND PHASE: this vessel stopped serving `custodyId` under `opening`; the pūlama may lock the key. */
  faceClosed?(custodyId: string, opening: string | null): Promise<void>;
  /**
   * ONE WARD ACT: open the face's ward key fresh from `credentials` (a human route; a passkey refuses), run `act` over that face's
   * warded records, then zero the key. The face must stand unlocked. A miss spends one of the face's unlock attempts, as `unlockFace`'s
   * does. The key never enters the faces this holder holds open, and nothing here caches a credential or a key between acts.
   */
  withWardKey<T>(face: FaceRef, credentials: readonly Credential[], act: (seat: WardSeat) => Promise<T>): Promise<T>;
  /**
   * The public half of the face's ward signing key on this device (the `wardKey` its admission into the face carries), read from the
   * face's own D record (`face-ward-key`) that the ward's founding wrote beside its tree. The face must stand unlocked; it opens no ward.
   * Null where the face's ward stands with no key record.
   */
  wardPublicKey(face: FaceRef): Promise<string | null>;
  /** Test seam: watch each ward key this holder opens, to witness that it zeroes. The product seats none. */
  watchWardKeys(watch: ((key: WardKey) => void) | null): void;
  isFaceUnlocked(face: FaceRef): Promise<boolean>;
  /** A lit face's named acts, answered by the keeper this holder dials. Absent where this process holds the custody itself, and
   *  then the acts open the seed here (`face-keeper`). */
  faceActs?(group: string): FaceActs;
  // ── vesting: a lit keeper hands the house's end of the bond to its successor (a pūlama's own holder alone) ─────────────
  /**
   * THE HANDED FIRE, OUTGOING: copies of the node key and every open face's key, for the vest to seal to the successor's
   * ephemeral key. The caller zero-fills every copy once sealed. Null while no key stands. Never a passphrase, a slot or a ward key:
   * those never rest in a holder's memory to hand.
   */
  handOver?(): { readonly treeKey: Uint8Array; readonly faces: ReadonlyArray<{ readonly custodyId: string; readonly ordinal: number; readonly fck: Uint8Array; readonly spent: number }> } | null;
  /**
   * THE HANDED FIRE, INCOMING: seat one face's key a vest carried, as `adopt` seats the node key. The key must answer the floor
   * index as an unlock's would (`face-owner`, anchors), or nothing seats and the copy zero-fills. Spends no attempt.
   */
  adoptFace?(custodyId: string, fck: Uint8Array): Promise<FaceUnlock>;
  /** THE BUDGET CARRIES: raise the spent unlock count, and each named face's, to what the keeper before spent (never lower one). */
  seedSpent?(spent: number, faces?: ReadonlyArray<{ readonly custodyId: string; readonly spent: number }>): void;
}

/** A key handed to `adopt` that the custody root does not open under. */
export class CustodyAdoptRefused extends Error {
  override readonly name = "CustodyAdoptRefused";
  constructor(reading: string) { super(`the custody root reads ${reading} under the key handed in; nothing is held`); }
}

/** Where a `(home, file)` record lives and which key opens it. */
type Located =
  | { readonly kind: "treeKey"; readonly spec: CarrierSpec; readonly path: string; readonly name: string }
  | { readonly kind: "face"; readonly spec: CarrierSpec; readonly path: string; readonly carrier: FaceCarrier; readonly custodyId: string; readonly treePath: string };

/** `opening` counts each open of a face on this holder: a lock and a later open of the same face carry different openings. */
interface FaceSeat { readonly fck: FaceCustodyKey; readonly slot: string | null; readonly ordinal: number; readonly opening: number }

const heldPort = (io: CustodyIo): CustodyIo => ({
  read: (path) => io.read(path), write: (path, bytes) => io.write(path, bytes), rename: (from, to) => io.rename(from, to),
  remove: (path) => io.remove(path), list: () => io.list(), exclusive: (act) => act(),
});

/**
 * A policy a test fixture seats so a WRITE to a record of a face the floor index does not name founds that face under the route
 * the policy answers, instead of refusing `FaceCustodyAbsent`. The product seats none: it founds each face by its own act
 * (`face-route`), and a write to an unfounded face refuses by name.
 */
let faceAutoFounder: ((selector: Exclude<FaceSelector, null>) => readonly SlotSpec[]) | null = null;
export function seatFaceAutoFounder(policy: ((selector: Exclude<FaceSelector, null>) => readonly SlotSpec[]) | null): void { faceAutoFounder = policy; }

export function makeCustodyHolder(a: {
  readonly io: CustodyIo; readonly homes: CustodyHomes;
  /** The face-key minter; the vessel passes none and gets mesh's own. A suite wraps it to watch a key's zeroing. */
  readonly mintFck?: () => FaceCustodyKey;
}): CustodyHolder {
  const mintFaceKey = a.mintFck ?? mintFck;
  let treeKey: TreeKey | null = null;
  // The serving key, opened through the serving tree's S key entry at every unlock and held beside the S key. No serving
  // record stands yet for it to open (the records move under it with the ember's serving tier); the lock zero-fills it.
  let sk: ServingKey | null = null;
  let root: CustodyRoot | null = null;
  let slot: string | null = null;
  let spent = 0;
  const faceSpent = new Map<string, number>();
  const faces = new Map<string, FaceSeat>();
  let openings = 0;
  /** This holder's boot: every opening it names carries it, so a restart's count never repeats an earlier opening's name. */
  const bootNonce = randomBytes(16).toString("hex");
  const closedListeners = new Set<() => void>();
  const faceClosed = (): void => { for (const listener of [...closedListeners]) { try { listener(); } catch { /* a listener's fault never reaches the holder */ } } };
  /** Ward keys opened for an act in flight: never a face's seat, zeroed when the act settles or a lock lands. */
  const wardKeys = new Set<WardKey>();
  let wardWatch: ((key: WardKey) => void) | null = null;
  const inTurn = serialLane();
  let accepting = true;
  const active = new Set<Promise<unknown>>();
  const openedListeners = new Set<() => void>();
  const keyOpened = (): void => { for (const listener of [...openedListeners]) { try { listener(); } catch { /* a listener's fault never reaches the holder */ } } };

  const enqueueUnlock = (credentials: readonly Credential[]): Promise<HolderUnlock> => {
    return inTurn(() => doUnlock(credentials));
  };
  const doUnlock = async (credentials: readonly Credential[]): Promise<HolderUnlock> => {
    if (treeKey !== null) return { reading: "already-unlocked" };
    if (spent >= UNLOCK_ATTEMPTS_PER_BOOT) return { reading: "attempts-spent" };
    // CHARGE FIRST: the offering pays before the open runs, so a throw partway (a KDF refusal, a read fault, a refusal on
    // the serving tree after the node tree opened) keeps the charge; a miss keeps it; an open, or a tree-level reading
    // that ran no derivation, earns it back.
    const charge = chargeOffering(credentials, UNLOCK_ATTEMPTS_PER_BOOT - spent);
    spent += charge.cost;
    const result = await unlockCustody({ io: a.io, homes: a.homes, credentials: charge.offered });
    if (result.reading === "no-slot-opens") {
      return charge.short ? { reading: "attempts-spent" } : { reading: "no-slot-opens", attemptsLeft: UNLOCK_ATTEMPTS_PER_BOOT - spent };
    }
    spent -= charge.cost;
    if (result.reading !== "opens") return result;
    const opened = await openCustodyRootCarrier({ io: a.io, treeKey: result.treeKey, identityDir: a.homes.identity });
    if (opened.reading !== "opens") {
      result.treeKey.fill(0);
      result.sk?.fill(0);
      return { reading: "root-unopenable", why: opened.reading };
    }
    treeKey = result.treeKey;
    sk = result.sk;
    root = custodyRootFromBytes(opened.opened);
    slot = result.slot;
    keyOpened();
    // The node key opens alone: no face key hangs from it. A face opens by its own unlock (`unlockFace`, `unlockFaces`).
    // THE OPENER, by index into what the unlock received: the offering's order differs, so each offered credential maps back.
    const back = (ix: readonly number[]): number[] => ix.map((i) => credentials.indexOf(charge.offered[i]!)).filter((i) => i >= 0);
    return { reading: "opens", slot, opener: back(result.opener), proved: result.proved.map((p) => ({ slot: p.slot, t: p.t, pins: p.pins, opener: back(p.opener) })) };
  };
  const doProve = async (credentials: readonly Credential[]): Promise<HolderProof> => {
    if (treeKey === null || !accepting) return { reading: "locked" };
    if (spent >= UNLOCK_ATTEMPTS_PER_BOOT) return { reading: "attempts-spent" };
    // CHARGE FIRST, as the unlock: a throw or a miss keeps the charge; a proof, or a reading that ran no derivation, refunds it.
    const charge = chargeOffering(credentials, UNLOCK_ATTEMPTS_PER_BOOT - spent);
    spent += charge.cost;
    const missed = (): HolderProof =>
      charge.short ? { reading: "attempts-spent" } : { reading: "no-slot-opens", attemptsLeft: UNLOCK_ATTEMPTS_PER_BOOT - spent };
    const result = await openCustodyNodeKey({ io: a.io, homes: a.homes, credentials: charge.offered });
    if (result.reading === "no-slot-opens") return missed();
    if (result.reading !== "opens") { spent -= charge.cost; return result; }
    // A route that opens a tree whose key differs from the one held proves nothing about this vessel.
    const same = treeKey !== null && treeKeyEquals(result.treeKey, treeKey);
    result.treeKey.fill(0);
    const back = (ix: readonly number[]): number[] => ix.map((i) => credentials.indexOf(charge.offered[i]!)).filter((i) => i >= 0);
    if (same) { spent -= charge.cost; return { reading: "proves", opener: back(result.opener), proved: result.proved.map((p) => ({ slot: p.slot, t: p.t, pins: p.pins, opener: back(p.opener) })) }; }
    return missed();
  };
  const operation = <T>(fn: () => Promise<T>): Promise<T> => {
    if (!accepting) return Promise.reject(new CustodyLocked());
    let tracked!: Promise<T>;
    tracked = fn().finally(() => active.delete(tracked));
    active.add(tracked);
    return tracked;
  };

  // ── the faces ───────────────────────────────────────────────────────────────────────────────────
  const ownerCarrier = (custodyId: string): FaceCarrier => {
    const spec = carrierTable().find((r) => r.record === "face-owner")!;
    return faceCarrierFor(a.homes, custodyId, "face-owner.bin", spec);
  };
  /** The face's ward signing key's public half, a D record beside the ward tree: no secret, sealed under the FCK like the owner record. */
  const wardKeyCarrier = (custodyId: string): FaceCarrier => {
    const spec = carrierTable().find((r) => r.record === "face-ward-key")!;
    return faceCarrierFor(a.homes, custodyId, "face-ward-key.bin", spec);
  };
  /** The public half the ward key signs under: derived from the ward key, never from a seed, so it answers to this face alone. */
  const wardKeyBytes = async (ward: WardKey): Promise<Uint8Array> => {
    const seed = wardSigningSeed(ward);
    try { return new TextEncoder().encode(await wardPublicKeyOf(seed)); } finally { seed.fill(0); }
  };
  const encodeOwner = (owner: FaceOwnerRecord): Uint8Array => new TextEncoder().encode(JSON.stringify({ custodyId: owner.custodyId, group: owner.group }));
  const decodeOwner = (bytes: Uint8Array): FaceOwnerRecord | null => {
    try {
      const v = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
      if (Object.keys(v).sort().join(",") !== "custodyId,group" || typeof v["custodyId"] !== "string" || !(v["group"] === null || typeof v["group"] === "string")) return null;
      return { custodyId: v["custodyId"], group: v["group"] as string | null };
    } catch { return null; }
  };
  const resolveFace = async (by: FaceRef) => {
    const index = await readFaceIndex(a.io, a.homes.identity);
    return findFace(index, "ordinal" in by ? { ordinal: by.ordinal } : "group" in by ? { group: by.group } : "ask" in by ? { ask: by.ask } : { custodyId: by.custodyId });
  };
  const doFoundFace = async (args: { ask?: string | null; group?: string | null; ordinal?: number; fillRetired?: boolean; slots: readonly SlotSpec[]; cardMark?: string }) => {
    if (!Array.isArray(args.slots) || args.slots.length === 0) {
      throw new Error("[custody-holder] a face founding seals its custody from birth and needs a human route to bind; none was given");
    }
    // The slot trees derive first, since a passphrase pin's derivation runs ~0.3 s off the event loop, and no exclusive lock waits
    // on it. The face's files land next, and its index entry last (`appendFaceEntry`).
    // A founding that fails anywhere (a slot that refuses to bind, a KDF refusal, a lost race for the index, a commit
    // that throws) zeroes the face key it minted: nothing else holds it then.
    const fck = mintFaceKey();
    // THE WARD STANDS FROM BIRTH: a fresh ward key binds over the same human routes as the face tree, lands beside it, and zeroes.
    // The root seed mints later, under a fresh ward unlock of its own; this act never holds the ward key past the founding's writes.
    const ward = mintWardKey();
    try {
      let tree = null as SlotTree | null;
      for (const spec of args.slots) tree = await bindSlot(tree, fck, spec, nativeKdf);
      const wardTree = await bindWardRoutes(ward, args.slots);
      return await a.io.exclusive(async () => {
        const held = heldPort(a.io);
        const { ordinal, custodyId } = await appendFaceEntry(held, a.homes.identity, { ask: args.ask ?? null, group: args.group ?? null, ...(args.ordinal !== undefined ? { ordinal: args.ordinal } : {}), ...(args.fillRetired ? { fillRetired: true } : {}) }, async (custodyId) => {
          await commitFaceTree({ io: held, path: faceTreePath(a.homes.identity, custodyId), expected: null, key: fck, tree: tree!, carriers: [] });
          await commitWardTree({ io: held, path: wardTreePath(a.homes.identity, custodyId), expected: null, key: ward, tree: wardTree, carriers: [] });
          await writeFaceCarrier({ io: held, key: fck, treePath: faceTreePath(a.homes.identity, custodyId), carrier: ownerCarrier(custodyId), plaintext: encodeOwner({ custodyId, group: args.group ?? null }) });
          // THE WARD KEY'S PUBLIC HALF lands with the ward: the face's admission carries it, and the ward key itself zeroes below.
          await writeFaceCarrier({ io: held, key: fck, treePath: faceTreePath(a.homes.identity, custodyId), carrier: wardKeyCarrier(custodyId), plaintext: await wardKeyBytes(ward) });
          if (args.cardMark !== undefined) await held.write(cardMarkPath(a.homes.identity, custodyId), new TextEncoder().encode(`${args.cardMark}\n`));
        });
        faces.set(custodyId, { fck, slot: null, ordinal, opening: ++openings });
        return { ordinal, custodyId };
      });
    } catch (err) { fck.fill(0); throw err; }
    finally { ward.fill(0); }
  };
  /**
   * Bind the ward tree over a founding's routes: each slot's human pins (a passphrase, a confirmed paper pin) bind again over the
   * ward key, in their own slot. A passkey pin stays out (the ward reads none); a slot left with no human pin binds nothing, and
   * a founding whose routes leave the ward none refuses by name.
   */
  const bindWardRoutes = async (ward: WardKey, slots: readonly SlotSpec[]): Promise<SlotTree> => {
    let tree = null as SlotTree | null;
    for (const spec of slots) {
      const pins = spec.pins.filter((p) => p.kind === "passphrase" || p.kind === "paper");
      if (pins.length === 0) continue;
      tree = await bindWardSlot(tree, ward, { t: Math.min(spec.t, pins.length), pins }, nativeKdf);
    }
    if (tree === null) throw new WardRefused("ward-needs-human-route", "a face founds its ward over a passphrase or a paper pin; none was given");
    return tree;
  };
  /** The warded record a file names inside one face's directory, as a carrier; anything but a warded record refuses. */
  const wardCarrierOf = (custodyId: string, file: string): FaceCarrier => {
    const spec = carrierTable().find((r) => r.custody === "ward-cold" && r.faceRecord !== undefined && r.faceRecord.inner.test(file));
    if (!spec) throw new CustodyRecordUnknown("identity", file, "no warded record matches");
    return faceCarrierFor(a.homes, custodyId, file, spec);
  };
  /** The ward tree standing for a face, or the reading that refuses. */
  const readWardTree = async (custodyId: string): Promise<SlotTree> => {
    const reading = decodeSlotTree(await a.io.read(wardTreePath(a.homes.identity, custodyId)));
    if (reading.reading === "absent") throw new WardAbsent(custodyId);
    if (reading.reading === "unreadable") throw new WardRefused("ward-tree-unreadable", reading.why);
    return reading.tree;
  };
  /** Open the ward key fresh, charged against the face's own attempts (CHARGE FIRST: a miss or a throw keeps the charge). */
  const openWardFresh = async (custodyId: string, tree: SlotTree, credentials: readonly Credential[]): Promise<WardKey> => {
    if ((faceSpent.get(custodyId) ?? 0) >= UNLOCK_ATTEMPTS_PER_BOOT) throw new WardRefused("ward-attempts-spent", attemptWarning(0, "face", UNLOCK_ATTEMPTS_PER_BOOT), 0);
    const charge = chargeOffering(credentials, UNLOCK_ATTEMPTS_PER_BOOT - (faceSpent.get(custodyId) ?? 0));
    faceSpent.set(custodyId, (faceSpent.get(custodyId) ?? 0) + charge.cost);
    const opened = await openWardKey(tree, charge.offered, nativeKdf);
    if (opened.reading !== "opens") {
      const left = UNLOCK_ATTEMPTS_PER_BOOT - (faceSpent.get(custodyId) ?? 0);
      throw new WardRefused(charge.short || left <= 0 ? "ward-attempts-spent" : "ward-no-slot-opens", `the route opens no slot of this face's ward. ${attemptWarning(left, "face", UNLOCK_ATTEMPTS_PER_BOOT)}`, Math.max(0, left));
    }
    faceSpent.set(custodyId, (faceSpent.get(custodyId) ?? 0) - charge.cost);
    wardKeys.add(opened.treeKey);
    wardWatch?.(opened.treeKey);
    return opened.treeKey;
  };
  const dropWard = (key: WardKey): void => { key.fill(0); wardKeys.delete(key); };
  const seatOf = (custodyId: string, key: WardKey): WardSeat => {
    const treePath = wardTreePath(a.homes.identity, custodyId);
    const live = (): WardKey => { if (!wardKeys.has(key)) throw new WardNeedsFreshUnlock("this ward act's key"); return key; };
    return {
      async open(file, act) {
        const opened = await openWardCarrier({ io: a.io, key: live(), carrier: wardCarrierOf(custodyId, file) });
        if (opened.reading !== "opens") throw new CustodyRecordUnavailable("identity", file, opened.reading);
        try { return await act(opened.plaintext); } finally { opened.plaintext.fill(0); }
      },
      async update(file, decide) {
        return updateWardCarrier({ io: a.io, key: live(), treePath, carrier: wardCarrierOf(custodyId, file), decide: (standing) => {
          if (standing.reading !== "opens" && standing.reading !== "absent") throw new CustodyRecordUnavailable("identity", file, standing.reading);
          try {
            const next = decide(standing.reading === "opens" ? standing.plaintext : null);
            return next.plaintext !== null && standing.reading === "opens" && next.plaintext.buffer === standing.plaintext.buffer
              ? { ...next, plaintext: Uint8Array.from(next.plaintext) } : next;
          } finally { if (standing.reading === "opens") standing.plaintext.fill(0); }
        } });
      },
      async stands(file) { return (await a.io.read(wardCarrierOf(custodyId, file).path)) !== null; },
      async wardSign(bytes) {
        const seed = wardSigningSeed(live());
        try { return await ed25519SignerFromSeed(seed)(bytes); } finally { seed.fill(0); }
      },
    };
  };
  /** Resolve a face that must stand unlocked here for a ward act. */
  const openFaceFor = async (by: FaceRef): Promise<{ custodyId: string; ordinal: number }> => {
    let found = await resolveFace(by);
    // A fixture's founding policy founds an absent face at its first warded write, as `locate` does for a face record (the product seats none).
    if (!found && faceAutoFounder && !("custodyId" in by)) {
      const selector = "ordinal" in by ? { ordinal: by.ordinal } : "group" in by ? { group: by.group } : { ask: by.ask };
      try { await doFoundFace({ fillRetired: true, ...selector, slots: faceAutoFounder(selector) }); }
      catch (err) { if (!(err instanceof FaceIndexRefused)) throw err; }
      found = await resolveFace(by);
    }
    if (!found) throw new FaceCustodyAbsent(`face ${JSON.stringify(by)}`);
    if (!faces.has(found.custodyId) || !accepting) throw new FaceLocked(found.custodyId);
    return found;
  };
  const doWardOpen = async (by: FaceRef, credentials: readonly Credential[]): Promise<{ custodyId: string; key: WardKey }> => {
    const { custodyId } = await openFaceFor(by);
    return { custodyId, key: await openWardFresh(custodyId, await readWardTree(custodyId), credentials) };
  };
  const doBindFace = async (custodyId: string, groupDigest: string): Promise<void> => {
    const seat = faces.get(custodyId);
    if (!seat) throw new FaceLocked(custodyId);
    await a.io.exclusive(async () => {
      const held = heldPort(a.io);
      // THE SEALED RECORD TAKES THE GROUP FIRST, the index after: an act that stops between the two leaves an index entry naming no
      // group beside an owner record that names one, and the next opening completes the entry from that record (`checkFaceKey`).
      await updateFaceCarrier({
        io: held, key: seat.fck, treePath: faceTreePath(a.homes.identity, custodyId), carrier: ownerCarrier(custodyId),
        decide: () => ({ plaintext: encodeOwner({ custodyId, group: groupDigest }), value: undefined }),
      });
      await bindFaceGroup(held, a.homes.identity, custodyId, groupDigest);
    });
  };
  const doUnlockFace = async (by: FaceRef, credentials: readonly Credential[]): Promise<FaceUnlock> => {
    const opened = await doOpenVerified(by, credentials);
    if (opened.reading !== "opens") return opened;
    faces.set(opened.custodyId, { fck: opened.fck, slot: opened.slot, ordinal: opened.ordinal, opening: ++openings });
    keyOpened();
    return { reading: "opens", custodyId: opened.custodyId, ordinal: opened.ordinal, slot: opened.slot };
  };
  /** A face key's checks against the floor index (`face-owner`, anchors): null where it answers the entry, else the refusal (the key zero-fills). */
  const checkFaceKey = async (found: { readonly custodyId: string; readonly ordinal: number; readonly group: string | null }, fck: FaceCustodyKey, opts: { readonly requireAnchors?: boolean } = {}): Promise<Exclude<FaceUnlock, { readonly reading: "opens" }> | null> => {
    const { custodyId, ordinal } = found;
    // THE INDEX ROUTES AND NEVER DECIDES: the face's own D record must name the custody id and the group the index entry names.
    const owner = await openFaceCarrier({ io: a.io, key: fck, carrier: ownerCarrier(custodyId) });
    const refuse = (why: string): Exclude<FaceUnlock, { readonly reading: "opens" }> => { fck.fill(0); return { reading: "index-mismatch", custodyId, why }; };
    if (owner.reading !== "opens") return refuse(`the face-owner record reads ${owner.reading}`);
    const named = decodeOwner(owner.plaintext);
    owner.plaintext.fill(0);
    if (named === null) return refuse("the face-owner record is malformed");
    if (named.custodyId !== custodyId) return refuse("the face-owner record names another custody id");
    const unbound = found.group === null && named.group !== null;
    if (named.group !== found.group && !unbound) return refuse("the face-owner record names another group than the floor index entry");
    // ONCE THE FACE HOLDS ANCHORS, THEY AGREE TOO: the anchors record at the face's own handle index names a group, and that group
    // answers the floor index entry. Either record disagreeing with the index refuses by name before anything seats.
    const anchorsRecord = carrierTable().find((r) => r.record === "anchors");
    if (anchorsRecord) {
      const anchored = await openFaceCarrier({ io: a.io, key: fck, carrier: faceCarrierFor(a.homes, custodyId, `anchors-h${ordinal}.json`, anchorsRecord) });
      if (anchored.reading === "opens") {
        let group: unknown = null;
        try { group = (JSON.parse(new TextDecoder().decode(anchored.plaintext)) as { personaGroupId?: unknown }).personaGroupId; } catch { /* unreadable */ }
        anchored.plaintext.fill(0);
        if (typeof group !== "string" || (named.group !== null && createHash("sha256").update(group).digest("hex") !== named.group)) {
          return refuse("the anchors record names another group than the floor index entry");
        }
      } else if (anchored.reading !== "absent") {
        return refuse(`the anchors record reads ${anchored.reading}`);
      } else if (opts.requireAnchors === true) {
        // AN ACT ON ONE FACE'S RECORDS PROVES ITS ORDINAL: the anchors record at the handle the index routed by must stand and agree.
        return refuse(`the anchors record at h${ordinal} stands absent, so nothing proves the handle names this face`);
      }
    } else if (opts.requireAnchors === true) {
      return refuse("no anchors record stands in the carrier table to prove the handle");
    }
    // A BIND THAT STOPPED BEFORE THE INDEX finishes here: the face's own sealed record names the group, and the entry names none yet.
    if (unbound) await a.io.exclusive(() => bindFaceGroup(heldPort(a.io), a.homes.identity, custodyId, named.group!));
    return null;
  };
  /** One face's key opened and checked (budget, `face-owner`, anchors), never seated: unlock seats it, an act holds it alone. */
  const doOpenVerified = async (by: FaceRef, credentials: readonly Credential[], opts: { readonly requireAnchors?: boolean; readonly whileOpen?: boolean } = {}): Promise<
    { readonly reading: "opens"; readonly custodyId: string; readonly ordinal: number; readonly slot: string; readonly group: string | null; readonly fck: FaceCustodyKey }
    | Exclude<FaceUnlock, { readonly reading: "opens" }>
  > => {
    const found = await resolveFace(by);
    if (!found) return { reading: "face-absent" };
    const { custodyId, ordinal } = found;
    if (faces.has(custodyId) && opts.whileOpen !== true) return { reading: "already-unlocked", custodyId, ordinal };
    if ((faceSpent.get(custodyId) ?? 0) >= UNLOCK_ATTEMPTS_PER_BOOT) return { reading: "attempts-spent", custodyId, attemptsLeft: 0 };
    // CHARGE FIRST, against the face's own count: a throw or a miss keeps it; anything else refunds it.
    const charge = chargeOffering(credentials, UNLOCK_ATTEMPTS_PER_BOOT - (faceSpent.get(custodyId) ?? 0));
    faceSpent.set(custodyId, (faceSpent.get(custodyId) ?? 0) + charge.cost);
    const opened = await openFaceTree({ io: a.io, homes: a.homes, custodyId, credentials: charge.offered });
    if (opened.reading === "no-slot-opens") {
      return charge.short ? { reading: "attempts-spent", custodyId, attemptsLeft: 0 } : { reading: "no-slot-opens", custodyId, attemptsLeft: UNLOCK_ATTEMPTS_PER_BOOT - (faceSpent.get(custodyId) ?? 0) };
    }
    faceSpent.set(custodyId, (faceSpent.get(custodyId) ?? 0) - charge.cost);
    if (opened.reading === "tree-absent") return { reading: "tree-absent", custodyId };
    if (opened.reading === "tree-unreadable") return { reading: "tree-unreadable", custodyId, why: opened.why };
    const refused = await checkFaceKey(found, opened.fck, opts);
    if (refused !== null) return refused;
    return { reading: "opens", custodyId, ordinal, slot: opened.slot, group: (await resolveFace({ custodyId }))?.group ?? null, fck: opened.fck };
  };
  const doUnlockFaces = async (credentials: readonly Credential[]): Promise<FaceUnlock[]> => {
    const index = await readFaceIndex(a.io, a.homes.identity);
    const out: FaceUnlock[] = [];
    for (let ordinal = 0; ordinal < index.faces.length; ordinal++) {
      if (!("custodyId" in index.faces[ordinal]!)) continue;
      out.push(await doUnlockFace({ ordinal }, credentials));
    }
    return out;
  };

  /** Resolve a logical `(home, file)` to the carrier that holds it and the key that opens it. */
  const locate = async (home: CustodyHome, file: string, coldAllowed: boolean, forWrite = false): Promise<Located> => {
    const sTreeSpec = carrierTable().find((r) => {
      if (r.home !== home || (r.custody !== "hot" && r.custody !== "cold")) return false;
      r.match.lastIndex = 0;
      return r.match.test(file);
    });
    if (sTreeSpec) {
      if (sTreeSpec.custody === "cold" && !coldAllowed) throw new CustodyRecordUnknown(home, file, "cold records require openColdRecord");
      return { kind: "treeKey", spec: sTreeSpec, path: `${a.homes[home]}/${file}`, name: `${home}/${file}` };
    }
    const faceSpec = home === "identity" ? carrierTable().find((r) => r.faceRecord !== undefined && r.faceRecord.select !== null && r.faceRecord.inner.test(file)) : undefined;
    // A warded record never answers a door of unlocked custody: it opens only inside a fresh ward act (`withWardKey`).
    const warded = home === "identity" ? carrierTable().find((r) => r.custody === "ward-cold" && r.faceRecord !== undefined && r.faceRecord.inner.test(file)) : undefined;
    if (warded) throw new WardNeedsFreshUnlock(`identity/${file}`);
    if (!faceSpec || faceSpec.faceRecord!.select(faceSpec.faceRecord!.inner.exec(file)!) === null) throw new CustodyRecordUnknown(home, file);
    if (faceSpec.custody === "face-cold" && !coldAllowed) throw new CustodyRecordUnknown(home, file, "cold records require openColdRecord");
    const selector = faceSpec.faceRecord!.select(faceSpec.faceRecord!.inner.exec(file)!) as Exclude<FaceSelector, null>;
    let found = findFace(await readFaceIndex(a.io, a.homes.identity), selector);
    if (!found && forWrite && faceAutoFounder) {
      // Two writers racing to the same absent face found it once: the loser finds the winner's face standing.
      try { await doFoundFace({ fillRetired: true, ...("group" in selector ? { group: selector.group } : "ask" in selector ? { ask: selector.ask } : { ordinal: selector.ordinal }), slots: faceAutoFounder(selector) }); }
      catch (err) { if (!(err instanceof FaceIndexRefused)) throw err; }
      found = findFace(await readFaceIndex(a.io, a.homes.identity), selector);
    }
    if (!found) throw new FaceCustodyAbsent(file);
    const carrier = faceCarrierFor(a.homes, found.custodyId, file, faceSpec);
    return { kind: "face", spec: faceSpec, path: carrier.path, carrier, custodyId: found.custodyId, treePath: faceTreePath(a.homes.identity, found.custodyId) };
  };
  const keyOf = (target: Located & { kind: "face" }): FaceCustodyKey => {
    const seat = faces.get(target.custodyId);
    if (!seat || !accepting) throw new FaceLocked(target.custodyId);
    return seat.fck;
  };
  const needTreeKey = (): TreeKey => {
    if (treeKey === null || !accepting) throw new CustodyLocked();
    return treeKey;
  };

  const doAdopt = async (handed: TreeKey): Promise<void> => {
    if (treeKey !== null) return;
    const opened = await openCustodyRootCarrier({ io: a.io, treeKey: handed, identityDir: a.homes.identity });
    if (opened.reading !== "opens") throw new CustodyAdoptRefused(opened.reading);
    treeKey = Uint8Array.from(handed) as TreeKey;
    sk = null;                       // the serving tree opens under its own route, never under the node key handed in
    root = custodyRootFromBytes(opened.opened);
    slot = null;
    keyOpened();
  };

  const doAdoptFace = async (custodyId: string, handed: Uint8Array): Promise<FaceUnlock> => {
    const found = await resolveFace({ custodyId });
    if (!found) return { reading: "face-absent" };
    if (faces.has(found.custodyId)) return { reading: "already-unlocked", custodyId: found.custodyId, ordinal: found.ordinal };
    const fck = Uint8Array.from(handed) as FaceCustodyKey;
    const refused = await checkFaceKey(found, fck);
    if (refused !== null) return refused;
    faces.set(found.custodyId, { fck, slot: null, ordinal: found.ordinal, opening: ++openings });
    keyOpened();
    return { reading: "opens", custodyId: found.custodyId, ordinal: found.ordinal, slot: "vested" };
  };

  const asReading = (standing: { readonly reading: string; readonly plaintext?: Uint8Array }): RecordReading =>
    standing.reading === "opens" ? { reading: "opens", plaintext: standing.plaintext! }
      : standing.reading === "absent" ? { reading: "absent" }
        : { reading: "unavailable", why: standing.reading };

  /** One read of one located record. */
  const readLocated = async (t: Located): Promise<RecordReading> => {
    if (t.kind === "treeKey") {
      const result = await openSealedCarrier({ io: a.io, treeKey: needTreeKey(), carrier: { name: t.name, path: t.path, keyClass: t.spec.keyClass } });
      return asReading(result);
    }
    return asReading(await openFaceCarrier({ io: a.io, key: keyOf(t), carrier: t.carrier }));
  };
  const updateLocated = <T>(t: Located, decide: (standing: RecordReading) => RecordUpdate<T>): Promise<T> => {
    if (t.kind === "treeKey") {
      return updateSealedCarrier({ io: a.io, treeKey: needTreeKey(), treePath: sSlotsPath(a.homes.identity), carrier: { name: t.name, path: t.path, keyClass: t.spec.keyClass }, decide: (standing) => decide(asReading(standing)) });
    }
    return updateFaceCarrier({ io: a.io, key: keyOf(t), treePath: t.treePath, carrier: t.carrier, decide: (standing) => decide(asReading(standing)) });
  };
  const removeLocated = async (t: Located, when?: (plaintext: Uint8Array) => boolean): Promise<boolean> => {
    if (t.kind === "treeKey") {
      return removeSealedCarrier({ io: a.io, treeKey: needTreeKey(), treePath: sSlotsPath(a.homes.identity), carrier: { name: t.name, path: t.path, keyClass: t.spec.keyClass }, ...(when ? { when } : {}) });
    }
    return removeFaceCarrier({ io: a.io, key: keyOf(t), treePath: t.treePath, carrier: t.carrier, ...(when ? { when } : {}) });
  };
  const refusedAs = (home: CustodyHome, file: string, err: unknown): never => {
    if (err instanceof CustodyRefusal) throw new CustodyRecordUnavailable(home, file, err.reading);
    throw err;
  };

  return {
    homes: a.homes,
    unlock: enqueueUnlock,
    onOpened(listener) { openedListeners.add(listener); return () => { openedListeners.delete(listener); }; },
    proves(credentials) {
      return inTurn(() => doProve(credentials));
    },
    adopt(handed) {
      return inTurn(() => doAdopt(handed));
    },
    lock(): Promise<void> {
      accepting = false;
      // A lock takes its turn on the unlock chain: an unlock already deriving finishes first, so no key lands
      // after the lock that meant to drop it.
      const drop = async (): Promise<void> => {
        await Promise.allSettled([...active]);
        treeKey?.fill(0);
        sk?.fill(0);
        root?.bytes.fill(0);
        for (const seat of faces.values()) seat.fck.fill(0);
        faces.clear();
        for (const key of wardKeys) key.fill(0);
        wardKeys.clear();
        treeKey = null;
        sk = null;
        root = null;
        slot = null;
        accepting = true;
      };
      return inTurn(drop);
    },
    handOver() {
      if (treeKey === null || !accepting) return null;
      return { treeKey: Uint8Array.from(treeKey), faces: [...faces].map(([custodyId, seat]) => ({ custodyId, ordinal: seat.ordinal, fck: Uint8Array.from(seat.fck), spent: faceSpent.get(custodyId) ?? 0 })) };
    },
    adoptFace(custodyId, handed) {
      return inTurn(() => doAdoptFace(custodyId, handed));
    },
    seedSpent(n, carried) {
      if (Number.isSafeInteger(n) && n > spent) spent = Math.min(n, UNLOCK_ATTEMPTS_PER_BOOT);
      for (const f of carried ?? []) {
        if (typeof f.custodyId === "string" && Number.isSafeInteger(f.spent) && f.spent > (faceSpent.get(f.custodyId) ?? 0)) faceSpent.set(f.custodyId, Math.min(f.spent, UNLOCK_ATTEMPTS_PER_BOOT));
      }
    },
    isUnlocked: () => treeKey !== null,
    attemptsLeft: () => UNLOCK_ATTEMPTS_PER_BOOT - spent,
    openedSlot: () => slot,
    async readRecord(home, file) {
      if (!accepting) return { reading: "locked" };
      let target: Located;
      try { target = await locate(home, file, false); } catch (err) { if (err instanceof FaceCustodyAbsent) return { reading: "absent" }; throw err; }
      if (target.kind === "treeKey" ? treeKey === null : !faces.has(target.custodyId)) return target.kind === "face" ? { reading: "locked", custodyId: target.custodyId } : { reading: "locked" };
      return operation(() => readLocated(target));
    },
    async writeRecord(home, file, plaintext) {
      const t = await locate(home, file, true, true);
      if (t.kind === "treeKey") {
        const key = needTreeKey();
        return operation(() => writeSealedCarrier({ io: a.io, treeKey: key, treePath: sSlotsPath(a.homes.identity), carrier: { name: t.name, path: t.path, keyClass: t.spec.keyClass }, plaintext }));
      }
      const key = keyOf(t);
      return operation(() => writeFaceCarrier({ io: a.io, key, treePath: t.treePath, carrier: t.carrier, plaintext }));
    },
    async updateRecord(home, file, decide) {
      // A face the index does not name holds no record: a decision that writes nothing reads it absent; one that writes founds the face
      // (a fixture's policy) or refuses `FaceCustodyAbsent`.
      let t: Located;
      try { t = await locate(home, file, false); } catch (err) {
        if (!(err instanceof FaceCustodyAbsent)) throw err;
        const probe = decide({ reading: "absent" });
        if (probe.plaintext === null) return probe.value;
        t = await locate(home, file, false, true);
      }
      if (t.kind === "treeKey") needTreeKey(); else keyOf(t);
      return operation(() => updateLocated(t, decide));
    },
    async moveRecord(home, source, destination, expected) {
      if (source === destination) throw new Error("custody move names the same record twice");
      const from = await locate(home, source, false, true);
      const to = await locate(home, destination, false, true);
      if (from.kind !== to.kind || (from.kind === "face" && to.kind === "face" && from.custodyId !== to.custodyId)) {
        throw new Error("custody move spans two keys; a record moves only inside one key's carriers");
      }
      if (from.kind === "treeKey") needTreeKey(); else keyOf(from);
      return operation(() => a.io.exclusive(async () => {
        // The outer claim spans both sealed steps; the inner writer receives a claim already held.
        const io = heldPort(a.io);
        const equals = (bytes: Uint8Array) => bytes.length === expected.length && bytes.every((byte, i) => byte === expected[i]);
        const open = async (t: Located, file: string): Promise<RecordReading> => {
          const reading = t.kind === "treeKey"
            ? asReading(await openSealedCarrier({ io, treeKey: needTreeKey(), carrier: { name: t.name, path: t.path, keyClass: t.spec.keyClass } }))
            : asReading(await openFaceCarrier({ io, key: keyOf(t), carrier: t.carrier }));
          if (reading.reading !== "opens" && reading.reading !== "absent") throw new CustodyRecordUnavailable(home, file, reading.reading === "unavailable" ? reading.why : reading.reading);
          return reading;
        };
        const standingSource = await open(from, source);
        const standingDestination = await open(to, destination);
        if (standingSource.reading === "opens" && !equals(standingSource.plaintext)) throw new Error("custody source record holds other bytes");
        if (standingDestination.reading === "opens" && !equals(standingDestination.plaintext)) throw new Error("custody destination record holds other bytes");
        // A source already gone (a re-entered founding recovered its seed from an earlier group record) still keeps the destination.
        if (standingDestination.reading === "absent") {
          if (to.kind === "treeKey") await writeSealedCarrier({ io, treeKey: needTreeKey(), treePath: sSlotsPath(a.homes.identity), carrier: { name: to.name, path: to.path, keyClass: to.spec.keyClass }, plaintext: expected });
          else await writeFaceCarrier({ io, key: keyOf(to), treePath: to.treePath, carrier: to.carrier, plaintext: expected });
        }
        // Only these back-to-back steps expose two records to a crash; re-entry removes the source.
        if (standingSource.reading === "opens") {
          if (from.kind === "treeKey") await removeSealedCarrier({ io, treeKey: needTreeKey(), treePath: sSlotsPath(a.homes.identity), carrier: { name: from.name, path: from.path, keyClass: from.spec.keyClass } });
          else await removeFaceCarrier({ io, key: keyOf(from), treePath: from.treePath, carrier: from.carrier });
        }
      }));
    },
    withRecords(act) {
      if (!accepting) return Promise.reject(new CustodyLocked());
      return operation(() => a.io.exclusive(async () => {
        const io = heldPort(a.io);
        return act({
          async read(home, file) {
            const t = await locate(home, file, false);
            const reading = t.kind === "treeKey"
              ? asReading(await openSealedCarrier({ io, treeKey: needTreeKey(), carrier: { name: t.name, path: t.path, keyClass: t.spec.keyClass } }))
              : asReading(await openFaceCarrier({ io, key: keyOf(t), carrier: t.carrier }));
            if (reading.reading === "opens") return reading.plaintext;
            if (reading.reading === "absent") return null;
            throw new CustodyRecordUnavailable(home, file, reading.reading === "unavailable" ? reading.why : reading.reading);
          },
          async remove(home, file, when) {
            const t = await locate(home, file, false);
            try {
              return t.kind === "treeKey"
                ? await removeSealedCarrier({ io, treeKey: needTreeKey(), treePath: sSlotsPath(a.homes.identity), carrier: { name: t.name, path: t.path, keyClass: t.spec.keyClass }, ...(when ? { when } : {}) })
                : await removeFaceCarrier({ io, key: keyOf(t), treePath: t.treePath, carrier: t.carrier, ...(when ? { when } : {}) });
            } catch (error) { return refusedAs(home, file, error); }
          },
        });
      }));
    },
    async removeRecord(home, file, when) {
      // A face this node holds no custody for holds no record to remove.
      let t: Located;
      try { t = await locate(home, file, false); } catch (err) { if (err instanceof FaceCustodyAbsent) return false; throw err; }
      if (t.kind === "treeKey") needTreeKey(); else keyOf(t);
      return operation(async () => { try { return await removeLocated(t, when); } catch (err) { return refusedAs(home, file, err); } });
    },
    async removeColdRecord(home, file, when) {
      let t: Located;
      try { t = await locate(home, file, true); } catch (err) { if (err instanceof FaceCustodyAbsent) return false; throw err; }
      if (t.spec.custody !== "cold" && t.spec.custody !== "face-cold") throw new CustodyRecordUnknown(home, file, "removeColdRecord requires a cold record");
      if (t.kind === "treeKey") needTreeKey(); else keyOf(t);
      return operation(async () => { try { return await removeLocated(t, when); } catch (err) { return refusedAs(home, file, err); } });
    },
    async updateColdRecord(home, file, decide) {
      let t: Located;
      try { t = await locate(home, file, true); } catch (err) {
        if (!(err instanceof FaceCustodyAbsent)) throw err;
        const probe = decide({ reading: "absent" });
        if (probe.plaintext === null) return probe.value;
        t = await locate(home, file, true, true);
      }
      if (t.spec.custody !== "cold" && t.spec.custody !== "face-cold") throw new CustodyRecordUnknown(home, file, "updateColdRecord requires a cold record");
      if (t.kind === "treeKey") needTreeKey(); else keyOf(t);
      return operation(() => updateLocated(t, (standing) => {
        try {
          const next = decide(standing);
          // A decision that hands the standing buffer back as the next plaintext gets its own copy, so the
          // zero-fill below never reaches the bytes about to seal.
          return next.plaintext !== null && standing.reading === "opens" && next.plaintext.buffer === standing.plaintext.buffer
            ? { ...next, plaintext: Uint8Array.from(next.plaintext) } : next;
        } finally {
          if (standing.reading === "opens") standing.plaintext.fill(0);
        }
      }));
    },
    async openColdRecord(home, file, act) {
      const t = await locate(home, file, true);
      if (t.spec.custody !== "cold" && t.spec.custody !== "face-cold") throw new CustodyRecordUnknown(home, file, "openColdRecord requires a cold record");
      if (t.kind === "treeKey") needTreeKey(); else keyOf(t);
      return operation(async () => {
        const opened = await readLocated(t);
        if (opened.reading !== "opens") throw new CustodyRecordUnavailable(home, file, opened.reading === "unavailable" ? opened.why : opened.reading);
        try { return await act(opened.plaintext); } finally { opened.plaintext.fill(0); }
      });
    },
    exclusive(act) {
      if (treeKey === null || !accepting) return Promise.reject(new CustodyLocked());
      return operation(() => a.io.exclusive(act));
    },
    derive(domain) {
      if (!accepting || root === null) throw new CustodyLocked();
      return custodyDerive(root, domain);
    },
    foundFace(args) {
      return inTurn(() => doFoundFace(args));
    },
    bindFace(custodyId, groupDigest) {
      return inTurn(() => doBindFace(custodyId, groupDigest));
    },
    openFaceForAct(face, credentials, act) {
      const open = () => doOpenVerified(face, credentials, { requireAnchors: true, ...(act?.whileOpen === true ? { whileOpen: true } : {}) });
      const run = inTurn(open);
      return run.then((o): FaceActOpening => (o.reading === "opens" ? { reading: "opens", custodyId: o.custodyId, ordinal: o.ordinal, groupDigest: o.group, fck: o.fck } : o));
    },
    unlockFace(face, credentials) {
      return inTurn(() => doUnlockFace(face, credentials));
    },
    unlockFaces(credentials) {
      return inTurn(() => doUnlockFaces(credentials));
    },
    bindFaceAsk(custodyId, askDigest) {
      return inTurn(() => a.io.exclusive(() => bindFaceAsk(heldPort(a.io), a.homes.identity, custodyId, askDigest)));
    },
    retireFaceAsk(custodyId) {
      return inTurn(() => a.io.exclusive(() => retireFaceAsk(heldPort(a.io), a.homes.identity, custodyId)));
    },
    retireFace(custodyId, into) {
      return inTurn(() => a.io.exclusive(async () => {
        const found = await resolveFace({ custodyId });
        if (found === null) return;
        for (const face of [custodyId, into]) if (!faces.has(face)) throw new FaceLocked(face);
        // THE KEYS IT SIGNS A CHAIR WITH CROSS FIRST, sealed again under the face that stays: no secret leaves this holder. Its root
        // rests behind a passphrase, and crossed before this act (`older-home`).
        const io = heldPort(a.io), stays = (await resolveFace({ custodyId: into }))!.ordinal, chair = `seat-key-h${found.ordinal}-`;
        for (const [owner, file] of listFaceFiles(a.homes.identity, await readFaceIndex(io, a.homes.identity))) {
          if (owner !== custodyId || !file.startsWith(chair)) continue;
          const from = await locate("identity", file, true), to = await locate("identity", `seat-key-h${stays}-${file.slice(chair.length)}`, true);
          if (from.kind !== "face" || to.kind !== "face") throw new Error("a chair's key rests under no face");
          if (asReading(await openFaceCarrier({ io, key: keyOf(to), carrier: to.carrier })).reading === "opens") continue;
          const held = asReading(await openFaceCarrier({ io, key: keyOf(from), carrier: from.carrier }));
          if (held.reading !== "opens") throw new CustodyRecordUnavailable("identity", file, held.reading === "unavailable" ? held.why : held.reading);
          try { await writeFaceCarrier({ io, key: keyOf(to), treePath: to.treePath, carrier: to.carrier, plaintext: held.plaintext }); } finally { held.plaintext.fill(0); }
        }
        await tombstoneFaceEntry(io, a.homes.identity, custodyId, into);
      }));
    },
    async faceStanding(face) {
      const found = await resolveFace(face);
      return found === null ? null : { ...found, unlocked: faces.has(found.custodyId) };
    },
    lockFace(custodyId) {
      const drop = async (): Promise<void> => {
        await Promise.allSettled([...active]);
        faces.get(custodyId)?.fck.fill(0);
        if (faces.delete(custodyId)) faceClosed();
      };
      return inTurn(drop);
    },
    unlockedFaces: () => [...faces.keys()],
    faceOpening: (custodyId) => { const seat = faces.get(custodyId); return seat ? `${bootNonce}:${seat.opening}` : null; },
    onClosed(listener) { closedListeners.add(listener); return () => { closedListeners.delete(listener); }; },
    async withWardKey(face, credentials, act) {
      // The derivation takes its turn on the unlock chain (attempts never race); the act runs outside it, and the key zeroes after.
      const run = inTurn(() => doWardOpen(face, credentials));
      const { custodyId, key } = await run;
      try { return await act(seatOf(custodyId, key)); } finally { dropWard(key); }
    },
    async wardPublicKey(face) {
      const found = await resolveFace(face);
      if (!found) throw new FaceCustodyAbsent(`face ${JSON.stringify(face)}`);
      const seat = faces.get(found.custodyId);
      if (!seat) throw new FaceLocked(found.custodyId);
      const opened = await openFaceCarrier({ io: a.io, key: seat.fck, carrier: wardKeyCarrier(found.custodyId) });
      if (opened.reading === "absent") return null;
      if (opened.reading !== "opens") throw new CustodyRecordUnavailable("identity", "face-ward-key.bin", opened.reading);
      try {
        const key = new TextDecoder().decode(opened.plaintext);
        if (!isWardKey(key)) throw new CustodyRecordUnavailable("identity", "face-ward-key.bin", "malformed");
        return key;
      } finally { opened.plaintext.fill(0); }
    },
    watchWardKeys(watch) { wardWatch = watch; },
    async isFaceUnlocked(face) {
      const found = await resolveFace(face);
      return found !== null && faces.has(found.custodyId);
    },
  };
}
