/**
 * vault-carriers — THE ONE CARRIER TABLE. Every carrier a vessel keeps at rest names its home, its custody
 * class, its secret kind and its writer in exactly one entry here.
 *
 * ── SIX CUSTODY CLASSES ─────────────────────────────────────────────────────────────────────────
 *   `floor`       — outside the S key: the floor key, its own log, the slot tree that wraps the S key, and
 *                   the serving tree that wraps the serving key (SK). The floor signs and unlocks before any S key
 *                   opens, so nothing here may need one.
 *   `floor-plain` — plain bytes the floor reads (the gate, the arrival page, the raise door), bytes public by
 *                   construction, or bytes sealed under a key the S key never wraps (the sealed store's rests).
 *                   Sealing them would lock the floor out of its own door, or wrap what a blind carrier holds.
 *   `serving`     — sealed under SK, which the S key's entry in the serving tree wraps (ember#/the-serving-key). It
 *                   holds the serving entries and nothing beside them; no S key rotation re-seals one. No serving entry
 *                   stands yet: the entries move under SK with the ember's serving tier.
 *   `hot`         — sealed under the S key, opened once at unlock and held for the process life.
 *   `cold`        — sealed under the S key, opened for one act and then dropped.
 *   `outbox`      — sealed under the outbox key, which the S key wraps in its own hot entry (`outbox-key`); an unlock hands
 *                   that key to the daemon island, which seals and opens the parcels for the life of the unlock. The
 *                   bytes frame as the outbox seal and never as the S key's, so no S key rotation re-seals one: it re-seals
 *                   the outbox key's entry alone (custody#/the-table, the outbox).
 *   `face-hot`    — a D entry sealed under ONE face's custody key (FCK) and resting in that face's own directory
 *                   (`faces/<custodyId>/`). Opened once when its face unlocks, held while the face stays unlocked.
 *   `face-cold`   — as `face-hot`, opened for one act and then dropped.
 *   `ward-cold`   — a D entry sealed under ONE face's WARD key, never its FCK: the face root seed. The ward key stays sealed while
 *                   the face stands unlocked and opens fresh from a human route for one hand act (`withWardKey`), then zeroes. No
 *                   unlocked custody reads or writes such an entry; its bytes frame as the ward's own seal (`lares-ward-seal`).
 * A private file the floor never reads rides `hot`: sealing costs it nothing and closes the social graph
 * at rest (petnames, the handle book, the anchors).
 *
 * ── ENTRIES SPAN HOMES, NOT ONE DIRECTORY ──────────────────────────────────────────────────────────
 * An entry names its home (`identity` · `storage` · `seal`), the subtree it lives under, and a matcher over the
 * path relative to that home. The storage directory's `hosting/`, `walk/` and `gate-memory/` subtrees and the seal home's
 * charters, consents and admits stand here beside the identity home's keys, so the census sees what a
 * stolen disk would. The census walks only the subtrees some entry names: the Automerge store's own chunks
 * never enter it.
 *
 * ── ONE TABLE, EVERY READER DERIVES ─────────────────────────────────────────────────────────────
 * The custody status (`custody-session`), the S key rotation, the backup bundle's cut and the custody shape reader
 * (`custody-shape`) all read these entries. A second list of filenames anywhere else would drift from this one,
 * and the drift costs in both directions: a carrier a sweep omits stays unsealed while the sweep reports
 * success; a carrier a sweep invents gets written over by an act nobody owns.
 *
 * ── AN ENTRY OUTSIDE THE VESSEL KEY NAMES ITS LAW ──────────────────────────────────────────────────
 * Every `floor` and `floor-plain` entry states, in its `bare` column, why its bytes rest outside the S key. A serving,
 * hot, cold or outbox entry states none: such a file that reads bare reads as a fault.
 *
 * ── THE CENSUS NAMES WHAT STANDS OUTSIDE THE TABLE ──────────────────────────────────────────────
 * `outsideTheTable` walks the three homes whole and names each file there that reads private and matches no entry:
 * an owner-only file, a file under the S key's seal, a sidecar a writer left. `vault status` prints the list and the
 * custody census witness refuses a vessel that holds one. Its reach ends at the three homes, and its mode sign
 * reads what a writer chose: under a umask that strips group and other from every file it names files no writer
 * marked, so it errs toward naming more and never less.
 *
 * ── A FILE SPELLED LIKE AN ENTRY ANSWERS TO THAT ENTRY'S LAW ─────────────────────────────────────────
 * An entry never excuses the file it matched. A hot or cold file that reads anything but sealed reads as a fault; a
 * floor or floor-plain file under the S key's seal reads as a fault, since no rotation re-seals it; and an entry whose
 * law reads off the bytes (`holds`) faults a file that fails it. An entry with no such check (a note, a chunk, a
 * card, a charter, a consent, an admit pin) takes any bytes under its exact spelling: the census reads the
 * vessel's own writers, and catches no secret a hand plants under one of those spellings.
 *
 * ── THE DISK IS THE SOURCE ──────────────────────────────────────────────────────────────────────
 * A carrier is a FILE THAT EXISTS. No writer keeps a roster of its own carriers, and a roster read back
 * torn names nothing, so the census reads the directory. A stray file spelled like an entry becomes that entry;
 * that errs toward governing too much, which refuses a write, never toward governing too little, which
 * destroys a share.
 *
 * Where a writer exports its own path function, the entry spells its filename through it, so a writer that
 * moves takes the entry with it.
 *
 * ── THE S key ROTATION READS THESE ENTRIES ────────────────────────────────────────────────────────────
 * Every `hot` and `cold` carrier standing is a S-sealed carrier (`sSealedCarriers`), named by its home and
 * its file, and `rotateNodeKey` hands exactly that list to the sealed writer's rotation. No caller picks the
 * carriers a rotation re-seals; the writer then checks the list against every file the homes hold, so a
 * S-sealed file no entry names refuses the rotation rather than staying behind under a retired S key.
 */

