/**
 * persona-identity — the persona TREE: the path convention, the veiled-user-key derivation, and the
 * per-circle scope-pseudonym that extends it one level.
 *
 * Doctrine (canon: lar:///ha.ka.ba/lares/api/pono/persona-circle, #the-atom +
 * #composition):
 *
 *   The base atom carries TWO keys, a real two-axis substrate ≠ sovereignty:
 *     · vessel-key       — the device/substrate identity. DEVICE-MINTED on its
 *                          own device, the private half never leaving
 *                          (vessel-identity-core). It is NEVER derived from the
 *                          persona seed — deriving it would collapse the two
 *                          into the copy-the-key antipattern that dissolves
 *                          per-device revocation (Veilid/SSB).
 *     · veiled-user-key  — the sovereign pseudonym presented through the veil.
 *                          The persona side: it AND the whole persona
 *                          constellation derive from ONE seed via ed25519
 *                          HD-derivation, all-hardened paths (persona-hd,
 *                          SLIP-0010 — structurally immune to the xpub-linkage
 *                          trap). Recover the seed → re-derive the constellation.
 *
 * This file carries the persona TREE: the path convention, the veiled-user-key
 * derivation, and the per-circle scope-pseudonym that extends it one level.
 *
 * WHAT LIVES ELSEWHERE:
 *   · the seed LIFECYCLE  → `persona-vault` holds the live root machinery.
 *   · the two-key ATOM    → `dyad` holds it, and holds it as a RELATION rather than
 *     as a struct of two public keys. That difference carries the ruling: identity
 *     ENACTS a relationship, so the pair was never the thing — the hold between them was.
 *
 * Platform-blind: rides ./persona-hd + ./crypto only. NO node: imports. The
 * randomness arrives through an injected `randomBytes` shore (platform supplies
 * globalThis.crypto.getRandomValues) — NEVER a hardcoded crypto source.
 *
 * DEFER (a later cut — NOT built here): advanced seed CUSTODY + RECOVERY (DKMS,
 * social/trustee recovery, rotation-under-unlinkability). This cut carries the
 * basic lifecycle + derivation + atom assembly only.
 *
 * Meme: lar:///ha.ka.ba/lararium/api/persona-identity
 */

import { derivePersonaKeypair } from "./persona-hd.js";

/** The persona master-seed length in bytes (a fresh 32-byte ed25519-HD seed). */
export const PERSONA_SEED_BYTES = 32;

/**
 * The persona-tree path convention — a BIP44-like ALL-HARDENED two-level tree
 * over the master seed: `m / handle' / context'`.
 *
 *   · handleIndex  (handle')  — selects the handle-Circle / PersonaGroup (the
 *                               "Known Handle with multiple vessels"). Two
 *                               distinct handles share NO derived key material —
 *                               unlinkable-by-construction at the key layer.
 *   · contextIndex (context') — selects the binding WITHIN that handle-Circle
 *                               (the vessel~veil context-self).
 *
 * SLIP-0010 ed25519 admits ONLY hardened derivation, so every level hardens
 * internally (persona-hd.deriveHardenedChild). This is the convention, not a
 * registry — callers own their own index allocation.
 */
export const PERSONA_PATH_DEPTH = 2;

/** A persona derivation path: the RAW [handleIndex, contextIndex] indices. */
export interface PersonaPath {
  /** handle' — selects the handle-Circle / PersonaGroup. */
  handleIndex: number;
  /** context' — selects the vessel~veil binding within the handle-Circle. */
  contextIndex: number;
}

/** Build the RAW path tuple for `derivePersonaKeypair` from a PersonaPath. */
export function personaPathIndices(handleIndex: number, contextIndex: number): readonly number[] {
  return [handleIndex, contextIndex];
}

/**
 * deriveVeiledUserKey — derive the veiled-user (persona) keypair at a path.
 *
 * Wraps `derivePersonaKeypair(seed, [handleIndex, contextIndex])` along the
 * all-hardened `m / handle' / context'` convention. Returns hex strings matching
 * the repo's PersistedKeypair convention (signingKey = 32-byte private seed,
 * verifyingKey = bare 32-byte ed25519 public key).
 */
export async function deriveVeiledUserKey(
  seed: Uint8Array,
  handleIndex: number,
  contextIndex: number,
): Promise<{ signingKey: string; verifyingKey: string }> {
  return derivePersonaKeypair(seed, personaPathIndices(handleIndex, contextIndex));
}
