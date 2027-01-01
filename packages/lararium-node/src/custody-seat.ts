/**
 * custody-seat — THE SEAT a vessel's custody holder sits in, and the record door every sealed carrier's own module
 * reads and writes through.
 *
 * ── ONE HOLDER PER IDENTITY HOME ────────────────────────────────────────────────────────────────
 * A standing vessel seats the holder its custody door unlocks and locks. A command that acts with no vessel
 * standing seats its own holder for its own act. A carrier's module (`identity-anchors` and its siblings) never
 * builds a holder and never takes a key: it names a record by home and file and asks this seat.
 *
 * A seat belongs to the identity home its holder spans, and a record resolves to the seat of the home the vessel's
 * own resolvers name at that moment (`larIdentityDir`), the same resolver the record's path comes from. So a process
 * that holds one home for its life holds one seat, and one that walks several roots in turn reaches each root's own
 * holder and never another's key.
 *
 * ── THE SEAT OPENS ONCE, WHEN A RECORD FIRST NEEDS IT ──────────────────────────────────────────────
 * A seat may carry an OPENER: the act that gathers a human route and unlocks the holder. It runs at the first record
 * that needs the key and never again for that seat, so a command that touches no sealed record asks nobody anything.
 * A standing vessel seats no opener: its key arrives on the custody door alone, and a record asked for at the floor
 * refuses `CustodyLocked`.
 *
 * ── A RECORD READS WHOLE OR REFUSES ────────────────────────────────────────────────────────────────
 *   `readCustodyRecord`   the record's plaintext; `null` when nothing stands at its path, and for that reading alone.
 *                      Locked refuses `CustodyLocked`. A record that stands and does not open (torn, bare,
 *                      malformed, another key's) refuses `CustodyRecordUnavailable` naming what stands.
 *   `writeCustodyRecord`  the one sealed writer, under the key the seat holds.
 *   `updateCustodyRecord` a read, a decision and a write under ONE custody holder, for a record whose next bytes depend
 *                      on its standing ones. The decision receives the record's plaintext (`null` when nothing stands)
 *                      and every other reading refuses before it runs, so it decides over the record itself or not at all.
 *   `removeCustodyRecord` a removal under ONE custody holder, of a record the seat's key opens; any other standing record
 *                      refuses and stays.
 *   `openColdCustodyRecord` / `updateColdCustodyRecord`  the same two doors for a COLD record: its plaintext lives for one
 *                      act and zero-fills when the act settles.
 *   `exclusiveCustody` one act under the custody claim while the key stands open, for a FLOOR record whose mint must
 *                      land once (the vessel key and its inception). It opens no record.
 * No reader folds a refusal to empty, so no caller mints over a record it could not read.
 *
 * Node-main only: a worker never imports this module.
 */
import { FLOOR_REST_KEY_INFO, GATE_FLOOR_BUNDLE_INFO } from "@lararium/mesh/domains";
import { WardRefused } from "@lararium/mesh/ward-slots";
import { custodyRootDoor, type CustodyRootDoor } from "@lararium/mesh/gate-bundle-door";
import { CustodyLocked, CustodyRecordUnavailable, FaceLocked, type CustodyHolder, type FaceRef, type RecordUpdate, type WardSeat } from "./custody-holder.js";
import { wardCredentialsOf, wardOrGather, type WardCredential } from "./ward-credential.js";
import { CustodyRootRefused } from "./custody-root.js";
import type { CustodyHome } from "./vault-carriers.js";
import { larIdentityDir } from "./vessel-paths.js";
import { listFaceFiles, readFaceIndexSync } from "./face-index.js";
import { personaGroupDigest } from "./persona-group-file.js";

/** Gathers a human route and unlocks the seated holder. Throws when it cannot (no terminal, no route that opens). */
export type CustodyOpener = (holder: CustodyHolder) => Promise<void>;

interface Seat { readonly holder: CustodyHolder; readonly open: CustodyOpener | null; opening: Promise<void> | null }

