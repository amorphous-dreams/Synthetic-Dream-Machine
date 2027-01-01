/**
 * share-acts: what one device's share lines ask of a wiki's lock.
 *
 * ONLY AN ACT OPENS, NARROWS OR ENDS. A share acts for a face, a face stands on many devices, and each device holds its own lines. So a
 * line this device lacks says "not heard here", never "no", and the lock alone says who sits on it.
 *
 * THE LINES ARE READ AGAINST THIS DEVICE'S OWN LAST LANDING, never against the lock. A name that came or left since then, by the command
 * or by a hand in the file, counts as an act. A line that stands as it landed asks for nothing, so a device that slept seats nobody
 * whom another device has sent away.
 *
 * THE HOUSEHOLD READS A WIKI WHERE ITS MAKER'S BOOK SAYS SO. The book names no face: it says "household", and each device answers with the
 * faces that stand on it. A book that says nothing leaves the wiki with its maker.
 *
 * Pure: no document, no disk, no clock.
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import { parseShareFilter, shareEntryKey, type ShareEntry } from "./share-config.js";

/** One name a line gives a seat, or ends one for; `*` stands for every face on this device. */
export interface ShareAct { readonly share: string; readonly who: string; readonly does: "read" | "write" | "end" }

/** Each entry's names as a landing last left them, by `shareEntryKey`. */
export type LandedShares = ReadonlyMap<string, Pick<ShareEntry, "read" | "write">>;

const rights = ({ read, write }: Pick<ShareEntry, "read" | "write">): Map<string, "read" | "write"> => {
  const names = (filter: string): string[] => { const { all, names: each } = parseShareFilter(filter); return [...(all ? ["*"] : []), ...each]; };
  return new Map([...names(read).map((who) => [who, "read"] as const), ...names(write).map((who) => [who, "write"] as const)]);
};

/** What changed in the lines since this device's last landing. No lines (`null`: a file gone or torn) ask for nothing. */
export function shareActs(lines: readonly ShareEntry[] | null, landed: LandedShares): readonly ShareAct[] {
  if (lines === null) return [];
  const asked = new Map(lines.map((entry) => [shareEntryKey(entry), rights(entry)])), acts: ShareAct[] = [];
  for (const share of [...new Set([...landed.keys(), ...asked.keys()])].sort()) {
    const wants = asked.get(share) ?? new Map<string, "read" | "write">(), had = landed.has(share) ? rights(landed.get(share)!) : new Map<string, "read" | "write">();
    for (const who of [...new Set([...had.keys(), ...wants.keys()])].sort()) {
      const does = wants.get(who) ?? "end";
      if (had.get(who) !== wants.get(who)) acts.push({ share, who, does });
    }
  }
  return acts;
}

/** Who sits on a lock with no line of this device naming them: another device seated them, and a landing says so and moves nothing. */
export const seatedElsewhere = (seated: Iterable<string>, entry: Pick<ShareEntry, "read" | "write"> | undefined): string[] => {
  const named = entry === undefined ? new Map<string, unknown>() : rights(entry);
  return named.has("*") ? [] : [...seated].filter((who) => !named.has(who)).sort();
};