import { closeSync, openSync, readdirSync, readSync, statSync, type Dirent } from "node:fs";
import { basename, join } from "node:path";
import {
  REST_KINDS,
  readCarriedRecord,
  readIndexEntry,
  readLockboxRecord,
  readsAsOutboxSeal,
  restNameHolds,
} from "@lararium/mesh/sealed-store-rest";
import { ROTATING_SUFFIX, SEALING_SUFFIX, rotateTreeKey, type CustodyIo, type SealedCarrier } from "@lararium/mesh/sealed-writer";
import { S_SEAL_MIN_LENGTH, readSCarrier } from "@lararium/mesh/s-envelope";
import { type KeyClass } from "@lararium/mesh/key-class";
import { type SlotSpec, type SlotTree } from "@lararium/mesh/keyslot-door";
import { type TreeKey } from "@lararium/mesh/tree-key-door";
import { nativeKdf } from "@lararium/mesh/node";
import { custodyRootPath } from "./custody-root.js";
import { VEIL_ARCHIVE_ASIDE_FILE, VEIL_ARCHIVE_FILE, VEIL_ARCHIVE_PREV_FILE } from "./identity-anchors.js";
import { FACE_ATOM_GROUP_FILE, FACE_ATOM_ASK_FILE } from "./face-atom-store.js";
import { VEIL_LIFT_GROUP_FILE } from "./node-veil-lift.js";
import { FACES_DIR, FACE_INDEX_FILE, WARD_TREE_FILE } from "./face-index.js";
import { FACE_ANCHOR_GROUP_FILE } from "./face-anchor-store.js";
import { PROMOTED_FILE, KAPAE_FILE } from "./promoted-store.js";
import { OUTBOX_KEY_FILE } from "./outbox-key.js";
import { larDataDir, larIdentityDir, larSealHome } from "./vessel-paths.js";
import { RELAY_GATE_SEED_FILE } from "./relay-gate-seed.js";
import { SWITCH_ACTS_FILE } from "./switch-act-log.js";
import { MAILBOX_FILE } from "./vessel-mailbox.js";
import { HAND_STORE_RECORDS_FILE } from "./hand-store-wiki.js";
import { SECRET_HOME_FILE } from "./secret-home-store.js";

/** The custody classes, closed. */
export const CUSTODY_CLASSES = ["floor", "floor-plain", "serving", "hot", "cold", "outbox", "face-hot", "face-cold", "ward-cold"] as const;
export type CustodyClass = (typeof CUSTODY_CLASSES)[number];

/** The homes an entry may name. */
export type CustodyHome = "identity" | "storage" | "seal";

/** The three home directories one vessel's carriers rest in. */
export interface CustodyHomes {
  readonly identity: string;
  readonly storage:  string;
  readonly seal:     string;
}

/** The slot tree's path: the one file outside the S key that wraps it. */
export function sSlotsPath(identityDir: string = larIdentityDir()): string {
  return join(identityDir, "s-slots.bin");
}

/** The serving tree's path: the one file outside every key that wraps SK (ember#/the-serving-key). */
export function skSlotsPath(identityDir: string = larIdentityDir()): string {
  return join(identityDir, "sk-slots.bin");
}

/**
 * The suffix of the serving tree an S key rotation re-wraps: it lands beside `sk-slots.bin` before the rotation commits,
 * and the next opening of SK settles it (`openServingTree`). Its own suffix: the S key rotation's settle sweeps every
 * `.s-rotating` file, and this one must outlive that sweep.
 */
export const SK_REWRAP_SUFFIX = ".sk-rewrap";

