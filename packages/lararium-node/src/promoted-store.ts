/**
 * The ledger (entries keyed by (wiki, digest)) and the kāpae cache belong to this device and rest sealed under the vessel key in the
 * face's folder. Their names carry the PersonaGroup digest; they ride no CRDT document and no face bundle.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { EMPTY_LEDGER, decodeLedger, encodeLedger } from "@lararium/mesh/promote";
import { EMPTY_KAPAE_LOCAL, decodeKapaeLocal, encodeKapaeLocal } from "@lararium/mesh/promote-kapae";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { readCustodyRecord, updateCustodyRecord, writeCustodyRecord } from "./custody-seat.js";
import { personaGroupDigest } from "./persona-group-file.js";
import { pinCas } from "./node-cas.js";
import { holdBodies, type HeldHomes } from "./held-git.js";
import type { KapaeLocal } from "@lararium/mesh/promote-kapae";
import type { PromotionLedger } from "@lararium/mesh/promote";

type Entries<T> = { read(): Promise<T>; write(value: T): Promise<void>; update(fn: (standing: T) => T): Promise<T> };

export const PROMOTED_FILE = /^promoted-g([0-9a-f]{64})\.bin$/;
export const KAPAE_FILE = /^kapae-g([0-9a-f]{64})\.bin$/;

export function promotedFile(group: string): string {
  if (!group) throw new Error("promoted entry names no PersonaGroup");
  return `promoted-g${personaGroupDigest(group)}.bin`;
}
export function kapaeFile(group: string): string {
  if (!group) throw new Error("kāpae entry names no PersonaGroup");
  return `kapae-g${personaGroupDigest(group)}.bin`;
}

export function nodePromoteStores(group: string): { ledger: Entries<PromotionLedger>; local: Entries<KapaeLocal> } {
  const ledgerFile = promotedFile(group), localFile = kapaeFile(group);
  return {
    ledger: {
      async read() { const bytes = await readCustodyRecord("identity", ledgerFile); return bytes === null ? EMPTY_LEDGER : decodeLedger(bytes); },
      async write(ledger) { await writeCustodyRecord("identity", ledgerFile, encodeLedger(ledger)); },
      // One custody-holder hold across the read, the decision and the write: two commits never lose each other.
      update: (fn) => updateCustodyRecord("identity", ledgerFile, (bytes) => { const next = fn(bytes === null ? EMPTY_LEDGER : decodeLedger(bytes)); return { plaintext: encodeLedger(next), value: next }; }),
    },
    local: {
      async read() { const bytes = await readCustodyRecord("identity", localFile); return bytes === null ? EMPTY_KAPAE_LOCAL : decodeKapaeLocal(bytes); },
      async write(local) { await writeCustodyRecord("identity", localFile, encodeKapaeLocal(local)); },
      update: (fn) => updateCustodyRecord("identity", localFile, (bytes) => { const next = fn(bytes === null ? EMPTY_KAPAE_LOCAL : decodeKapaeLocal(bytes)); return { plaintext: encodeKapaeLocal(next), value: next }; }),
    },
  };
}

/**
 * The promoted code's CAS: a promotion ledger pins each body by digest after the wiki item it came from moves on, so no head
 * re-derives it. Each body rests under `refs/held/promoted/<digest>` in the holding realm's git at its put, and lands in the
 * replica cache the islands read (lar:///iris.founding.rests-in-git); the pin rides beside the cache.
 */
export function nodePromoteCas(homes: Pick<HeldHomes, "realmRoot" | "cacheDir">, holder: string): { put(digest: string, bytes: Uint8Array): void; pin(digest: string): void } {
  return {
    put(digest, bytes) {
      if (sha256HexBytesSync(bytes) !== digest) throw new Error(`cas-digest-mismatch: ${digest}`);
      holdBodies("promoted", digest, [{ cid: digest, bytes }], homes);
    },
    pin(digest) { pinCas(homes.cacheDir, { cid: digest, tier: "veil", holder }); },
  };
}
