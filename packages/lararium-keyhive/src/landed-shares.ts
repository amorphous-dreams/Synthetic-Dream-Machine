/**
 * landed-shares: what this device's own landings last seated, resting in its vessel state (`LandedMemory`).
 *
 * THE MEMORY STAYS ON THIS DEVICE. It says which of its lines changed since it last acted, and never who sits on a lock: the
 * lock says that. It names faces of this house by key, so no face's book and no shared document takes it.
 */
import { mutableLarRecord } from "@lararium/mesh/base-doc";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { LandedSeats, LandedShare } from "./share-apply.js";
import type { SeatRight } from "./seats-to-give.js";

const PREFIX = "$:/config/lares/share-landed/";
/** The seats as they rest: each face's key, and its right on each lock. A text that reads as none of these reads as no memory. */
function seatsOf(text: unknown): LandedSeats {
  try {
    const held = Object.entries(JSON.parse(String(text)) as Record<string, Record<string, SeatRight>>);
    return new Map(held.map(([who, locks]) => [who, new Map(Object.entries(locks).filter(([, right]) => right === "read" || right === "edit"))] as const));
  } catch { return new Map(); }
}

export async function readLandedShares(state: Pick<CompositeStore, "listVisible" | "get">): Promise<ReadonlyMap<string, LandedShare>> {
  const out = new Map<string, LandedShare>();
  for (const title of await state.listVisible()) {
    const fields = title.startsWith(PREFIX) ? (await state.get(title))?.tiddler as Record<string, unknown> | undefined : undefined;
    if (!fields || typeof fields["slug"] !== "string") continue;
    const owner = fields["owner"];
    out.set(decodeURIComponent(title.slice(PREFIX.length)), {
      entry: { slug: fields["slug"], kind: fields["kind"] === "wiki" ? "wiki" : "bag", ...(typeof owner === "string" && owner !== "" ? { owner } : {}) }, line: fields["line"] === "yes",
      seats: seatsOf(fields["text"]),
    });
  }
  return out;
}

export async function restLandedShare(state: Pick<CompositeStore, "put">, share: string, { entry, line, seats }: LandedShare): Promise<void> {
  const fields = { slug: entry.slug, kind: entry.kind, ...(entry.owner ? { owner: entry.owner } : {}), line: line ? "yes" : "no", text: JSON.stringify(Object.fromEntries([...seats].map(([who, locks]) => [who, Object.fromEntries(locks)]))) };
  await state.put(mutableLarRecord(PREFIX + encodeURIComponent(share), fields, "share-apply"), { kind: "lares-verb", requestId: "share-apply" });
}
