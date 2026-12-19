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
import { HELD_REFS, holdBodies, releaseHeld, type HeldHomes } from "./held-git.js";
import { listGitRefs } from "./git-tree-reader.js";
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
 * re-derives it. Each body rests under `refs/held/promoted/<group digest>/<digest>` in the holding realm's git at its put, and
 * lands in the replica cache the islands read (lar:///iris.founding.rests-in-git); the pin rides beside the cache.
 *
 * RELEASE FOLLOWS THE PIN: one ledger per face names every promotion of that face, so each ledger turn hands `release` its whole
 * live set and every ref under this face's group the set omits leaves (`releaseHeld`); another face's refs stand untouched. A ref
 * no group names (an older era's flat key) leaves at the first turn. A release that races a put of the same face's next commit
 * may let that ref go before its entry lands; the ledger carries each entry's bytes, and the next boot holds every runnable one again.
 */
export function nodePromoteCas(homes: Pick<HeldHomes, "realmRoot" | "cacheDir">, holder: string, group: string): { put(digest: string, bytes: Uint8Array): void; pin(digest: string): void; release(live: readonly string[]): string[] } {
  const scope = personaGroupDigest(group);
  return {
    put(digest, bytes) {
      if (sha256HexBytesSync(bytes) !== digest) throw new Error(`cas-digest-mismatch: ${digest}`);
      holdBodies("promoted", `${scope}/${digest}`, [{ cid: digest, bytes }], homes);
    },
    pin(digest) { pinCas(homes.cacheDir, { cid: digest, tier: "veil", holder }); },
    release(live) {
      const prefix = `${HELD_REFS}/promoted/`;
      const others = [...listGitRefs(homes.realmRoot, `${HELD_REFS}/promoted`).keys()].map((ref) => ref.slice(prefix.length)).filter((key) => key.includes("/") && !key.startsWith(`${scope}/`));
      return releaseHeld(homes.realmRoot, "promoted", [...others, ...live.map((digest) => `${scope}/${digest}`)]);
    },
  };
}
