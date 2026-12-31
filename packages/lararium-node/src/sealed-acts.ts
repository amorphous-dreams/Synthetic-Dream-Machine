/**
 * sealed-acts — THE TABLE OF ACTS that read or write a vessel's sealed records on behalf of a command.
 *
 * ── WHY AN ACT NEVER RIDES A STORE VERB ─────────────────────────────────────────────────────────
 * A store verb's output lands in the daemon's document as an outcome, in the clear, and the digest of its
 * arguments lands in its verdict record. A roster key, a pet-name or a handle-book snapshot on that road would leave
 * its sealed record and rest in an unsealed document. So these acts ride the CUSTODY DOOR (`custody-frames`, the
 * `act` frame): the vessel's main thread runs the act against the holder a person already unlocked, and the
 * answer returns to the one caller on the owner-only socket and nowhere else.
 *
 * ── ONE TABLE, TWO CALLERS ──────────────────────────────────────────────────────────────────────
 * A standing vessel runs an act from its custody door. A command with no vessel standing runs the SAME record in
 * its own process, and its own key session opens at the first sealed record the act touches. Either way the record
 * below decides what the act reads, writes and answers; no caller holds a second copy of the law.
 *
 * ── WHAT BOUNDS AN ACT ──────────────────────────────────────────────────────────────────────────
 *   · The table names every act. A name outside it refuses `unknown-act`, by name.
 *   · Each record names its arguments and their types. An argument the record does not name refuses `bad-args`, so a
 *     frame carries nothing a record did not ask for; no record asks for a credential of this vessel, and nothing a record
 *     takes opens the vessel key. A record that reads a face's root takes that face's WARD route for its one act (`ward`),
 *     which opens the face's ward key alone and refuses by name where it does not. The restore's two records take a BUNDLE's own key, which a person's route already
 *     opened in the command's process: it opens that one bundle's body and nothing this vessel holds.
 *   · An act answers a plain record for its caller to print. The door logs the act's name and how it ended, and
 *     never an argument, an answer or a refusal's own words.
 *   · No record hands out a root seed, a vessel key, the vessel's key session, or anything that rebuilds one: the
 *     recovery split, whose shares rebuild a root, runs in a command's own process alone and never here. A
 *     backup's cut, which does hand a root off the vessel sealed, rides a frame of its own that asks the vessel's
 *     route again (`custody-frames`, `backup`). The restore's two records take a root IN, sealed; neither answers one.
 *   · No record signs whatever it gets handed. The record that signs a charter roll as a seat (`seal.sign`) reads the
 *     charter that stands and signs only a roll its standing head licenses; the crossing records take no image at
 *     all, and sign the crossing that stands open.
 *   · No record answers a seat's key. The genesis arming mints a chair's key behind this door and answers its public
 *     half; the retirement record removes only a seat key nothing needs. ONE STATED EXCEPTION takes a key IN: the roll's
 *     arming takes the cold keys a person typed back from their cards, each of which the standing head committed,
 *     adopts each as its chair's seat key, and answers public halves alone.
 *
 * Node-main only: a worker never imports this module.
 */
import { renameWikiOwner } from "./realm-labels.js";
import { faceWho } from "@lararium/mesh/face-who";
import { faceRouteBindDigest, FaceRouteRefused, withFaceRoute } from "./face-route.js";
import { wardCredentialOfArgs, type WardCredential } from "./ward-credential.js";
import { FaceNotNamed, resolveFace } from "./face-selector.js";
import { unlockedFaceOrdinals } from "./custody-seat.js";
import { HandleBook, type HandleBookSnapshot } from "@lararium/mesh/handle-book";
import { type PersonaDeclaration } from "@lararium/mesh/persona-declare";
import { CarriedCharterError, carriedReadings } from "./carried-set.js";
import { acceptCofound, joinCofound, openCofound, sealCofoundAct } from "./cofound-ceremony.js";
import { abandonRollCircleAct, cardOf, fileRollCircleAct, joinRollCircleAct, openRollCircleAct, signRollCircleAct } from "./roll-circle-ceremony.js";
import { NexusContractError, runNexusAcceptCarriage, runNexusRollPriorAnchorCheck } from "./commands/nexus-contract.js";
import { loadNodeHandleBook, saveNodeHandleBook } from "./node-circle-store.js";
import {
  listPersonaRosterLines, makeNodePersonaDeclarationStore, makeNodePersonaPetnameStore, orphanPersonaRoots,
} from "./node-vessel-identity.js";
import type { Repo } from "@automerge/automerge-repo";
import type { BackupDoor } from "./face-bundle-cut.js";
import { RestoreRefused, restoreFaceBundle } from "./face-bundle-restore.js";
import { HostRefusal, runHostInvite, runHostRoll, runHostState } from "./commands/host.js";
import { runWalkInvite, runWalkState, runWalkTake, WalkRefusal } from "./commands/walk.js";
import { NexusKeyReissueRefused, runNexusKeyReissue } from "./nexus-key-reissue.js";
import { RecoveryContactEnrolmentRefused, recoveryContactStanding, runRecoveryContactEnrolment } from "./recovery-contact-enrolment.js";
import { ConfirmRefused, FaceProvisional, boardHeadOf, chairLogView, confirmProvisional, couldConfirm, readProvisionalMark } from "./face-provisional.js";
import {
  SealCeremonyRefusal, armGenesis, armRoll, bindCrossing, heldSeatsAmong, openCrossing, readBackStandsIn, readCrossing, retireSeats,
  sealCrossing, signCrossing, signLicensedInception, signLicensedSealRoll, witnessCrossing,
} from "./seal-ceremony.js";
import { larHouseRoot, larSealHome } from "./vessel-paths.js";
import { loadIdentityAnchors } from "./identity-anchors.js";

