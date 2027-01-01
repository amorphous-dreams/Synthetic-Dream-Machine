/**
 * cold-boot-ceremony — operator identity tiddler data builder.
 *
 * Pure data — no TW5 runtime, no Automerge, no I/O. Belongs in @lararium/mesh
 * so @lararium/keyhive and any future vessel can import it without pulling the
 * TW5 render stack.
 *
 * The node and keyhive import this builder from @lararium/mesh.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/cold-boot-ceremony
 */

import { identityTiddlerUri, circleTiddlerUri, IDENTITIES_NAMESPACE, CIRCLES_NAMESPACE } from "./lar-uris.js";
import { MEMBER_ADD_PREFIX } from "./social-tiddlers.js";
import { hexToBytes } from "./crypto.js";
import type { LarDoc } from "./base-doc.js";
import { landOn, type Landing } from "./land-on.js";
import { storedRecord } from "./stored-record.js";
import { ownEntry } from "./stored-value.js";

// ---------------------------------------------------------------------------
// Base58btc — Bitcoin/IPFS alphabet, no external deps
// ---------------------------------------------------------------------------

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function base58btcEncode(bytes: Uint8Array): string {
  let n = 0n;
  for (const byte of bytes) {
    n = n * 256n + BigInt(byte);
  }
  let out = "";
  while (n > 0n) {
    out = BASE58_ALPHABET[Number(n % 58n)]! + out;
    n = n / 58n;
  }
  for (const byte of bytes) {
    if (byte !== 0) break;
    out = "1" + out;
  }
  return out;
}

// ---------------------------------------------------------------------------
// DID Key derivation
// ---------------------------------------------------------------------------

/** Ed25519 multicodec prefix (varint 0x1300 → bytes 0xed 0x01). */
const ED25519_MULTICODEC = new Uint8Array([0xed, 0x01]);

/**
 * Derive did:key from a hex-encoded 32-byte Ed25519 verifying key.
 *
 * Format: "did:key:z" + base58btc(0xed || 0x01 || pubkeyBytes)
 * Spec: https://w3c-ccg.github.io/did-method-key/#ed25519-x25519
 */
export function didKeyFromVerifyingKey(verifyingKeyHex: string): string {
  const pubkey   = hexToBytes(verifyingKeyHex);
  const prefixed = new Uint8Array(ED25519_MULTICODEC.length + pubkey.length);
  prefixed.set(ED25519_MULTICODEC, 0);
  prefixed.set(pubkey, ED25519_MULTICODEC.length);
  return "did:key:z" + base58btcEncode(prefixed);
}

// ---------------------------------------------------------------------------
// Ceremony output shape
// ---------------------------------------------------------------------------

export interface CeremonyTiddler {
  readonly title:     string;
  readonly bag:       string;
  readonly authority: string;
  readonly fields:    Record<string, string>;
}

/**
 * Build void-start ceremony tiddlers.
 *
 * Returns [IdentityTiddler, CircleTiddler] keyed for IdentitiesDoc and CirclesDoc.
 * Caller writes each into the appropriate Automerge doc handle.
 *
 * Idempotency: `landCeremonyTiddlers` lands them, each only where its title stands absent.
 */
export function buildCeremonyTiddlers(
  verifyingKeyHex: string,
): CeremonyTiddler[] {
  const did  = didKeyFromVerifyingKey(verifyingKeyHex);
  const now  = new Date().toISOString();

  // The record names the device by its key alone: a person's word for a device rests in the face's own list (`face-devices.ts`).
  const identityTiddler: CeremonyTiddler = {
    title:     identityTiddlerUri(did),
    bag:       IDENTITIES_NAMESPACE,
    authority: "cold-boot-ceremony",
    fields: {
      did:          did,
      createdAt:    now,
      kind:         "device",   // the per-vessel device leaf; the operator identity is the PersonaGroup root that delegates to it
      verifyingKey: verifyingKeyHex,
      readPolicy:   "private",
    },
  };

  // M5 — the genesis follow mints the DOTTED observed-remove-set form circle-verbs.ts' `foldMembers` reads
  // (`mbr+:<nym>#<replica>.<n>`, value = comma-joined observed remove-dots), never an undotted
  // `mbr+:<nym>` (no membership key at all) and never a clock: an ISO wall-clock string lexically outranks
  // every zero-padded decimal counter forever (`'0' < '2'`), so a clock stamp could never be unfollowed.
  // The replica id is this device's own `did` (dot `<did>.0`, the first dot this device ever
  // mints); the observed-set is empty — nothing has been removed yet at genesis. `circle-verbs.ts` and this
  // file are the two writers of this shared field-key format and must stay in step (one builder lane, M5).
  const groupTiddler: CeremonyTiddler = {
    title:     circleTiddlerUri("operators"),
    bag:       CIRCLES_NAMESPACE,
    authority: "cold-boot-ceremony",
    fields: {
      id:               "operators",
      displayName:      "Operators",
      createdAt:        now,
      [`${MEMBER_ADD_PREFIX}${did}#${did}.0`]: "",
      capabilityPolicy: "group:operators",
    },
  };

  return [identityTiddler, groupTiddler];
}

/** The ceremony tiddlers land on their planes, one change each, a title already held left as it stands; an absent plane (not synced yet) takes none. */
export async function landCeremonyTiddlers(identities: Landing<LarDoc> | null | undefined, circles: Landing<LarDoc> | null | undefined, tiddlers: readonly CeremonyTiddler[]): Promise<void> {
  for (const [plane, bag] of [[identities, IDENTITIES_NAMESPACE], [circles, CIRCLES_NAMESPACE]] as const) {
    if (plane) await landOn(plane, (doc) => { for (const t of tiddlers) if (t.bag === bag && !ownEntry(doc.tiddlers, t.title)) doc.tiddlers[t.title] = storedRecord({ tiddler: { title: t.title, ...t.fields }, meta: { authority: t.authority } }); });
  }
}
