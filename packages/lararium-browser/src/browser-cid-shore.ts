/**
 * browser-cid-shore — the browser island's CID shore (road step-5b §B): bytes by content address, from this vessel's OPFS
 * CAS first, then from the house that served the page (`<origin>/cas/<cid>`). Every byte the house answers re-hashes to the
 * CID it was asked by; a mismatch reads absent, never trusted. So a floor the vessel accepted after this island booted
 * resolves here, and the island swaps it live on its floor record's change (`followFloorMount`) rather than waiting on a restand.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane#/the-vessel-pin
 */
import { sha256HexBytesSync } from "@lararium/mesh/crypto";

export interface CidShorePorts {
  /** This vessel's own CAS (OPFS); null where it holds no such blob. */
  readonly readLocal: (cid: string) => Promise<Uint8Array | null>;
  /** The house origin that serves `/cas/<cid>`, or null where the island knows none (the shore then reads local alone). */
  readonly origin:    string | null;
  readonly fetchFn?:  typeof fetch;
}

/** The shore an island resolves blobs through: local first, then the house, each house byte re-hashed. */
export function browserCidShore(ports: CidShorePorts): (cid: string) => Promise<Uint8Array | null> {
  return async (cid) => {
    const local = await ports.readLocal(cid).catch(() => null);
    if (local !== null) return local;
    if (ports.origin === null) return null;
    const doFetch = ports.fetchFn ?? globalThis.fetch.bind(globalThis);
    const res = await doFetch(`${ports.origin}/cas/${cid}`).catch(() => null);
    if (!res?.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return sha256HexBytesSync(bytes) === cid ? bytes : null;
  };
}

/** The origin a worker was served from, where it reads as http(s); null otherwise (a blob: or file: worker). */
export function workerHouseOrigin(): string | null {
  const origin = (globalThis as { location?: { origin?: string } }).location?.origin;
  return typeof origin === "string" && /^https?:\/\//.test(origin) ? origin : null;
}
