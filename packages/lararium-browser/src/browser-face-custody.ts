/**
 * browser-face-custody — each face keeps its own fire: a face custody key (FCK) per PersonaGroup, wrapped in that face's own
 * slot tree, and that face's records sealed under it (lar:///ha.ka.ba/lares/docs/pono/k15-custody-step-zero#/record-census-browser;
 * lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-slices).
 *
 * ── WHAT RESTS WHERE ─────────────────────────────────────────────────────────────────────────────
 * In the vessel's IndexedDB `keystore`, beside the place records:
 *   `face-index`               F, clear: one entry per face, `{ group, custodyId }`, where `group` reads the SHA-256 hex of the
 *                              PersonaGroup and `custodyId` the face custody id (16 random bytes, hex) minted with the face's tree.
 *                              It names no face, no handle and no key byte. A cleared face leaves a tombstone.
 *   `face-slots/<custodyId>`        the face's own slot tree: its wrapped FCK, its salts, its slot ids, and nothing of a sibling.
 *   `face-sealed/<custodyId>/<record>` a D record of that face, sealed under its FCK (`@lararium/mesh` `sealUnderFck`), its context binding
 *                              the store, the custodyId as owner, the record name, its kind and its full reference, so bytes moved to
 *                              another face's place or another record's name open nowhere.
 * The face's `anchor` record, sealed at the bind, names its PersonaGroup: the index routes and never decides, so an unlock
 * compares the anchor's group with the face it opened for and refuses `face-index-mismatch` before it seats anything.
 *
 * ── THE FIRST PERSISTENCE ────────────────────────────────────────────────────────────────────────
 * A face holds no record before its tree binds: a write, the root mint and an ember's mint refuse `no-custody-slot` until
 * `bindFirstFaceSlot` stands the face's tree (the first fleet join included). A bound face whose key this thread does not hold
 * refuses `face-locked`.
 *
 * ── A FOUNDING FACE BEFORE ITS NAME ──────────────────────────────────────────────────────────────
 * A founding mints its persona root before its PersonaGroup exists (the root signs the act that mints the group), so the
 * founder's tree stands first and unnamed (`standUnnamedFace`): a fresh custodyId and FCK, the route proved, the tree written, the
 * key seated on this thread under a key of its own (`unnamed:<custodyId>`) and no index entry. Its first record (the root) seals under
 * it. Once the ceremony names the group, `nameFace` seals the anchor naming it, writes the index entry and seats the key
 * under the group. An unnamed tree a stopped founding left routes nowhere and opens nothing.
 *
 * ── THE KEY MAP ──────────────────────────────────────────────────────────────────────────────────
 * This thread (the vessel worker's) holds each unlocked face's FCK in memory alone, keyed by store and face. No bare key leaves
 * the module: every seal and open runs here, each act on its own copy that zero-fills after it. `lockFaceCustody` overwrites
 * one face's key and leaves every other face as it stood; the house calls it at the face's last session.
 *
 * ── THE WRITER ───────────────────────────────────────────────────────────────────────────────────
 * One writer lock per store (the keystore port's `exclusive`). A write replaces a standing record only when that record opens under
 * the writer's own key (an occupied record the key never opens refuses `record-unopened`, every byte left), seals to a sidecar, reads
 * it back, opens it, and only then renames over the carrier.
 *
 * ── A CLEAR NAMES ONE FACE ───────────────────────────────────────────────────────────────────────
 * `clearFaceCustody` takes one PersonaGroup (none refuses `face-absent`), a route that opens THAT face's tree, its sealed anchor
 * naming that face (`face-index-mismatch` otherwise, nothing removed), and a person's answer through the confirm door; it removes that face's tree and records alone and leaves a tombstone in the index. A wrong
 * route answers `no-slot-opens` and writes nothing; the confirm door's first "no" parks the act with nothing written.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-custody
 */
import { bindSlot, decodeSlotTree, encodeSlotTree, nobleKdf, openTreeKey } from "@lararium/mesh/keyslot-door";
import { mintFck, openUnderFck, sealUnderFck, type FaceCarrier, type FaceCustodyKey } from "@lararium/mesh/fck";
import { treeKeyEquals } from "@lararium/mesh/tree-key-door";
import {
  BrowserCustodyRefused, browserKeystoreCustodyIo, custodyPinOf, keeperClear, readBrowserCustody, withCustodyRecords, type ConfirmDoor, type CustodyBindRoute,
} from "./browser-custody.js";
import { KEYSTORE_HOME, credentialsOf, faceRecordFile, keeperMirrors, keeperSeatOf, type CustodyRoute, type KeeperMirror, type KeeperSessionDoor } from "./keeper-seat.js";
import { WARD_RECORD_PREFIX, wardRootRecordsOf } from "./ward-core.js";

/** The ward's roster record under the place tree (`browser-ward-tree.ts` owns its codec). */
const PERSONA_ROSTER_RECORD = "persona-root-roster";

export const FACE_INDEX_RECORD = "face-index";
export const FACE_TREE_PREFIX = "face-slots/";
export const FACE_SEALED_PREFIX = "face-sealed/";
const ANCHOR_RECORD = "anchor";
/** A persona root rests under its face's ward (`ward/root/<custodyId>/…`), never under a face key: the record name refuses at every face door. */
const ROOT_RECORD = "persona-root";
const SIDECAR = ".sealing";
const RECORD_NAME = /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/;

export type FaceCustodyRefusalReading =
  | "face-absent" | "face-names-a-handle" | "no-custody-slot" | "face-locked" | "already-bound" | "record-unopened"
  | "face-index-mismatch" | "tree-unreadable" | "record-name-refused" | "passkey-alone-refused" | "face-name-reserved" | "face-not-worn" | "face-holds-more";

