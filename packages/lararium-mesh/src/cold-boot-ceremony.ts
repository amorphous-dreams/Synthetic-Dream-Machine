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

import { identityTiddlerUri, IDENTITIES_NAMESPACE } from "./lar-uris.js";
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
 * This device's own entry in its face's identities plane. It names the device by its key alone: a person's word for a device rests in
 * the face's own list (`face-devices.ts`).
 */
export function deviceEntryOf(verifyingKeyHex: string): CeremonyTiddler {
  const did = didKeyFromVerifyingKey(verifyingKeyHex);
  return {
    title:     identityTiddlerUri(did),
    bag:       IDENTITIES_NAMESPACE,
    authority: "cold-boot-ceremony",
    fields: {
      did:          did,
      createdAt:    new Date().toISOString(),
      kind:         "device",   // the per-vessel device leaf; the operator identity is the PersonaGroup root that delegates to it
      verifyingKey: verifyingKeyHex,
      readPolicy:   "private",
    },
  };
}

/** The device's entry lands on the identities plane in one change; an entry already standing stays as it stands. Answers whether it landed. */
export async function landDeviceEntry(identities: Landing<LarDoc>, verifyingKeyHex: string): Promise<boolean> {
  const { title, fields, authority } = deviceEntryOf(verifyingKeyHex);
  let landed = false;
  await landOn(identities, (doc) => {
    if (ownEntry(doc.tiddlers, title)) return;
    doc.tiddlers[title] = storedRecord({ tiddler: { title, ...fields }, meta: { authority } });
    landed = true;
  });
  return landed;
}
