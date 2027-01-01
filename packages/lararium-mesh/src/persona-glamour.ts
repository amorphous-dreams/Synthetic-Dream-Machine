/**
 * persona-glamour — the PUBLIC persona layer: a persona-index → its crossroads face (the ONE thing that
 * federates). The own side's public half, dual to persona-petname's private half.
 *
 * ZOOKO'S TRIANGLE, public side (canon: lar:///ha.ka.ba/lares/api/pono/persona-policy). A persona's GLOBAL
 * name stays its pubkey — the veiled-user key derived at its handle-index (persona-identity#deriveVeiledUserKey).
 * That key signs a `HandleCard` whose `glamour` is a chosen, memorable DISPLAY (never a legal identity); the
 * card certifies ITSELF (nym == the signing key), so a recogniser needs no registry (handle-card). The card
 * announces onto the per-Nexus WHO board through the crossroads plane (who-face), riding the transport the mesh already
 * runs. NO NEW MACHINERY — this THREADS the existing pieces: derive the veiled key → mint the card → hand it
 * to `announceToWhoFace`.
 *
 * ONE FACE TO THE MESH (persona-policy#one-face). A vessel WEARS one persona at a time; the public/carry shore
 * serves only the WORN persona. This module mints the worn persona's glamour — the human's own private pool
 * sees all N (persona-petname's multitude-view), but the mesh sees the one federated face.
 *
 * DISTINCT stores, three ways (persona-policy#two-layer):
 *   · this OwnPublicHandleStore — the vessel's local memory of ITS OWN published faces (index → nym/glamour/
 *     causal heads), so a re-publish links its own publication frontier.
 *   · the pet-name map (persona-petname) — the human's PRIVATE label for their own personas; fleet-syncs
 *     among their own vessels, never PUBLICLY federates.
 *   · the names book (people-book) — my words for OTHER people.
 * The three never fuse: private-own ⊥ public-own ⊥ others.
 *
 * THE BINDING LAW. Only a publicly announced Handle binds a PersonaGroup to a public glamour — the card this
 * module mints and `announceToWhoFace` publishes IS that act. No other path may carry a persona's name onto a
 * federating surface: a pet-name string reaching a board would publish a face the human never announced.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/persona-policy
 */

import type { DocHandle } from "@automerge/automerge-repo";
import { deriveVeiledUserKey } from "./persona-identity.js";
import { assertHandleIndex } from "./persona-vault.js";
import {
  signHandleCard, handleCardId, type HandleCard,
} from "./handle-card.js";
import { mintHandleInception, handleKeyDigestOf, type HandleKelEvent } from "./handle-kel.js";
import { sealKeySetHash } from "./wax-stamp.js";
import type { DelegationEdge } from "./delegation-edge.js";
import { ed25519SignerFromSeed } from "./ed25519-door.js";
import { hexToBytes } from "./crypto.js";
import { didFromVerifyingKey } from "./lar-did.js";
import { announceToWhoFace } from "./who-face.js";
import type { LarDoc } from "./base-doc.js";
import type { OwnPublicHandleView } from "./persona-petname.js";

/**
 * The context-index the public FACE derives at, WITHIN a persona's handle-Circle (persona-identity's
 * `m / handle' / context'` tree). The public glamour rides context 0 — the persona's presented face — leaving
 * the higher contexts for its per-vessel bindings. A caller MAY override it, but the roster keys by
 * handle-index, so one glamour stands per persona.
 */
export const PERSONA_GLAMOUR_CONTEXT = 0;

/**
 * The place a face's public name grows at, under that face's own root. Each face holds a root of its own, so the name needs no number;
 * `handleIndex` counts the faces of ONE device, and the same face stands at another number on the next one.
 */
export const NAME_PLACE = 0;

/** How many keys one name's ladder holds before the face's next name begins: each turn takes one rung, and no name turns this often. */
export const NAME_RUNGS = 65536;