const SAYS: Record<FaceCustodyRefusalReading, string> = {
  "face-absent": "the act names no face; a face custody act names one PersonaGroup",
  "face-names-a-handle": "a face names its PersonaGroup, never a local handle index h<N>",
  "no-custody-slot": "this face holds no slot tree yet; its first record waits until a passphrase or paper slot binds",
  "face-locked": "this face's custody stands locked on this thread; the face's own unlock opens it",
  "already-bound": "this face's slot tree already stands; bind another slot over it instead",
  "record-unopened": "the face's key does not open the record standing there; nothing was written",
  "face-index-mismatch": "the tree the index routed to anchors another PersonaGroup; nothing was seated",
  "tree-unreadable": "this face's slot tree does not read; no route can be judged against it",
  "record-name-refused": "a face record names itself by a plain path, never the anchor, the persona root (it rests under its ward), a sidecar or a climb",
  "passkey-alone-refused": "a face's first slot binds a passphrase or paper route; a passkey binds beside one",
  "face-name-reserved": "the `unnamed:` spelling keys a founding's tree on this thread alone and names no face",
  "face-not-worn": "the act names a face this session does not wear; a root mints only for the face the vessel wears",
  "face-holds-more": "this face's tree holds more than its join put there, so it stays; the face's own unlock clears it",
};

/** A face custody act the face's standing state refuses. Nothing was written. */
export class FaceCustodyRefused extends Error {
  override readonly name = "FaceCustodyRefused";
  constructor(readonly reading: FaceCustodyRefusalReading, readonly record?: string, detail?: string) {
    super(`[browser-face-custody] ${reading}${record ? ` (record ${record})` : ""}: ${SAYS[reading]}${detail ? ` — ${detail}` : ""}`);
  }
}

const UNNAMED = "unnamed:";

/** The face an act names, checked: a PersonaGroup, never null, never `h<N>`, never the reserved founding spelling `unnamed:`. */
export function checkFaceName(face: unknown): string {
  const named = checkFaceKey(face);
  if (named.startsWith(UNNAMED)) throw new FaceCustodyRefused("face-name-reserved");
  return named;
}

/** The key a record door seats a face under on this thread: a checked PersonaGroup, or a founding's own `unnamed:<custodyId>`. */
function checkFaceKey(face: unknown): string {
  if (typeof face !== "string" || face.length === 0) throw new FaceCustodyRefused("face-absent");
  if (/^h\d+$/.test(face)) throw new FaceCustodyRefused("face-names-a-handle");
  return face;
}

function checkRecordName(record: string): string {
  if (!RECORD_NAME.test(record) || record === ANCHOR_RECORD || record === ROOT_RECORD || record.endsWith(SIDECAR) || record.split("/").some((p) => p === "" || p === "." || p === "..")) {
    throw new FaceCustodyRefused("record-name-refused", record);
  }
  return record;
}

// ── the key map ───────────────────────────────────────────────────────────────────────────────────

/** A face's key, and the tabs that opened it: both rest in one entry, so a key that leaves takes its tabs' names with it. */
interface Seated { readonly custodyId: string; readonly fck: FaceCustodyKey; readonly tabs: Set<string> }
const seated = new Map<string, Map<string, Seated>>();

/** Who hears a face key seat or leave this thread, by store: a keeper tells its sessions the holder's standing moved. */
const seatListeners = new Map<string, Set<(custodyId: string, opened: boolean) => void>>();
/** Hear each face key that seats (`opened`) or leaves this thread for one store: a custody id and a direction, never a key. */
export function onFaceSeat(idbName: string, listener: (custodyId: string, opened: boolean) => void): () => void {
  const set = seatListeners.get(idbName) ?? new Set<(custodyId: string, opened: boolean) => void>();
  set.add(listener); seatListeners.set(idbName, set);
  return () => { set.delete(listener); };
}
const told = (idbName: string, custodyId: string, opened: boolean): void => { for (const l of [...seatListeners.get(idbName) ?? []]) l(custodyId, opened); };

function seat(idbName: string, face: string, custodyId: string, fck: FaceCustodyKey): void {
  const faces = seated.get(idbName) ?? new Map<string, Seated>();
  seated.set(idbName, faces);
  const before = faces.get(face);
  if (before && before.fck !== fck) before.fck.fill(0);
  faces.set(face, { custodyId, fck, tabs: before?.custodyId === custodyId ? before.tabs : new Set() });
  if (!face.startsWith(UNNAMED)) told(idbName, custodyId, true);
}

/** Overwrite one face's key on this thread. Every other face stands as it stood. Answers true when a key stood. */
export function lockFaceCustody(idbName: string, face: string): boolean {
  const keeper = keeperSeatOf(idbName);
  if (keeper) {
    const stood = keeper.mirror().faces.some(([k]) => k === face);
    if (stood) keeper.actNow("face.lock", [face], (m) => ({ ...m, faces: m.faces.filter(([k]) => k !== face) }));
    return stood;
  }
  const faces = seated.get(idbName);
  const held = faces?.get(face);
  if (!held) return false;
  held.fck.fill(0);
  faces!.delete(face);
  if (!face.startsWith(UNNAMED)) told(idbName, held.custodyId, false);
  return true;
}

/** Overwrite every face's key this thread holds for one store (the vessel's last session). Answers how many stood. */
export function overwriteEveryFaceCustody(idbName: string): number {
  const keeper = keeperSeatOf(idbName);
  if (keeper) {
    const n = keeper.mirror().faces.length;
    if (n > 0) keeper.actNow("face.overwrite-every", [], (m) => ({ ...m, faces: [] }));
    return n;
  }
  const faces = seated.get(idbName);
  if (!faces) return 0;
  const n = faces.size;
  for (const held of faces.values()) held.fck.fill(0);
  seated.delete(idbName);
  for (const [face, held] of faces) if (!face.startsWith(UNNAMED)) told(idbName, held.custodyId, false);
  return n;
}

