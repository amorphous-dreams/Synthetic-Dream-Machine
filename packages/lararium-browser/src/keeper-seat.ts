/**
 * keeper-seat — WHERE A BROWSER VESSEL'S CUSTODY DOORS FIND THE KEEPER THAT HOLDS ITS KEYS, by store.
 *
 * A vessel worker that dials a keeper worker (`browser-keeper-client.ts`) seats it here under its store's name; the custody
 * modules (`browser-custody.ts`, `browser-face-custody.ts`) read the seat at each door, so every caller of a record door, a status
 * reader or an act stays as it stood while the keys rest on the keeper's thread:
 *
 *   records         ride the keeper's SESSION (`@lararium/mesh/keeper-serve`), the one server a node's pūlama runs, under its
 *                lit-set law; while the keeper holds the hello pending (its place rests locked) a record door runs on this
 *                thread, which holds no key, so a sealed record refuses locked and a clear record reads as it rests
 *                a face record named by its face and record (`readFaceRecord` and kin) rides the session as `face-record/<G>/<record>`
 *   acts         (an unlock, a seal, a bind, a face's first bind, a founding's unnamed face and its naming, a clear, a lock) ride
 *                the keeper's ACT DOOR
 *   standing     the sync readers (`browserCustodyUnlocked`, `heldFaceIds`, …) read the mirror the keeper pushes after each
 *                act and each seat it hears: ids and names alone, never a key
 *   routes       a ceremony's brokered port crosses to the keeper (`route`), which reads the person's answer and decodes it
 *                there; this thread holds a ROUTE TICKET (`KeeperRoute`): the route's kind, the store, an opaque id, and no
 *                byte of the secret. An act or a ward act that carries a ticket opens it at the keeper alone
 *
 * This module names the seat alone and imports no custody module, so either custody module reads it without a cycle.
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-custody
 */
import type { Credential } from "@lararium/mesh/keyslot-door";
import type { FaceActs } from "@lararium/mesh/named-act";

/** What the keeper holds for one store, as ids and names: the place unlock and its slot, and each seated face key by the name
 *  it seats under (a PersonaGroup, or a founding's `unnamed:<custodyId>`) with its custody id. */
export interface KeeperMirror {
  readonly place: boolean;
  readonly slot: string | null;
  readonly faces: ReadonlyArray<readonly [faceKey: string, custodyId: string]>;
  /** The tabs that opened each seated face, by tab name: they rest beside the key and leave with it (`noteFaceOpenedBy`). */
  readonly tabs?: ReadonlyArray<readonly [faceKey: string, tabs: readonly string[]]>;
  /** THE FLOOR PINS THIS PLACE ADMITS (pulama-browser K5), innermost-first, each its Nexus (null: the anon floor) and manifest
   *  CID; absent until the keeper read them. The vessel's floor pull-swap mounts a Nexus accept only where it stands here. */
  readonly floors?: ReadonlyArray<{ readonly nexus: string | null; readonly manifest: string }>;
  /** THE FACE LAST WORN on this device, by ordinal (the keeper's memory of the last `face.worn`, else its device-local worn home,
   *  `browser-worn-home.ts`): public, no key behind it, so it rides the mirror the keeper answers at the vessel's open, ahead of
   *  any unlock. Absent where no wear ever landed here, or where the face index names no such face there. */
  readonly worn?: number;
}

/** One session the keeper serves this vessel: one operation, its answer or its refusal raised by class. */
export interface KeeperSessionDoor {
  ask(op: string, a: Record<string, unknown>): Promise<unknown>;
}

/** A person's route as a vessel thread holds it once the keeper read it: its kind (so a passkey still refuses by name where
 *  the law asks), the store whose keeper holds it, and the ticket that names it there. No byte of the secret rides it. */
export interface KeeperRoute {
  readonly kind: "passphrase" | "paper" | "passkey";
  readonly store: string;
  readonly ticket: string;
}

/** A person's route as a custody act takes it: the credential itself where this thread holds its own custody, or its ticket
 *  where a keeper holds the store. */
export type CustodyRoute = Credential | KeeperRoute;

/** The credentials themselves, on the thread that holds the keys: a ticket here names a route this thread never read. */
export function credentialsOf(routes: readonly CustodyRoute[]): Credential[] {
  return routes.map((r) => (isKeeperRoute(r) ? ticketRefused() : r));
}