/** What an act reads from the composition it runs beside. */
export interface SealedActContext {
  /**
   * One read of a persona KEL's head off the local board: its operating key and its sequence, both null when the
   * board holds no such KEL. `null` where no board stands to read (a vessel at its herm floor). No act reads it:
   * `lares fleet join` carries a persona's admission.
   */
  readonly kelHead: ((prefix: string) => Promise<{ readonly head: string | null; readonly seq: number | null }>) | null;
  /**
   * The selves records of the faces this vessel carries, as this thread's Repo holds them: the fleet-riding half
   * of each face's two own names. `null` where no record stands to write: a vessel with no face lit, a herm floor,
   * or a command running an act in its own process.
   */
  readonly personaSelves: PersonaSelvesPlane | null;
  /**
   * The hearth dial this act runs beside. `dialGate` answers the gate key a hearth dial pins (the standing dial's,
   * or the one a stopped vessel would pin at its next stand), or null when it dials no hearth. `represent`
   * re-presents the standing walk dial on a fresh invite; null where no walk dial stands.
   */
  readonly walk: { readonly dialGate: () => string | null; readonly represent: (() => Promise<void>) | null } | null;
  /**
   * The store a hosting roll lands its act on. `withRepo` runs one act against the store's one holder: the
   * standing vessel's own Repo (the replica its walkers sync), or the one a command holds for the moment of its
   * act. `rolled` tells the composition a roll landed in a Nexus, so its live reading refolds. `null` where no
   * store stands to land on.
   */
  readonly hosting: {
    readonly withRepo: <T>(act: (repo: Repo) => Promise<T>) => Promise<T>;
    readonly rolled:   (nexusAid: string) => Promise<void>;
  } | null;
  /**
   * What the standing composition lends a bundle's memory import: the face it wears and its daemon island's
   * import door. `null` where no composition stands (a command running an act in its own process), so an import
   * there refuses by name.
   */
  readonly backup: BackupDoor | null;
  /** The standing composition lends its island; a command in its own process holds null and refuses by name. */
  readonly island: { readonly state: () => { restarts: number }; readonly restart: (reason: string) => Promise<{ restarts: number }> } | null;
}

/** One own persona as its selves record holds it: the two names that ride a face's fleet. */
export interface PersonaSelfLine {
  readonly handleIndex: number;
  readonly petname?: string;
  readonly handle?: string;
}

/** The two names of a face that ride its selves record. The seat claim and the chair label never ride. */
export type PersonaSelfNameKind = "petname" | "handle";

/**
 * Where a face's selves record rests on a vessel: `sealed` where every stored value seals under the face's key group
 * (its face stands lit), `shut` where the record maps sealed and its face stands unlifted (it neither opens nor takes a
 * name), `clear` where no sealed bag names it and the storage writes the document's bytes as given.
 */
export type PlaneRest = "clear" | "sealed" | "shut";

/**
 * Each carried face's own selves record (persona-selves-sealed), read and written by the vessel's MAIN THREAD through its
 * own Repo. A record private-federates across its one face's vessels and reaches no published or federating surface. A
 * write here leaves the name in that face's record and nothing else anywhere: it never becomes an invocation.
 */
export interface PersonaSelvesPlane {
  /** Where the records this vessel carries rest, together: `sealed` where any opens sealed. A read vouches by it. */
  readonly rest: PlaneRest;
  /** Where the record of the face at `handleIndex` rests now; null where this vessel carries no record for it. */
  restOf(handleIndex: number): Promise<PlaneRest | null>;
  /** Each carried face as its own sealed record names it, ascending. A shut or clear record answers nobody. */
  read(): Promise<readonly PersonaSelfLine[]>;
  /**
   * Write one name of the face at `handleIndex` into that face's own record; an empty value clears it. `plane`
   * false where this vessel carries no record for that face; `written` false where the record keeps what it holds
   * (under `fill`, any write at all). A name throws on any rest but sealed; a clear runs on a
   * clear rest and throws on a shut one.
   */
  write(handleIndex: number, name: PersonaSelfNameKind, value: string, opts?: { readonly fill?: boolean }):
    Promise<{ readonly written: boolean; readonly plane: boolean }>;
}

export type SealedActRefusalReason = "unknown-act" | "bad-args" | "act-refused" | "face-provisional";

/** An act that refuses: the table names no such act, the arguments miss the record's shape, or the record said no. */
export class SealedActRefused extends Error {
  override readonly name = "SealedActRefused";
  /** The refusal's own class where the act names one (`none-worn`, `name-one`): the one log line carries it, never the message. */
  constructor(readonly reason: SealedActRefusalReason, message: string, readonly klass?: string) { super(message); }
}

type Raw = Readonly<Record<string, unknown>>;
type Answer = Record<string, unknown>;

/** One argument's reader: the typed value, or `undefined` when the raw value misses the type. */
type Kind<T> = { readonly label: string; readonly read: (v: unknown) => T | undefined; readonly optional?: true };

const HEX = /^(?:[0-9a-fA-F]{2})+$/;
/** The longest image `seal.sign` takes, in bytes: a charter roll or a crossing record, never a document. */
export const SIGN_IMAGE_LIMIT = 64 * 1024;
/** The longest text argument any record takes, in characters: a carriage fits well inside. */
export const TEXT_ARG_LIMIT = 256 * 1024;
/** The longest label a record takes (a pet-name, a Handle, a chair, a witness's note), in characters. */
export const LABEL_ARG_LIMIT = 512;
/** The largest handle-book snapshot a record takes, as the characters of its JSON spelling. */
export const SNAPSHOT_ARG_LIMIT = 4 * 1024 * 1024;