/** The custody id `face` seats under for one store, at a seated keeper or on this thread, or undefined: routing only. */
function seatedCustodyId(idbName: string, face: string): string | undefined {
  for (const [k, custodyId] of seatedEntries(idbName)) if (k === face) return custodyId;
  return undefined;
}

/** The face keys a seated keeper holds for one store, or this thread's own, as `[name it seats under, custody id]`. */
export function heldFaceEntries(idbName: string): ReadonlyArray<readonly [string, string]> { return seatedEntries(idbName); }
function seatedEntries(idbName: string): ReadonlyArray<readonly [string, string]> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.mirror().faces;
  return [...(seated.get(idbName)?.entries() ?? [])].map(([k, v]) => [k, v.custodyId] as const);
}

/** THE KEEPER'S MIRROR MOVED for store `idbName` (`browser-keeper-client.ts`): each named face that seated or left there tells
 *  this thread's seat listeners, as its own seat does. */
export function tellFaceSeats(idbName: string, before: KeeperMirror, after: KeeperMirror): void {
  const was = new Map(before.faces), now = new Map(after.faces);
  for (const [face, custodyId] of was) if (!face.startsWith(UNNAMED) && now.get(face) !== custodyId) told(idbName, custodyId, false);
  for (const [face, custodyId] of now) if (!face.startsWith(UNNAMED) && was.get(face) !== custodyId) told(idbName, custodyId, true);
}

/** The custody ids of the named faces this thread holds a key for, for one store: ids only, never a key. */
export function heldFaceIds(idbName: string): string[] {
  return seatedEntries(idbName).filter(([k]) => !k.startsWith(UNNAMED)).map(([, custodyId]) => custodyId).sort();
}

/** The face (its PersonaGroup) whose key this thread holds under custody id `custodyId`, or null. */
export function heldFaceOf(idbName: string, custodyId: string): string | null {
  for (const [face, held] of seatedEntries(idbName)) if (held === custodyId && !face.startsWith(UNNAMED)) return face;
  return null;
}

/** Every key this thread holds for one store, by the name it seats under (a founding's `unnamed:<custodyId>` included): names only. */
export function heldFaceKeys(idbName: string): string[] {
  return seatedEntries(idbName).map(([k]) => k).sort();
}

/** Does this thread hold `face`'s key for this store. */
export function faceCustodyHeld(idbName: string, face: string): boolean { return seatedEntries(idbName).some(([k]) => k === face); }

/**
 * WHICH TABS OPENED EACH FACE, for as long as its key stands: such a tab wears the face again after a reload and asks nothing
 * (operator ruling 2026-12-28, `a-reloaded-tab-keeps-its-open-face`). The names rest beside the key, so a vessel worker that ends
 * with its tab leaves them with the keeper. A face whose key stands nowhere here takes no name.
 */
export async function noteFaceOpenedBy(idbName: string, face: string, tab: string): Promise<void> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act("face.opened-by", [face, tab]);
  seated.get(idbName)?.get(face)?.tabs.add(tab);
}
/** The tabs that opened each held face, as `[face, tab names]`. */
export function heldFaceTabs(idbName: string): ReadonlyArray<readonly [string, readonly string[]]> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.mirror().tabs ?? [];
  return [...(seated.get(idbName)?.entries() ?? [])].map(([face, held]) => [face, [...held.tabs]] as const);
}
/** Does `face`'s key stand here, opened by this very tab. */
export function faceOpenedBy(idbName: string, face: string, tab: string): boolean {
  return faceCustodyHeld(idbName, face) && heldFaceTabs(idbName).some(([k, tabs]) => k === face && tabs.includes(tab));
}

/** How many face keys this thread holds: a count, never a key. */
export function faceCustodyKeysHeld(idbName?: string): number {
  if (idbName !== undefined) return seatedEntries(idbName).length;
  let n = 0;
  for (const faces of seated.values()) n += faces.size;
  for (const m of keeperMirrors()) n += m.faces.length;
  return n;
}

// ── the index ─────────────────────────────────────────────────────────────────────────────────────

/** `into`: the face that took this one's home over (`retireFaceCustody`), by its custody id. */
interface IndexEntry { readonly group: string; readonly custodyId: string; readonly removed?: true; readonly into?: string }

const hex = (b: Uint8Array): string => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const enc = (s: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(s);

async function groupDigest(face: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc(face))));
}

async function readIndex(idbName: string): Promise<IndexEntry[]> {
  const bytes = await browserKeystoreCustodyIo(idbName).read(FACE_INDEX_RECORD);
  if (bytes === null) return [];
  const parsed = JSON.parse(new TextDecoder().decode(bytes)) as { entries?: unknown };
  if (!Array.isArray(parsed.entries)) throw new Error("[browser-face-custody] the face index holds no { entries } record");
  return parsed.entries as IndexEntry[];
}

async function writeIndex(idbName: string, entries: readonly IndexEntry[]): Promise<void> {
  await browserKeystoreCustodyIo(idbName).write(FACE_INDEX_RECORD, enc(JSON.stringify({ entries })));
  const ids = idsOf(entries);
  for (const l of [...indexListeners.get(idbName) ?? []]) l(ids);
}

/** THE FACE ORDINALS: an index entry's place in the index names its ordinal, and a cleared face's tombstone keeps its place (null). */
export interface FaceIndexEntryPublic { readonly custodyId: string; readonly group: string }
const idsOf = (entries: readonly IndexEntry[]): ReadonlyArray<FaceIndexEntryPublic | null> =>
  entries.map((e) => (e.removed ? null : { custodyId: e.custodyId, group: e.group }));
