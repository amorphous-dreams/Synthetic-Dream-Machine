/**
 * landed-shares: what this device's own landings last seated, resting in its vessel state (`LandedMemory`).
 *
 * THE MEMORY STAYS ON THIS DEVICE. It says which of its lines changed since it last acted, and never who sits on a lock: the
 * lock says that. It names faces of this house by key, so no face's book and no shared document takes it.
 */
import { wordKey } from "@lararium/mesh/place-book";
import { mutableLarRecord } from "@lararium/mesh/base-doc";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { LandedSeats, LandedShare } from "./share-apply.js";
import type { SeatRight } from "./seats-to-give.js";

const PREFIX = "$:/config/lares/share-landed/";
/** The seats as they rest: each face's key, and its right on each lock. A torn text answers null: that device landed something here and cannot say what. */
function seatsOf(text: unknown): LandedSeats | null {
  const plain = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
  let held: unknown;
  try { held = JSON.parse(String(text)); } catch { return null; }
  if (!plain(held) || !Object.values(held).every((locks) => plain(locks) && Object.values(locks).every((right) => right === "read" || right === "edit"))) return null;
  return new Map(Object.entries(held).map(([who, locks]) => [who, new Map(Object.entries(locks as Record<string, SeatRight>))] as const));
}

export async function readLandedShares(state: Pick<CompositeStore, "listVisible" | "get">): Promise<ReadonlyMap<string, LandedShare>> {
  const out = new Map<string, LandedShare>();
  for (const title of await state.listVisible()) {
    const fields = title.startsWith(PREFIX) ? (await state.get(title))?.tiddler as Record<string, unknown> | undefined : undefined;
    if (!fields || typeof fields["slug"] !== "string") continue;
    const owner = fields["owner"], seats = seatsOf(fields["text"]);
    out.set(decodeURIComponent(title.slice(PREFIX.length)), {
      entry: { slug: fields["slug"], kind: fields["kind"] === "wiki" ? "wiki" : "bag", ...(typeof owner === "string" && owner !== "" ? { owner } : {}) }, line: fields["line"] === "yes",
      seats: seats ?? new Map(), ...(seats ? {} : { torn: true as const }),
    });
  }
  return out;
}

export async function restLandedShare(state: Pick<CompositeStore, "put">, share: string, { entry, line, seats }: LandedShare): Promise<void> {
  const fields = { slug: entry.slug, kind: entry.kind, ...(entry.owner ? { owner: entry.owner } : {}), line: line ? "yes" : "no", text: JSON.stringify(Object.fromEntries([...seats].map(([who, locks]) => [who, Object.fromEntries(locks)]))) };
  await state.put(mutableLarRecord(PREFIX + encodeURIComponent(share), fields, "share-apply"), { kind: "lares-verb", requestId: "share-apply" });
}

/** What a line that ends shares leads to: each share it ends, and every share a bare word might mean where more than one still seats somebody. */
export interface SharesEnding { readonly ends: readonly string[]; readonly among: readonly string[] }

/**
 * The shares a line names to end, each as this landing knows it: one the file holds, or one it lacks whose seats this device remembers. A wiki
 * only the household's default opens takes no ending here, since no person's line opened it. `kind`: a line about a bag ends no wiki of that word.
 *
 * A LOST SHARE ANSWERS TO ITS WORD, with its maker in front or bare. A bare word two makers' shares wear ends neither, and names both.
 */
export function sharesToEnd(typed: readonly string[], inFile: readonly string[], landed: ReadonlyMap<string, LandedShare>, words: { readonly keyOf: (typed: string) => string; readonly said: (key: string) => string }, kind?: LandedShare["entry"]["kind"]): SharesEnding {
  const ends: string[] = [], among: string[] = [], word = (said: string): string => said.slice(said.lastIndexOf("/") + 1);
  for (const one of typed) {
    const key = words.keyOf(one);
    if (inFile.includes(key)) { ends.push(key); continue; }
    const met = [...landed].filter(([share, { line, entry }]) => line && (kind === undefined || entry.kind === kind) && (share === one || share === key || words.said(share) === one || (!one.includes("/") && wordKey(word(words.said(share))) === wordKey(one))));
    const seating = met.filter(([, { seats, torn }]) => seats.size > 0 || torn), [first, ...more] = seating.length > 0 ? seating : met.slice(0, 1);
    if (more.length > 0) among.push(...seating.map(([share]) => words.said(share))); else if (first) ends.push(first[0]);
  }
  return { ends, among };
}