const label: Kind<string> = { label: `a non-empty string, ${LABEL_ARG_LIMIT} characters at most`, read: (v) => (typeof v === "string" && v.length > 0 && v.length <= LABEL_ARG_LIMIT ? v : undefined) };
const text: Kind<string> = { label: "a non-empty string", read: (v) => (typeof v === "string" && v.length > 0 && v.length <= TEXT_ARG_LIMIT ? v : undefined) };
const index: Kind<number> = { label: "a handle-index (a whole number from 0)", read: (v) => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : undefined) };
const count: Kind<number> = { label: "a whole number from 1", read: (v) => (typeof v === "number" && Number.isSafeInteger(v) && v >= 1 ? v : undefined) };
const image: Kind<string> = {
  label: `hex bytes, ${SIGN_IMAGE_LIMIT} at most`,
  read: (v) => (typeof v === "string" && HEX.test(v) && v.length <= SIGN_IMAGE_LIMIT * 2 ? v.toLowerCase() : undefined),
};
const declaration: Kind<PersonaDeclaration> = {
  label: "a declaration { handle?, seat?, chair? }",
  read: (v) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
    const d = v as Record<string, unknown>;
    for (const k of Object.keys(d)) if (k !== "handle" && k !== "seat" && k !== "chair") return undefined;
    if (d["handle"] !== undefined && (typeof d["handle"] !== "string" || d["handle"].length > LABEL_ARG_LIMIT)) return undefined;
    if (d["seat"] !== undefined && typeof d["seat"] !== "boolean") return undefined;
    if (d["chair"] !== undefined && (typeof d["chair"] !== "string" || d["chair"].length > LABEL_ARG_LIMIT)) return undefined;
    return {
      ...(typeof d["handle"] === "string" ? { handle: d["handle"] } : {}),
      ...(typeof d["seat"] === "boolean" ? { seat: d["seat"] } : {}),
      ...(typeof d["chair"] === "string" ? { chair: d["chair"] } : {}),
    };
  },
};
const snapshot: Kind<HandleBookSnapshot> = {
  label: `a handle-book snapshot, ${SNAPSHOT_ARG_LIMIT} characters of JSON at most`,
  read: (v) => {
    if (!v || typeof v !== "object" || Array.isArray(v) || !Array.isArray((v as { records?: unknown }).records)) return undefined;
    // The bound reads the snapshot's own spelling; the recogniser's restore then verifies every record it keeps.
    let spelled: string;
    try { spelled = JSON.stringify(v); } catch { return undefined; }
    return spelled.length <= SNAPSHOT_ARG_LIMIT ? (v as HandleBookSnapshot) : undefined;
  },
};
const selfName: Kind<PersonaSelfNameKind> = {
  label: `one of the two names that ride a face's plane ("petname" or "handle")`,
  read: (v) => (v === "petname" || v === "handle" ? v : undefined),
};
const flag: Kind<boolean> = { label: "true or false", read: (v) => (typeof v === "boolean" ? v : undefined) };
const HEX64 = /^[0-9a-f]{64}$/;
/** The most seat keys one record takes: a roster and the set beside it fit well inside. */
export const SEAT_KEYS_ARG_LIMIT = 128;
/** The most cards one roll takes: one per chair of a charter. */
export const COLD_CARDS_ARG_LIMIT = 64;
const coldCards: Kind<Uint8Array[]> = {
  label: `the revealed cold keys a person typed back, each 64 lower hex, ${COLD_CARDS_ARG_LIMIT} at most`,
  read: (v) => (Array.isArray(v) && v.length <= COLD_CARDS_ARG_LIMIT && v.every((k) => typeof k === "string" && /^[0-9a-f]{64}$/.test(k))
    ? (v as string[]).map((k) => Uint8Array.from(Buffer.from(k, "hex"))) : undefined),
};
const seatKey: Kind<string> = { label: "a seat's public key, 64 lower hex", read: (v) => (typeof v === "string" && HEX64.test(v) ? v : undefined) };
const seatKeys: Kind<string[]> = {
  label: `a list of seats' public keys, each 64 lower hex, ${SEAT_KEYS_ARG_LIMIT} at most`,
  read: (v) => (Array.isArray(v) && v.length <= SEAT_KEYS_ARG_LIMIT && v.every((k) => typeof k === "string" && HEX64.test(k)) ? [...(v as string[])] : undefined),
};
/** The largest sealed bundle body a record takes, as the characters of its base64 spelling. */
export const BUNDLE_BODY_ARG_LIMIT = 16 * 1024 * 1024;
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const sealedBody: Kind<Uint8Array> = {
  label: `a bundle's sealed body, base64, ${BUNDLE_BODY_ARG_LIMIT} characters at most`,
  read: (v) => (typeof v === "string" && v.length > 0 && v.length <= BUNDLE_BODY_ARG_LIMIT && BASE64.test(v) ? Uint8Array.from(Buffer.from(v, "base64")) : undefined),
};
const bundleKey: Kind<Uint8Array> = {
  label: "a bundle key, 64 lower hex",
  read: (v) => (typeof v === "string" && /^[0-9a-f]{64}$/.test(v) ? Uint8Array.from(Buffer.from(v, "hex")) : undefined),
};
/** A successor commitment: the digest of a cold key, 64 lower hex. */
const digest: Kind<string> = { label: "a successor digest, 64 lower hex", read: (v) => (typeof v === "string" && HEX64.test(v) ? v : undefined) };
/** One founding file a person carried between vaults, as parsed JSON: a plain object, its spelling bounded. */
const foundingFile: Kind<Record<string, unknown>> = {
  label: `a founding file as parsed JSON (an object), ${TEXT_ARG_LIMIT} characters of JSON at most`,
  read: (v) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
    let spelled: string;
    try { spelled = JSON.stringify(v); } catch { return undefined; }
    return spelled.length <= TEXT_ARG_LIMIT ? (v as Record<string, unknown>) : undefined;
  },
};
/** The seat fingerprints a person typed as heard, one per other chair of a roll circle. */
const heardSeats: Kind<string[]> = {
  label: `a list of seat fingerprints as heard, each a non-empty string, ${SEAT_KEYS_ARG_LIMIT} at most`,
  read: (v) => (Array.isArray(v) && v.length <= SEAT_KEYS_ARG_LIMIT && v.every((h) => typeof h === "string" && h.length > 0 && h.length <= LABEL_ARG_LIMIT) ? [...(v as string[])] : undefined),
};
const optional = <T>(k: Kind<T>): Kind<T> & { readonly optional: true } => ({ ...k, optional: true });
/** A face's WARD route for this one act (seat-harness#/the-ward): a passphrase or paper credentials. It opens the face's ward key for
 *  the act and nothing else; no vessel key, no face key. A record that reads the root seed takes it, and refuses by name without it. */
const ward: Kind<WardCredential> = { label: "the face's ward route for this act (passphrase or paper credentials)", read: (v) => wardCredentialOfArgs(v) };

type Shape = Readonly<Record<string, Kind<unknown>>>;
type ArgsOf<S extends Shape> = {
  readonly [K in keyof S as S[K] extends { optional: true } ? never : K]: S[K] extends Kind<infer T> ? T : never;
} & {
  readonly [K in keyof S as S[K] extends { optional: true } ? K : never]?: S[K] extends Kind<infer T> ? T : never;
};

interface ActEntry {
  readonly shape: Shape;
  readonly run: (args: never, ctx: SealedActContext) => Promise<Answer>;
}

const act = <S extends Shape>(shape: S, run: (args: ArgsOf<S>, ctx: SealedActContext) => Promise<Answer>): ActEntry =>
  Object.freeze({ shape, run: run as ActEntry["run"] });

/** A record's own refusal: what the act found, in words its caller prints. */
const refuse = (message: string): SealedActRefused => new SealedActRefused("act-refused", message);

/** The persona plane an act writes, or the refusal that names why no plane stands. A plane stands before any record opens. */
function planeOf(ctx: SealedActContext): PersonaSelvesPlane {
  if (!ctx.personaSelves) throw refuse("no persona plane stands here: the names rest on this vessel alone until a vessel with a lit face stands unlocked");
  return ctx.personaSelves;
}

/** Refuse an index this vessel holds no persona root for: the mirror moves a held face's names alone. */
async function heldFace(handleIndex: number): Promise<void> {
  if (!(await listPersonaRosterLines()).some((l) => l.handleIndex === handleIndex)) {
    throw refuse(`this vessel holds no persona root at h${handleIndex}, so it carries no name for that face`);
  }
}

/** One of a face's two riding names as its sealed record holds it; undefined where the record holds none (or an empty one). */
async function sealedSelfName(handleIndex: number, name: PersonaSelfNameKind): Promise<string | undefined> {
  const held = name === "petname"
    ? await (await makeNodePersonaPetnameStore()).get(handleIndex)
    : (await (await makeNodePersonaDeclarationStore()).get(handleIndex))?.handle;
  return held !== undefined && held.trim().length > 0 ? held : undefined;
}