/** A ticket met on a thread that holds keys of its own: it names a route this thread never read. */
export function ticketRefused(): never {
  throw Object.assign(new Error("needs-the-human: a route ticket opens at its keeper alone"), { name: "PulamaRefused", reading: "needs-the-human" });
}

/** Whether `v` holds a route ticket. */
export function isKeeperRoute(v: unknown): v is KeeperRoute {
  return typeof v === "object" && v !== null && typeof (v as { ticket?: unknown }).ticket === "string" && typeof (v as { store?: unknown }).store === "string";
}

export interface KeeperSeat {
  /** The standing session, once any dial in flight settles; null while the keeper holds the hello pending. */
  session(): Promise<KeeperSessionDoor | null>;
  /** A lit face's named acts, signed at the keeper (`face.enacts`): the seed never crosses. */
  faceActs(group: string): FaceActs;
  /** The acts the keeper has not answered yet, by name (`keeper-unanswered: …`), or null where none waits. */
  awaited(): string | null;
  /** Why the keeper refused this vessel's last hello (its reading and its words), or null where it refused none. */
  refusal(): string | null;
  /** One act at the keeper's act door, by name: its answer, or its refusal raised by class. */
  act<T>(name: string, args: readonly unknown[]): Promise<T>;
  /** One act this door's caller cannot wait on (a sync lock): the mirror reads it at once, and the keeper runs it in order. */
  actNow(name: string, args: readonly unknown[], mirror: (before: KeeperMirror) => KeeperMirror): void;
  mirror(): KeeperMirror;
  /** Hand the keeper a ceremony's brokered `port` with the ask it carries: the keeper reads and decodes the answer, and this
   *  side gets the route's ticket, or null where the person declined. */
  route(ask: unknown, port: MessagePort): Promise<KeeperRoute | null>;
  /** THE TWO-PHASE CLOSE, THE VESSEL'S HALF: hear each lit face the keeper names closing (its custody id). Once every listener
   *  settles (each stops serving that face and flushes its saves), the session answers `face.closed`, and the keeper locks the
   *  key; a face no listener serves answers at once. Answers the unhear. */
  onClosing(listener: (custodyId: string) => Promise<void> | void): () => void;
  /** Hear the admitted floor pins move in the mirror (`KeeperMirror.floors`); answers the unhear. */
  onFloors(listener: () => void): () => void;
}

/** The act label a browser `floor accept` hand ask paints: its keeper pass alone admits the floor pin the accept lands (`floor.admit`). */
export const FLOOR_ACCEPT_ACT = "floor accept";

/** The act a `build take` hand ask paints: it names the one build the pass may admit (`bundle.admit`), by its whole image:
 *  a digest cut short lets a second build that opens alike ride the first one's yes. */
export const buildTakeAct = (image: string): string => `build take ${image}`;

/** The act a `pulama admit floor` hand ask paints: it names the one floor the pass may admit (`floor.take`), by its whole manifest. */
export const floorAdmitAct = (manifest: string): string => `pulama admit floor ${manifest}`;

/** The act an invite's hand ask paints: it names the build, the floor and the Nexus the pass may admit (`invite.take`), each whole. */
export const inviteAct = (seed: { readonly nexus: string; readonly floor: string; readonly bundle: string }): string => `pulama invite ${seed.bundle} ${seed.floor} ${seed.nexus}`;

/** The act label a browser `vault rekey` paints on each of its three asks (the current passphrase, the new one, the new one
 *  again): the keeper's `hand.rekey` reads only routes its windows painted with it. */
export const VAULT_REKEY_ACT = "vault rekey";

/** A hand pass as the keeper answers `hand.prove`: the pass, and the act and digest its window painted. Never a route byte. */
export interface HandPass { readonly pass: string; readonly act: string; readonly digest: string }

/** The one home a browser keystore's records rest in, as the keeper's session names it. */
export const KEYSTORE_HOME = "keystore";

/** THE SESSION'S SPELLING of a face record named by its face and record: `face-record/<G>/<record>`, a face-private record (`faceRecordOf`)
 *  whose PersonaGroup selects it, so the lit set governs it as it governs every face record. A group holds no `/`. */
export function faceRecordFile(face: string, record: string): string {
  if (face.includes("/")) throw Object.assign(new Error(`face-absent: a face's group holds no "/" (${face})`), { name: "FaceCustodyRefused", reading: "face-absent" });
  return `face-record/${face}/${record}`;
}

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