const seats = new Map<string, Seat>();
let whenNeeded: { readonly make: () => CustodyHolder; readonly open: CustodyOpener | null } | null = null;

/**
 * Seat `holder` for the identity home it spans; `open` runs once, at the first record that needs the key. `null`
 * clears every seat and the when-needed maker.
 */
export function seatCustody(holder: CustodyHolder | null, open: CustodyOpener | null = null): void {
  if (holder === null) { seats.clear(); whenNeeded = null; seatMoved(); return; }
  seats.set(holder.homes.identity, { holder, open, opening: null });
  seatMoved();
}

/** Clear `holder`'s own seat, when it still sits there. */
export function unseatCustody(holder: CustodyHolder): void {
  if (seats.get(holder.homes.identity)?.holder === holder) { seats.delete(holder.homes.identity); seatMoved(); }
}

/** Who hears each seat that stands or clears: the open watches (`watchCustodyOpened`). */
const seatListeners = new Set<() => void>();
function seatMoved(): void { for (const listener of [...seatListeners]) { try { listener(); } catch { /* a listener's fault never holds the seat */ } } }

/**
 * THE OPEN A COMPOSITION HEARS FOLLOWS THE SEAT. Under a pūlama the dial opens the custody before the vessel composes, and
 * a restand seats a holder the composition never saw, so a watch taken once, on the holder standing at composition, hears
 * neither. This watch hears the holder standing for this home now and each holder a later seat stands, never one that left
 * its seat; a holder that already stands open when the watch takes it is heard once, at once. Returns the unwatch.
 */
export function watchCustodyOpened(listener: () => void): () => void {
  const hear = (): void => { try { listener(); } catch { /* a listener's fault never holds the seat */ } };
  let watched: CustodyHolder | null = null;
  let stopHolder: (() => void) | null = null;
  const follow = (): void => {
    const holder = standingCustody();
    if (holder === watched) return;
    stopHolder?.();
    stopHolder = null;
    watched = holder;
    if (holder === null) return;
    stopHolder = holder.onOpened?.(hear) ?? null;
    if (holder.isUnlocked()) hear();
  };
  follow();
  seatListeners.add(follow);
  return () => { seatListeners.delete(follow); stopHolder?.(); stopHolder = null; watched = null; };
}

/**
 * Name the holder this process builds only when a record first needs one: `make` runs then, so it reads the homes as
 * they stand at that moment (a command names its root after it starts). `open` runs once, at that same first record.
 */
export function seatCustodyWhenNeeded(make: () => CustodyHolder, open: CustodyOpener | null = null): void {
  whenNeeded = { make, open };
}

function seatOfThisHome(): Seat | null {
  const home = larIdentityDir();
  const seat = seats.get(home);
  if (seat) return seat;
  if (!whenNeeded) return null;
  const holder = whenNeeded.make();
  const made: Seat = { holder, open: whenNeeded.open, opening: null };
  seats.set(holder.homes.identity, made);
  seatMoved();
  return holder.homes.identity === home ? made : null;
}

/** The holder seated for the identity home the vessel's resolvers name now, or null. */
export function seatedCustody(): CustodyHolder | null {
  return seatOfThisHome()?.holder ?? null;
}

/** The holder that already sits for this home, or null. Opens nothing and builds nothing. */
export function standingCustody(): CustodyHolder | null {
  return seats.get(larIdentityDir())?.holder ?? null;
}

/** Whether a holder sits for this home and holds its key right now. Opens nothing and builds nothing. */
export function custodyHeld(): boolean {
  return seats.get(larIdentityDir())?.holder.isUnlocked() === true;
}

/** This home's holder, holding its key: the opener runs when the holder stands locked and the seat carries one. */
export async function openedCustody(): Promise<CustodyHolder> {
  const seat = seatOfThisHome();
  if (!seat) throw new CustodyLocked();
  if (!seat.holder.isUnlocked() && seat.open) {
    const open = seat.open;
    await (seat.opening ??= open(seat.holder).finally(() => { seat.opening = null; }));
  }
  if (!seat.holder.isUnlocked()) throw new CustodyLocked();
  return seat.holder;
}