/** A walk door's own refusal keeps its words and crosses as the act's refusal. */
async function walkOrRefuse<T>(run: Promise<T>): Promise<T> {
  try { return await run; }
  catch (err) { if (err instanceof WalkRefusal) throw refuse(err.message); throw err; }
}

/** The seal ceremony's own refusal keeps its words and crosses as the act's refusal. */
async function ceremonyOrRefuse<T>(run: Promise<T>): Promise<T> {
  try { return await run; }
  catch (err) { if (err instanceof SealCeremonyRefusal) throw refuse(err.message); throw err; }
}

/** A founding step's refusal keeps its words and crosses as the act's refusal: the ceremony's own, or the charter's import. */
async function foundingOrRefuse<T>(run: Promise<T>): Promise<T> {
  try { return await run; }
  catch (err) { if (err instanceof SealCeremonyRefusal || err instanceof CarriedCharterError) throw refuse(err.message); throw err; }
}

/** A hosting door's own refusal keeps its words and crosses as the act's refusal. */
async function hostOrRefuse<T>(run: Promise<T>): Promise<T> {
  try { return await run; }
  catch (err) { if (err instanceof HostRefusal) throw refuse(err.message); throw err; }
}

/**
 * A ROLL WAITS ON ITS PRIOR ANCHOR at this door too (operator ruling 2026-10-15). The roll's two opens, `seat.arm-roll`
 * and `roll-circle.open`, ask the check the store record answers, against the store the composition lends, before any
 * card reads; so a caller who drives either act straight through this door meets the same refusal the command's own
 * open meets. A door that lends no store (a herm floor, a vector's bare context) reads no board, and the command's
 * open still asks its store record.
 */
async function priorAnchorOrRefuse(ctx: SealedActContext, aid?: string): Promise<void> {
  const store = ctx.hosting;
  if (!store) return;
  try {
    await store.withRepo((repo) => runNexusRollPriorAnchorCheck({ sealHome: larSealHome(), repo, ...(aid !== undefined ? { aid } : {}) }));
  } catch (err) {
    if (err instanceof NexusContractError) throw refuse(err.message);
    throw err;
  }
}

async function reissueOrRefuse<T>(run: Promise<T>): Promise<T> {
  try { return await run; }
  catch (err) { if (err instanceof NexusKeyReissueRefused) throw refuse(err.message); throw err; }
}

/** A flow that answers `{ error }` refuses the act with those words; any other answer passes through. */
/** A recovery contact enrolment's refusal reaches the caller by its own name. */
async function enrolOrRefuse<T>(run: Promise<T>): Promise<T> {
  try { return await run; } catch (err) {
    if (err instanceof RecoveryContactEnrolmentRefused) throw refuse(`${err.refusal}: ${err.message}`);
    throw err;
  }
}

/**
 * THE ACTS THAT ACT AS A FACE: each signs, reads or writes as one face (its key or root, its handle book, its own
 * plane), so on a running vessel each rides a session of that face (`session:act`) and its receipt binds to the face;
 * the custody door's own `act` frame refuses them `face-act-rides-a-session`. Every other act stays at the custody
 * door, acting as the place under a human unlock (hands-spine-lane#/watch names each and why):
 * `face.resolve` chooses the face and cannot ride the session it chooses; the seat, seal, cofound and roll-circle
 * acts are the charter's seats; petname.* and declaration.* write the place's sealed records naming its faces (the face's
 * plane takes a name only by `selves.carry`); the persona reads (`roots`, `recovery-contact.show`, `provisional`, `head`) and
 * `selves.read`, `walk.state`, `host.state`, `carriage.readings` and `crossing.state` sign no face's key, and
 * `persona.view` signs as a held chair (a seat key), never as a face; crossing.open/bind/seal are the charter's rite; `walk.invite` and `host.invite` hand the place's wallet;
 * and `bundle.restore` lands a face anew as recovery.
 */
export const SESSION_ACTS: ReadonlySet<string> = new Set([
  // Sign under the face's key or root: its Nexus credential, its walk record, its hosting epoch, its hand and witness in
  // a crossing, its consent to a Nexus's carriage, its first recovery contacts, and its confirm of its own restored standing.
  "persona.reissue", "walk.take", "host.roll", "crossing.sign", "crossing.witness", "carriage.accept", "persona.recovery-contact.enrol", "persona.confirm",
  // Read or write what the face alone keeps: its handle book, and its names in its own selves record.
  "handle-book.load", "handle-book.save", "selves.carry", "selves.clear",
]);