const indexListeners = new Map<string, Set<(entries: ReadonlyArray<FaceIndexEntryPublic | null>) => void>>();

/** A face's ordinal on THIS browser's face index (its join order here), by its group digest; null where none stands. The lit set,
 *  the worn face's manifest and its label all read this one ordinal, never the mount entry's hearth-side handle. */
export async function browserFaceOrdinal(idbName: string, group: string): Promise<number | null> {
  const digest = await faceGroupDigest(group);
  const at = (await readFaceIndexEntries(idbName)).findIndex((entry) => entry?.group === digest);
  return at < 0 ? null : at;
}

/** The face index by ordinal: each live entry's custody id and group digest, a tombstone as null. Routing only; nothing opens. */
export async function readFaceIndexEntries(idbName: string): Promise<ReadonlyArray<FaceIndexEntryPublic | null>> { return idsOf(await readIndex(idbName)); }

/** Hear each write of the face index for one store, with the entries it now holds. */
export function onFaceIndex(idbName: string, listener: (entries: ReadonlyArray<FaceIndexEntryPublic | null>) => void): () => void {
  const set = indexListeners.get(idbName) ?? new Set<(entries: ReadonlyArray<FaceIndexEntryPublic | null>) => void>();
  set.add(listener); indexListeners.set(idbName, set);
  return () => { set.delete(listener); };
}

/** The SHA-256 hex a PersonaGroup's index entry carries. */
export function faceGroupDigest(face: string): Promise<string> { return groupDigest(face); }

async function entryOf(idbName: string, face: string): Promise<IndexEntry | null> {
  const group = await groupDigest(face);
  return (await readIndex(idbName)).find((e) => e.group === group && !e.removed) ?? null;
}

const treePath = (custodyId: string): string => `${FACE_TREE_PREFIX}${custodyId}`;
const recordPath = (custodyId: string, record: string): string => `${FACE_SEALED_PREFIX}${custodyId}/${record}`;

function carrierOf(idbName: string, custodyId: string, record: string): FaceCarrier {
  const path = recordPath(custodyId, record);
  return { name: record, path, kind: record.split("/")[0]!, ref: `browser-keystore/${path}`, owner: custodyId, store: idbName };
}

/** The keystore record a face record rests at (for a census): resolves through the index, routing only. */
export async function faceRecordPath(idbName: string, face: string, record: string): Promise<string> {
  checkFaceKey(face);
  const custodyId = seatedCustodyId(idbName, face) ?? (await entryOf(idbName, face))?.custodyId;
  if (!custodyId) throw new FaceCustodyRefused("no-custody-slot");
  return recordPath(custodyId, checkRecordName(record));
}

// ── reading the face ──────────────────────────────────────────────────────────────────────────────

export type FaceCustodyStatus =
  | { readonly reading: "absent" }
  | { readonly reading: "bound"; readonly unlocked: boolean }
  | { readonly reading: "unreadable"; readonly why: string };

/** A public reading of one face's custody: no tree, a tree locked or open on this thread, or a tree that does not read. */
export async function readFaceCustody(idbName: string, face: string): Promise<FaceCustodyStatus> {
  checkFaceName(face);
  const entry = await entryOf(idbName, face);
  if (!entry) return { reading: "absent" };
  const tree = decodeSlotTree(await browserKeystoreCustodyIo(idbName).read(treePath(entry.custodyId)));
  if (tree.reading === "absent") return { reading: "absent" };
  if (tree.reading === "unreadable") return { reading: "unreadable", why: tree.why };
  return { reading: "bound", unlocked: faceCustodyHeld(idbName, face) };
}

/** The opaque id of `face`'s own tree (a PersonaGroup through the index, or a founding's `unnamed:` key on this thread), or null. */
export async function faceTreeIdOf(idbName: string, face: string): Promise<string | null> {
  checkFaceKey(face);
  return seatedCustodyId(idbName, face) ?? (face.startsWith(UNNAMED) ? null : (await entryOf(idbName, face))?.custodyId ?? null);
}

/**
 * Whether the face tree `custodyId` stands LIVE: a seat on this thread holds it (a founding's unnamed face included), or an index
 * entry not removed routes to it, or a place whose face another took over keeps it (`into`). A tree none of them holds answers no face again. Routing only; nothing opens.
 */
export async function faceTreeIdLive(idbName: string, custodyId: string): Promise<boolean> {
  for (const [, held] of seatedEntries(idbName)) if (held === custodyId) return true;
  return (await readIndex(idbName)).some((e) => e.custodyId === custodyId && (!e.removed || e.into !== undefined));
}

/**
 * Whether `face`'s own slot tree stands readable in this store: a PersonaGroup through the index, or a founding's `unnamed:` key
 * seated on this thread. Routing and decoding only; nothing opens.
 */
export async function faceTreeStands(idbName: string, face: string): Promise<boolean> {
  checkFaceKey(face);
  const custodyId = await faceTreeIdOf(idbName, face);
  if (!custodyId) return false;
  return decodeSlotTree(await browserKeystoreCustodyIo(idbName).read(treePath(custodyId))).reading === "readable";
}

/** The passkey pins' public halves of one face's tree, for the ceremony's assertion. */
export async function readFaceCustodyPasskeys(idbName: string, face: string): Promise<readonly { readonly credentialId: Uint8Array; readonly prfSalt: Uint8Array }[]> {
  const entry = await entryOf(idbName, checkFaceName(face));
  if (!entry) return [];
  const tree = decodeSlotTree(await browserKeystoreCustodyIo(idbName).read(treePath(entry.custodyId)));
  if (tree.reading !== "readable") return [];
  return tree.tree.slots.flatMap((s) => s.pins.flatMap((p) => p.kind === "passkey" ? [{ credentialId: p.credentialId.slice(), prfSalt: p.prfSalt.slice() }] : []));
}

