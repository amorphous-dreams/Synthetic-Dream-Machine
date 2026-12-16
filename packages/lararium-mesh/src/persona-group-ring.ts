/**
 * persona-group-ring — THE PERSONAGROUP OWNS THE IDENTITY-SLOT VERDICT.
 *
 * THE RULING (2026-09-13, arm (B) of the fork `lar:///ha.ka.ba/lares/docs/pono/identity-slot-policy`):
 * "a slot doc's verdict = the face's grant records (the joinee's own act), never the realm's `keptBy`, never a
 * roster; the realm never reads persona planes."
 *
 * WHAT IT REPLACES. `OpenIdentitySlot.verifyCapability` answered `return true` for every ask, and the measured
 * reading found that answer UNREACHED on every live path — both vessels passed `identity = null`, so the
 * allow-all sat as dead code behind an unwired socket. Retiring it costs nothing and removes the shape that
 * would have gone live the day someone wired the socket naively.
 *
 * WHAT DECIDES INSTEAD. A grant record on this face's PersonaGroup plane (`face-join-grant` —
 * `@lararium/keyhive`'s `face-grant-record.ts`), naming the asking peer's OWN vessel key and verifying against
 * the published seal. That record is the joinee's own act of taking a seat, written where both vessels already
 * sync it. The ring never re-cuts a seal: the verify rides in as a function, so the ONE implementation the
 * joinee's own kit runs is the one that answers here — mesh holds no keyhive dependency and never will.
 *
 * WHAT IT REFUSES TO READ, by having no field for it:
 *   · a REALM registration's `keptBy` — the realm never reads persona planes, and a name in a book's steward
 *     set says what a hand may WRITE to that book, never who stands in a face;
 *   · a ROSTER — a compiled-about registry at any scope rejects the fork (`api/pono/registry-filter`);
 *   · anything the peer says about itself — `provenVesselKey` surfaces what this vessel's own gate PROVED, and
 *     a peer that proved nothing reads null, which refuses.
 *
 * IT WIDENS AND NEVER NARROWS. `compose` is the realm leg's own shape: the base's allow stands untouched, and
 * the ring adds ONE admit path for the planes it governs. So a ring wired into a vessel can open a door and can
 * never close one that stood — a property the composition test pins with a permissive base.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/identity-slot-policy#/the-fork-that-wants-a-ruling
 */

import { interpretAsDocumentId, type AutomergeUrl, type DocumentId, type PeerId } from "@automerge/automerge-repo";
import type { FederationGate } from "./federation-gate.js";
import { personaScopedBagIds } from "./persona-scope.js";
import { islandKeyOf, type IslandGroup, type IslandRing } from "./island.js";

/** The plane's own reading: the records that rest on it, and the seal check that judges one. */
export interface PersonaGroupGrantReading {
  /** The grant records standing on this face's PersonaGroup plane, as the plane carries them. */
  records(): Iterable<unknown> | Promise<Iterable<unknown>>;
  /**
   * Does this record seat THAT vessel key, verified against the published seal? Injected — the caller hands in
   * `verifyFaceGrantRecord` bound to this face's pinned root and group, so the ring re-cuts nothing and a
   * change to the seal's law reaches here by construction rather than by a second edit.
   */
  verify(record: unknown, joineeVesselKey: string): Promise<boolean>;
}

export interface PersonaGroupIdentityRing extends IslandRing {
  /**
   * THE GROUP THIS RING HOLDS (lar:///ha.ka.ba/memory/rulings/who-at-island#/islands): the face's PersonaGroup, the group half of
   * every island this face's fleet holds. Null where the ring was stood without naming its group (it then keys no island).
   */
  readonly group: IslandGroup | null;
  /** The stable key of the island this face's fleet holds over `space`, derived from the group, never the recipe fingerprint. */
  islandKeyOf(space: string): string | null;
  /** The ring's own predicate — the thing that decides, asked directly so a test never measures the base. */
  admitsPeer(documentId: DocumentId, peerId: PeerId): Promise<boolean>;
  /** The base gate widened by this ring's admit path, and by nothing else. */
  compose(base: FederationGate): FederationGate;
  /** The ring's SIBLING predicate: a governed plane, asked by a peer this face's sibling session proved. */
  admitsSibling(documentId: DocumentId, peerId: PeerId): boolean;
  /** The base gate widened by the sibling admit path alone — the gate a share policy hands a sibling. */
  composeSiblings(base: FederationGate): FederationGate;
}