/**
 * THE TABLE. Each record: the arguments it takes, and the act. A record answers what its command prints.
 *
 *   persona.roots         the roster: each held handle-index with its root's public key, and the orphans
 *   face.resolve          the face a command acts as: the one named, else the one face standing open (`worn`: else the mounted face)
 *   seat.held             which of the public keys asked this vessel holds a seat key for: a reading of record names
 *   seat.arm-genesis      give each chair that stands a seat key minted behind this door, and answer the roster;
 *                         the command mints each chair's next key as a card in its own process; it writes no charter
 *   seat.arm-roll         take the cards a person typed back, adopt each revealed key the standing head committed
 *                         as its chair's seat key, seat the chairs that stand, and answer the roster and its hands
 *   seat.readback-stand-in  whether a card's read-back stands in: a staged root whose custody proves the test route
 *   seat.retire           retire the seat keys nothing needs: one no held charter seats, the standing head did not
 *                         commit and no open crossing names
 *   seal.sign             sign one charter roll as the seat a public key names, when the charter that stands
 *                         licenses it: the roll steps from the standing head, the head pre-committed a key-set this
 *                         roll reveals, and the seat sits in the roll or in that set; every other image refuses by name
 *   cofound.open          the two-founder act's offer: mint this face's seat key and the hearth's cadence key, compose
 *                         the offer around the successor digest the command's card read back, and record it
 *   cofound.join          answer an offer: check the offer's seat fingerprint as heard before any key mints, mint the
 *                         seat and cadence keys, record the composed image as judged, half-sign it and sign its cadence
 *   cofound.seal          judge a join against the recorded offer and the joining seat's fingerprint as heard, record
 *                         the judged image, sign as the seat and the hearth, and file the joint charter under its AID
 *   cofound.accept        judge a sealed inception against the image this vessel joined, and file the joint charter
 *   roll-circle.open      roll a joint charter across its vaults: name the head and the new rule, and contribute
 *                         this vault's chair (the successor its card reveals, or a seat key minted fresh for an added
 *                         chair, beside the digest of the fresh successor card the command read back); record it
 *   roll-circle.join      contribute this vault's chair to a circle another vault opened, from the same head
 *   roll-circle.sign      sign the circle's one image with every seat this vault contributed, once the person typed
 *                         the rule and every other chair's fingerprint as heard, and the circle carries exactly the
 *                         chairs and the rule this vault recorded
 *   roll-circle.abandon   drop this vault's open circle for one Nexus, and retire the seats it contributed
 *   roll-circle.file      file the rolled charter a complete circle mints, beside the seed, and retire the closed seats
 *   crossing.*            the growth rite's steps over the crossing that stands open: state, open, bind, sign,
 *                         witness, seal. A hand names itself; the record reads what it signs off its own sealed record
 *   carriage.accept       sign this operator's own consent to one Nexus's carriage, under the face's leaf for it
 *   carriage.readings     one reading per charter this vessel holds: whether a kept consent or a seated chair carries it
 *   petname.*             this vessel's own private labels for its faces
 *   declaration.*         each face's declared Handle, seat claim and chair label
 *   selves.read           each carried face as its own selves record names it, and where those records rest
 *   selves.carry          carry ONE name of one held face from its sealed record up to that face's own selves record; the
 *                         frame names the face and which name, and never the name itself, so a record takes only what a
 *                         sealed record holds. `fill` lands it only where the record never held that name. A record that
 *                         rests clear, or stays shut until its face lifts, takes no name, and the carry refuses by that rest
 *   selves.clear          clear ONE name of one held face in its record, once its sealed record holds that name no more
 *   island.state          read the standing daemon island
 *   island.restart        reopen the standing daemon island
 *   walk.state            where this vessel walks: per hearth, the Nexus, the grant it holds and its wallet's count
 *   walk.take             keep a carried invite on the walk record of the hearth it names
 *   walk.invite           hand the newest invite out of the wallet of the hearth this vessel walks at
 *   host.state            what this hearth hosts: per Nexus, the live epochs, the cap and the redemption counts
 *   host.roll             roll the hosting epoch in one Nexus and land the new act on this hearth's hosting doc
 *   host.invite           mint this hearth's own invite at the current epoch; the answer returns to the one caller
 *   handle-book.load|save the recogniser's private memory, as one snapshot
 *   bundle.restore        bring ONE face back from its backup bundle, as a recovery act: the record takes the bundle's
 *                         body still sealed, the bundle key and the card's two keys for the face, opens the body behind this door, and lands the face
 *                         at a NEW seat (`face-bundle-restore`). A root comes IN through this record; nothing of it
 *                         answers. A refusal answers its own name (`refused`) and moves nothing
 */