/** One sealed record's plaintext, or `null` when nothing stands there. Every other reading refuses by name. */
export async function readCustodyRecord(home: CustodyHome, file: string): Promise<Uint8Array | null> {
  const r = await (await openedCustody()).readRecord(home, file);
  if (r.reading === "opens") return r.plaintext;
  if (r.reading === "absent") return null;
  if (r.reading === "locked") throw r.custodyId ? new FaceLocked(r.custodyId) : new CustodyLocked();
  throw new CustodyRecordUnavailable(home, file, r.why);
}

/** Seal `plaintext` as one record, through the one sealed writer, under the key the seat holds. */
export async function writeCustodyRecord(home: CustodyHome, file: string, plaintext: Uint8Array): Promise<void> {
  await (await openedCustody()).writeRecord(home, file, plaintext);
}

/**
 * Read one sealed record, decide, and write it, as one custody holder. `decide` receives the record's plaintext, or `null`
 * when nothing stands there, and answers its next plaintext (`null` writes nothing) beside the caller's answer.
 */
export async function updateCustodyRecord<T>(
  home: CustodyHome, file: string, decide: (plaintext: Uint8Array | null) => RecordUpdate<T>,
): Promise<T> {
  return (await openedCustody()).updateRecord(home, file, (r) => {
    if (r.reading === "opens") return decide(r.plaintext);
    if (r.reading === "absent") return decide(null);
    if (r.reading === "locked") throw r.custodyId ? new FaceLocked(r.custodyId) : new CustodyLocked();
    throw new CustodyRecordUnavailable(home, file, r.why);
  });
}

/**
 * Remove one sealed record, as one custody holder; answers whether a record stood. Locked refuses `CustodyLocked`; a record
 * that stands and does not open under the seat's key refuses `CustodyRecordUnavailable` and stays, so a removal never
 * destroys bytes this vessel's key did not seal. `when`, where given, reads the standing plaintext under the same
 * hold: a record it declines stays, and the removal answers false.
 */
export async function removeCustodyRecord(home: CustodyHome, file: string, when?: (plaintext: Uint8Array) => boolean): Promise<boolean> {
  return (await openedCustody()).removeRecord(home, file, when);
}

/** Move a record pair under one holder claim; both records keep standing if the destination holds other bytes. */
export async function moveCustodyRecord(home: CustodyHome, source: string, destination: string, expected: Uint8Array): Promise<void> {
  return (await openedCustody()).moveRecord(home, source, destination, expected);
}

/** Hold the founding custody claim across a record scan and every retirement it decides. */
export async function withCustodyRecords<T>(act: (records: {
  read(home: CustodyHome, file: string): Promise<Uint8Array | null>;
  remove(home: CustodyHome, file: string, when?: (bytes: Uint8Array) => boolean): Promise<boolean>;
}) => Promise<T>): Promise<T> {
  return (await openedCustody()).withRecords(act);
}

/**
 * Remove one COLD record, as one custody holder; answers whether a record stood. Locked refuses `CustodyLocked`; a record
 * that stands and does not open under the seat's key refuses `CustodyRecordUnavailable` and stays. `when`, where
 * given, reads the standing plaintext under the same hold: a record it declines stays, and the removal answers false.
 */
export async function removeColdCustodyRecord(home: CustodyHome, file: string, when?: (plaintext: Uint8Array) => boolean): Promise<boolean> {
  return (await openedCustody()).removeColdRecord(home, file, when);
}

/**
 * Open one COLD record for one act. `act` receives the record's plaintext, which zero-fills when the act settles, so the
 * act copies out what it keeps. A record with nothing at its path refuses `CustodyRecordUnavailable` reading `absent`,
 * as every reading but a whole one does: a cold record holds a secret some act already counted on.
 */
