/**
 * island-protocol/manifest — the manifest a vessel delivers to a causal island, and the face auth one lit face carries.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-manifest
 */

import type { DeviceDelegationTiddler } from "../device-delegation.js";
import type { FaceAnchor } from "../face-anchor.js";
import type { PersonaKelEvent } from "../persona-kel.js";
import type { IslandGrants, IslandRestGrant, IslandViewStanding } from "./storage-grants.js";

// ── Vessel → island ──────────────────────────────────────────────────────────

/**
 * Deliver the materials a sovereign causal island needs to establish itself (boot TW5 + Repo-in-island).
 *
 * Island Sovereignty Law:
 *   - `syncPort` MUST be transferred (not cloned): `postMessage(msg, [msg.syncPort])`.
 *   - The island creates its own Automerge Repo with `MessageChannelNetworkAdapter(syncPort)`.
 *   - The island calls `repo.find(docUrl)` and awaits `handle.whenReady()` before declaring `ea`.
 *   - If `docUrl` is null the island creates a fresh empty doc (cold boot).
 *   - `coreHash` carries a SHA-256 hex of the TW5 core blob stored in `LarDoc.blobs[ENGINE_CORE_ID]` on the lararium CRDT doc; null = pre-content-addressed trust-on-delivery.
 *     This field is an intent vector: once a CAS store exists, null MUST be rejected at boot.
 *
 * BA-5 (revised): TW5 core bytes live in `LarDoc.blobs[ENGINE_CORE_ID]` on the lararium doc.
 * Islands read bytes from the CRDT after `handle.whenReady()`. The manifest carries only
 * `coreHash` (SHA-256 hex) as an integrity gate — never the raw bytes.
 * The vessel acts as courier — delivering capabilities, not raw bytes.
 * The island establishes its own sovereignty (`ea`) upon receipt.
 *
 * Prerequisite fields (island cannot think without these — not cargo):
 *   - `recipe` is the WikiRecipe slot structure (wikiSlug + optional libraryBags).
 *   - `grants` carries the island's typed structural capabilities (engine doc,
 *     own bag, keyhive-bound personal/draft, catalog registry ACCESS). Library bags
 *     never ride the manifest: the island resolves them itself from the catalog registry
 *     (recipe-watch reconcile — boot runs the same path as live composition).
 *
 * Plugin tiddlers travel via the lararium CRDT blob store (application/json blobs).
 * Islands read and apply them from the CRDT after `handle.whenReady()` — no manifest field needed.
 */

