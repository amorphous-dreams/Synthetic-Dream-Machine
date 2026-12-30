/**
 * hive-waits — sealed files a full store refused, held in this process until the store takes them.
 *
 * A LOCK NEVER WAITS ON THE DISK, AND NO WORD FALLS WITH ITS KEY. Sealing a word asks the face's key, and writing it asks none. So a
 * lock lets that face's hive HOLD (`holdHive`) while it closes: whatever the store refuses then stays here, sealed, and the key goes. It
 * opens for nobody until the face lights. A hive that holds nothing refuses a failed write to its caller, who still owes the word.
 *
 * ONE LAYER OVER EVERY STORE. A node's files and a browser's IndexedDB each hand over their plain rests, and `holdingRests` stands over
 * them. A hive that closed with files waiting keeps its store open beneath, with that store's own lock, so nobody else moves the archive
 * meanwhile; whoever opens it here again takes the same store on and reads what waits.
 *
 * A SECOND PLACE BESIDE THE STORE (`seatHiveOverflow`), where a vessel has one with room of its own: each file that waits here rests there
 * too, from its refusal on, so the words outlive this process. The next opening takes them up as waiting files, and each leaves that place
 * once the store itself took it. An archive says which one it was meant to follow, and lands over that one alone: a process may end
 * after a newer archive rested and before the older copy left, and the older one laid over it would lose keys.
 *
 * NO CLOCK. What waits lands ahead of the hive's own next write, at any other hive's write that lands, as the hive opens again and as
 * the vessel ends (`landHiveWaits`). The key archive lands first, since the words sealed after it open by it.
 */
