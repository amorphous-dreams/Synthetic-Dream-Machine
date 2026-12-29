/**
 * browser-cid-shore — the browser island's CID shore (road step-5b §B): bytes by content address, from this vessel's OPFS
 * CAS first, then from the house that served the page (`<origin>/cas/<cid>`). Every byte the house answers re-hashes to the
 * CID it was asked by; a mismatch reads absent, never trusted. So a floor the vessel accepted after this island booted
 * resolves here, and the island swaps it live on its floor record's change (`followFloorMount`) rather than waiting on a restand.
 *
 * ONE PAGE, ONE ASK. Every island of the origin mounts the same floor and shares one store, so a body the house answers lands there, and
 * the islands that want one CID take turns on its lock: the first asks, and the next one reads what landed. A floor's thousands come ahead
 * of that, in one pack (`gather`).
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane#/the-vessel-pin
 */
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { CidReader } from "@lararium/mesh/floor-manifest";

export interface CidShorePorts {
  /** This vessel's own CAS (OPFS); null where it holds no such blob. */
  readonly readLocal: (cid: string) => Promise<Uint8Array | null>;
  /** The house origin that serves `/cas/<cid>`, or null where the island knows none (the shore then reads local alone). */
  readonly origin:    string | null;
  readonly fetchFn?:  typeof fetch;
  /** Rest a verified body in the store `readLocal` reads. */
  readonly land:      (cid: string, bytes: Uint8Array) => Promise<void>;
  /** Bring the ones the store lacks from the house in one ask; answers those nobody held (`gatherCasToOpfs`). */
  readonly gather?:   (cids: readonly string[], origin: string) => Promise<ReadonlySet<string>>;
}

/** The shore an island resolves blobs through: local first, then the house, each house byte re-hashed. */
export function browserCidShore(ports: CidShorePorts): CidReader {
  const local = (cid: string): Promise<Uint8Array | null> => ports.readLocal(cid).catch(() => null);
  const { gather, origin } = ports;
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
  // A store that takes no pack leaves each page to its own ask.
  return gather && origin !== null ? Object.assign(read, { gather: (cids: readonly string[]) => gather(cids, origin).catch(() => new Set<string>()) }) : read;
}

/** The origin a worker was served from, where it reads as http(s); null otherwise (a blob: or file: worker). */
export function workerHouseOrigin(): string | null {
  const origin = (globalThis as { location?: { origin?: string } }).location?.origin;
  return typeof origin === "string" && /^https?:\/\//.test(origin) ? origin : null;
}
