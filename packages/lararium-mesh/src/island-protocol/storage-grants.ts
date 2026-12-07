/**
 * island-protocol/storage-grants — the island's storage config, its owned-document scope, its view standing, and the grants a vessel hands it.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-storage-grants
 */

// ── Island storage configuration ──────────────────────────────────────────

/**
 * Storage adapter configuration for the island-side Automerge Repo.
 *
 * Islands that own a storage adapter hold persistent CRDT state independently
 * of the vessel relay Repo. The vessel passes this config at manifest
 * delivery time; the island constructs the adapter.
 *
 * - `nodefs`  — Node.js `NodeFSStorageAdapter`; island receives a filesystem `dir`.
 * - `idb`     — Browser `IndexedDBStorageAdapter`; island receives a `dbName`.
 * - `memory`  — ephemeral in-memory storage; cold boot or test path.
 */
export type IslandStorageConfig =
  | { type: "nodefs";  dir:    string }
  | { type: "idb";     dbName: string }
  | { type: "memory" };

/** A single worker-owned document crossing. This is deliberately one scope,
 * rather than a storage registry: the first D-VR-C cut owns the daemon doc. */
export interface IslandOwnedDocumentScope {
  documentUrl: string;
  syncPort: MessagePort;
  storage?: IslandStorageConfig;
}

/** What a session island holds of its scoped document view: the one peer ID its Repo announces. */
export interface IslandViewStanding {
  readonly peerId: string;
}

// ── Recipe + bag resolution ────────────────────────────────────────────────
//
// The manifest carries a WikiRecipe (the slot structure, vessel-independent)
// and IslandGrants (typed structural capabilities) — plain objects so they
// survive structuredClone across worker boundaries.
//
// `AutomergeUrl` IS the CapTP-style capability token for each CRDT bag's doc.
// A grant absent or null = in-memory / cold; library bags resolve island-side
// from the catalog registry (boot = first reconcile), never from the manifest.

/**
 * IslandGrants — the typed structural capabilities a vessel HANDS an island at
 * manifest. Each names a capability granted (ocap: arrives as a grant, never
 * looked up from a main-owned dictionary). The island resolves everything else
 * — the lares bag, library bags, oracle moves — from the catalog registry itself, sovereign-side.
 */
export interface IslandGrants {
  /** The lararium engine/system doc — REQUIRED (engine bytes precede TW5 boot). */
  islandUrl:    string;
  /** catalog registry ACCESS (never layered; access≠load). Absent/null = no watch. */
  catalogUrl?:  string | null;
  /** The lit face's own catalog (sealed-store#/owed, U1), laid over the floor's: absent at the floor and on a herm, so
   *  the island reads the floor's public rows alone. */
  faceCatalogUrl?: string | null;
  /** The island's OWN bag (<wikiSlug>; daemon under the one-recipe model). */
  wikiUrl?:     string | null;
  /** Keyhive-bound sovereign slots (daemon resolveBinding grants). */
  personalUrl?: string | null;
  draftUrl?:    string | null;
  /** working — the SAVED live write layer (PersonaGroup×fingerprint-bound, like
   *  personal); normal edits route here, canon publishes on a promotion MOVE. */
  workingUrl?:  string | null;
  /** The layer this face's saves of the wiki land in where it holds no writer's seat in the wiki's working layer: its own
   *  `personal` slot (cabal-realm#/the-working-layer). Absent: the working slot, where one stands. */
  writeSlot?:   "personal";
  /** The face's kahua stage, the url its VERIFIED `plane` act pins (`adoptKahuaPlane`); `bags/kahua` mounts from this
   *  grant alone and never from a catalog row. Absent/null: the layer stands absent. */
  kahuaUrl?:    string | null;
  /** The HEARTH's daemon working document (road row `L4f`): the url the worn face's signed log names for this device, granted
   *  to the daemon island of a vessel that crosses to its own hearth. The daemon wiki's working slot mounts it. Absent/null:
   *  the slot stays this device's own. */
  hearthWorkingUrl?: string | null;
  /** THE DAEMON ISLAND ANSWERS VERBS (`answer-home`): its answer store stands in its memory and hands each answer to the
   *  vessel's. Granted to the daemon island alone; absent on every wiki island. */
  answers?: true;
  /** THE FLOOR'S REST KEY as the vessel holds it for this composition (`floor-registry`): `stands` where the vessel derived
   *  it, else the refusal the floor's registry answers (`vessel-locked`: the key stays shut; `floor-unkeyed`: the place
   *  derives none, a herm). Granted to the daemon island alone; absent reads as `floor-unkeyed` (fail closed). */
  floorKey?: "stands" | "vessel-locked" | "floor-unkeyed";
  /** THE WORK FLOOR'S JUDGE (`lar:///engine.floor.paces`): the one island that judges the machine's floor ledger
   *  (`lar:///ha.ka.ba/herm/floor/…`). The vessel grants it to its own herm wiki island alone, by its residency config;
   *  a browser view or session surface open on herm carries none, so no ask meets two judges. Absent: the island judges nothing. */
  floorJudge?: true;
  /** The worn face's daemon canon (`daemonFaceCanonBag`), the document its catalog row names: the daemon recipe's
   *  `canonBag` slot mounts from this grant alone. Absent at the floor, where the daemon wiki reads no canon. */
  canonUrl?:    string | null;
}
