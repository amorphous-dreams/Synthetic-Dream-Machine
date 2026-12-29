/**
 * hive-waits — sealed files a full disk refused, held in this process until the disk takes them.
 *
 * A LOCK NEVER WAITS ON THE DISK, AND NO WORD FALLS WITH ITS KEY. Sealing a word asks the face's key, and writing it asks none. So a
 * lock lets that face's hive HOLD (`holdHive`) while it closes: whatever the disk refuses then stays here, sealed, and the key goes. It
 * opens for nobody until the face lights. A hive that holds nothing refuses a failed write to its caller, who still owes the word.
 *
 * NO CLOCK. What waits lands ahead of the hive's own next write, at any other hive's write that lands, as the hive opens again and as
 * the vessel ends (`landHiveWaits`). The key archive lands first, since the words sealed after it open by it. A hive that opens while
 * some still waits reads it from here. Its file lock stays held meanwhile, so no other process moves the archive beneath it.
 */

/** One hive's waiting files, by path, in the order they came. `leave` stands where the hive closed: its file lock, let go once all landed. */
interface Waits { readonly who: string; readonly archive: string; readonly files: Map<string, { readonly bytes: string | Uint8Array; readonly land: () => Promise<void> }>; leave: (() => Promise<void>) | null; turn: Promise<void> }

const waits = new Map<string, Waits>(), holds = new Map<string, string>();

/** From here on this hive keeps what the disk refuses, through any closing and opening, until `endHold`. `who` names whose words they read as, for the line a stopping vessel says. */
export const holdHive = (dir: string, who: string): void => { holds.set(dir, who); };
/** A refused write goes back to its caller again; what already waits still waits. */
export const endHold = (dir: string): void => { holds.delete(dir); };

/** The bytes waiting at a path, or undefined. */
export const waitingAt = (dir: string, path: string): string | Uint8Array | undefined => waits.get(dir)?.files.get(path)?.bytes;
/** Every waiting path of one hive. */
export const waitingPaths = (dir: string): readonly string[] => [...waits.get(dir)?.files.keys() ?? []];
/** Try this hive's waiting files once more; answers the disk's reason where any under these folders still waits, or null. */
export async function stillWaits(dir: string, under: readonly string[]): Promise<string | null> {
  const held = waits.get(dir);
  if (!held) return null;
  const why = await pour(dir, held).then(() => "", (error: unknown) => error instanceof Error ? error.message : String(error));
  return [...held.files.keys()].some((path) => under.some((folder) => path.startsWith(`${folder}/`))) ? why : null;
}
/** Let go of what waits under a path: its store left. */
export function forgetWaits(dir: string, under: string): void { const files = waits.get(dir)?.files; for (const path of files?.keys() ?? []) if (path.startsWith(`${under}/`)) files!.delete(path); }

/** Land one hive's waiting files in its own turn; rejects at the first the disk refuses, and keeps that one and all behind it. */
function pour(dir: string, held: Waits): Promise<void> {
  const act = held.turn.then(async () => {
    for (const path of [held.archive, ...held.files.keys()]) {
      const one = held.files.get(path);
      if (one === undefined) continue;
      await one.land();
      if (held.files.get(path) === one) held.files.delete(path);
    }
    if (held.files.size > 0 || waits.get(dir) !== held) return;
    const leave = held.leave;
    held.leave = null;
    await leave?.();
    waits.delete(dir);
  });
  held.turn = act.catch(() => {});
  return act;
}

/** Write one file of a hive, `land`, behind whatever waits there. Refused, it waits where the hive holds, and rejects where it does not. */
export async function landOrWait(dir: string, archive: string, path: string, bytes: string | Uint8Array, land: () => Promise<void>): Promise<void> {
  const before = waits.get(dir);
  try {
    // A newer archive says all the waiting one says, so it takes that one's place and lands in the same turn.
    if (before && path === archive) { before.files.set(path, { bytes: bytes.slice() as Uint8Array, land }); await pour(dir, before); }
    else { if (before) await pour(dir, before); await land(); }
  }
  catch (error) {
    const who = holds.get(dir);
    if (who === undefined) throw error;
    let held = waits.get(dir);
    if (!held) { held = { who, archive, files: new Map(), leave: null, turn: Promise.resolve() }; waits.set(dir, held); }
    held.files.set(path, { bytes: typeof bytes === "string" ? bytes : bytes.slice(), land });
    return;
  }
  const held = waits.get(dir);
  if (held?.files.delete(path) && held.files.size === 0) void pour(dir, held).catch(() => {});
  if (waits.size > 0) void landHiveWaits();   // this disk took a write: the others may land too
}

/** A hive closes: its lock leaves now, or once the last waiting file landed. */
export async function leaveHive(dir: string, leave: () => Promise<void>): Promise<void> {
  const held = waits.get(dir);
  if (!held) return leave();
  held.leave = leave;
  await pour(dir, held).catch(() => {});
}
/** The lock of a hive that closed with files waiting, for whoever opens it here again; null where none waits. */
export async function rejoinHive(dir: string): Promise<(() => Promise<void>) | null> {
  const held = waits.get(dir);
  if (!held) return null;
  await pour(dir, held).catch(() => {});
  const leave = held.leave;
  held.leave = null;
  return leave;
}

/** Try every hive's waiting files once more; answers whose still wait, and how many. */
export async function landHiveWaits(): Promise<readonly { readonly who: string; readonly files: number }[]> {
  await Promise.all([...waits].map(([dir, held]) => pour(dir, held).catch(() => {})));
  return hiveWaits();
}
/** Whose sealed files wait here now, and how many. */
export const hiveWaits = (dirs?: readonly string[]): readonly { readonly who: string; readonly files: number }[] =>
  [...waits].filter(([dir, held]) => held.files.size > 0 && (dirs === undefined || dirs.includes(dir))).map(([, held]) => ({ who: held.who, files: held.files.size }));