/** The held key, copied for one act; refused by name where the face holds no tree or stands locked. */
async function keyFor(idbName: string, face: string): Promise<Seated> {
  checkFaceKey(face);
  const held = seated.get(idbName)?.get(face);
  // Each act seals on its own copy, so a lock that overwrites the held key meanwhile never leaves a write sealing under zeros.
  if (held) return { ...held, fck: held.fck.slice() as FaceCustodyKey };
  if (!(await entryOf(idbName, face))) throw new FaceCustodyRefused("no-custody-slot");
  // A KEEPER THAT REFUSED THIS VESSEL holds the key and serves none, however often the face unlocks: its own words name the cure.
  const refusal = keeperSeatOf(idbName)?.refusal();
  throw new FaceCustodyRefused("face-locked", undefined, refusal ? `the keeper refused this vessel: ${refusal}` : undefined);
}

// ── the seal ──────────────────────────────────────────────────────────────────────────────────────

async function sealFaceRecord(idbName: string, custodyId: string, fck: FaceCustodyKey, record: string, plaintext: Uint8Array, face?: string): Promise<void> {
  const io = browserKeystoreCustodyIo(idbName);
  const carrier = carrierOf(idbName, custodyId, record);
  await io.exclusive(async () => {
    // NO COPY OUTLIVES ITS ACT: a write whose face locked while it waited for the writer seals nothing under its copy.
    if (face !== undefined && seated.get(idbName)?.get(face)?.custodyId !== custodyId) throw new FaceCustodyRefused("face-locked", record);
    const standing = await io.read(carrier.path);
    if (standing !== null) {
      const opened = openUnderFck(fck, carrier, standing);
      if (opened.reading !== "opens") throw new FaceCustodyRefused("record-unopened", record);
      opened.plaintext.fill(0);
    }
    const side = `${carrier.path}${SIDECAR}`;
    await io.write(side, sealUnderFck(fck, carrier, plaintext));
    const back = openUnderFck(fck, carrier, await io.read(side));
    if (back.reading !== "opens") { await io.remove(side); throw new Error(`[browser-face-custody] the sealed ${record} did not read back; nothing was replaced`); }
    back.plaintext.fill(0);
    await io.rename(side, carrier.path);
  });
}

function openFaceRecord(idbName: string, custodyId: string, fck: FaceCustodyKey, record: string, bytes: Uint8Array | null): Uint8Array | null {
  if (bytes === null) return null;
  const opened = openUnderFck(fck, carrierOf(idbName, custodyId, record), bytes);
  if (opened.reading !== "opens") throw new FaceCustodyRefused("record-unopened", record, opened.reading);
  return opened.plaintext;
}

// ── a face record by its face and record, where a keeper holds the keys ─────────────────────────────────

/** THE KEEPER'S SESSION serves a face record named by its face and record as `face-record/<G>/<record>` (`faceRecordFile`), under the lit-set
 *  law that governs every face record; null where no keeper seats or it holds the hello pending, so the door runs on this thread,
 *  which then holds no face key and refuses by name. */
async function faceRecordSession(idbName: string): Promise<KeeperSessionDoor | null> {
  const keeper = keeperSeatOf(idbName);
  return keeper ? keeper.session() : null;
}

/** A face record's reading off the session: its bytes, null absent, or the face's lock by name. */
function faceRecordOfReading(record: string, raw: unknown): Uint8Array | null {
  const r = raw as { reading?: unknown; plaintext?: unknown; why?: unknown } | null;
  if (r?.reading === "absent") return null;
  if (r?.reading === "opens" && r.plaintext instanceof Uint8Array) return r.plaintext;
  if (r?.reading === "locked") throw new FaceCustodyRefused("face-locked", record);
  throw new FaceCustodyRefused("record-unopened", record, typeof r?.why === "string" ? r.why : "the keeper's session named no reading");
}

/** Seal one record of `face` under its own key. */
export async function writeFaceRecord(idbName: string, face: string, record: string, value: Uint8Array): Promise<void> {
  checkRecordName(record);
  const session = await faceRecordSession(idbName);
  if (session) { await session.ask("record.write", { home: KEYSTORE_HOME, file: faceRecordFile(checkFaceKey(face), record), plaintext: value.slice() }); return; }
  const { custodyId, fck } = await keyFor(idbName, face);
  try { await sealFaceRecord(idbName, custodyId, fck, record, value, face); } finally { fck.fill(0); }
}

/** Open one record of `face` under its own key; null where none rests. */
export async function readFaceRecord(idbName: string, face: string, record: string): Promise<Uint8Array | null> {
  checkRecordName(record);
  const session = await faceRecordSession(idbName);
  if (session) return faceRecordOfReading(record, await session.ask("record.read", { home: KEYSTORE_HOME, file: faceRecordFile(checkFaceKey(face), record) }));
  const { custodyId, fck } = await keyFor(idbName, face);
  try { return openFaceRecord(idbName, custodyId, fck, record, await browserKeystoreCustodyIo(idbName).read(recordPath(custodyId, record))); } finally { fck.fill(0); }
}

/** Remove one record of `face`, only where it opens under the face's own key; answers whether one stood. */
export async function removeFaceRecord(idbName: string, face: string, record: string): Promise<boolean> {
  checkRecordName(record);
  const session = await faceRecordSession(idbName);
  if (session) return (await session.ask("record.remove", { home: KEYSTORE_HOME, file: faceRecordFile(checkFaceKey(face), record) })) === true;
  const { custodyId, fck } = await keyFor(idbName, face);
  try {
    const io = browserKeystoreCustodyIo(idbName);
    return await io.exclusive(async () => {
      const path = recordPath(custodyId, record);
      const standing = await io.read(path);
      if (standing === null) return false;
      openFaceRecord(idbName, custodyId, fck, record, standing)?.fill(0);
      await io.remove(path);
      return true;
    });
  } finally { fck.fill(0); }
}