export const SEALED_ACTS = Object.freeze({
  "persona.roots": act({}, async () => {
    const lines = await listPersonaRosterLines();
    // EACH ROOT NAMES ITS PERSONAGROUP where its face stands open (its anchors record reads); a shut face names none, so a rite
    // reads a group off `persona list json=true` and never off a projection.
    const groupOf = async (handleIndex: number): Promise<string | null> =>
      (await loadIdentityAnchors(handleIndex).catch(() => null))?.personaGroupId ?? null;
    return {
      roots: await Promise.all(lines.map(async (l) => ({ handleIndex: l.handleIndex, verifyingKey: l.verifyingKey, group: await groupOf(l.handleIndex) }))),
      orphans: await orphanPersonaRoots(),
    };
  }),
  // WHICH FACE A COMMAND ACTS AS: the one it names, else the one face standing open (`face-selector`); several and none
  // named refuse by name. A command's own process asks this; nothing the composition mounts answers it.
  // `orNone`: a vessel with no face open answers `face: null` (an act that may act as no face, as a seal roll), never a refusal.
  // `worn`: the seat's reading (an AI seat acts as the face the operator wears): several open and none named resolve to the
  // MOUNTED face, and a named face answers only while it stands open (`face-selector`).
  "face.resolve": act({ face: optional(index), orNone: optional(flag), worn: optional(flag) }, async (a) => {
    if (a.orNone === true && a.face === undefined && (await unlockedFaceOrdinals()).length === 0) return { face: null };
    try { return { face: await resolveFace(a.face, a.worn === true ? { worn: true } : {}) }; }
    catch (err) { if (err instanceof FaceNotNamed) throw new SealedActRefused("act-refused", err.message, err.klass); throw err; }
  }),
  // THE SEATS' OWN KEYS (`seal-ceremony`, `seat-key-store`). A chair's keys mint behind this door and never cross
  // it: the arming records answer public halves, the roster to write and a digest, and the charter's own writer stays
  // with the rite. The retirement record removes only what its licence allows, whatever a caller names.
  "seat.held": act({ keys: seatKeys }, async (a) => ({ held: heldSeatsAmong(a.keys) })),
  "seat.arm-genesis": act({ threshold: optional(count) }, async (a) => ({
    ...(await ceremonyOrRefuse(armGenesis(a.threshold !== undefined ? { threshold: a.threshold } : {}))),
  })),
  "seat.arm-roll": act({ cards: coldCards, threshold: optional(count) }, async (a, ctx) => {
    try {
      await priorAnchorOrRefuse(ctx);
      return { ...(await ceremonyOrRefuse(armRoll({ cards: a.cards, ...(a.threshold !== undefined ? { threshold: a.threshold } : {}) }))) };
    } finally { for (const card of a.cards) card.fill(0); }
  }),
  "seat.readback-stand-in": act({}, async () => ({ standIn: await readBackStandsIn() })),
  "seat.retire": act({ keys: seatKeys }, async (a) => ({ ...(await ceremonyOrRefuse(retireSeats(a.keys))) })),
  // THE SEAL CEREMONY'S HANDS (`seal-ceremony`). A seat signs a roll only when the charter that stands licenses
  // it, and marks a crossing only through the rite's own steps, which read the crossing that stands open. No record
  // takes a crossing record's bytes from its caller, and the roll record reads the standing head before it signs.
  "seal.sign": act({ seat: seatKey, image }, async (a) => ({
    ...(await ceremonyOrRefuse(signLicensedSealRoll(a.seat, Uint8Array.from(Buffer.from(a.image, "hex"))))),
  })),
  // A seat signs an INCEPTION only when the image licenses it (`signLicensedInception`): its own seat seated, every
  // seat armed, a seed's seats all held here, a joint founding at two of two, and no successor a held charter used.
  "seal.incept": act({ seat: seatKey, image }, async (a) => ({
    ...(await ceremonyOrRefuse(signLicensedInception(a.seat, Uint8Array.from(Buffer.from(a.image, "hex"))))),
  })),
  // THE TWO-FOUNDER ACT (`cofound-ceremony`). Each step mints, signs and records behind this door; the files a
  // person carries between vaults hold public material alone, and every signature waits on a recorded, judged offer.
  "cofound.open": act({ face: index, next: digest, charterLaw: label, manifest: foundingFile }, async (a) => ({
    ...(await foundingOrRefuse(openCofound({ face: a.face, next: a.next, charterLaw: a.charterLaw, manifest: a.manifest as never }))),
  })),
  "cofound.join": act({ face: index, offer: foundingFile, heard: label, next: digest }, async (a) => ({
    ...(await foundingOrRefuse(joinCofound({ face: a.face, offer: a.offer, heardOfferSeat: a.heard, next: a.next }))),
  })),
  "cofound.seal": act({ join: foundingFile, heard: label }, async (a) => ({
    ...(await foundingOrRefuse(sealCofoundAct({ join: a.join, heardJoinSeat: a.heard }))),
  })),
  "cofound.accept": act({ inception: foundingFile }, async (a) => ({
    ...(await foundingOrRefuse(acceptCofound({ inception: a.inception }))),
  })),
  // THE ROLL CIRCLE (`roll-circle-ceremony`). Each vault speaks for its own chairs and signs one image; the cards a
  // person typed back cross this door once and zero-fill here.
  "roll-circle.open": act({ aid: text, face: index, cards: optional(coldCards), next: digest, threshold: count }, async (a, ctx) => {
    try {
      await priorAnchorOrRefuse(ctx, a.aid);
      const card = cardOf(a.cards);
      return { ...(await foundingOrRefuse(openRollCircleAct({ aid: a.aid, face: a.face, next: a.next, threshold: a.threshold, ...(card ? { card } : {}) }))) };
    } finally { for (const c of a.cards ?? []) c.fill(0); }
  }),
  "roll-circle.join": act({ circle: foundingFile, face: index, cards: optional(coldCards), next: digest }, async (a) => {
    try {
      const card = cardOf(a.cards);
      return { ...(await foundingOrRefuse(joinRollCircleAct({ circle: a.circle, face: a.face, next: a.next, ...(card ? { card } : {}) }))) };
    } finally { for (const c of a.cards ?? []) c.fill(0); }
  }),
  "roll-circle.sign": act({ circle: foundingFile, heardThreshold: count, heard: heardSeats }, async (a) => ({
    ...(await foundingOrRefuse(signRollCircleAct({ circle: a.circle, heardThreshold: a.heardThreshold, heard: a.heard }))),
  })),
  "roll-circle.abandon": act({ aid: text }, async (a) => ({ ...(await foundingOrRefuse(abandonRollCircleAct({ aid: a.aid }))) })),
  "roll-circle.file": act({ circle: foundingFile }, async (a) => ({ ...(await foundingOrRefuse(fileRollCircleAct({ circle: a.circle }))) })),
  "crossing.state": act({}, async () => {
    const { pending, kept } = await readCrossing();
    return {
      kept,
      open: pending === null ? null : {
        fromEpochCid: pending.fromEpochCid, toEpochCid: pending.toEpochCid ?? null,
        oldSigs: pending.oldSigs.length, newSigs: pending.newSigs.length, witnesses: pending.witnesses.length,
      },
    };
  }),
  "crossing.open": act({}, async () => ({ ...(await ceremonyOrRefuse(openCrossing())) })),
  "crossing.bind": act({}, async () => ({ ...(await ceremonyOrRefuse(bindCrossing())) })),
  "crossing.sign": act({ handleIndex: index }, async (a) => ({ ...(await ceremonyOrRefuse(signCrossing(a.handleIndex))) })),
  "crossing.witness": act({ handleIndex: index, note: label, ward: optional(ward) }, async (a) => ({ ...(await ceremonyOrRefuse(witnessCrossing(a.handleIndex, a.note, a.ward))) })),
  "crossing.seal": act({}, async () => ({ ...(await ceremonyOrRefuse(sealCrossing())) })),
  "carriage.accept": act({ handleIndex: index, aid: optional(text) }, async (a, ctx) => {
    const accept = async (repo?: Repo) => ({ ...(await runNexusAcceptCarriage({ handleIndex: a.handleIndex, sealHome: larSealHome(), ...(a.aid !== undefined ? { aid: a.aid } : {}), ...(repo ? { repo } : {}) })) });
    try {
      return await (ctx.hosting ? ctx.hosting.withRepo(accept) : accept());
    } catch (err) {
      // The contract's own refusal keeps its words and crosses the door as the act's refusal.
      if (err instanceof NexusContractError) throw refuse(err.message);
      throw err;
    }
  }),

  "carriage.readings": act({}, async () => ({ readings: (await carriedReadings(larSealHome())).map((r) => ({ ...r })) })),

  "petname.entries": act({}, async () => ({ entries: (await (await makeNodePersonaPetnameStore()).entries()).map(([i, n]) => [i, n]) })),
  "petname.set": act({ handleIndex: index, petname: label }, async (a) => {
    const names = await makeNodePersonaPetnameStore();
    const worn = await names.get(a.handleIndex);
    await names.set(a.handleIndex, a.petname);
    if (worn !== undefined) renameWikiOwner(larHouseRoot(), worn, a.petname);
    return {};
  }),
  "petname.clear": act({ handleIndex: index }, async (a) => {
    await (await makeNodePersonaPetnameStore()).clear(a.handleIndex);
    return {};
  }),

  "declaration.entries": act({}, async () => ({ entries: (await (await makeNodePersonaDeclarationStore()).entries()).map(([i, d]) => [i, { ...d }]) })),
  "declaration.set": act({ handleIndex: index, declaration }, async (a) => {
    await (await makeNodePersonaDeclarationStore()).set(a.handleIndex, a.declaration);
    return {};
  }),
  "declaration.clear": act({ handleIndex: index }, async (a) => {
    await (await makeNodePersonaDeclarationStore()).clear(a.handleIndex);
    return {};
  }),

  // THE FLEET MIRROR. A face's two own names rest on their sealed records on this vessel and ride that face's own selves
  // record to its other vessels (persona-selves-sealed): a document of its own beside the clear plane, sealed under the
  // face's key group. The record lives in this thread's own Repo, so the write needs no vessel key and no worker; it
  // rides THIS door because a pet-name on a store verb would rest in the daemon's document as an outcome and a receipt
  // digest, and because a locked vessel shuts every fleet lane. A carry reads the name off its sealed record itself: a frame
  // names a face and which name, and no name. Each record acts for a face this vessel holds a root for and on that face's
  // own record alone; a carry needs the record to hold the name and a clear needs it gone, so neither act moves a record
  // past what the sealed record says. A carry lands only in a record whose rest seals: a name on a clear rest would leave
  // its sealed record for a document any holder of the disk reads, and a shut record opens for no one until its face lifts.
  "selves.read": act({}, async (_a, ctx) => {
    const plane = planeOf(ctx);
    return { selves: (await plane.read()).map((s) => ({ ...s })), rest: plane.rest };
  }),
  "selves.carry": act({ handleIndex: index, name: selfName, fill: optional(flag) }, async (a, ctx) => {
    const plane = planeOf(ctx);
    await heldFace(a.handleIndex);
    const rest = await plane.restOf(a.handleIndex);
    if (rest === "shut") throw refuse(`${faceWho(a.handleIndex)}'s selves record stays sealed until its face lifts on this vessel, so its names stay on their sealed records; they ride once it lifts`);
    if (rest === "clear") throw refuse(`${faceWho(a.handleIndex)}'s selves record rests in the clear on this vessel's disk, so its names stay on their sealed records; they ride once that rest seals`);
    const held = await sealedSelfName(a.handleIndex, a.name);
    if (held === undefined) throw refuse(`the sealed record holds no ${a.name} for ${faceWho(a.handleIndex)}, so nothing carries; a name cleared here clears on the plane by \`selves.clear\``);
    const { written, plane: stands } = await plane.write(a.handleIndex, a.name, held, a.fill === true ? { fill: true } : {});
    if (!stands) throw refuse(`this vessel carries no selves record for ${faceWho(a.handleIndex)}, so its names rest here alone`);
    return { carried: written };
  }),
  "selves.clear": act({ handleIndex: index, name: selfName }, async (a, ctx) => {
    const plane = planeOf(ctx);
    await heldFace(a.handleIndex);
    if ((await sealedSelfName(a.handleIndex, a.name)) !== undefined) throw refuse(`the sealed record still holds a ${a.name} for ${faceWho(a.handleIndex)}; clear it there first`);
    const { written, plane: stands } = await plane.write(a.handleIndex, a.name, "");
    if (!stands) throw refuse(`this vessel carries no selves record for ${faceWho(a.handleIndex)}, so nothing clears beyond it`);
    return { cleared: written };
  }),

  // THE WALK RECORDS. A record holds bearer invites, the hearth's grant and one key per carried document, so it
  // rests sealed (`node-walk-store`) and its three acts ride this door: a carried invite as a verb's argument, or
  // an invite as a verb's outcome, would rest in the daemon's document in the clear.
  "island.state": act({}, async (_a, ctx) => {
    if (!ctx.island) throw refuse("no daemon island stands here");
    return { ...ctx.island.state() };
  }),
  "island.restart": act({ reason: text }, async (a, ctx) => {
    if (!ctx.island) throw refuse("no daemon island stands here");
    return { ...await ctx.island.restart(a.reason) };
  }),
  "walk.state": act({}, async () => ({ walks: (await runWalkState()).map((w) => ({ ...w })) })),
  "walk.take": act({ carried: text, face: optional(index) }, async (a, ctx) => {
    const dialGate = ctx.walk?.dialGate()?.toLowerCase() ?? null;
    const taken = await walkOrRefuse(runWalkTake({ carried: a.carried, dialGate, ...(a.face !== undefined ? { face: a.face } : {}) }));
    // A fresh invite for the hearth this vessel's walk dial stands to re-presents at once.
    const represent = taken.gatePubKey === dialGate ? (ctx.walk?.represent ?? null) : null;
    if (represent) await represent();
    return { ...taken, dialing: represent ? "now" : "next-stand" };
  }),
  "walk.invite": act({}, async () => ({ ...(await walkOrRefuse(runWalkInvite())) })),

  // THE HEARTH'S HOSTING. Its state, its spend records and its carriage rest sealed (`hosting-store`,
  // `hosting-carry`), so its three doors ride this door: a bearer invite as a verb's outcome would rest in the
  // daemon's document in the clear. A roll lands its act on the store the composition lends, and tells it so.
  "host.state": act({}, async () => ({ nexuses: (await runHostState({ sealHome: larSealHome() })).map((n) => ({ ...n })) })),
  "host.roll": act({ nexusAid: optional(text), cap: optional(count), face: optional(index) }, async (a, ctx) => {
    const store = ctx.hosting;
    if (!store) throw refuse("no store stands here to land a hosting act on");
    const rolled = await hostOrRefuse(store.withRepo((repo) => runHostRoll({
      sealHome: larSealHome(), repo, ...(a.nexusAid !== undefined ? { nexusAid: a.nexusAid } : {}), ...(a.cap !== undefined ? { cap: a.cap } : {}),
      ...(a.face !== undefined ? { face: a.face } : {}),
    })));
    await store.rolled(rolled.nexusAid);
    return { ...rolled };
  }),
  "host.invite": act({ nexusAid: optional(text), relay: optional(text) }, async (a) => ({
    ...(await hostOrRefuse(runHostInvite({
      sealHome: larSealHome(), ...(a.nexusAid !== undefined ? { nexusAid: a.nexusAid } : {}), ...(a.relay !== undefined ? { relay: a.relay } : {}),
    }))),
  })),

  // THE FACE'S KEY AT ONE NEXUS. The key rests sealed and cold, and the re-issue lands its signed hand-over on the
  // Nexus's carriage board through the store the composition lends; the answer names public keys alone.
  "persona.reissue": act({ nexusAid: optional(text), face: optional(index) }, async (a, ctx) => {
    const store = ctx.hosting;
    if (!store) throw refuse("no store stands here to land a hand-over on");
    return { ...(await reissueOrRefuse(store.withRepo((repo) => runNexusKeyReissue({
      sealHome: larSealHome(), repo, ...(a.nexusAid !== undefined ? { nexusAid: a.nexusAid } : {}), ...(a.face !== undefined ? { face: a.face } : {}),
    })))) };
  }),

  // THE FACE'S FIRST RECOVERY CONTACTS. The face's own root signs the typed first enrolment beside the recovery
  // key's signature, which the caller's own process makes off the card; its record rests sealed and
  // the event lands on the face's KEL board through the store the composition lends. The answer names the set's digest and
  // counts alone.
  "persona.recovery-contact.enrol": act({ handleIndex: index, offers: text, threshold: count, recoveryKey: text, recoverySig: text, ward: optional(ward) }, async (a, ctx) => {
    const store = ctx.hosting;
    if (!store) throw refuse("no store stands here to land a recovery contact enrolment on");
    return { ...(await enrolOrRefuse(store.withRepo((repo) => runRecoveryContactEnrolment({
      repo, handleIndex: a.handleIndex, offers: a.offers.split(/\s+/).filter((o) => o.length > 0), threshold: a.threshold, recovery: { signer: a.recoveryKey, sig: a.recoverySig }, ...(a.ward ? { ward: a.ward } : {}),
    })))) };
  }),

  "persona.recovery-contact.show": act({ handleIndex: index }, async (a, ctx) => {
    const store = ctx.hosting;
    if (!store) throw refuse("no store stands here to read the face's key history from");
    return { ...(await enrolOrRefuse(store.withRepo((repo) => recoveryContactStanding(repo, a.handleIndex)))) };
  }),

  // THE PROVISIONAL STANDING of a restored face (custody#/the-restore): the mark and who could confirm; a party's own
  // view confirms it; and a chair this vessel holds signs its own view of a face's head for another vessel.
  "persona.provisional": act({ handleIndex: index }, async (a) => {
    const mark = await readProvisionalMark(a.handleIndex);
    return { handleIndex: a.handleIndex, provisional: mark !== null, ...(mark ? { head: { ...mark.head }, from: mark.from, couldConfirm: await couldConfirm(a.handleIndex) } : {}) };
  }),
  "persona.confirm": act({ handleIndex: index, view: text }, async (a) => {
    try { return { ...(await confirmProvisional({ handleIndex: a.handleIndex, view: a.view })) }; }
    catch (err) { if (err instanceof ConfirmRefused) throw refuse(`${err.reason}: ${err.message}`); throw err; }
  }),
  // The head a recovery contact's own view names, off this vessel's own board; the recovery contact signs it in its own process.
  "persona.head": act({ prefix: text }, async (a, ctx) => {
    const store = ctx.hosting;
    if (!store) throw refuse("no store stands here to read the face's key history from");
    return { prefix: a.prefix, ...(await store.withRepo((repo) => boardHeadOf(repo, a.prefix))) };
  }),
  "persona.view": act({ prefix: text, seat: seatKey }, async (a, ctx) => {
    const store = ctx.hosting;
    if (!store) throw refuse("no store stands here to read the face's key history from");
    const view = await store.withRepo((repo) => chairLogView({ repo, prefix: a.prefix, seatKey: a.seat }));
    return { view: { ...view } };
  }),

  "handle-book.load": act({ face: index }, async (a) => ({ snapshot: (await loadNodeHandleBook(a.face)).snapshot() })),
  "handle-book.save": act({ face: index, snapshot }, async (a) => {
    // The snapshot crosses the recogniser's own verification before it seals: a record whose causal closure does
    // not verify drops there, exactly as it would on a load.
    await saveNodeHandleBook(a.face, await HandleBook.restore(a.snapshot));
    return {};
  }),

  // A NAMED REFUSAL ANSWERS, IT DOES NOT THROW: the command prints the refusal's own name (custody#/the-restore),
  // and the door's log carries the act's name and how it ended, never the name of a face or a word of a bundle.
  "bundle.restore": act({ body: sealedBody, key: bundleKey, circleKey: optional(bundleKey), recovery: optional(digest), mark: optional(digest), as: optional(index), ward: optional(ward), faceRouteRef: optional(text) }, async (a, ctx) => {
    try {
      if (!ctx.hosting) throw refuse("no store stands to land a face on: stand the vessel, or run the restore with no vessel standing");
      const hosting = ctx.hosting;
      const restored = await withFaceRoute(a.faceRouteRef, "bundle.restore", faceRouteBindDigest("bundle.restore", { body: a.body, as: a.as }), () => restoreFaceBundle({ sealedBody: a.body, bundleKey: a.key, withRepo: hosting.withRepo, ...(a.as !== undefined ? { as: a.as } : {}), ...(a.ward ? { ward: a.ward } : {}), ...(a.circleKey && a.recovery ? { card: { circle: a.circleKey, ...(a.mark === undefined ? {} : { mark: a.mark }), recovery: a.recovery } } : {}) }));
      return { ...restored };
    } catch (err) {
      if (err instanceof RestoreRefused) return { refused: err.reason, message: err.message };
      if (err instanceof FaceRouteRefused) return { refused: "face-route-refused", message: err.message };
      throw err;
    } finally { a.key.fill(0); a.circleKey?.fill(0); }
  }),
} satisfies Record<string, ActEntry>);