/** The vessel's local memory of ONE of its own published faces — enough to advance the causal frontier. */
export interface PersonaPublicHandleRecord {
  /** The persona this face belongs to — the `handle'` it derives at. */
  readonly handleIndex: number;
  /** The context-index the veiled face derived at (default PERSONA_GLAMOUR_CONTEXT). */
  readonly contextIndex: number;
  /** The face's handle-KEL PREFIX — the card's `nym`, the STABLE self-certifying identifier (the founded
   *  chain, never the bare veiled key). A re-mint reproduces it, so the lineage holds across renewals. */
  readonly nym: string;
  /** The current published display glamour. */
  readonly glamour: string;
  /** The maximal published semantic act IDs held by this vessel. */
  readonly heads: readonly string[];
}

/**
 * How a runtime persists the vessel's OWN published faces — keyed by handle-index, ONE record per persona.
 * DISTINCT from the pet-name map (private, fleet-only) and the names book (other people). A platform
 * supplies the shore (node fs JSON / browser IDB), mirroring the vault's other stores.
 */
export interface OwnPublicHandleStore {
  /** Read a persona's published-face record, or null when the vessel has federated no glamour for it. */
  load(handleIndex: number): Promise<PersonaPublicHandleRecord | null>;
  /** Write a persona's published-face record — records the index into the roster on first publish. */
  save(record: PersonaPublicHandleRecord): Promise<void>;
  /** Every handle-index this vessel federates a glamour for, ascending (the roster's own explicit record). */
  list(): Promise<number[]>;
}

/** What `mintPersonaGlamour` yields — the signed card ready to announce, plus the record to persist. */
export interface MintedGlamour {
  readonly card: HandleCard;
  readonly record: PersonaPublicHandleRecord;
}

/**
 * mintPersonaGlamour — derive the persona's veiled-user key, sign a HandleCard carrying the display glamour,
 * and advance the causal lineage over the vessel's own prior record. Pure over the store READ — it mints +
 * hands back the record to persist; it writes nothing and touches no board (the caller announces + persists).
 *
 * The `seed` is the human's persona master-seed (persona-identity); the veiled face derives at
 * `NAME_PLACE' / context'`. The card's `nym` IS that derived key, so the card certifies itself. A first publish
 * mints a genesis act; a re-publish links the held causal heads.
 */