/** The records of `face` this thread holds a key for, by name (a census for the house; never a byte). */
export async function faceRecordNames(idbName: string, face: string): Promise<string[]> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act("face.names", [face]);
  const { custodyId, fck } = await keyFor(idbName, face);
  fck.fill(0);
  const prefix = `${FACE_SEALED_PREFIX}${custodyId}/`;
  return (await browserKeystoreCustodyIo(idbName).list()).filter((k) => k.startsWith(prefix) && !k.endsWith(SIDECAR)).map((k) => k.slice(prefix.length)).filter((r) => r !== ANCHOR_RECORD).sort();
}

/**
 * The isolation probe's door, bypassing every router: does the key this thread holds for `keyFace` open the bytes resting at
 * `recordFace`'s record. It hands out no key and no plaintext; the plaintext of an open zero-fills before this answers.
 */
export async function faceKeyOpens(idbName: string, keyFace: string, recordFace: string, record: string): Promise<boolean> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act("face.key-opens", [keyFace, recordFace, record]);
  const { fck } = await keyFor(idbName, keyFace);
  try {
    const entry = await entryOf(idbName, checkFaceName(recordFace));
    if (!entry) return false;
    const carrier = carrierOf(idbName, entry.custodyId, checkRecordName(record));
    const opened = openUnderFck(fck, carrier, await browserKeystoreCustodyIo(idbName).read(carrier.path));
    if (opened.reading !== "opens") return false;
    opened.plaintext.fill(0);
    return true;
  } finally { fck.fill(0); }
}

// ── the bind, the unlock ──────────────────────────────────────────────────────────────────────────

/**
 * Stand `face`'s first slot tree, before its first record: a fresh FCK and custodyId, the route proved to reopen the tree before it
 * lands, the anchor sealed, then the index entry. Leaves the face unlocked on this thread.
 */
export async function bindFirstFaceSlot(idbName: string, face: string, route: CustodyBindRoute): Promise<{ readonly slot: string }> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act("face.bind-first", [face, route]);
  checkFaceName(face);
  if (route.kind === "passkey") throw new FaceCustodyRefused("passkey-alone-refused");
  const io = browserKeystoreCustodyIo(idbName);
  if (await entryOf(idbName, face)) throw new FaceCustodyRefused("already-bound");
  const custodyId = hex(crypto.getRandomValues(new Uint8Array(16)));
  const fck = mintFck();
  const tree = await bindSlot(null, fck, { t: 1, pins: [custodyPinOf(route)] }, nobleKdf);
  const slot = tree.slots[0]!.id;
  const back = decodeSlotTree(encodeSlotTree(tree));
  if (back.reading !== "readable") throw new Error("[browser-face-custody] the bound tree does not read back; nothing was written");
  const proved = await openTreeKey(back.tree, credentialsOf([route]), nobleKdf);
  if (proved.reading !== "opens" || !treeKeyEquals(proved.treeKey, fck)) throw new Error("[browser-face-custody] the route does not reopen the tree it just bound; nothing was written");
  proved.treeKey.fill(0);
  await io.exclusive(async () => {
    if ((await io.read(treePath(custodyId))) !== null) throw new Error("[browser-face-custody] a tree already rests at a freshly minted custodyId");
    await io.write(treePath(custodyId), encodeSlotTree(tree));
  });
  await sealFaceRecord(idbName, custodyId, fck, ANCHOR_RECORD, enc(face));
  const group = await groupDigest(face);
  await io.exclusive(async () => {
    const entries = await readIndex(idbName);
    if (entries.some((e) => e.group === group && !e.removed)) throw new FaceCustodyRefused("already-bound");
    await writeIndex(idbName, [...entries, { group, custodyId }]);
  });
  seat(idbName, face, custodyId, fck);
  return { slot };
}

/**
 * Stand a founding face's tree before its PersonaGroup exists: a fresh FCK and custodyId, the route proved to reopen the tree before
 * it lands, no anchor and no index entry. The key seats on this thread under the answered key (`unnamed:<custodyId>`), and every record
 * door takes that key as the face until `nameFace` names it.
 */
export async function standUnnamedFace(idbName: string, route: CustodyBindRoute): Promise<{ readonly face: string; readonly slot: string }> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act("face.stand-unnamed", [route]);
  if (route.kind === "passkey") throw new FaceCustodyRefused("passkey-alone-refused");
  const io = browserKeystoreCustodyIo(idbName);
  const custodyId = hex(crypto.getRandomValues(new Uint8Array(16)));
  const fck = mintFck();
  const tree = await bindSlot(null, fck, { t: 1, pins: [custodyPinOf(route)] }, nobleKdf);
  const back = decodeSlotTree(encodeSlotTree(tree));
  if (back.reading !== "readable") throw new Error("[browser-face-custody] the bound tree does not read back; nothing was written");
  const proved = await openTreeKey(back.tree, credentialsOf([route]), nobleKdf);
  if (proved.reading !== "opens" || !treeKeyEquals(proved.treeKey, fck)) throw new Error("[browser-face-custody] the route does not reopen the tree it just bound; nothing was written");
  proved.treeKey.fill(0);
  await io.exclusive(async () => {
    if ((await io.read(treePath(custodyId))) !== null) throw new Error("[browser-face-custody] a tree already rests at a freshly minted custodyId");
    await io.write(treePath(custodyId), encodeSlotTree(tree));
  });
  const face = `${UNNAMED}${custodyId}`;
  seat(idbName, face, custodyId, fck);
  return { face, slot: tree.slots[0]!.id };
}

