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
 * NO CLOCK. What waits lands ahead of the hive's own next write, at any other hive's write that lands, as the hive opens again and as
 * the vessel ends (`landHiveWaits`). The key archive lands first, since the words sealed after it open by it.
 */
import type { Fold } from "./hive-backend.js";
import type { HiveRests } from "./vessel-hives.js";

/** A write the store turns down for another cause than room (a bad name, an archive another hand moved): waiting would land it no sooner. */
export class NeverRests extends Error { override readonly name = "NeverRests"; }

type Held = Uint8Array | Fold | true;
/** One hive's waiting files, by path, in the order they came. `closed` stands once its last reader left. */
interface Waits { readonly who: string; readonly rests: HiveRests; readonly files: Map<string, { readonly held: Held; readonly land: () => Promise<void> }>; closed: boolean; turn: Promise<void> }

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
export const forgetHive = (hive: string): void => { holds.delete(hive); if (waits.delete(hive)) moved(); };

/** Land one hive's waiting files in its own turn; rejects at the first the store refuses, and keeps that one and all behind it. */
function pour(hive: string, held: Waits): Promise<void> {
  const act = held.turn.then(async () => {
    for (const path of [ARCHIVE, ...held.files.keys()]) {
      const one = held.files.get(path);
      if (one === undefined) continue;
      await one.land();
      if (held.files.get(path) === one) held.files.delete(path);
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
    const at = waits.get(hive) ?? { who, rests, files: new Map(), closed: false, turn: Promise.resolve() };
    waits.set(hive, at);
    at.files.set(path, { held, land });
    moved();
    return;
  }
  const at = waits.get(hive);
  if (at?.files.delete(path) && at.files.size === 0) void pour(hive, at).catch(() => {});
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
  const forget = (shelf: string): void => { for (const [name] of under(shelf)) waits.get(hive)!.files.delete(`${shelf}/${name}`); };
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
      drop: (store) => { forget(`pieces/${store}`); return rests.pieces.drop(store); },
    },
    folds: {
      read: async (store) => { const waiting = under(`folds/${store}`), names = new Set(waiting.map(([name]) => name)); return [...(await rests.folds.read(store)).filter((fold) => !names.has(fold.name)), ...waiting.map(([, fold]) => fold as Fold)]; },
      write: (store, fold) => put(`folds/${store}/${fold.name}`, fold, () => rests.folds.write(store, fold)),
      drop: (store) => { forget(`folds/${store}`); return rests.folds.drop(store); },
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