export async function mintPersonaGlamour(opts: {
  seed: Uint8Array;
  handleIndex: number;
  glamour: string;
  store: OwnPublicHandleStore;
  /** The owning persona's KEL prefix — the sole owner-set member of this 1-of-1 face. Its head op-key
   *  authorizes rotation/graft, so a lost handle key recovers THROUGH the persona. */
  ownerPersonaKelPrefix: string;
  contextIndex?: number;
  standing?: string | null;
  /** The root-signed edge binding this face to its fleet, minted where the root lives. */
  fleetProof?: DelegationEdge | null;
}): Promise<MintedGlamour> {
  assertHandleIndex(opts.handleIndex);
  const glamour = opts.glamour.trim();
  if (glamour.length === 0) {
    throw new Error(`[persona-glamour] empty glamour for persona h${opts.handleIndex} — a face needs a display name`);
  }
  if (opts.ownerPersonaKelPrefix.length === 0) {
    throw new Error(`[persona-glamour] empty owner persona prefix for h${opts.handleIndex} — a face is owned by its persona, never itself`);
  }
  const contextIndex = opts.contextIndex ?? PERSONA_GLAMOUR_CONTEXT;
  const veiled = await deriveVeiledUserKey(opts.seed, NAME_PLACE, contextIndex);

  // FOUND the 1-of-1 handle-KEL PERSONA-ANCHORED: the veiled key is the Handle's presentation key, and the
  // OWNING PERSONA-KEL prefix is the sole owner-set member. The persona's head authorizes rotation, so a
  // lost presentation key recovers through the persona rather than orphaning the face. The prefix binds the
  // handle key + the (persona-owner) genesis digest + the recovery pre-commit, all stable inputs, so a
  // re-mint reproduces the SAME identifier — the card holds its name across publication acts. A k-of-n
  // HandleGlamour supplies an owner SET here instead; that quorum founding rides its own path.
  const handleKeyDid    = didFromVerifyingKey(veiled.verifyingKey);
  const recoverySetHash = sealKeySetHash([handleKeyDid], 1);
  // KERI pre-rotation: commit H(the NEXT presentation key) at inception — the context-ladder's next rung
  // (`contextIndex + 1`), derived from the root held HERE. A rotation reveals that context-1
  // key to satisfy this commitment; a thief of the seated key lacks the preimage. The digest rides the event
  // core (the cid), never the prefix, so the identifier stays fixed while the rolling commitment advances.
  const nextVeiled          = await deriveVeiledUserKey(opts.seed, NAME_PLACE, contextIndex + 1);
  const nextHandleKeyDigest = handleKeyDigestOf(didFromVerifyingKey(nextVeiled.verifyingKey));
  const chain: HandleKelEvent[] = [mintHandleInception(handleKeyDid, opts.ownerPersonaKelPrefix, recoverySetHash, nextHandleKeyDigest)];
  const nym = chain[0]!.prefix;

  const prior = await opts.store.load(opts.handleIndex);
  // A re-publish for the SAME persona must advance its own causal frontier. A prior record for a
  // DIFFERENT prefix (a re-derivation drift) never links across chains, so the lineage restarts from that face.
  const sameFace = prior !== null && prior.nym === nym;
  const parents  = sameFace ? prior.heads : [];

  const card = await signHandleCard(
    {
      nym,
      chain,
      glamour,
      parents,
      standing: opts.standing ?? null,
      // Absent unless the caller minted an edge on the vessel holding the ROOT — an unbound face publishes
      // honestly and claims no fleet. Binding stays a deliberate act, exactly as announcing does.
      fleetProof: opts.fleetProof ?? null,
    },
    // The card is signed by the chain's HEAD Handle key — at inception, the veiled key itself.
    ed25519SignerFromSeed(hexToBytes(veiled.signingKey)),
  );

  const { sig: _sig, ...unsigned } = card;
  const record: PersonaPublicHandleRecord = {
    handleIndex:  opts.handleIndex,
    contextIndex,
    nym,
    glamour,
    heads:        [await handleCardId(unsigned)],
  };
  return { card, record };
}

/**
 * publishPersonaGlamour — the full own-side wire: mint the worn persona's glamour card, persist the advanced
 * record, and announce it onto the resolved WHO board. THREADS the existing announce (`announceToWhoFace`) —
 * no new board machinery. The board syncs the card over the relay the mesh already runs; peers ingest it
 * off the board itself (people-heard). Returns the announced card.
 */
export async function publishPersonaGlamour(opts: {
  board: DocHandle<LarDoc>;
  seed: Uint8Array;
  handleIndex: number;
  glamour: string;
  store: OwnPublicHandleStore;
  ownerPersonaKelPrefix: string;
  contextIndex?: number;
  standing?: string | null;
}): Promise<HandleCard> {
  const { card, record } = await mintPersonaGlamour(opts);
  await opts.store.save(record);
  await announceToWhoFace(opts.board, card);
  return card;
}

/**
 * publicHandleViewOf — adapt an OwnPublicHandleStore to the multitude-view's read shore (persona-petname).
 * Lets `personaMultitudeView` answer "does this persona federate a face, and what does it show?" over the
 * public store WITHOUT the private pet-name map ever importing it — the two stores stay distinct.
 */
export function publicHandleViewOf(store: OwnPublicHandleStore): OwnPublicHandleView {
  return {
    list: () => store.list(),
    glamour: async (handleIndex) => (await store.load(handleIndex))?.glamour ?? null,
  };
}