/** The one unnamed founding face this thread holds for the store, or null. */
export function heldUnnamedFace(idbName: string): string | null {
  const unnamed = seatedEntries(idbName).map(([k]) => k).filter((k) => k.startsWith(UNNAMED));
  return unnamed.length === 1 ? unnamed[0]! : null;
}

/** Name an unnamed founding face by the PersonaGroup its ceremony minted: the anchor seals and the key reseats. `listFace` lays its line. */
export async function nameFace(idbName: string, unnamed: string, face: string): Promise<void> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act("face.name", [unnamed, face]);
  checkFaceName(face);
  if (face.startsWith(UNNAMED)) throw new FaceCustodyRefused("face-absent", undefined, "a PersonaGroup names the face");
  const held = seated.get(idbName)?.get(unnamed);
  if (!unnamed.startsWith(UNNAMED) || !held) throw new FaceCustodyRefused("face-locked", undefined, "no unnamed face stands on this thread under that key");
  const io = browserKeystoreCustodyIo(idbName);
  const group = await groupDigest(face);
  await sealFaceRecord(idbName, held.custodyId, held.fck, ANCHOR_RECORD, enc(face));
  await io.exclusive(async () => {
    const entries = await readIndex(idbName);
    if (entries.some((e) => e.group === group && !e.removed)) throw new FaceCustodyRefused("already-bound");
  });
  seated.get(idbName)!.delete(unnamed);
  seat(idbName, face, held.custodyId, held.fck);
}

/** Lay a named face's line in the index, its making's last act: from here on the browser lists it and its own passphrase opens it. */
export async function listFace(idbName: string, face: string): Promise<void> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act("face.list", [face]);
  const held = seated.get(idbName)?.get(checkFaceName(face));
  if (!held) throw new FaceCustodyRefused("face-locked", undefined, "no named face stands on this thread under that key");
  const group = await groupDigest(face);
  await browserKeystoreCustodyIo(idbName).exclusive(async () => {
    const entries = await readIndex(idbName);
    if (entries.some((e) => e.group === group && !e.removed)) throw new FaceCustodyRefused("already-bound");
    await writeIndex(idbName, [...entries, { group, custodyId: held.custodyId }]);
  });
}

/**
 * Finish the line of each face a making left between its boot record and its index line. The key that making seated still stands
 * (a keeper outlives the vessel that died), so the face reads whole but for its line; once that key goes, no list would lead to it.
 */
export async function listUnlistedFaces(idbName: string, faces: readonly string[]): Promise<void> {
  for (const face of faces) if (faceCustodyHeld(idbName, face) && !(await entryOf(idbName, face)) && await faceTreeStands(idbName, face)) await listFace(idbName, face);
}

export type FaceCustodyUnlock =
  | { readonly reading: "opens"; readonly slot: string }
  | { readonly reading: "no-slot-opens"; readonly notes: readonly string[] };

/** Open `face`'s tree with the presented routes, check its anchor against the face, and seat its key. Never throws on a route. */
export async function unlockFaceCustody(idbName: string, face: string, routes: readonly CustodyRoute[]): Promise<FaceCustodyUnlock> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act("face.unlock", [face, routes]);
  const credentials = credentialsOf(routes);
  checkFaceName(face);
  const entry = await entryOf(idbName, face);
  if (!entry) throw new FaceCustodyRefused("no-custody-slot");
  const reading = decodeSlotTree(await browserKeystoreCustodyIo(idbName).read(treePath(entry.custodyId)));
  if (reading.reading === "absent") throw new FaceCustodyRefused("no-custody-slot");
  if (reading.reading === "unreadable") throw new FaceCustodyRefused("tree-unreadable", undefined, reading.why);
  const opened = await openTreeKey(reading.tree, credentials, nobleKdf);
  if (opened.reading !== "opens") return { reading: "no-slot-opens", notes: opened.notes };
  // THE INDEX ROUTES AND NEVER DECIDES: the anchor under the opened key names the face's PersonaGroup.
  let anchor: Uint8Array | null = null;
  try { anchor = openFaceRecord(idbName, entry.custodyId, opened.treeKey, ANCHOR_RECORD, await browserKeystoreCustodyIo(idbName).read(recordPath(entry.custodyId, ANCHOR_RECORD))); } catch { anchor = null; }
  const named = anchor === null ? null : new TextDecoder().decode(anchor);
  anchor?.fill(0);
  if (named !== face) { opened.treeKey.fill(0); throw new FaceCustodyRefused("face-index-mismatch"); }
  seat(idbName, face, entry.custodyId, opened.treeKey);
  return { reading: "opens", slot: opened.slot };
}

// ── the clear ─────────────────────────────────────────────────────────────────────────────────────

export const CLEAR_FACE_QUESTION =
  "Remove this face's custody from this browser? Its slot tree and every record sealed under it leave this browser, and nothing here opens them again.";

export type FaceCustodyClear =
  | { readonly reading: "cleared"; readonly records: number }
  | { readonly reading: "asked" }
  | { readonly reading: "no-slot-opens"; readonly notes: readonly string[] };