export type SealedActName = keyof typeof SEALED_ACTS;

/** Every act the table names, in table order. */
export const SEALED_ACT_NAMES: readonly SealedActName[] = Object.freeze(Object.keys(SEALED_ACTS) as SealedActName[]);

/** The acts that write a name on the plane the seated hat proved, so the seat follows the worn face first. Every other act reads or writes
 *  sealed records and the place, and `selves.read` names the face each of its lines belongs to: none of them closes a wiki. */
export const SEATED_ACTS: ReadonlySet<string> = new Set<SealedActName>(["selves.carry", "selves.clear"]);

export function isSealedActName(name: unknown): name is SealedActName {
  return typeof name === "string" && Object.prototype.hasOwnProperty.call(SEALED_ACTS, name);
}

/** Read `raw` against a record's shape: every named argument typed, none beside them. */
function readArgs(name: string, shape: Shape, raw: unknown): Record<string, unknown> {
  if (raw !== undefined && (raw === null || typeof raw !== "object" || Array.isArray(raw))) {
    throw new SealedActRefused("bad-args", `${name}: the arguments read as no record`);
  }
  const given = (raw ?? {}) as Raw;
  for (const key of Object.keys(given)) {
    if (!Object.prototype.hasOwnProperty.call(shape, key)) throw new SealedActRefused("bad-args", `${name}: the act takes no argument "${key}"`);
  }
  const out: Record<string, unknown> = {};
  for (const [key, kind] of Object.entries(shape)) {
    if (given[key] === undefined) {
      if (kind.optional) continue;
      throw new SealedActRefused("bad-args", `${name}: the act needs "${key}" (${kind.label})`);
    }
    const value = kind.read(given[key]);
    if (value === undefined) throw new SealedActRefused("bad-args", `${name}: "${key}" reads as no ${kind.label}`);
    out[key] = value;
  }
  return out;
}

/**
 * Run one act of the table. An unknown name refuses `unknown-act`; arguments that miss the record's shape refuse
 * `bad-args`; both refuse before any record opens. A custody refusal (`CustodyLocked`, `CustodyRecordUnavailable`) passes
 * through under its own name.
 */
export async function runSealedAct(name: unknown, rawArgs: unknown, ctx: SealedActContext): Promise<Answer> {
  if (!isSealedActName(name)) {
    throw new SealedActRefused("unknown-act", `the custody door names no act "${typeof name === "string" ? name.slice(0, 64) : typeof name}"`);
  }
  const entry: ActEntry = SEALED_ACTS[name];
  const args = readArgs(name, entry.shape, rawArgs);
  // A RESTORED FACE that still stands provisional refuses every authority-changing act by one name, from any record.
  // An act that resolves no face among several refuses by that name too: the command names one (`face=N`).
  try { return await entry.run(args as never, ctx); }
  catch (err) {
    if (err instanceof FaceProvisional) throw new SealedActRefused("face-provisional", err.message);
    if (err instanceof FaceNotNamed) throw refuse(err.message);
    throw err;
  }
}
