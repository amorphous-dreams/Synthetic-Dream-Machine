/**
 * browser-cid-shore — the browser island's CID shore (road step-5b §B): bytes by content address, from this vessel's OPFS
 * CAS first, then from the house that served the page (`<origin>/cas/<cid>`). Every byte the house answers re-hashes to the
 * CID it was asked by; a mismatch reads absent, never trusted. So a floor the vessel accepted after this island booted
 * resolves here, and the island swaps it live on its floor record's change (`followFloorMount`) rather than waiting on a restand.
 *
 * ONE PAGE, ONE ASK. Every island of the origin mounts the same floor and shares one store, so a body the house answers lands there, and
 * the islands that want one CID take turns on its lock: the first asks, and the next one reads what landed. A floor's thousands come in one
 * pack (`gather`).
 *
 * NOBODY WAITS ON THE HOUSE TO WAKE. The pack travels beside the mount: a wiki opens on what rests here, each lacking page reads as
 * arriving, and the island hears it land (`browser-cas-arrivals`). A house that answers nothing keeps no wiki dark.
 *
 * ASKED AND LACKING READS APART FROM STILL ON ITS WAY (`CidReader.lacked`). A pack that came whole left out what the house does not hold;
 * one cut short says nothing of the rest. A later answer that brings a page takes it off the list.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane#/the-vessel-pin
 */
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { CidReader } from "@lararium/mesh/floor-manifest";
import type { PackGathered } from "@lararium/mesh/cas-pack";

export interface CidShorePorts {
  /** This vessel's own CAS (OPFS); null where it holds no such blob. */
  readonly readLocal: (cid: string) => Promise<Uint8Array | null>;
  /** The house origin that serves `/cas/<cid>`, or null where the island knows none (the shore then reads local alone). */
  readonly origin:    string | null;
  readonly fetchFn?:  typeof fetch;
  /** Rest a verified body in the store `readLocal` reads. */
  readonly land:      (cid: string, bytes: Uint8Array) => Promise<void>;
  readonly pack?: {
    /** Which of these the store holds nowhere, by name alone. */
    readonly lacks:  (cids: readonly string[]) => Promise<readonly string[]>;
    /** Bring the ones the store lacks from the house in one ask; answers those nobody held (`gatherCasToOpfs`). */
    readonly bring:  (cids: readonly string[], origin: string) => Promise<PackGathered>;
  };
}

/** How many pages travel at once from a house that answers no pack. */
const ASKS_IN_FLIGHT = 8;

/** The shore an island resolves blobs through: local first, then the house, each house byte re-hashed. */
export function browserCidShore(ports: CidShorePorts): CidReader {
  const local = (cid: string): Promise<Uint8Array | null> => ports.readLocal(cid).catch(() => null);
  const { pack, origin } = ports;
  const read = async (cid: string): Promise<Uint8Array | null> => {
    const held = await local(cid);
    if (held !== null || ports.origin === null) return held;
    return navigator.locks.request(`lares:cas/${cid}`, async () => {
      const landed = await local(cid);
      if (landed !== null) return landed;
      const doFetch = ports.fetchFn ?? globalThis.fetch.bind(globalThis);
      const res = await doFetch(`${ports.origin}/cas/${cid}`).catch(() => null);
      const bytes = res?.ok ? await res.arrayBuffer().then((whole) => new Uint8Array(whole), () => null) : null;
      if (bytes === null || sha256HexBytesSync(bytes) !== cid) return null;
      // A store with no room keeps nothing, and this island still reads the page.
      await ports.land(cid, bytes).catch(() => undefined);
      return bytes;
    });
  };
  if (!pack || origin === null) return read;
  const lacked = new Set<string>(), hearers = new Set<() => void>();
  const travel = async (cids: readonly string[]): Promise<void> => {
    const { lacks: left, whole } = await pack.bring(cids, origin);
    const before = lacked.size;
    for (const cid of cids) if (!left.has(cid)) lacked.delete(cid);
    const kept = lacked.size;
    if (whole) for (const cid of left) lacked.add(cid);
    if (lacked.size > kept || kept < before) for (const fn of [...hearers]) fn();
    // A house that answers no pack takes each page's own ask.
    const single = (await pack.lacks(cids)).filter((cid) => !left.has(cid));
    let at = 0;
    await Promise.all(Array.from({ length: Math.min(ASKS_IN_FLIGHT, single.length) }, async () => { while (at < single.length) await read(single[at++]!); }));
  };
  return Object.assign(read, { gather: async (cids: readonly string[]): Promise<ReadonlySet<string>> => {
    const owed = await pack.lacks(cids).catch(() => []);
    if (owed.length > 0) void travel(owed).catch((e: unknown) => { console.warn(`[carriage] the house's pages came to no rest: ${e instanceof Error ? e.message : String(e)}`); });
    return new Set(owed);
  }, lacked: (cid: string): boolean => lacked.has(cid), onLacked: (fn: () => void): void => { hearers.add(fn); } });
}

/** The origin a worker was served from, where it reads as http(s); null otherwise (a blob: or file: worker). */
export function workerHouseOrigin(): string | null {
  const origin = (globalThis as { location?: { origin?: string } }).location?.origin;
  return typeof origin === "string" && /^https?:\/\//.test(origin) ? origin : null;
}