/** Clear ONE face's custody: a route that opens that face's tree and a person's yes; every other face stands untouched. */
export async function clearFaceCustody(idbName: string, face: string | null, routes: readonly CustodyRoute[], confirm: ConfirmDoor): Promise<FaceCustodyClear> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeperClear(keeper, "face.clear", [face, routes], confirm);
  const credentials = credentialsOf(routes);
  const named = checkFaceName(face);
  const entry = await entryOf(idbName, named);
  if (!entry) throw new FaceCustodyRefused("no-custody-slot");
  const io = browserKeystoreCustodyIo(idbName);
  const reading = decodeSlotTree(await io.read(treePath(entry.custodyId)));
  if (reading.reading !== "readable") throw new FaceCustodyRefused("tree-unreadable");
  const opened = await openTreeKey(reading.tree, credentials, nobleKdf);
  if (opened.reading !== "opens") return { reading: "no-slot-opens", notes: opened.notes };
  // THE INDEX ROUTES AND NEVER DECIDES: the sealed anchor under the opened key names the face the clear removes, before any byte goes.
  let anchor: Uint8Array | null = null;
  try { anchor = openFaceRecord(idbName, entry.custodyId, opened.treeKey, ANCHOR_RECORD, await io.read(recordPath(entry.custodyId, ANCHOR_RECORD))); } catch { anchor = null; }
  opened.treeKey.fill(0);
  const anchored = anchor === null ? null : new TextDecoder().decode(anchor);
  anchor?.fill(0);
  if (anchored !== named) throw new FaceCustodyRefused("face-index-mismatch");
  // THE FACE'S ROOT GOES WITH IT: the ward filed under this face's tree (`ward/root/<custodyId>/…`), its roster line under the place tree,
  // and its ward key's records (`ward/sign/<G>/…`). The roster needs the place tree open, so a locked one refuses before the ask.
  const wardPrefix = wardRootRecordsOf(entry.custodyId).prefix;
  const warded = (await io.list()).some((r) => r.startsWith(wardPrefix));
  if (warded) {
    const place = await readBrowserCustody(idbName);
    if (place.reading === "sealed" && !place.unlocked) throw new BrowserCustodyRefused("sealed-locked", idbName, PERSONA_ROSTER_RECORD);
  }
  if (!confirm(CLEAR_FACE_QUESTION)) return { reading: "asked" };
  if (warded) {
    await withCustodyRecords(idbName, async (act) => {
      const raw = await act.read(PERSONA_ROSTER_RECORD) as { roots?: readonly { readonly tree: string }[] } | undefined;
      if (raw?.roots?.some((l) => l.tree === entry.custodyId)) await act.write(PERSONA_ROSTER_RECORD, { roots: raw.roots.filter((l) => l.tree !== entry.custodyId) });
      // THE PATH NAMES THE FACE: a clear torn partway leaves records under this tree, and the clear run again finds them standing.
      for (const r of await io.list()) if (r.startsWith(wardPrefix)) await io.remove(r);
    });
  }
  return { reading: "cleared", records: await removeFaceTree(idbName, named, entry.custodyId) };
}

/**
 * A face whose home another face took over leaves the index, its place naming that one. Its tree and every sealed record rest where they
 * lie. Both must stand open, so nobody retires a face they cannot open.
 */
export async function retireFaceCustody(idbName: string, older: string, newer: string): Promise<void> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) { await keeper.act("face.retire", [older, newer]); return; }
  const from = seatedCustodyId(idbName, checkFaceName(older)), into = seatedCustodyId(idbName, checkFaceName(newer));
  if (from === undefined || into === undefined || from === into) throw new FaceCustodyRefused("face-locked");
  await browserKeystoreCustodyIo(idbName).exclusive(async () => {
    // One step always: a place that named the leaving face names its successor.
    await writeIndex(idbName, (await readIndex(idbName)).map((e) => e.custodyId === from ? { group: e.group, custodyId: from, removed: true as const, into } : e.into === from ? { ...e, into } : e));
  });
  lockFaceCustody(idbName, older);
}

/** Remove one face's ward key, its sealed records, then its tree and its index line: the one removal both the clear and the drop run. */
async function removeFaceTree(idbName: string, named: string, custodyId: string): Promise<number> {
  const io = browserKeystoreCustodyIo(idbName);
  for (const r of await io.list()) if (r.startsWith(`${WARD_RECORD_PREFIX}sign/${named}/`)) await io.remove(r);
  const records = await io.exclusive(async () => {
    const prefix = `${FACE_SEALED_PREFIX}${custodyId}/`;
    const mine = (await io.list()).filter((r) => r.startsWith(prefix));
    for (const r of mine) await io.remove(r);
    await io.remove(treePath(custodyId));
    const entries = await readIndex(idbName);
    await writeIndex(idbName, entries.map((e) => e.custodyId === custodyId ? { group: e.group, custodyId: e.custodyId, removed: true as const } : e));
    return mine.length;
  });
  lockFaceCustody(idbName, named);
  return records;
}

/**
 * Drop the tree of a face that never stood here, with no route: a person who forgot its passphrase leaves by this door. Record names
 * rest clear, so the drop reads what the tree holds without opening it: a root's ward, or a record whose first segment `minted`
 * does not name, refuses `face-holds-more` before any byte goes. The caller answers that the face never stood.
 */
export async function dropUnstoodFace(idbName: string, face: string, minted: readonly string[]): Promise<void> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) { await keeper.act("face.drop-unstood", [face, minted]); return; }
  const named = checkFaceName(face);
  const entry = await entryOf(idbName, named);
  if (!entry) return;
  const prefix = `${FACE_SEALED_PREFIX}${entry.custodyId}/`;
  for (const r of await browserKeystoreCustodyIo(idbName).list()) {
    if (r.startsWith(wardRootRecordsOf(entry.custodyId).prefix)) throw new FaceCustodyRefused("face-holds-more");
    if (!r.startsWith(prefix)) continue;
    const head = r.slice(prefix.length).replace(SIDECAR, "").split("/")[0]!;
    if (head !== ANCHOR_RECORD && !minted.includes(head)) throw new FaceCustodyRefused("face-holds-more", head);
  }
  await removeFaceTree(idbName, named, entry.custodyId);
}