export function makePersonaGroupIdentityRing(opts: {
  /** The face's PersonaGroup sentinel id (hex): the group every island this fleet holds names. Absent: the ring keys no island. */
  readonly personaGroupId?: string;
  /** The docs this ring answers for — this face's own planes. Every other doc is not its business. */
  readonly governs: (documentId: DocumentId) => boolean;
  /** The vessel's OWN hand — its in-process island, its own fleet. Never questioned, never read for. */
  readonly isOwnHand?: (peerId: PeerId) => boolean;
  /** The vessel verifying key this peer PROVED at this vessel's gate; null for a peer that proved none. */
  readonly provenVesselKey: (peerId: PeerId) => string | null;
  /** The device key a SIBLING proved over this face's sibling session — a device the face's own PersonaGroup
   *  delegated. Such a peer holds STANDING: the governed planes, and nothing else. Null for every other peer. */
  readonly siblingKeyOf?: (peerId: PeerId) => string | null;
  /**
   * THE DYAD'S SHADOW (kapae#/reach): does a standing shadow set this device key aside from the face's fleet?
   * A device set aside holds no face-grant seat and no sibling standing, whatever record or session it proves.
   * The ring answers it the `false` a peer with no relation draws. The own hand stays unquestioned.
   */
  readonly deviceAside: (vesselKey: string) => boolean;
  readonly grants: PersonaGroupGrantReading;
}): PersonaGroupIdentityRing {
  const admitsPeer = async (documentId: DocumentId, peerId: PeerId): Promise<boolean> => {
    // The own hand short-circuits AHEAD of every reading — a vessel asking itself never consults a grant, and
    // the founder's own reads must not move because a ring got wired.
    if (opts.isOwnHand?.(peerId)) return true;
    if (!opts.governs(documentId)) return false;
    const key = opts.provenVesselKey(peerId);
    if (!key) return false;                       // proved nothing → fail-closed
    if (opts.deviceAside(key)) return false;      // set aside from the fleet → no seat
    // THE PLANE THAT CANNOT BE READ WITHHOLDS, as a torn record does (the Founding Walk, W4): on a leaf the plane under
    // decision is the one the records rest on, and a decision that rejects syncs nothing, ever.
    let records: Iterable<unknown>;
    try { records = await opts.grants.records(); } catch { return false; }
    for (const record of records) {
      let ok = false;
      try { ok = await opts.grants.verify(record, key); } catch { ok = false; }   // a torn record withholds
      if (ok) return true;
    }
    return false;
  };
  // A sibling's standing reaches the face's own planes alone: the sibling session proved its device under THIS
  // face's KEL and lease, so the ring reads the proof, and a plane it does not govern stays shut.
  const admitsSibling = (documentId: DocumentId, peerId: PeerId): boolean => {
    if (!opts.governs(documentId)) return false;
    const key = opts.siblingKeyOf?.(peerId);
    return Boolean(key) && !opts.deviceAside(key!);
  };
  const group: IslandGroup | null = opts.personaGroupId ? { kind: "persona-group", id: opts.personaGroupId } : null;
  return {
    group,
    islandKeyOf: (space) => (group === null ? null : islandKeyOf(group, space)),
    admitsPeer,
    admitsSibling,
    compose: (base) => ({
      mayFederate: async (documentId, peerId) => {
        if (await base.mayFederate(documentId, peerId)) return true;
        if (!peerId) return false;
        return admitsPeer(documentId, peerId);
      },
    }),
    composeSiblings: (base) => ({
      mayFederate: async (documentId, peerId) => {
        if (await base.mayFederate(documentId, peerId)) return true;
        return Boolean(peerId) && admitsSibling(documentId, peerId!);
      },
    }),
  };
}

// ── The inputs every vessel reads the same way ─────────────────────────────────────────────────────────────

/** The slice of a catalog accessor a ring reads — `makeCatalogAccessor(repo, catalogUrl)` satisfies it. */
export interface PlaneCatalog {
  urlOf(bagUri: string): Promise<string | null>;
  storeOf(bagUri: string): Promise<{ listVisible(): Promise<string[]>; get(title: string): Promise<unknown> } | null>;
  /** The direct road to a private-synced home (the persona plane rests as one): its own readers take it. */
  homeStoreOf?(bagUri: string): Promise<{ listVisible(): Promise<string[]>; get(title: string): Promise<unknown> } | null>;
}

/**
 * The verifying key a proven identifier carries — its trailing 64 hex. A bare verifying key is its own
 * trailing 64 hex. A peer that proved nothing, or an identifier too short to carry a key, reads null.
 */
export function provenVesselKeyOf(identifier: string | null | undefined): string | null {
  if (typeof identifier !== "string") return null;
  const m = identifier.toLowerCase().match(/[0-9a-f]{64}$/);
  return m ? m[0] : null;
}

/**
 * The face's five plane bags resolved to the doc-ids a ring decides over, off the vessel's own catalog — the
 * SAME resolution `DeterministicFederationGate` runs for its own set. An absent plane falls out (fail-closed).
 */
export async function governedPlaneDocIds(catalog: PlaneCatalog, personaGroupId: string): Promise<ReadonlySet<DocumentId>> {
  const planes = personaScopedBagIds(personaGroupId);
  const ids = new Set<DocumentId>();
  for (const bag of [planes.persona, planes.circles, planes.identities, planes.sessions, planes.intents]) {
    const url = await catalog.urlOf(bag);
    if (url) ids.add(interpretAsDocumentId(url as AutomergeUrl) as DocumentId);
  }
  return ids;
}