/** The homes the running vessel's own resolvers name. */
export function vesselCustodyHomes(): CustodyHomes {
  return { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
}

/** Whose a carrier is: a handle index, a group digest, or the vessel. */
export type CarrierFace = number | "vessel" | `group:${string}` | `custodyId:${string}`;

/** How a face entry names the face it belongs to, read off the entry's own file name: by group digest, founding-ask digest or ordinal. */
export type FaceSelector = { readonly group: string } | { readonly ask: string } | { readonly ordinal: number } | null;

/** The part of a face entry the holder resolves a logical `(home, file)` by: the file's own spelling inside the face's directory. */
export interface FaceRecordAddress {
  /** Matched against the file name inside `faces/<custodyId>/` (what callers pass as `file`). */
  readonly inner:  RegExp;
  /** Which face the matched file names; `null` marks an entry only the holder addresses, by the directory it already stands in. */
  readonly select: (m: RegExpExecArray) => FaceSelector;
}

/**
 * How a face's backup bundle treats an entry (custody#/the-table): `whole`, the entry rides as it rests; `lines`, the
 * one face's own lines ride and nothing of another face; `stays`, the entry never leaves its vessel.
 */
export const BUNDLE_TREATMENTS = ["whole", "lines", "stays"] as const;
export type BundleTreatment = (typeof BUNDLE_TREATMENTS)[number];

/** The K15 custody classes an entry sorts into: D dissolves into per-face entries sealed under that face's FCK, F is public by design, S is a named node-only secret. */
export const CUSTODY_PARTS = ["D", "F", "S"] as const;
export type CustodyPart = (typeof CUSTODY_PARTS)[number];

/**
 * Where an entry goes under K15 (`docs/pono/k15-custody-step-zero`). `classes` holds the entry's one class or the parts of
 * its named split, in the spec's order. `lead` marks a target whose payload, selector or owner the spec has not
 * proved, so no bytes move for it. `joint` names the spec's open joint the entry waits on, else null. The column
 * moves no bytes and no reader consults it.
 */
export interface CustodyTarget {
  readonly classes: readonly CustodyPart[];
  readonly lead:    boolean;
  readonly joint:   string | null;
}

const LEAD = true;
const tgt = (classes: readonly CustodyPart[], lead = false, joint: string | null = null): CustodyTarget =>
  Object.freeze({ classes: Object.freeze([...classes]), lead, joint });

/** One entry of the table. */
export interface CarrierSpec {
  /** The entry's own name; unique across the table. */
  readonly record:      string;
  readonly home:     CustodyHome;
  /** The subtree under the home this entry lives in; `""` names the home's top level, read flat. */
  readonly under:    string;
  /** Matched against the path relative to the home, with `/` separators. */
  readonly match:    RegExp;
  readonly custody:  CustodyClass;
  /** The secret kind, when the entry carries a key; null when it carries none. */
  readonly keyClass: KeyClass | null;
  /** The act or module that writes this carrier. */
  readonly writer:   string;
  /** The census entry's name for one match. */
  readonly name:     (m: RegExpExecArray) => string;
  /**
   * Why this entry rests outside every key, by law: one sentence on every `floor` and `floor-plain` entry, and null on
   * every `serving`, `hot` and `cold` entry. A reader prints it beside an entry that reads bare.
   */
  readonly bare:     string | null;
  /**
   * Whether a file this entry matched holds the entry's law, where the entry can read it off the bytes (a name that
   * commits to them, a value that reads as its kind); null where it cannot. A file that fails it took an entry's
   * spelling and none of its law, and reads as a fault.
   */
  readonly holds:    ((file: string, bytes: Uint8Array) => boolean) | null;
  /**
   * Whose this match is. A file that names one face answers its handle index or group digest;
   * every other entry answers `"vessel"`. A bundle of one face's custody derives from this column.
   */
  readonly face:     (m: RegExpExecArray) => CarrierFace;
  /** Present on a `face-hot`, `face-cold` or `ward-cold` entry: how a logical file name resolves to its face's directory. */
  readonly faceRecord?: FaceRecordAddress;
  /**
   * How a face's backup bundle treats this entry. An entry that names none `stays`. The bundle's cut and the restore's
   * check both derive from this column (`bundleCarriers`), so no hand picks the entries a bundle carries.
   */
  readonly bundle:   BundleTreatment;
  /** The K15 target class of this entry. Required: a new entry cannot land without one. */
  readonly target:   CustodyTarget;
}

/** One carrier standing on disk, named by the entry it matched. */
export interface CarrierEntry {
  readonly record:       string;
  readonly name:      string;
  readonly home:      CustodyHome;
  /** The path relative to its home, `/`-separated. */
  readonly file:      string;
  readonly path:      string;
  readonly custody:   CustodyClass;
  readonly keyClass:  KeyClass | null;
  /** The entry's law for resting outside the vessel key; null on a hot or cold entry. */
  readonly bare:      string | null;
  /** The entry's own check that a file holds the bytes its name commits to; null where the entry names none. */
  readonly holds:     ((file: string, bytes: Uint8Array) => boolean) | null;
  readonly face:      CarrierFace;
}

/** The device-share filename law, read back: the family's spelling in `recovery-share-store` (`deviceShareFile`). */
export const DEVICE_SHARE_FILE = /^recovery-device-share-h(\d+)\.bin$/;

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A filename the writer's own path function spells. */
const exact = (path: string): RegExp => new RegExp(`^${escape(basename(path))}$`);
/** A face's own entry: `.<stem>-h<N>.json`, the handle index in the first capture. */
const faceIndexed = (stem: string): RegExp => new RegExp(`^\\.${escape(stem)}-h(0|[1-9]\\d*)\\.json$`);
/** A plain filename. */
const file = (name: string): RegExp => new RegExp(`^${escape(name)}$`);

/**
 * An entry as its line of the table spells it. The custody class decides the `bare` column at the type: an entry
 * outside the vessel key states its law, and an entry under it states none.
 */
type CarrierLineSpec = Omit<CarrierSpec, "name" | "face" | "bundle" | "bare" | "custody" | "holds" | "faceRecord"> & Partial<Pick<CarrierSpec, "name" | "face" | "bundle" | "holds" | "faceRecord">>
  & ({ readonly custody: "floor" | "floor-plain"; readonly bare: string } | { readonly custody: "serving" | "hot" | "cold" | "outbox" | "face-hot" | "face-cold" | "ward-cold" });

/** An entry of the identity home's top level: the same line with its home and subtree left to the helper. */
type IdentityLineSpec = CarrierLineSpec extends infer R ? (R extends unknown ? Omit<R, "home" | "under"> : never) : never;

function carrierLine(spec: CarrierLineSpec): CarrierSpec {
  return Object.freeze({ name: () => spec.record, face: () => "vessel" as const, bundle: "stays" as const, bare: null, holds: null, ...spec });
}

/** The rest kinds a carrier may hold: every kind but the vessel's own notes and its outbox (`sealed-store-rest`). */
const REST_CARRIED = REST_KINDS.filter((kind) => kind !== "own" && kind !== "outbox");
/** A rest name as its own rule spells it (`isRestName`): lower-case letters, digits, dots and dashes, no leading dot. */
const REST_NAME = "[0-9a-z][0-9a-z.-]{0,254}";
/**
 * A rest file holds its entry's law: the digest at the end of its name commits to its bytes, and the bytes read whole
 * as the kind its shelf names (a lockbox, a record of that kind, an index entry, an outbox seal). Bytes of any other
 * shape under a rest's spelling, a clear key or a clear parcel named by its own digest among them, fail it.
 */
const restFileHolds = (file: string, bytes: Uint8Array): boolean => {
  const [, kind, name] = file.split("/");
  if (kind === undefined || name === undefined || !restNameHolds(name, bytes)) return false;
  if (kind === "lockbox") return readLockboxRecord(bytes) !== null;
  if (kind === "index") return readIndexEntry(bytes) !== null;
  if (kind === "outbox") return readsAsOutboxSeal(bytes);
  return readCarriedRecord(bytes)?.kind === kind;
};

/** The restore's commit entry: what one restore still owes this vessel (`face-bundle-restore`). */
/** A restore's commit entry rests in its TARGET face, named by the handle index it lands at. */
export const RESTORE_PENDING_FILE = /^\.restore-pending-h(0|[1-9]\d*)\.json$/;
export const restorePendingFile = (target: number): string => `.restore-pending-h${target}.json`;

/** The face a per-face filename names: its first capture, a handle-index. */
const faceOf = (m: RegExpExecArray): CarrierFace => Number(m[1]);

/**
 * A D entry: sealed under its face's custody key and resting in `faces/<custodyId>/<file>`. `inner` spells the file as callers name it;
 * the entry's census match spells the whole path under the identity home. `select` names the face the file belongs to.
 */
function faceRecordOf(spec: {
  readonly record: string; readonly inner: RegExp; readonly select: FaceRecordAddress["select"]; readonly custody: "face-hot" | "face-cold" | "ward-cold";
  readonly keyClass: KeyClass | null; readonly writer: string; readonly target: CustodyTarget; readonly bundle?: BundleTreatment;
  readonly name: (m: RegExpExecArray) => string; readonly face?: (m: RegExpExecArray) => CarrierFace;
}): CarrierSpec {
  const body = spec.inner.source.replace(/^\^/, "").replace(/\$$/, "");
  const match = new RegExp(`^${FACES_DIR}/([0-9a-f]{32})/(${body})$`);
  /** The census match, re-read as the inner file's own match: the captures after the directory and the file. */
  const innerOf = (m: RegExpExecArray): RegExpExecArray => {
    const view = [m[2]!, ...m.slice(3)] as unknown as RegExpExecArray;
    view.index = 0; view.input = m[2]!;
    return view;
  };
  return carrierLine({
    record: spec.record, home: "identity", under: FACES_DIR, match, custody: spec.custody, keyClass: spec.keyClass, writer: spec.writer, target: spec.target,
    name: (m) => spec.name(innerOf(m)), face: (m) => (spec.face ? spec.face(innerOf(m)) : (`custodyId:${m[1]}` as const)),
    faceRecord: { inner: new RegExp(`^(?:${body})$`), select: spec.select },
    ...(spec.bundle ? { bundle: spec.bundle } : {}),
  });
}

function buildTable(): readonly CarrierSpec[] {
  const id = (r: IdentityLineSpec): CarrierSpec => carrierLine({ home: "identity", under: "", ...r });
  return Object.freeze([
    // ── floor: outside the S key ──────────────────────────────────────────────────────────────────
    id({ record: "vessel-key", target: tgt(["S"], LEAD, "place-signer"), match: file(".vessel-key.json"), custody: "floor", keyClass: "device-minted",
         writer: "node-vessel-identity (founding)",
         bare: "the floor signs with it before any person unlocks, so no vessel key may stand between a boot and it" }),
    id({ record: "relay-gate-seed", target: tgt(["S"]), match: file(RELAY_GATE_SEED_FILE), custody: "floor", keyClass: "device-minted",
         writer: "relay-gate-seed (relay standing and explicit rotation)", holds: (_file, bytes) => /^[0-9a-f]{64}\n?$/.test(Buffer.from(bytes).toString("utf8")),
         bare: "the relay service stands before a person unlocks; its random gate seed grants only the relay handshake" }),
    id({ record: "vessel-kel", target: tgt(["F"]), match: file(".vessel-kel.json"), custody: "floor", keyClass: null,
         writer: "node-vessel-identity (founding and rotation)",
         bare: "the place KEL names the online signer and its next cold commitment; every standing-key load verifies its head" }),
    id({ record: "vessel-rotating", target: tgt(["S"], LEAD, "place-signer"), match: file(".vessel-rotating.json"), custody: "floor", keyClass: "device-minted",
         writer: "node-vessel-identity (rotation)",
         bare: "a read-back replacement card permits this staged signer to finish the KEL and key commit after a restart" }),
    id({ record: "s-slots", target: tgt(["D", "S"], LEAD, "place-signer"), match: exact(sSlotsPath()), custody: "floor", keyClass: null,
         writer: "vault bind",
         bare: "the slot tree wraps the vessel key under each human route, so the key it wraps cannot seal it" }),
    id({ record: "sk-slots", target: tgt(["S"], LEAD), match: exact(skSlotsPath()), custody: "floor", keyClass: null,
         writer: "custody-session (founding)",
         bare: "the serving tree wraps the serving key under the vessel key's entry, so the key it wraps cannot seal it, and a raise reads it before any key opens" }),

    carrierLine({ record: "fk-slots", target: tgt(["D"]), home: "identity", under: FACES_DIR, match: new RegExp(`^${FACES_DIR}/[0-9a-f]{32}/fk-slots\\.bin$`),
          custody: "floor", keyClass: null, writer: "face-custody (founding)",
          bare: "a face's slot tree wraps the face custody key under each human route of that face, so the key it wraps cannot seal it" }),
    carrierLine({ record: "ward-slots", target: tgt(["D"]), home: "identity", under: FACES_DIR, match: new RegExp(`^${FACES_DIR}/[0-9a-f]{32}/${escape(WARD_TREE_FILE)}$`),
          custody: "floor", keyClass: null, writer: "custody-holder (founding)",
          bare: "a face's ward tree wraps the ward key under each human route of that face; the ward key opens only fresh from a route, so neither the face key nor the vessel key may wrap it" }),

    // ── floor-plain: the floor reads it, or it reads public ────────────────────────────────────
    id({ record: "face-index", target: tgt(["F"]), match: file(FACE_INDEX_FILE), custody: "floor-plain", keyClass: null,
         writer: "face-index",
         bare: "the node names the faces it can unlock before any face opens; the index holds the count of faces, each group's digest, each founding ask's digest and each random directory name, and no other byte" }),
    carrierLine({ record: "charter", target: tgt(["F"]), home: "seal", under: "", match: file("founding-roster.mem"), custody: "floor-plain",
          keyClass: null, writer: "nexus seal",
          bare: "the floor's gate reads the charter before any key opens, and a charter stands public and signed" }),
    carrierLine({ record: "carried-charter", target: tgt(["F"]), home: "seal", under: "carried", match: /^carried\/[A-Za-z0-9][A-Za-z0-9._-]*\/founding-roster\.mem$/,
          custody: "floor-plain", keyClass: null, writer: "carried-set",
          bare: "the floor's gate reads each carried charter before any key opens, and a charter stands public and signed" }),
    carrierLine({ record: "carriage-consent", target: tgt(["F"]), home: "seal", under: "nexus", match: /^nexus\/carriage-consent\/[^/]+\.json$/,
          custody: "floor-plain", keyClass: null, writer: "carried-set",
          bare: "the floor reads a kept consent to carry a Nexus before any key opens; it names a charter and holds no key" }),
    carrierLine({ record: "nexus-key-line", target: tgt(["F"]), home: "seal", under: "nexus", match: /^nexus\/key-line\/[^/]+\.json$/,
          custody: "floor-plain", keyClass: null, writer: "carried-set",
          bare: "a key hand-over names two public keys and both their signatures, and it stands public on the Nexus's carriage board" }),
    carrierLine({ record: "carriage-admit", target: tgt(["F"]), home: "seal", under: "nexus", match: /^nexus\/carriage-admit\/[^/]+\.json$/,
          custody: "floor-plain", keyClass: null, writer: "admit-bundle",
          bare: "the floor's gate reads the admit pin before any key opens; it holds a reach and a gate's public key" }),
    // The sealed store's rest (`sealed-store-fs`): lockboxes, signed records and index entries, one file per name. Each
    // name ends in a digest of its own bytes and each value reads as its shelf's kind, so a file that fails either
    // reads as a fault.
    carrierLine({ record: "sealed-rest", target: tgt(["F"]), home: "storage", under: "sealed", match: new RegExp(`^sealed/(?:${REST_CARRIED.join("|")})/${REST_NAME}$`),
          custody: "floor-plain", keyClass: null, writer: "sealed-store-fs", holds: restFileHolds,
          bare: "a lockbox, a record and an index entry hold ciphertext, opaque ids and addresses, and no secret, name or key in the clear; a blind carrier may hold every one" }),
    // The vessel's own notes for its sealed store: an opaque id under an opaque name, where the latest write replaces.
    carrierLine({ record: "sealed-own", target: tgt(["F"], LEAD), home: "storage", under: "sealed", match: new RegExp(`^sealed/own/${REST_NAME}$`),
          custody: "floor-plain", keyClass: null, writer: "sealed-store-fs",
          bare: "a note holds opaque ids of the sealed store, a one-byte mark or nothing, under an opaque name, and no secret, name or key" }),
    // The Keyhive chunks a provider tracks per bag (`sealed-store-fs`): one ciphertext per content reference.
    carrierLine({ record: "sealed-chunk", target: tgt(["F"]), home: "storage", under: "sealed", match: /^sealed\/keyhive-chunks\/[0-9a-f]{1,128}\/[0-9a-f]{1,128}$/,
          custody: "floor-plain", keyClass: null, writer: "sealed-store-fs",
          bare: "a chunk rests as Keyhive ciphertext under an opaque name, and a blind carrier may hold every one" }),

    // ── hot: sealed under the S key, opened at unlock ─────────────────────────────────────────────
    id({ record: "gate-root", target: tgt(["D"], LEAD), match: exact(custodyRootPath()), custody: "hot", keyClass: "device-minted",
         writer: "custody-root (founding)" }),
    faceRecordOf({ record: "veil-archive", target: tgt(["D"], LEAD, "archive-record-selector"), inner: VEIL_ARCHIVE_FILE, select: (m) => ({ group: m[1]! }), custody: "face-hot", keyClass: "device-minted",
         writer: "identity-anchors", name: (m) => `veil-archive-g${m[1]}`, face: (m) => `group:${m[1]}` }),
    // One generation back: the bytes a face's last veil-archive overwrite replaced, kept so a bad write can be reversed. It stays
    // on this vessel, as the live entry does: no bundle carries a seat's own key state.
    faceRecordOf({ record: "veil-archive-prev", target: tgt(["D"]), inner: VEIL_ARCHIVE_PREV_FILE, select: (m) => ({ group: m[1]! }), custody: "face-hot", keyClass: "device-minted",
         writer: "identity-anchors", name: (m) => `veil-archive-prev-g${m[1]}`, face: (m) => `group:${m[1]}`, bundle: "stays" }),
    // A veil-archive entry an earlier custody's rehive moved aside because it held another identity's Archive. No writer stands
    // for this family now (each face's veil rests in its island's custody): its entries rest orphaned and unread until the operator
    // removes them (founding-runbook#/veil-orphans).
    faceRecordOf({ record: "veil-archive-aside", target: tgt(["D"]), inner: VEIL_ARCHIVE_ASIDE_FILE, select: (m) => ({ group: m[1]! }), custody: "face-hot", keyClass: "device-minted",
         writer: "an earlier custody's rehive (retired)", name: (m) => `veil-archive-aside-g${m[1]}-${m[2]}`, face: (m) => `group:${m[1]}`, bundle: "stays" }),
    // A face's private veil-lift link (`node-veil-lift`): the vessel's key signed {veil, face, atom}, so it names THIS vessel's veil and
    // stays on it; it rests under its face alone and leaves with that face's tree.
    faceRecordOf({ record: "veil-lift", target: tgt(["D"]), inner: VEIL_LIFT_GROUP_FILE, select: (m) => ({ group: m[1]! }), custody: "face-hot", keyClass: null,
         writer: "node-veil-lift", name: (m) => `veil-lift-g${m[1]}`, face: (m) => `group:${m[1]}`, bundle: "stays" }),
    // A group digest owns this local atom entry; bundles leave its seed on this vessel.
    faceRecordOf({ record: "face-atom", target: tgt(["D"]), inner: FACE_ATOM_GROUP_FILE, select: (m) => ({ group: m[1]! }), custody: "face-hot", keyClass: "device-minted",
         writer: "face-atom-store", name: (m) => `face-atom-g${m[1]}`, face: (m) => `group:${m[1]}`, bundle: "stays" }),
    faceRecordOf({ record: "face-anchor", target: tgt(["D"]), inner: FACE_ANCHOR_GROUP_FILE, select: (m) => ({ group: m[1]! }), custody: "face-hot", keyClass: "device-minted",
         writer: "face-anchor-store", name: (m) => `face-anchor-g${m[1]}`, face: (m) => `group:${m[1]}`, bundle: "stays" }),
    // A founding ask holds a seed until its group entry keeps it.
    faceRecordOf({ record: "face-atom-ask", target: tgt(["D"]), inner: FACE_ATOM_ASK_FILE, select: (m) => ({ ask: m[1]! }), custody: "face-hot", keyClass: "device-minted",
         writer: "face-atom-store", name: (m) => `face-atom-ask-${m[1]}`, bundle: "stays" }),
    faceRecordOf({ record: "promoted", target: tgt(["D"]), inner: PROMOTED_FILE, select: (m) => ({ group: m[1]! }), custody: "face-hot", keyClass: "device-minted",
         writer: "promoted-store", name: (m) => `promoted-g${m[1]}`, face: (m) => `group:${m[1]}`, bundle: "stays" }),
    faceRecordOf({ record: "kapae-local", target: tgt(["D"]), inner: KAPAE_FILE, select: (m) => ({ group: m[1]! }), custody: "face-hot", keyClass: "device-minted",
         writer: "promoted-store", name: (m) => `kapae-g${m[1]}`, face: (m) => `group:${m[1]}`, bundle: "stays" }),
    // The face's own custody label: its custodyId and the digest of its PersonaGroup. The holder reads it to check the floor index it unlocked by.
    faceRecordOf({ record: "face-owner", target: tgt(["D"]), inner: /face-owner\.bin/, select: () => null, custody: "face-hot", keyClass: null,
         writer: "custody-holder", name: () => "face-owner" }),
    // The face's ward signing key's public half on this device: the `wardKey` its admission into the face carries. No secret; it lands with the ward.
    faceRecordOf({ record: "face-ward-key", target: tgt(["D"]), inner: /face-ward-key\.bin/, select: () => null, custody: "face-hot", keyClass: null,
         writer: "custody-holder", name: () => "face-ward-key" }),
    // A session switch's acts name two faces together, so they rest on this vessel alone and never in a document.
    id({ record: "switch-acts", target: tgt(["D"]), match: file(SWITCH_ACTS_FILE), custody: "hot", keyClass: null,
         writer: "switch-act-log (the session socket's switch acts)" }),
    // The durable mailbox (lane law §7): verbs parked for an island that is not live, until its identity breathes. It rests on
    // this vessel alone; a delivered verb leaves the entry.
    id({ record: "mailbox", target: tgt(["D"]), match: file(MAILBOX_FILE), custody: "hot", keyClass: null,
         writer: "vessel-mailbox (verbs parked for a cold island)" }),
    // The hand's store records (a lei and its returns, an unstringing, a tessera's halves): custody testimony, on
    // this vessel alone, served by the pūlama's holder where the vessel rides one.
    id({ record: "hand-store-records", target: tgt(["D"]), match: file(HAND_STORE_RECORDS_FILE), custody: "hot", keyClass: null,
         writer: "hand-store-wiki (the hand store door's records)" }),
    // These reserved entries have no writer; a vessel holding one still recognises its carrier at unlock.
    id({ record: "enroll-pending", target: tgt(["D"], LEAD), match: file(".persona-enroll-pending.json"), custody: "hot", keyClass: "relation",
         writer: "none (reserved carrier)" }),
    id({ record: "grant-pending", target: tgt(["D"], LEAD), match: file(".persona-grant-pending.json"), custody: "hot", keyClass: "relation",
         writer: "none (reserved carrier)" }),
    id({ record: "admissions", target: tgt(["D"], LEAD), match: file(".persona-admissions.json"), custody: "hot", keyClass: "relation",
         writer: "none (reserved carrier)" }),
    faceRecordOf({ record: "anchors", target: tgt(["D"]), inner: /^anchors-h(\d+)\.json$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "identity-anchors", name: (m) => `anchors-h${m[1]}`, face: faceOf, bundle: "lines" }),
    // The roster of a vessel's roots, its pet-names, declarations and published records: one entry per face, in that face's own
    // directory, named by the handle index. No shared roster names the faces: the floor index does, by ordinal alone.
    faceRecordOf({ record: "persona-roster", target: tgt(["D"]), inner: faceIndexed("persona-roster"), select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "node-vessel-identity", name: (m) => `persona-roster-h${m[1]}`, face: faceOf, bundle: "lines" }),
    faceRecordOf({ record: "persona-petnames", target: tgt(["D"]), inner: faceIndexed("persona-petnames"), select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "node-vessel-identity", name: (m) => `persona-petnames-h${m[1]}`, face: faceOf, bundle: "lines" }),
    faceRecordOf({ record: "persona-declarations", target: tgt(["D"]), inner: faceIndexed("persona-declarations"), select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "node-vessel-identity", name: (m) => `persona-declarations-h${m[1]}`, face: faceOf, bundle: "lines" }),
    faceRecordOf({ record: "public-handles", target: tgt(["D"]), inner: faceIndexed("persona-public-handles"), select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "node-vessel-identity", name: (m) => `persona-public-handles-h${m[1]}`, face: faceOf }),
    // This vessel's own face-scoped key under one face at one Nexus (`face-key-custody`, the face proof's library
    // names the entry). It stays on its vessel: no bundle carries it.
    faceRecordOf({ record: "vessel-face-key", target: tgt(["D"]), inner: /^vessel-face-key-h(0|[1-9]\d*)-([0-9a-f]{32})\.bin$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: "device-minted",
         writer: "face-key-custody", name: (m) => `vessel-face-key-h${m[1]}-${m[2]}`, face: faceOf }),
    // One face's address secret (`fleet-join-custody`): minted once on the root holder, carried to each joined
    // vessel by the fleet-join door. Its file names a digest of the face's PersonaGroup. A bundle carries it whole;
    // a paper restore carries none, through the fromPaper door.
    faceRecordOf({ record: "face-address-secret", target: tgt(["D"]), inner: /^face-address-secret-g([0-9a-f]{64})\.bin$/, select: (m) => ({ group: m[1]! }), custody: "face-hot", keyClass: "relation",
         writer: "fleet-join-custody", name: (m) => `face-address-secret-g${m[1]}`, face: (m) => `group:${m[1]}`, bundle: "whole" }),
    // One face's tag secret (`vessel-face-tag-store`): 32 random bytes minted on this vessel at the face's founding or its
    // first join request, under no seed. A re-join on the face presents the tag it stands behind. It stays on this vessel:
    // a bundle restored onto another device never wears this one's tag.
    faceRecordOf({ record: "vessel-face-tag", target: tgt(["D"]), inner: /^vessel-face-tag-g([0-9a-f]{64})\.bin$/, select: (m) => ({ group: m[1]! }), custody: "face-hot", keyClass: "device-minted",
         writer: "vessel-face-tag-store", name: (m) => `vessel-face-tag-g${m[1]}`, face: (m) => `group:${m[1]}`, bundle: "stays" }),
    // A founding face's tag secret while its ask names the face; the founding's settle moves it onto the group's entry.
    faceRecordOf({ record: "vessel-face-tag-ask", target: tgt(["D"]), inner: /^vessel-face-tag-ask-([0-9a-f]{64})\.bin$/, select: (m) => ({ ask: m[1]! }), custody: "face-hot", keyClass: "device-minted",
         writer: "vessel-face-tag-store", name: (m) => `vessel-face-tag-ask-${m[1]}`, bundle: "stays" }),
    // A joining vessel's half-done fleet join (`fleet-join-custody`): its request and the X25519 secret its
    // answer seals to. The landing removes it.
    faceRecordOf({ record: "fleet-join-pending", target: tgt(["D"]), inner: /^fleet-join-pending-g([0-9a-f]{64})\.json$/, select: (m) => ({ group: m[1]! }), custody: "face-hot", keyClass: "relation",
         writer: "fleet-join-custody", name: (m) => `fleet-join-pending-g${m[1]}`, face: (m) => `group:${m[1]}` }),
    // A joined face's record (`fleet-join-custody`): its root key, the certificates over this vessel's face-scoped
    // keys and the root's grants, as the fleet-join answer carried them. It stays on its vessel.
    faceRecordOf({ record: "face-join-record", target: tgt(["D"]), inner: /^face-join-record-g([0-9a-f]{64})\.json$/, select: (m) => ({ group: m[1]! }), custody: "face-hot", keyClass: "relation",
         writer: "fleet-join-custody", name: (m) => `face-join-record-g${m[1]}`, face: (m) => `group:${m[1]}` }),
    // One face's recognition book, in that face's own entry: the nyms it recognised and the private labels it keeps for them.
    faceRecordOf({ record: "handle-book", target: tgt(["D"]), inner: /^\.handle-book-h(0|[1-9]\d*)\.json$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "node-circle-store", name: (m) => `handle-book-h${m[1]}`, face: faceOf, bundle: "whole" }),
    // One face's recovery contact set as its typed first enrolment committed it (`recovery-contact-enrolment`): the keys a later
    // rotation reveals, and what another face's enrolment reads to refuse a shared key. That face's bundle carries
    // it whole wherever the face's log commits it, and a restore lands it beside the root.
    faceRecordOf({ record: "recovery-contact-set", target: tgt(["D"]), inner: /^recovery-contact-set-h(\d+)\.json$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "recovery-contact-enrolment", name: (m) => `recovery-contact-set-h${m[1]}`, face: faceOf, bundle: "whole" }),
    // One restored face's provisional mark (`face-provisional`): the head its restore read, until a party to its
    // relation agrees. It belongs to the vessel that restored the face: no bundle carries it.
    faceRecordOf({ record: "face-provisional", target: tgt(["D"]), inner: /^face-provisional-h(\d+)\.json$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "face-provisional", name: (m) => `face-provisional-h${m[1]}`, face: faceOf }),
    faceRecordOf({ record: "hosting-state", target: tgt(["D"]), inner: /^hosting-h(0|[1-9]\d*)\/([0-9a-f]{32})\/state\.json$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "hosting-store", name: (m) => `hosting-state-h${m[1]}-${m[2]}`, face: faceOf }),
    faceRecordOf({ record: "hosting-spent", target: tgt(["D"]), inner: /^hosting-h(0|[1-9]\d*)\/([0-9a-f]{32})\/spent-[^/]+$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "hosting-store", name: (m) => `hosting-spent-h${m[1]}-${m[2]}`, face: faceOf }),
    faceRecordOf({ record: "hosting-carry", target: tgt(["D"]), inner: /^hosting-h(0|[1-9]\d*)\/([0-9a-f]{32})\/carry\/.+$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "hosting-carry", name: (m) => `hosting-carry-h${m[1]}-${m[2]}`, face: faceOf }),
    faceRecordOf({ record: "walk", target: tgt(["D"]), inner: /^walk-h(0|[1-9]\d*)-([0-9a-f]{32})\.json$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "node-walk-store", name: (m) => `walk-h${m[1]}-${m[2]}`, face: faceOf }),
    // A sovereign gate's withdrawal memory, one entry per face key named by its proof-subject digest
    // (`gate-memory-records`). It belongs to its vessel: no face's bundle carries it.
    // A gate's withdrawal memory rests in the face whose gate learned it: the file name's handle index only spells the face, the face's own directory is the location.
    faceRecordOf({ record: "gate-memory", target: tgt(["D"]), inner: /^gate-memory-h(0|[1-9]\d*)-([0-9a-f]{64})\.bin$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "gate-memory-records", name: (m) => `gate-memory-h${m[1]}-${m[2]}`, face: faceOf }),
    // The growth rite's two entries (`seal-ceremony`): the first prepares a crossing, the second commits its record.
    carrierLine({ record: "transition-pending", target: tgt(["F"]), home: "seal", under: "", match: file("transition-pending.json"),
          custody: "floor-plain", keyClass: null, writer: "seal-ceremony",
          bare: "a crossing in progress carries public key-sets, signatures and witnesses and no secret: any holder of the charter verifies it, and no seat key or card rests in it" }),
    carrierLine({ record: "transitions", target: tgt(["F"]), home: "seal", under: "", match: file("transitions.json"),
          custody: "floor-plain", keyClass: null, writer: "seal-ceremony",
          bare: "sealed crossing records carry public key-sets, signatures and witnesses and no secret: each record verifies from the charter alone" }),
    // One joint founding's record (`cofound-record`): the offer this vessel made or answered, its seat and hearth
    // cadence keys' public halves, and the image it judged. The inception door licenses a joint signature by it.
    faceRecordOf({ record: "cofound", target: tgt(["D"]), inner: /^cofound-h(0|[1-9]\d*)-([0-9a-f]{64})\.json$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: null,
         writer: "cofound-record", name: (m) => `cofound-h${m[1]}-${m[2]}`, face: faceOf }),

    // The vessel's outbox key (`outbox-key`): minted once, at the first unlocked composition, and handed to the daemon
    // island at each unlock. It seals the outbox's parcels and nothing beside them; it stays on its vessel.
    faceRecordOf({ record: "outbox-key", target: tgt(["D"]), inner: OUTBOX_KEY_FILE, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-hot", keyClass: "device-minted",
         writer: "outbox-key", name: (m) => `outbox-key-h${m[1]}`, face: faceOf }),

    // ── outbox: sealed under the outbox key the S key wraps ───────────────────────────────────────
    // The parcels a vessel wrapped for a reader, until the member lane takes them: each sealed whole, its reader
    // inside the seal, under a random name (`sealed-store-rest`). They stay on their vessel.
    carrierLine({ record: "sealed-outbox", target: tgt(["D"]), home: "storage", under: "sealed", match: new RegExp(`^sealed/outbox/${REST_NAME}$`),
          custody: "outbox", keyClass: null, writer: "sealed-store-fs", holds: restFileHolds }),

    // ── ward-cold: the face root seed, under the face's ward key alone (seat-harness#/the-ward) ──
    faceRecordOf({ record: "persona-root", target: tgt(["D"]), inner: faceIndexed("persona-group-root"), select: (m) => ({ ordinal: Number(m[1]) }), custody: "ward-cold", keyClass: "seed",
         writer: "node-vessel-identity", name: (m) => `persona-root-h${m[1]}`, face: faceOf, bundle: "whole" }),
    // ── cold: sealed under the S key, opened per act ──────────────────────────────────────────────
    // One face's proof key at one Nexus, held by the root-holding vessel alone (`face-key-custody`). Its file names
    // the face, so that face's bundle carries it.
    faceRecordOf({ record: "face-proof-key", target: tgt(["D"]), inner: /^face-proof-key-h(0|[1-9]\d*)-([0-9a-f]{32})\.bin$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-cold", keyClass: "seed",
         writer: "face-key-custody", name: (m) => `face-proof-key-h${m[1]}-${m[2]}`, face: faceOf, bundle: "whole" }),
    // A seat's own key, minted at random and apart from every root and leaf (`seat-key-store`). Its file names the
    // face whose seat claim stood for the chair and a digest of the seat's public key. It stays on its vessel: a
    // bundle carries no key of any seat.
    faceRecordOf({ record: "seat-key", target: tgt(["D"]), inner: /^seat-key-h(0|[1-9]\d*)-([0-9a-f]{32})\.bin$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-cold", keyClass: "seed",
         writer: "seat-key-store", name: (m) => `seat-key-h${m[1]}-${m[2]}`, face: faceOf }),
    // Principal: intent-admission service. Opener: intent-relay-key-store alone, through its scoped cold custody door.
    id({ record: "intent-relay-key", target: tgt(["S"]), match: file("intent-relay-key.bin"), custody: "cold", keyClass: "device-minted",
         writer: "intent-relay-key-store", holds: (_file, bytes) => bytes.length === 32 }),
    // An operator's per-face relay switches rest sealed; an absent entry leaves every face off. Principal: intent-admission service; opener: intent-relay-ring.
    id({ record: "intent-relay-faces", target: tgt(["S"]), match: file("intent-relay-faces.json"), custody: "hot", keyClass: null,
         writer: "intent-relay-ring" }),
    // The vessel's secret home's address (`secret-home-store`): its document id and the held key its rest seals it under. A
    // node-only secret of the vessel, never one face's: it never leaves its vessel. Principal and opener: secret-home-store.
    id({ record: "secret-home", target: tgt(["S"]), match: file(SECRET_HOME_FILE), custody: "hot", keyClass: "device-minted",
         writer: "secret-home-store" }),
    // A hearth's own cadence key and its next key, minted at random on the device for one joint founding
    // (`cadence-key-store`): apart from every root, leaf, seat and serving or floor key. It stays on its vessel.
    faceRecordOf({ record: "cadence-key", target: tgt(["D"]), inner: /^cadence-key-h(0|[1-9]\d*)-([0-9a-f]{32})\.bin$/, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-cold", keyClass: "device-minted",
         writer: "cadence-key-store", name: (m) => `cadence-key-h${m[1]}-${m[2]}`, face: faceOf }),
    // A restore's own commit entry: everything one restore will land, sealed in ONE write before any entry moves. It
    // holds a root for the length of that restore and leaves once the face stands lit; no bundle carries it.
    faceRecordOf({ record: "restore-pending", target: tgt(["D"]), inner: RESTORE_PENDING_FILE, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-cold", keyClass: "seed", name: (m) => `restore-pending-h${m[1]}`,
         writer: "face-bundle-restore" }),
    faceRecordOf({ record: "device-share", target: tgt(["D"]), inner: DEVICE_SHARE_FILE, select: (m) => ({ ordinal: Number(m[1]) }), custody: "face-cold", keyClass: "seed",
         writer: "recovery-share-store", name: (m) => `recovery-device-share-h${m[1]}`, face: faceOf }),
  ]);
}

let table: readonly CarrierSpec[] | null = null;

/** The entries a face's backup bundle carries, each beside its treatment: every entry the column names anything but `stays`. */
export function bundleCarriers(): ReadonlyArray<{ readonly record: string; readonly bundle: Exclude<BundleTreatment, "stays"> }> {
  return carrierTable().flatMap((r) => (r.bundle === "stays" ? [] : [{ record: r.record, bundle: r.bundle }]));
}

/** The one carrier table. */
export function carrierTable(): readonly CarrierSpec[] {
  return (table ??= buildTable());
}

/** Every file under `dir`, as `/`-separated paths relative to `base`; flat when `deep` is false. */
function listFiles(base: string, under: string, deep: boolean): string[] {
  const out: string[] = [];
  const walk = (rel: string): void => {
    let entries: Dirent[];
    try { entries = readdirSync(join(base, rel), { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const child = rel ? `${rel}/${e.name}` : e.name;
      if (e.isFile()) out.push(child);
      else if (deep && e.isDirectory()) walk(child);
    }
  };
  walk(under);
  return out;
}

/** The census of one home over `table`'s entries: every file an entry names, first matching entry wins (the table stays disjoint). */
function censusHome(home: CustodyHome, dir: string, table: readonly CarrierSpec[] = carrierTable()): CarrierEntry[] {
  const entries = table.filter((r) => r.home === home);
  const out: CarrierEntry[] = [];
  for (const under of [...new Set(entries.map((r) => r.under))]) {
    const scoped = entries.filter((r) => r.under === under);
    for (const rel of listFiles(dir, under, under !== "")) {
      for (const r of scoped) {
        const m = r.match.exec(rel);
        if (!m) continue;
        out.push({
          record: r.record, name: r.name(m), home, file: rel, path: join(dir, ...rel.split("/")),
          custody: r.custody, keyClass: r.keyClass, bare: r.bare, holds: r.holds, face: r.face(m),
        });
        break;
      }
    }
  }
  return out.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
}

/**
 * Census every carrier standing in `homes`, named by its entry. An absent or unreadable home names nothing
 * and faults nothing: no home yet means no carrier stands. The census only reads.
 */
export function carrierCensus(homes: CustodyHomes): CarrierEntry[] {
  return [
    ...censusHome("identity", homes.identity),
    ...censusHome("storage", homes.storage),
    ...censusHome("seal", homes.seal),
  ];
}

// ── the S-sealed carriers, derived from the entries ────────────────────────────────────────────────

/**
 * Every hot and cold carrier standing in `homes`, as the sealed writer names it: `<home>/<file>`. Each carries its
 * entry's key class, so a refusal over a `relation` carrier says no rotation regenerates it.
 */
export function sSealedCarriers(homes: CustodyHomes): SealedCarrier[] {
  // The hot and cold entries alone get walked: a rotation and an unlock never list a subtree only a plain entry names.
  const sealed = carrierTable().filter((r) => r.custody === "hot" || r.custody === "cold");
  return [
    ...(["identity", "storage", "seal"] as const)
      .flatMap((home) => censusHome(home, homes[home], sealed))
      .map((e) => ({ name: `${e.home}/${e.file}`, path: e.path, keyClass: e.keyClass })),
  ];
}

/**
 * Every carrier whose standing, with no slot tree, makes a store occupied: the S-sealed entries plus the face entries. A founding
 * over any of them refuses before a byte lands; the face entries ride this list and no rotation, since a face key seals them.
 */
export function occupantCarriers(homes: CustodyHomes): SealedCarrier[] {
  const faceEntries = carrierCensus(homes).filter((e) => e.custody === "face-hot" || e.custody === "face-cold" || e.custody === "ward-cold");
  return [...sSealedCarriers(homes), ...faceEntries.map((e) => ({ name: `${e.home}/${e.file}`, path: e.path, keyClass: e.keyClass }))];
}

/**
 * Rotate the vessel's S key over every S-sealed carrier the table names in `homes`, binding `slots` over the new
 * S key at the identity home's slot tree. The sealed writer proves `oldTreeKey` against the standing tree and refuses a
 * S-sealed file the census omits, before any write.
 */
export async function rotateNodeKey(args: {
  readonly io:     CustodyIo;
  readonly homes:  CustodyHomes;
  readonly oldTreeKey:  TreeKey;
  readonly newTreeKey:  TreeKey;
  readonly slots:  readonly SlotSpec[];
}): Promise<SlotTree> {
  return rotateTreeKey({
    io: args.io, treePath: sSlotsPath(args.homes.identity), carriers: sSealedCarriers(args.homes),
    oldTreeKey: args.oldTreeKey, newTreeKey: args.newTreeKey, slots: args.slots, kdf: nativeKdf,
  });
}

// ── what stands outside the table ────────────────────────────────────────────────────────────────

/** Why a file outside the table reads private. */
export type OutsideWhy = "sidecar" | "s-seal" | "owner-only";

/** One file that reads private and matches no entry. */
export interface OutsideFile {
  readonly home: CustodyHome;
  /** The path relative to its home, `/`-separated. */
  readonly file: string;
  readonly path: string;
  readonly why:  OutsideWhy;
}

/** A name a writer gives a file it has not landed yet: the sealed writer's two sidecars, the serving tree's re-wrap, a port's or a rest's temporary file. */
const SIDECAR_NAME = new RegExp(`(?:${escape(SEALING_SUFFIX)}|${escape(ROTATING_SUFFIX)}|${escape(SK_REWRAP_SUFFIX)}|\\.io-tmp)$|(?:^|/)TMP-[0-9a-f]+$`);

/** The first bytes of a file, enough to read an S key frame's magic and its least length; nothing on any fault. */
function headOf(path: string): Uint8Array {
  let fd: number;
  try { fd = openSync(path, "r"); } catch { return new Uint8Array(0); }
  try {
    const buf = Buffer.alloc(S_SEAL_MIN_LENGTH);
    return new Uint8Array(buf.subarray(0, readSync(fd, buf, 0, buf.length, 0)));
  } catch { return new Uint8Array(0); }
  finally { closeSync(fd); }
}

/**
 * Every file in `homes` that reads private and that no entry of the table names. It walks each home WHOLE, the
 * subtrees no entry names among them, and reads three signs: a writer's unlanded name (`sidecar`), the vessel
 * key's seal in the first bytes (`s-seal`), and a mode that admits the owner alone (`owner-only`). A file an entry
 * names never lists, whatever its bytes: the entry's own reading answers for it. It only reads; an absent home
 * names nothing.
 */
export function outsideTheTable(homes: CustodyHomes): OutsideFile[] {
  const named = new Set(carrierCensus(homes).map((e) => e.path));
  const out: OutsideFile[] = [];
  const seen = new Set<string>();
  for (const home of ["identity", "storage", "seal"] as const) {
    const dir = homes[home];
    if (seen.has(dir)) continue;
    seen.add(dir);
    for (const rel of listFiles(dir, "", true)) {
      const path = join(dir, ...rel.split("/"));
      if (named.has(path)) continue;
      let why: OutsideWhy | null = null;
      if (SIDECAR_NAME.test(rel)) why = "sidecar";
      else {
        const reading = readSCarrier(headOf(path));
        if (reading === "sealed" || reading === "torn") why = "s-seal";
        else {
          try { if ((statSync(path).mode & 0o077) === 0) why = "owner-only"; } catch { /* a file that left mid-walk names nothing */ }
        }
      }
      if (why) out.push({ home, file: rel, path, why });
    }
  }
  return out;
}