export interface IslandMsg_Manifest {
  type: "manifest";
  wikiUri: string;
  /**
   * SHA-256 hex of the TW5 core blob (`LarDoc.blobs[ENGINE_CORE_ID]`).
   * null = pre-CAS trust-on-delivery. Islands verify on read from the lararium CRDT doc.
   */
  coreHash: string | null;
  /**
   * CIDs (sha256) of the engine's plugin-tiddler blobs (application/json). The worker
   * resolves these — and the core (coreHash) — via the host's content-addressed
   * `resolveByCid` (local CAS), NOT by reading a CRDT-synced blob doc. NO FALLBACK STANDS
   * on either platform (M6/R4): `sovereign-kernel.ts` reads `msg.pluginCids ?? []`
   * and resolves exactly that list by CID — nothing else — so an absent or empty list boots the
   * engine with no plugin tiddlers at all, never a silent "read every blob off the oracle doc"
   * scan. `resolvePluginCids` is REQUIRED on both `VesselIslandPoolCore` (node and browser alike,
   * M6) and the daemon-VM boot path, so this field is always resolver-derived before a worker ever
   * sees it — there is no caller-side path left that could hand it absent for the pool to catch.
   *
   * THE RECIPE → SELECTOR → MANIFEST LINE (RECIPE: plugins load by recipe). The vessel never reads
   * `recipe.pluginOfferings` straight into this field: a per-island resolver (node:
   * `resolveNodeIslandPluginCids`; browser: `resolveBrowserIslandPluginCids`) resolves that ordered
   * CID list through `selectPluginBlobs` (`plugin-offering-selector.ts`) — which verifies each
   * named offering whole (signature, `pluginsCid` fold, provenance), refuses a duplicate plugin id
   * across offerings, and refuses outright any blob id inside the fixed boot set
   * (`boot-set-collision`, M3) — then checks every selected CID's bytes against the local CAS
   * (`cas.ts#verifyCasBytes`; missing or corrupt bytes refuse by name, never a silent empty
   * selection). ONLY THEN does the resolver fold the result together with the FIXED boot-set
   * floor's own plugin-tiddler CIDs (`cas.ts#bootSetPluginCids` — grammar + boot shadows, read off
   * the island doc's own blobs, independent of any recipe) into the one list this field carries.
   * `pluginCids` on the wire is therefore the UNION of that fixed floor and a VERIFIED,
   * byte-checked selection, in the recipe's order for its own portion — never a half-trusted CID
   * list read straight off a record, and never the recipe's selection ALONE: the resolver always
   * folds the floor in, so once it resolves at all the field carries the floor, or the engine boots
   * with no grammar. An empty or absent `recipe.pluginOfferings` selects no OPTIONAL plugins; the
   * field still stays present whenever the floor itself is non-empty (which, past genesis, it
   * always is).
   */
  pluginCids?: readonly string[];
  /**
   * The CIDs of the plugins the recipe names for the page alone (`WikiRecipe.pagePlugins`). The island boots none of them: it
   * keeps the list beside its boot set and hands their bytes to a page that opens on it.
   */
  pagePluginCids?: readonly string[];
  /**
   * The floor manifest CID the island mounts as its `@floor` read-face: the recipe's ACCEPTED floor
   * (`floor-pin` `floorCidToMount`, the place's accept for the recipe's Nexus). Absent, the island mounts the floor its genesis seed names
   * (`GENESIS_FLOOR_TIDDLER`). The island resolves it from the local CAS exactly as it resolves the genesis floor.
   */
  floorCid?: string;
  /** Slot structure for this wiki — wikiSlug + optional libraryBags. */
  recipe: import("../wiki-recipe.js").WikiRecipe;
  /** Typed structural capabilities (see IslandGrants). Libraries resolve via the catalog registry. */
  grants: IslandGrants;
  /**
   * THE ISLAND'S REST GRANT (`IslandRestGrant`): where the daemon island rests its holder material, apart from every
   * document. Absent on every wiki and session island. No manifest names a document store: every island's Repo relays
   * in memory, and the vessel's Repo rests what it holds.
   */
  rest?: IslandRestGrant;
  /** MessagePort for island-side Repo ↔ vessel Repo sync. MUST be transferred. */
  syncPort: MessagePort;
  /**
   * A SESSION ISLAND's standing under its scoped document view (session-contract#/the-document-view). Present:
   * the island's Repo announces `peerId` and no other (the view's leg admits that ID alone), holds no durable
   * store, and lays the slots `resolved` names without resolving any name itself. Absent: the island stands
   * outside any session (the vessel's own face-blind daemon).
   */
  view?: IslandViewStanding;
  /**
   * The absolute id of every slot that holds a document, by slot name: the session's effective recipe as the
   * one mesh resolver returned it at surface mount (session-contract#/the-effective-recipe). An island that
   * carries it lays exactly these documents and never re-resolves: a recipe write reaches the next mount.
   */
  resolved?: Readonly<Record<string, string>>;
  /**
   * Serializable disk mirror configs for island-hosted LarDiskProjector.
   * Each entry carries `bagId`, `mirrorRoot` (absolute path), and `scope`
   * (e.g. "daemon", "kahua") so the island can reconstruct `BagMirrorConfig`
   * via `namedBagMirror(scope, mirrorRoot)` from `bag-paths`.
   * Absent = no disk projection for this island.
   */
  diskMirrors?: readonly { bagId: string; mirrorRoot: string; scope: string; titlePaths?: boolean; tempLayer?: boolean }[];
  /** THIS HEARTH'S SHORT NAME under the worn face (`hearthName`): the drafts this island stands carry it. Absent where no face stands lit. */
  hearth?: string;
  /**
   * DAEMON-ISLAND ONLY — operator authn/z material for in-worker keyhive boot
   * (isomorphic-vessel epic, Stage 1). The daemon worker's `onEa` calls
   * `bootDaemonKeyhive` with this + its daemon CompositeStore (the cap-event
   * EventStore backing). Populated ONLY by openDaemonVm / openBrowserDaemonVm;
   * wiki manifests leave it absent, so the operator seed never reaches a wiki
   * worker. The seed crossing the worker boundary is the deliberate custody
   * boundary (operator-confirmed): the daemon island is the authn/z home.
   */
  daemonAuth?: {
    joinedFaces?: readonly JoinedFaceAuth[];
    /** The mounted face's random atom seed and its verifying key. */
    atom?: { readonly seed: string; readonly key: string };
    // NO VEIL ARCHIVE RIDES HERE (custody follows the keys): the island reads each face's archive from its own rest grant,
    // sealed under the key the face's atom seed derives inside the island (`@lararium/mesh/veil-rest`).
    /** Public place key for place checks; the face's atom supplies Keyhive identity. */
    placeVerifyingKey:     string;
    /** THIS VESSEL STANDS A WIKI'S OWN ISLAND, so a verb asked of a wiki at the door runs there. A locked vessel and a relay
     *  stand the herm's. */
    wikisAtHome?:          true;
    /** THIS STAND OF THE VESSEL: a random id its open mints once, the same at every re-open of this island inside it. Two stands
     *  compare equal or not, and nothing reads an order from them. Absent: the lift carries and burns nothing. */
    stand?:                string;
    /** THE MOUNTED FACE'S ADDRESS SECRET, hex, read from main-thread custody at the manifest's build (the node's
     *  `face-address-secret` record, the browser's keystore record): the face's own catalog derives its address from it
     *  (`faceCatalogDocUrl`). A wiki's working layer derives from no face secret: it rests in the wiki's realm working layer
     *  (cabal-realm#/the-working-layer). It crosses the worker boundary beside the atom seed, and only with a face lit. */
    faceAddressSecret?:    string;
    /** THE VESSEL'S SECRET HOME, read from main-thread custody at the manifest's build (`secret-home-store`): the document
     *  group-secret seals, dyads and Keyhive cap events rest in. Only its url crosses; the island reaches it by its own sync
     *  (the vessel shares it with its own islands alone) and asks the vessel's rest before each secret act. Absent: every
     *  Keyhive secret write refuses `secret-home-unavailable`. */
    secretUrl?:            string;
    /** The FACE's pins, present only when a face stands. A place founded and never lit carries NONE of
     *  them, and that names the WAKING FLOOR rather than a fault — canon has a vessel boot permissionlessly
     *  on its own key. The worker refuses a TORN face (some pins, not all), so absence buys FEWER CAPS and
     *  never a softened gate. */
    personaGroupId?:   string;
    /** THE LIT SET: this face's handle index on its vessel (`h<N>`), so a face-named INGEST finds its face by the ordinal the
     *  operator names. Absent: a composition that names none (a browser lift, a herm), and no face-named wave lands there. */
    handleIndex?:      number;
    /** This face's relation (its face plane pin, `faceRelationOf`): its daemon canon (`bags/daemon-<relation>`) stands by
     *  it. Absent: the face's daemon canon waits until a proof names it. */
    faceRelation?:     string;
    /** A LIT SIBLING'S PROVEN PLANES (sibling-plane-mount): its intent plane and the persona plane its roster folds from, as its
     *  own signed log named them when the vessel proved it at its light. The island re-checks the pair against that log and KEL
     *  before its door reads either; absent, the sibling's door stands none. */
    facePlanes?:       { readonly persona: string; readonly intents: string };
    faceAnchor?: FaceAnchor | null;
    meshCabalDocIdHex?:    string;
    /** Writable bag URIs to register so verify/delegate resolve (lar: URIs). */
    registerBags:          readonly string[];
    /** The PINNED signer DID — provenance only (the founding op-key = the KEL inception op-key). The Binding
     *  Gate does not PIN this; it pins `personaKel.prefix` and walks the KEL to the current head (no hybrid). */
    signerDid?:            string;
    /** The persona-KEL PIN + the LOCAL-replica chain the worker walks. `prefix` is the stable identifier (AID)
     *  read from the daemon bag (the pin's root of trust); `chain` is the seq-sorted key-event-log the MAIN thread read
     *  from its per-Nexus KEL board replica "as of last sync" (no-global-now). The Binding Gate asserts
     *  `chain[0].prefix === prefix`, walks to the current head op-key, and verifies the edge against THAT head —
     *  fail-closed on an absent/broken chain (never a global lookup). `board` names that KEL board's document, so a door that
     *  must read the lineage LIVE (the intent door: a rotation merged after boot reaches its next effect) reads the island's
     *  own replica of it; a door that needs it holds shut where the composer names none. */
    personaKel?:           { readonly prefix: string; readonly chain: readonly PersonaKelEvent[]; readonly board?: string };
    /** This vessel's signed device-delegation edge (root→vessel) — the public, Beelay-free binding. */
    deviceEdge?:           DeviceDelegationTiddler;
    /**
     * THE OUTBOX KEY, opened from its custody record and handed across at unlock. The island seals and opens its outbox's parcels under it for the life
     * of this composition. Absent on a floor composition: the outbox holds shut and every parcel verb refuses.
     */
    outboxKey?:            Uint8Array;
    /**
     * Whether the selected face's custody stands open. The island's veil rest writer requires `true`;
     * a faceless or locked composition exports no Keyhive identity bytes.
     */
    archiveOpens:          boolean;
  };
}