export async function openColdCustodyRecord<T>(
  home: CustodyHome, file: string, act: (plaintext: Uint8Array) => Promise<T> | T,
): Promise<T> {
  return (await openedCustody()).openColdRecord(home, file, act);
}

/**
 * Read one COLD record, decide, and write it, as one custody holder. `decide` receives the record's plaintext, or `null`
 * when nothing stands there, and answers its next plaintext (`null` writes nothing) beside the caller's answer.
 * The plaintext handed in zero-fills once `decide` returns. A record that stands and does not open refuses by name
 * before `decide` runs, so a mint never lands over a secret it could not read.
 */
export async function updateColdCustodyRecord<T>(
  home: CustodyHome, file: string, decide: (plaintext: Uint8Array | null) => RecordUpdate<T>,
): Promise<T> {
  return (await openedCustody()).updateColdRecord(home, file, (r) => {
    if (r.reading === "opens") return decide(r.plaintext);
    if (r.reading === "absent") return decide(null);
    if (r.reading === "locked") throw r.custodyId ? new FaceLocked(r.custodyId) : new CustodyLocked();
    throw new CustodyRecordUnavailable(home, file, r.why);
  });
}

/**
 * Run `act` as ONE custody holder, while this home's holder holds its key: no sealed write in any process lands
 * while it runs. For a floor record whose mint must land once (the vessel key and its inception). Locked refuses
 * `CustodyLocked` before `act` runs, and `act` touches no sealed record.
 */
export async function exclusiveCustody<T>(act: () => Promise<T>): Promise<T> {
  return (await openedCustody()).exclusive(act);
}


/**
 * THE CUSTODY ROOT'S DERIVE DOOR for a sovereign gate's bundle: one child of the sealed custody root this home's
 * seat holds, under one registered domain. It answers only while the seat holds its key: a locked seat, or a
 * home with no seat, throws `CustodyLocked`, and it opens nothing (no opener runs for a derivation). It refuses
 * the floor bundle's name, so no "floor" child ever derives from the sealed root, and it carries a type the floor
 * tier's root refuses (`vesselFloorKeyDoor` mints the other).
 */
export function custodyGateDoor(): CustodyRootDoor {
  return custodyRootDoor({
    derive(domain: string): Uint8Array {
      if (domain === GATE_FLOOR_BUNDLE_INFO) {
        throw new CustodyRootRefused("refused the floor gate bundle's name: that child derives from the floor key alone");
      }
      const holder = seats.get(larIdentityDir())?.holder;
      if (!holder) throw new CustodyLocked();
      return holder.derive(domain);
    },
  });
}

/**
 * THE FLOOR'S REST KEY DOOR (`@lararium/mesh` `floorRestKey`): one child of the sealed custody root, under the floor's own
 * registered domain and no other. It answers only while this home's seat holds its key, so a locked hearth derives none
 * (`CustodyLocked`) and a herm, which never unlocks, derives none either. The custody root mints once at the custody's
 * founding and a rotation of the S key re-seals its carrier whole, so the child holds across a rotation and across every
 * face that lands.
 */
export function custodyFloorKeyDoor(): (info: string) => Uint8Array {
  return (info) => {
    if (info !== FLOOR_REST_KEY_INFO) throw new CustodyRootRefused("the floor's key door derives the floor's rest key alone");
    const holder = seats.get(larIdentityDir())?.holder;
    if (!holder) throw new CustodyLocked();
    return holder.derive(info);
  };
}

// ── faces: the founding and opening acts a face's custody takes through this home's seated holder ──────────────

/** Found one face's custody on the seated holder (the S key layer must stand open: the founding act reads it). */
export async function foundFaceCustody(args: Parameters<CustodyHolder["foundFace"]>[0]): ReturnType<CustodyHolder["foundFace"]> {
  return (await openedCustody()).foundFace(args);
}
/** Bind a founded face to its group's digest. */
export async function bindFaceCustody(custodyId: string, groupDigest: string): Promise<void> {
  return (await openedCustody()).bindFace(custodyId, groupDigest);
}
/** Retire a bound face's founding ask from the floor index. */
export async function retireFaceAskCustody(custodyId: string): Promise<void> {
  return (await openedCustody()).retireFaceAsk(custodyId);
}

