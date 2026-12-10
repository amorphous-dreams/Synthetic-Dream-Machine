/**
 * keeper-seat — WHERE A BROWSER VESSEL'S CUSTODY DOORS FIND THE KEEPER THAT HOLDS ITS KEYS, by store.
 *
 * A vessel worker that dials a keeper worker (`browser-keeper-client.ts`) seats it here under its store's name; the custody
 * modules (`browser-custody.ts`, `browser-face-custody.ts`) read the seat at each door, so every caller of a row door, a status
 * reader or an act stays as it stood while the keys rest on the keeper's thread:
 *
 *   rows         ride the keeper's SESSION (`@lararium/mesh/keeper-serve`), the one server a node's pūlama runs, under its
 *                lit-set law; while the keeper holds the hello pending (its place rests locked) a row door runs on this
 *                thread, which holds no key, so a sealed row refuses locked and a clear row reads as it rests
 *   acts         (an unlock, a seal, a bind, a face's first bind, a founding's unnamed face and its naming, a clear, a lock) ride
 *                the keeper's ACT DOOR, and so does a face row named by its face and row (`readFaceRecord` and kin)
 *   standing     the sync readers (`browserCustodyUnlocked`, `heldFaceIds`, …) read the mirror the keeper pushes after each
 *                act and each seat it hears: ids and names alone, never a key
 *
 * This module names the seat alone and imports no custody module, so either custody module reads it without a cycle.
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-custody
 */

/** What the keeper holds for one store, as ids and names: the place unlock and its slot, and each seated face key by the name
 *  it seats under (a PersonaGroup, or a founding's `unnamed:<fcid>`) with its custody id. */
export interface KeeperMirror {
  readonly place: boolean;
  readonly slot: string | null;
  readonly faces: ReadonlyArray<readonly [faceKey: string, fcid: string]>;
}

/** One session the keeper serves this vessel: one operation, its answer or its refusal raised by class. */
export interface KeeperSessionDoor {
  ask(op: string, a: Record<string, unknown>): Promise<unknown>;
}

export interface KeeperSeat {
  /** The standing session, once any dial in flight settles; null while the keeper holds the hello pending. */
  session(): Promise<KeeperSessionDoor | null>;
  /** One act at the keeper's act door, by name: its answer, or its refusal raised by class. */
  act<T>(name: string, args: readonly unknown[]): Promise<T>;
  /** One act this door's caller cannot wait on (a sync lock): the mirror reads it at once, and the keeper runs it in order. */
  actNow(name: string, args: readonly unknown[], mirror: (before: KeeperMirror) => KeeperMirror): void;
  mirror(): KeeperMirror;
}

/** The one home a browser keystore's rows rest in, as the keeper's session names it. */
export const KEYSTORE_HOME = "keystore";

const seats = new Map<string, KeeperSeat>();

/** Seat a keeper for store `idbName`; answers the unseat. A second seat for one store stands as the one. */
export function seatKeeper(idbName: string, seat: KeeperSeat): () => void {
  seats.set(idbName, seat);
  return () => { if (seats.get(idbName) === seat) seats.delete(idbName); };
}

/** The keeper seated for store `idbName`, or null where this thread holds its own custody. */
export function keeperSeatOf(idbName: string): KeeperSeat | null { return seats.get(idbName) ?? null; }

/** Every seated keeper's mirror, for the counts a lock's instrument reads. */
export function keeperMirrors(): readonly KeeperMirror[] { return [...seats.values()].map((s) => s.mirror()); }