/** Authentication material carried by one unlocked joined face. */
export type JoinedFaceAuth = Required<Pick<NonNullable<IslandMsg_Manifest["daemonAuth"]>,
  "atom" | "personaGroupId" | "faceAnchor" | "personaKel" | "deviceEdge" | "signerDid" | "registerBags">> &
  Pick<NonNullable<IslandMsg_Manifest["daemonAuth"]>, "meshCabalDocIdHex" | "faceAddressSecret" | "handleIndex" | "faceRelation" | "facePlanes"> & {
    /**
     * EVERY LIT FACE PROJECTS ITS OWN WRITES: the mirror grants the vessel names for this face alone, each under that face's own
     * root (`<root>/faces/<pet name>/`): its daemon working top, its daemon canon, its kahua stage. The daemon island
     * mounts one projector over the face's own engine while the face stands lit, and stops it when the face drops. Absent (no
     * pet name, or a face that makes no folder), the face projects nothing. Never a crossroads or a temp layer: those belong
     * to the worn composition's own list.
     */
    readonly diskMirrors?: IslandMsg_Manifest["diskMirrors"];
    /**
     * THE RECARD (`lares vault recard face=N`), asked for this light alone: where the face's stand holds no prekey secret, it
     * mints its card before it registers its bags and rests the Archive after that card, keeping the face's identity. A light
     * that never meets the fault stands as it would. Never part of what the face lit from (`faceInputsDigest`).
     */
    readonly recard?: true;
  };
