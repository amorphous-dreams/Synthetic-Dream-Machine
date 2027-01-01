/**
 * landed-shares: what this device's own landings last seated, resting in its vessel state (`LandedMemory`).
 *
 * THE MEMORY STAYS ON THIS DEVICE. It says which of its lines changed since it last acted (`share-acts`), and never who sits on a lock: the
 * lock says that. It names faces of this house by key, so no face's book and no shared document takes it.
 */
import { mutableLarRecord } from "@lararium/mesh/base-doc";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { LandedShare } from "./share-apply.js";

const PREFIX = "$:/config/lares/share-landed/";
const list = (value: unknown): string[] => typeof value === "string" ? value.split(" ").filter(Boolean) : [];

export async function readLandedShares(state: Pick<CompositeStore, "listVisible" | "get">): Promise<ReadonlyMap<string, LandedShare>> {
  const out = new Map<string, LandedShare>();
  for (const title of await state.listVisible()) {
    const fields = title.startsWith(PREFIX) ? (await state.get(title))?.tiddler as Record<string, unknown> | undefined : undefined;
    if (!fields || typeof fields["slug"] !== "string") continue;
    const write = list(fields["write"]), owner = fields["owner"];
    out.set(decodeURIComponent(title.slice(PREFIX.length)), {
      entry: { slug: fields["slug"], kind: fields["kind"] === "wiki" ? "wiki" : "bag", ...(typeof owner === "string" && owner !== "" ? { owner } : {}) }, line: fields["line"] === "yes",
      seats: new Map([...list(fields["read"]).map((who) => [who, "read"] as const), ...write.map((who) => [who, "write"] as const)]),
    });
  }
  return out;
}

export async function restLandedShare(state: Pick<CompositeStore, "put">, share: string, { entry, line, seats }: LandedShare): Promise<void> {
  const having = (right: "read" | "write"): string => [...seats].filter(([, held]) => held === right).map(([who]) => who).sort().join(" ");
  const fields = { slug: entry.slug, kind: entry.kind, ...(entry.owner ? { owner: entry.owner } : {}), line: line ? "yes" : "no", read: having("read"), write: having("write") };
  await state.put(mutableLarRecord(PREFIX + encodeURIComponent(share), fields, "share-apply"), { kind: "lares-verb", requestId: "share-apply" });
}