import { base64UrlDecode, base64UrlEncode, sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { Fold } from "./hive-backend.js";
import type { HiveRests } from "./vessel-hives.js";

/** A write the store turns down for another cause than room (a bad name, an archive another hand moved): waiting would land it no sooner. */
export class NeverRests extends Error { override readonly name = "NeverRests"; }

/** The place beside the store. It keeps one text by hive and path, and rejects where it takes none. */
export interface HiveOverflow {
  read(hive: string): Promise<readonly (readonly [path: string, text: string])[]>;
  keep(hive: string, path: string, text: string): Promise<void>;
  drop(hive: string, path: string): Promise<void>;
}
let overflow: HiveOverflow | null = null;
/** Seat the place beside this process's stores, ahead of the first opening; null seats none. */
export const seatHiveOverflow = (place: HiveOverflow | null): void => { overflow = place; };

type Held = Uint8Array | Fold | true;
/** One waiting file. `kept`: whether the place beside the store holds it too; unset while that place still answers. */
interface Waiting { readonly held: Held; readonly land: () => Promise<void>; kept?: boolean }
/** One hive's waiting files, by path, in the order they came. `closed` stands once its last reader left. */
interface Waits { readonly who: string; readonly rests: HiveRests; readonly files: Map<string, Waiting>; closed: boolean; turn: Promise<void>; beside: Promise<void> }

const waits = new Map<string, Waits>(), holds = new Map<string, string>(), hears = new Set<() => void>();
const moved = (): void => { for (const hear of [...hears]) hear(); };
/** Hear each file that starts to wait and each that lands or leaves (`hiveWaits` moved); answers the hand that stops hearing. */
export const onHiveWaits = (hear: () => void): (() => void) => { hears.add(hear); return () => { hears.delete(hear); }; };
const ARCHIVE = "archive";

/** From here on this hive keeps what its store refuses, through any closing and opening, until `endHold`. `who` names whose words they read as, for the line a stopping vessel says. */
export const holdHive = (hive: string, who: string): void => { holds.set(hive, who); };
/** A refused write goes back to its caller again; what already waits still waits. */
export const endHold = (hive: string): void => { holds.delete(hive); };
/** The store itself left (a person cleared it): nothing waits for it any more. */
export const forgetHive = (hive: string): void => {
  const held = waits.get(hive);
  holds.delete(hive);
  if (!held) return;
  for (const path of held.files.keys()) leaves(hive, held, path);
  waits.delete(hive);
  moved();
};

const printOf = (archive: Uint8Array | null): string => archive === null ? "none" : sha256HexBytesSync(archive);
/** Rest one waiting file beside the store, in this hive's own order of keeps and drops. */
function keepBeside(hive: string, held: Waits, path: string, one: Waiting): void {
  const place = overflow;
  if (place === null) { one.kept = false; return; }
  held.beside = held.beside.then(async () => {
    if (held.files.get(path) !== one) return;   // it landed, or a newer one took its place
    try {
      const text = one.held === true ? "" : one.held instanceof Uint8Array ? base64UrlEncode(one.held) : JSON.stringify(one.held);
      await place.keep(hive, path, path === ARCHIVE ? `${printOf(await held.rests.archive.read())} ${text}` : text);
      one.kept = true;
    } catch { one.kept = false; }
    moved();
  });
}
/** The store holds this file now, or nobody wants it any more: its copy beside the store leaves. */
function leaves(hive: string, held: Waits, path: string): void {
  const place = overflow;
  if (place !== null) held.beside = held.beside.then(() => held.files.has(path) ? undefined : place.drop(hive, path)).catch(() => {});
}
/** What an earlier process left beside this store, as files that wait again. */
async function takeUp(hive: string, rests: HiveRests): Promise<void> {
  const place = overflow, left = place === null ? [] : await place.read(hive).catch(() => []);
  if (place === null || left.length === 0) return;
  const files = new Map<string, Waiting>();
  for (const [path, text] of left) {
    const [shelf, store = "", name = ""] = path.split("/");
    const wait = (held: Held, land: () => Promise<void>): void => { files.set(path, { held, land, kept: true }); };
    if (path === ARCHIVE) {
      const [follows, sealed = ""] = text.split(" "), bytes = base64UrlDecode(sealed);
      if (follows === printOf(await rests.archive.read())) wait(bytes, () => rests.archive.swap(bytes)); else await place.drop(hive, path).catch(() => {});
    }
    else if (shelf === "pieces") { const bytes = base64UrlDecode(text); wait(bytes, () => rests.pieces.write(store, name, bytes)); }
    else if (shelf === "folds") { const fold = JSON.parse(text) as Fold; wait(fold, () => rests.folds.write(store, fold)); }
    else if (shelf === "locks") wait(true, () => rests.locks.add(store, name));
  }
  if (files.size === 0) return;
  const held: Waits = { who: holds.get(hive) ?? "an earlier sitting", rests, files, closed: false, turn: Promise.resolve(), beside: Promise.resolve() };
  waits.set(hive, held);
  moved();
  await pour(hive, held).catch(() => {});
}

/** Land one hive's waiting files in its own turn; rejects at the first the store refuses, and keeps that one and all behind it. */
function pour(hive: string, held: Waits): Promise<void> {
  const act = held.turn.then(async () => {
    for (const path of [ARCHIVE, ...held.files.keys()]) {
      const one = held.files.get(path);
      if (one === undefined) continue;
      await one.land();
      if (held.files.get(path) === one) { held.files.delete(path); leaves(hive, held, path); }
    }
    if (held.files.size > 0 || waits.get(hive) !== held) return;
    if (held.closed) await held.rests.close();
    waits.delete(hive);
    moved();
  });
  held.turn = act.catch(() => {});
  return act;
}

/** Write one file of a hive, `land`, behind whatever waits there. Refused, it waits where the hive holds, and rejects where it does not. */
async function landOrWait(hive: string, rests: HiveRests, path: string, held: Held, land: () => Promise<void>): Promise<void> {
  const before = waits.get(hive);
  try {
    // A newer archive says all the waiting one says, so it takes that one's place and lands in the same turn.
    if (before && path === ARCHIVE) { before.files.set(path, { held, land }); await pour(hive, before); }
    else { if (before) await pour(hive, before); await land(); }
  }
  catch (error) {
    const who = holds.get(hive);
    if (who === undefined || error instanceof NeverRests) throw error;
    const at = waits.get(hive) ?? { who, rests, files: new Map(), closed: false, turn: Promise.resolve(), beside: Promise.resolve() };
    waits.set(hive, at);
    const one: Waiting = { held, land };
    at.files.set(path, one);
    keepBeside(hive, at, path, one);
    moved();
    return;
  }
  const at = waits.get(hive);
  if (at?.files.delete(path)) { leaves(hive, at, path); if (at.files.size === 0) void pour(hive, at).catch(() => {}); }
  if (waits.size > 0) void landHiveWaits();   // this store took a write: the others may land too
}

/** Open a hive's rests with this layer over them. `hive` names its store alone in this process: a folder, or a database. */
export async function holdingRests(hive: string, open: () => Promise<HiveRests>): Promise<HiveRests> {
  const left = waits.get(hive);
  if (left) await pour(hive, left).catch(() => {});
  // A store that closed with files waiting still stands open: this opening takes it on.
  const again = left?.closed === true && waits.get(hive) === left;
  if (again) left.closed = false;
  const rests = again ? left.rests : await open();
  if (!again) await takeUp(hive, rests);
  const at = (path: string): Held | undefined => waits.get(hive)?.files.get(path)?.held;
  /** Every waiting file of one shelf, by the name beneath it. */
  const under = (shelf: string): [string, Held][] => [...waits.get(hive)?.files ?? []].flatMap(([path, { held }]): [string, Held][] => path.startsWith(`${shelf}/`) ? [[path.slice(shelf.length + 1), held]] : []);
  /** Writes on their way: a close lets each land or wait first. */
  const going = new Set<Promise<void>>();
  const put = (path: string, held: Held, land: () => Promise<void>): Promise<void> => {
    const act = landOrWait(hive, rests, path, held, land), over = act.then(() => {}, () => {}).finally(() => { going.delete(over); });
    going.add(over);
    return act;
  };
  /** A dropped shelf's waiting files leave ahead of the shelf, so no copy beside the store brings one back. */
  const forget = async (shelf: string): Promise<void> => {
    const held = waits.get(hive);
    for (const [name] of under(shelf)) { held!.files.delete(`${shelf}/${name}`); leaves(hive, held!, `${shelf}/${name}`); }
    await held?.beside;
  };
  let closing: Promise<void> | undefined;
  return {
    archive: {
      read: async () => { const resting = await rests.archive.read(); return (at(ARCHIVE) as Uint8Array | undefined)?.slice() ?? resting; },
      swap: (next) => { const own = next.slice(); return put(ARCHIVE, own, () => rests.archive.swap(own)); },
    },
    pieces: {
      names: async (store) => [...new Set([...await rests.pieces.names(store), ...under(`pieces/${store}`).map(([name]) => name)])],
      read: async (store, piece) => (at(`pieces/${store}/${piece}`) as Uint8Array | undefined)?.slice() ?? await rests.pieces.read(store, piece),
      write: (store, piece, bytes) => { const own = bytes.slice(); return put(`pieces/${store}/${piece}`, own, () => rests.pieces.write(store, piece, own)); },
      waits: (stores) => stillWaits(hive, stores),
      drop: async (store) => { await forget(`pieces/${store}`); await rests.pieces.drop(store); },
    },
    folds: {
      read: async (store) => { const waiting = under(`folds/${store}`), names = new Set(waiting.map(([name]) => name)); return [...(await rests.folds.read(store)).filter((fold) => !names.has(fold.name)), ...waiting.map(([, fold]) => fold as Fold)]; },
      write: (store, fold) => put(`folds/${store}/${fold.name}`, fold, () => rests.folds.write(store, fold)),
      drop: async (store) => { await forget(`folds/${store}`); await rests.folds.drop(store); },
    },
    locks: {
      all: async () => { const out = await rests.locks.all(), said = new Set(out.map((pair) => pair.join("/"))); return [...out, ...under("locks").flatMap(([path]) => said.has(path) ? [] : [path.split("/") as [string, string]])]; },
      add: (store, lock) => put(`locks/${store}/${lock}`, true, () => rests.locks.add(store, lock)),
    },
    /** The store closes now, or once the last waiting file landed. */
    close: () => closing ??= (async () => {
      await Promise.all(going);
      const held = waits.get(hive);
      if (!held) { await rests.close(); return; }
      held.closed = true;
      await pour(hive, held).catch(() => {});
    })(),
  };
}

/** Try this hive's waiting files once more; answers the store's reason where any of these documents' (all, unnamed) still waits, or null. */
async function stillWaits(hive: string, stores?: readonly string[]): Promise<string | null> {
  const held = waits.get(hive);
  if (!held) return null;
  const why = await pour(hive, held).then(() => "", (error: unknown) => error instanceof Error ? error.message : String(error));
  return [...held.files.keys()].some((path) => stores === undefined || stores.includes(path.split("/")[1] ?? "")) ? why : null;
}

/** Try every hive's waiting files once more; answers whose still wait, and how many. */
export async function landHiveWaits(): Promise<readonly { readonly who: string; readonly files: number }[]> {
  await Promise.all([...waits].map(([hive, held]) => pour(hive, held).catch(() => {})));
  return hiveWaits();
}
/** Whose sealed files wait here now, and how many. */
export const hiveWaits = (hives?: readonly string[]): readonly { readonly who: string; readonly files: number }[] =>
  [...waits].filter(([hive, held]) => held.files.size > 0 && (hives === undefined || hives.includes(hive))).map(([, held]) => ({ who: held.who, files: held.files.size }));
/** Where the waiting files rest meanwhile: `kept` beside the store, every one; `memory` where that place refused any; `asking` until it answered for each. */
export function hiveWaitsRest(): "kept" | "memory" | "asking" {
  const files = [...waits.values()].flatMap((held) => [...held.files.values()]);
  return files.some(({ kept }) => kept === false) ? "memory" : files.some(({ kept }) => kept === undefined) ? "asking" : "kept";
}