/** An open face leaves the floor index for the one that took it over (`CustodyHolder.retireFace`). */
export async function retireFaceCustody(custodyId: string, into: string): Promise<void> {
  return (await openedCustody()).retireFace(custodyId, into);
}
/** What the floor index names for a face and whether it stands unlocked. Null when the index names none. */
export async function faceStandingCustody(face: FaceRef): ReturnType<CustodyHolder["faceStanding"]> {
  return (await openedCustody()).faceStanding(face);
}
/** A reserved face takes its founding ask. */
export async function bindFaceAskCustody(custodyId: string, askDigest: string): Promise<void> {
  return (await openedCustody()).bindFaceAsk(custodyId, askDigest);
}

/**
 * The handle indices of the faces standing UNLOCKED on this home's seated holder, ascending. A face's handle index is its ordinal in
 * the floor index; a locked face stays out, so a reader that lists faces lists the ones it can open.
 */
/**
 * Whether this vessel serves the face of `group` (its raw PersonaGroup id): under a pūlama, a face its lit set names; on a vessel
 * holding its own custody, any face its index names. A reader that walks faces off a list wider than the served set (the
 * bootstrap's planes) asks this before it reads that face's records, so no record outside the lit set is ever asked.
 */
export async function servesFaceOfGroup(group: string): Promise<boolean> {
  const holder = standingCustody();
  if (holder === null || !holder.isUnlocked()) return false;
  return (await holder.faceStanding({ group: personaGroupDigest(group) })) !== null;
}

export async function unlockedFaceOrdinals(): Promise<number[]> {
  const holder = await openedCustody();
  const open = new Set(holder.unlockedFaces());
  const index = readFaceIndexSync(larIdentityDir());
  const out: number[] = [];
  index.faces.forEach((f, ordinal) => { if ("custodyId" in f && open.has(f.custodyId)) out.push(ordinal); });
  return out;
}


/**
 * The face files on disk under the faces this home's seated holder names OPEN, sorted: a reader that walks face records off the
 * directory asks only records this seat serves. A face resting locked stays out, and so does a face outside a pūlama session's lei.
 */
export async function openFaceFileNames(): Promise<string[]> {
  const open = new Set((await openedCustody()).unlockedFaces());
  const dir = larIdentityDir();
  return [...new Set(listFaceFiles(dir, readFaceIndexSync(dir)).filter(([custodyId]) => open.has(custodyId)).map(([, name]) => name))].sort();
}

// ── the ward: one fresh unlock of a face's ward key per act (seat-harness#/the-ward) ─────────────────────────────────

/**
 * Run ONE WARD ACT on this home's seated holder: the face's ward key opens fresh from `ward`'s route, `act` runs over that face's
 * warded records, and the key zeroes. A missing token refuses `ward-needs-fresh-unlock` before the holder is asked anything.
 */
export async function withWardKeyCustody<T>(face: FaceRef, ward: WardCredential | undefined, act: (seat: WardSeat) => Promise<T>, what?: string): Promise<T> {
  // No token rode the act: the process's seated gatherer (a person at this terminal) asks for this act, or the act refuses.
  const credentials = wardCredentialsOf(await wardOrGather(ward, what ?? "a ward act"), what);
  return (await openedCustody()).withWardKey(face, credentials, act);
}

/**
 * The face's ward key on this device, its public half (the `wardKey` an admission into the face carries): the face stands unlocked
 * and no ward opens. A face whose ward holds no key record refuses `ward-key-absent` by name.
 */
export async function faceWardKeyCustody(face: FaceRef): Promise<string> {
  const key = await (await openedCustody()).wardPublicKey(face);
  if (key === null) throw new WardRefused("ward-key-absent", "this face's ward holds no key record; restore the face (`lares vault restore`)");
  return key;
}

