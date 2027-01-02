import { slotSourceAnswers, type SlotAsk } from "./island-protocol/slot-wire.js";
/**
 * VesselIslandPoolCore — the one platform-blind island pool.
 *
 * Holds all island residency ONCE — wela/anu + pin, LRU, sweeper, placeWikiVerb, placeControlEvent,
 * diskMirror. Node and browser each supply only a VesselIslandHost (worker spawn,
 * sync channel, per-wiki storage, the ready handshake flag) and pool config
 * (mainRepo, diskMirrorGrant, hotCap); the browser runs the same residency on a
 * smaller hotCap. `pinned` turns load-bearing wherever a finite hotCap creates
 * eviction pressure.
 *
 * TWO DOORS, ONE SLOT TABLE. `mountSurface` mounts a SESSION's island: it keys the island by the whole
 * session key `(sessionId, generation, surfaceId, wikiId, facePlaneId, recipeRevision, capabilityProfile)`,
 * opens the session's scoped document view over exactly what its effective recipe resolved, attaches the
 * island's port through that view, and hands the island no durable store. The pool's bookkeeping, pending
 * calls, failure accounting and leases all read that one key. A session's end (`closeSession`) and its
 * fence (`fenceSession`) reach every surface it holds, a mount in flight among them. `mountWiki` mounts an island outside any
 * session, keyed by its wiki and reaching the Repo over a broad port; every interactive surface leaves that
 * door when its caller opens a session (lar:///ha.ka.ba/lares/api/pono/session-contract#/islands).
 *
 * No TW5 dependency — pure protocol + transport + residency, so it lives in mesh.
 * The vessel main thread holds NO engine reference; every TW5 VM runs inside the
 * island worker (no-VM-on-main-thread law).
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/vessel-island-pool-core
 */

import { docsBeneath, serveIsland, type IslandDocs } from "./island-repo.js";
import { wikiIslandReach, type VesselDocBooks } from "./wiki-island-reach.js";
import { awaitIslandMsg } from "./vessel-host.js";
import { VerbRefusal } from "./verb-refusal.js";
import type { EndableWait } from "./nalu/waits.js";
import { DAEMON_WIKI_SLUG, SYSTEM_BAGS, expandRecipe, wikiBagUri, wikiSlotUri, type WikiSlotKind } from "./wiki-recipe.js";
import { isFaceScopedBag } from "./persona-scope.js";
import type { VesselWorkerHandle, VesselIslandHost } from "./vessel-host.js";
import {
  isIslandToVesselMsg,
  isTeardownFault,
  mkManifest,
  mkTeardown,
  mkDaemonWithdrawVerb,
  mkWikiPlaceVerb,
  mkSensoriumSignal,
} from "./island-protocol.js";
import type { SensoriumSignalType } from "./island-protocol.js";
import type {
  AutomergeUrl,
  DocHandle,
  Repo,
} from "@automerge/automerge-repo";
import { hasHeads } from "@automerge/automerge";
import type {
  IslandMsg_Event,
  IslandMsg_Ea,
  IslandMsg_Ready,
  IslandMsg_TeardownAck,
  WikiMsg_VerbResult,
} from "./island-protocol.js";
import type { HatMount, WikiMountSpec, WikiRecipe } from "./wiki-recipe.js";
import { documentIdOfUrl } from "./document-id.js";
import type { ResidencyTemperature } from "./bag-residency.js";
import { SessionDocumentView } from "./session-document-view.js";
import type { LarDoc } from "./base-doc.js";
import { genesisFloorCidOf } from "./floor-pin.js";
import {
  floorShadowExplained, floorShadowExplainedLine, floorShadowLine, floorShadowReadingLine, foldFloorShadowTally, readFloorShadow, readFloorShadowTally,
  type FloorShadowStore, type FloorShadowTally,
} from "./floor-shadow.js";
import { isCapabilityProfile, type CapabilityProfile } from "./session-contract.js";
import { facetsOfSurfaceRecipe, resolvedSlotsOf, type SurfaceRecipe } from "./surface-recipe.js";
import { FLOOR_BAG } from "./wiki-recipe.js";
import { verifyCidBytes } from "./cas-transit.js";
import { makePortDoor, type PortPlacement, type PortPolicy } from "./port-lease.js";
import { isPortKind, mkPortGone, type PortGoneReason, type PortHolderMsg, type PortIslandToVesselMsg } from "./record-port.js";
import type { IslandGrants, IslandMsg_ViewCatalog, IslandMsg_ViewContent, IslandMsg_ViewSettle } from "./island-protocol.js";

// ── Slots — two-state thermal axis (wela/anu) + orthogonal pin flag ──────────

interface IslandSlot {
  temperature: "wela";
  pinned:      boolean;
  /** The slot's key: a wiki id for an island outside any session, the whole session key for a surface. */
  wikiId:      string;
  worker:      VesselWorkerHandle;
  /** Vessel side of the island sync channel. Close on unmount (Law §7). */
  mainPort:    MessagePort;
  /** Ends what the vessel serves over `mainPort`: the documents this island had open. */
  endService:  () => void;
  /** True from the moment a teardown begins: an island on its way down takes no new placement. */
  closing:     boolean;
  /** A session surface's standing: its key parts, the scoped view its port rides, and whether the owner has
   *  confirmed it holds what the island wrote (`view:settle`). Null outside a session. */
  surface:     { readonly parts: IslandKeyParts; readonly view: SessionDocumentView; readonly standing: SurfaceStanding } | null;
}

/**
 * What the owner knows of one surface island's writes. `settled` reads true once a settle ask answered true
 * WITHIN THE CURRENT EPOCH; a teardown opens a new epoch, so an ask that began before it counts for nothing
 * and frees the one waiting place for the teardown's own ask.
 */
interface SurfaceStanding { settled: boolean; settling: boolean; epoch: number }

/** How one island's unmount ended. `settled` rides a session surface alone: true when the owner confirmed,
 *  before the island went, that it holds every write the island named. An island that keeps no store and
 *  ends unsettled may have taken a write with it, and the caller reads that here. */
export interface IslandEnd {
  readonly wikiId:   string;
  readonly acked:    boolean;
  readonly settled?: boolean;
}

// ── The island's identity ──────────────────────────────────────────────────────────────────────

/** The seven parts that name one session surface's island. */
export interface IslandKeyParts {
  readonly sessionId:         string;
  readonly generation:        number;
  readonly surfaceId:         string;
  readonly wikiId:            string;
  readonly facePlaneId:       string;
  readonly recipeRevision:    string;
  readonly capabilityProfile: CapabilityProfile;
}

/** The most heads one document may carry in a settle ask, and the shape of each: a hex change hash. */
const SETTLE_MAX_HEADS = 1024;
const HEAD_HASH = /^[0-9a-f]{64}$/;

/**
 * The session a caller acts for, as the owner checked it against its own table before it placed anything.
 * A placement toward a SURFACE island names it, and the pool passes the placement only when the island's
 * own key carries that session and that generation: a caller that holds one session's key reaches no other
 * session's island, and a call from an earlier generation reaches no later one.
 */
export interface PlacingSession {
  readonly sessionId:  string;
  readonly generation: number;
}

/** A fault in what a caller handed the pool as a surface mount. Its message leads with the fault's name. */
export class SurfaceMountError extends Error {}

const nonEmpty = (value: unknown): value is string => typeof value === "string" && value.length > 0;

/** Every surface key starts here, and the wiki door refuses an id that does: the two doors share no slot. */
export const SURFACE_KEY_PREFIX = "surface:";

/**
 * THE ISLAND KEY. One string per distinct seven-part key, and never one string for two: the parts ride a JSON
 * array in a fixed order, so no part's content can read as a boundary between two others. A part that fails
 * its type throws; nothing defaults.
 */
export function islandKey(parts: IslandKeyParts): string {
  const { sessionId, generation, surfaceId, wikiId, facePlaneId, recipeRevision, capabilityProfile } = parts;
  if (!nonEmpty(sessionId) || !nonEmpty(surfaceId) || !nonEmpty(wikiId) || !nonEmpty(facePlaneId) || !nonEmpty(recipeRevision)) {
    throw new SurfaceMountError("island-key-part-absent");
  }
  if (typeof generation !== "number" || !Number.isSafeInteger(generation) || generation < 0) throw new SurfaceMountError("island-key-generation-malformed");
  if (!isCapabilityProfile(capabilityProfile)) throw new SurfaceMountError("island-key-profile-unknown");
  return SURFACE_KEY_PREFIX + JSON.stringify([sessionId, generation, surfaceId, wikiId, facePlaneId, recipeRevision, capabilityProfile]);
}

/**
 * One session surface to mount: the session's route, and the effective recipe the one resolver returned for
 * this mount. The wiki, the face plane, the revision and the profile all read from that recipe, so no caller
 * can state a key that disagrees with what the island lays.
 */
export interface SurfaceMount {
  readonly sessionId:  string;
  readonly generation: number;
  readonly surfaceId:  string;
  readonly recipe:     SurfaceRecipe;
  /** Whom the session's face signs as in this wiki (`userIdOf`). Absent: nobody. */
  readonly userId?:    string;
  /**
   * THE BODY THIS SURFACE RUNS IN, where the caller holds one: a page runs its own wiki's engine on its main thread, and the pool speaks
   * to it as it speaks to a worker. Absent, the pool spawns a worker. The pool takes the body whole: every end terminates it.
   */
  readonly body?:      VesselWorkerHandle;
  /** Does the document at `documentId` reference the content at `cid`? The owner answers from its own replica. */
  readonly referencesContent?: (documentId: string, cid: string) => boolean;
}

/** The key parts a surface mount names. */
export function islandKeyPartsOf(mount: SurfaceMount): IslandKeyParts {
  return {
    sessionId: mount.sessionId, generation: mount.generation, surfaceId: mount.surfaceId,
    wikiId: mount.recipe.wikiId, facePlaneId: mount.recipe.facePlaneId,
    recipeRevision: mount.recipe.revision, capabilityProfile: mount.recipe.profile,
  };
}

/** What one activation lays, whichever door it came through. */
interface ActivationPlan {
  readonly wikiUri:     string;
  readonly coreHash:    string | null;
  readonly recipe:      WikiRecipe;
  readonly grants:      IslandGrants;
  /** The plugin CIDs, or the refusal that fails the activation. */
  pluginCids(): Promise<{ readonly ok: true; readonly pluginCids: readonly string[]; readonly aside?: readonly string[] } | { readonly ok: false; readonly error: string }>;
  /** The session surface this activation mounts, or null for an island outside any session. */
  readonly surface:     { readonly parts: IslandKeyParts; readonly mount: SurfaceMount } | null;
  /** The unworn hat this activation mounts, or absent. */
  readonly hat?:        HatMount;
}

/** The documents a mount's grants name: its slot layers and its canon; `named`: its wiki's own and its face's catalog too. */
const grantDocsOf = (grants: Partial<IslandGrants>, named = false): string[] =>
  [grants.workingUrl, grants.personalUrl, grants.canonUrl, ...(named ? [grants.wikiUrl, grants.faceCatalogUrl] : [])].flatMap((url) => documentIdOfUrl(url) ?? []);

interface ColdSlot {
  temperature: "anu";
  /** Why this wiki ended before it answered its own close. Absent, it rests: its close answered, and the house holds its words. A file it still owed gets written once it opens again. */
  failed?: string;
  wikiId:      string;
}

type Slot = IslandSlot | ColdSlot;

/** One held disk-write grant. `sourcedRoots` (per-wiki grants alone) names, by wiki slug, the base a SOURCED slug projects
 *  under in place of `mirrorRoot`: a wiki whose bag stands in the canon source writes back beside that source, while every
 *  other slug keeps `mirrorRoot` (the mirror root splits by origin; the host derives the map from its source tree). */
export type DiskMirrorGrant = readonly {
  bagId: string; mirrorRoot: string; scope: string; perWikiSlug?: boolean; selfCanon?: boolean; wikiSlot?: WikiSlotKind;
  sourcedRoots?: Readonly<Record<string, string>>; consentSlugs?: readonly string[]; tempLayer?: boolean;
  /** A wiki's WORKING grant: the operator's workspace dir per slug (`/lar/workspaces/<name>`), where its share tiddler names one. */
  workspaceRoots?: Readonly<Record<string, string>>;
  /** A FACE-ROOTED grant (a wiki's personal layer, its temp layer): the face root's folder of the face the composition
   *  wears (its pet-name segment, `faces/<pet name>`), read at each mount, under the grant's `mirrorRoot` (`<root>/faces`);
   *  none: no mirror. */
  faceFolder?: () => string | null;
  /** The folder inside the face root for the realm holding a wiki (its pet name), read at each mount: two realms may each hold a
   *  wiki of one name, so a face's private layers name theirs; none: no mirror. */
  faceRealm?: (wikiSlug: string) => string | null;
  /** The root of a wiki whose layers the PLACE holds (the herm's realm, `<root>/realms/<pet name>`), answering ahead of `faceFolder`
   *  whichever face wears and under none; null for every wiki whose hand belongs to a face. */
  placeRoot?: (wikiSlug: string) => string | null;
  /** A per-wiki grant's REALM BASE (a wiki's working slot, its self canon): the folder a slug's mirror lays under by the realm
   *  that holds it (`<root>/realms/<pet name>/wikis` or `/bags`), read at each mount (the node mints a realm's default label
   *  on first read, so every realm names one); null: the host named no folder (a refusal it logs), so no mirror lays. A workspace
   *  and a sourced slug's canon source answer first. */
  realmBase?: (wikiSlug: string) => string | null;
  /** The name of a wiki's own folder on its realm's shelf, where it differs from the slug the wiki runs under (a wiki another face of
   *  this house made rests in that face's folder of the word). */
  folderOf?: (wikiSlug: string) => string;
}[];

/** Resolve a mount's disk mirrors: intersect the held grant (authority) with the
 *  recipe's `mirrorBags` (designation), then fill a per-wiki grant's bag + leaf
 *  from the recipe's `wikiSlug` at mount time.
 *
 *  Two per-wiki authorities expand BOTH bagId and leaf from the slug:
 *  - A `wikiSlot` entry names one of the live "above the fold" layers (e.g.
 *    `working` → bag `wikis/{slug}/working`, disk `wikis/{slug}`) — the live
 *    edit plane.
 *  - A `selfCanon` entry is the per-wiki CANON authority (the wiki's own
 *    `bags/{slug}` bag → disk `bags/{slug}`), yielding only when the recipe
 *    designates that canon AND no literal grant already covers it — so system
 *    wikis (lararium, a literal grant) keep their static roots and never
 *    double-project; a system wiki's canon never projects by self-canon at all
 *    (`bags/` projects on the Kahu's vessel alone, road `W26`).
 *
 *  A `temp` slot entry projects the wiki's user temp layer and yields only for a slug its `consentSlugs` names (the
 *  operator's consent tiddler, keyed by slug); the resolved entry carries `tempLayer`, so the projector bars the layer's
 *  internal volatile titles by namespace. A temp entry holds one face's hand, so a FACE-ROOTED one (`faceFolder`)
 *  lands in the writing face's root (`faces/<pet name>/<realm>/wikis/{slug}/temp`), never under the
 *  shared `wikis/{slug}/`; with no face worn it yields no mirror. A wiki whose layers the place holds (`placeRoot`, the herm)
 *  lands them in its realm's own root instead, under every face and under none.
 *
 *  A wiki's WORKING slot rests in its realm working layer (cabal-realm#/the-working-layer), and its grant may name a workspace for the
 *  slug (`workspaceRoots`): a shared wiki's workspace mirror then roots there. ONE FOLDER ANSWERS A WORKING LAYER, whichever
 *  seated writer wears: with no workspace named, a SOURCED slug's rests beside its canon source, `{source}/wikis/{slug}`
 *  (`sourcedRoots`), and a REALM-ROOTED grant (`realmBase`, the node's) lays it under the realm the slug's label names,
 *  `realms/<pet name>/wikis/{slug}` (every realm carries a pet name: its default, the slug, minted on first read); a grant with
 *  no realm base keeps `{slug}` under its own root. No face relation enters that path. A mount
 *  whose face holds no writer's seat in the working layer designates no working mirror at all (`buildWikiMountSpec`), so it writes
 *  nothing there. A wiki's PERSONAL slot holds what the wearing face keeps for itself (operator ruling 2026-11-11), so its
 *  grant roots in the wearing face's root under the grant's OWN root and never beside a canon source:
 *  `faces/<pet name>/<realm>/wikis/{slug}/personal`, read off the grant's `faceFolder` and `faceRealm` at each mount; with no face worn it yields no mirror.
 *  A personal layer mirrors the face's overlay layer alone, never a copy of the working layer (face-pools #/one-copy).
 *
 *  OCAP-clean: authority stays in the static grant, designation in the synced
 *  recipe, the per-instance bag + subdir resolved here. */
export function resolveDiskMirrors(
  grant: DiskMirrorGrant,
  mirrorBags: readonly string[] | undefined,
  wikiSlug: string,
): DiskMirrorGrant {
  const perWikiBag = (g: DiskMirrorGrant[number]): string =>
    g.selfCanon ? wikiBagUri(wikiSlug)
    : g.wikiSlot ? wikiSlotUri(wikiSlug, g.wikiSlot)
    : g.bagId;
  const literalBags = new Set(grant.filter((g) => !g.selfCanon && !g.wikiSlot).map((g) => g.bagId));
  return grant
    .filter((g) => {
      const bag = perWikiBag(g);
      if (isFaceScopedBag(bag)) return false;
      // A consent-keyed grant (the user temp layer) yields only for a slug the operator's consent tiddler names.
      if (g.consentSlugs !== undefined && !g.consentSlugs.includes(wikiSlug)) return false;
      if (g.faceFolder !== undefined && !g.placeRoot?.(wikiSlug) && (!g.faceFolder() || !g.faceRealm?.(wikiSlug))) return false;
      // A REALM-ROOTED grant lays where its realm base names a folder, or where a workspace or the canon source answers first.
      if (g.realmBase !== undefined && !Object.hasOwn(g.sourcedRoots ?? {}, wikiSlug)
        && !(g.wikiSlot === "working" && Object.hasOwn(g.workspaceRoots ?? {}, wikiSlug)) && g.realmBase(wikiSlug) === null) return false;
      // A SYSTEM wiki's canon projects through its LITERAL grant alone, which only the Kahu's vessel holds: self-canon
      // never reaches `bags/lararium`, so no vessel outside the cabal writes under them.
      return g.selfCanon
        ? Boolean(mirrorBags?.includes(bag)) && !literalBags.has(bag) && !SYSTEM_BAGS.has(bag)
        : Boolean(mirrorBags?.includes(bag));
    })
    .map((g) => {
      // A sourced slug's per-wiki root writes back beside its source; every other slug keeps the grant's own root.
      const base = Object.hasOwn(g.sourcedRoots ?? {}, wikiSlug) ? g.sourcedRoots![wikiSlug]!
        : g.realmBase !== undefined ? g.realmBase(wikiSlug) ?? g.mirrorRoot
        : g.mirrorRoot;
      const { sourcedRoots: _sourced, consentSlugs: _consent, workspaceRoots: _workspaces, faceFolder: _face, faceRealm: _faceRealm, placeRoot: _place, realmBase: _realm, folderOf: _folder, ...held } = g;
      if (g.faceFolder !== undefined) {
        const place = g.placeRoot?.(wikiSlug);
        const at = place ? `${place}/${g.wikiSlot}/${wikiSlug}` : `${g.mirrorRoot}/${g.faceFolder()}/${g.faceRealm!(wikiSlug)}/wikis/${g.folderOf?.(wikiSlug) ?? wikiSlug}/${g.wikiSlot}`;
        return { ...held, bagId: perWikiBag(g), mirrorRoot: at, ...(g.wikiSlot === "temp" ? { tempLayer: true } : {}) };
      }
      if (g.wikiSlot === "working" && Object.hasOwn(g.workspaceRoots ?? {}, wikiSlug)) return { ...held, bagId: perWikiBag(g), mirrorRoot: g.workspaceRoots![wikiSlug]! };
      const leaf = g.wikiSlot === "temp" ? "/temp" : "";
      return (g.selfCanon || g.wikiSlot)
        ? { ...held, bagId: perWikiBag(g), mirrorRoot: `${base}/${g.folderOf?.(wikiSlug) ?? wikiSlug}${leaf}`, ...(g.wikiSlot === "temp" ? { tempLayer: true } : {}) }
        : g.perWikiSlug
          ? { ...held, mirrorRoot: `${base}/${wikiSlug}` }
          : held;
    });
}


export interface VesselIslandPoolCoreOptions {
  host: VesselIslandHost;
  portPolicy?: PortPolicy;
  /** Hears each message a leased port's holder takes: the island's own, and `port:gone` with its reason once the island leaves. */
  onPortMessage?: (binding: string, islandKey: string, msg: PortHolderMsg) => void;
  onPortDrop?: (islandKey: string, type: string, reason: "no-port-lease") => void;
  /** Vessel main Repo — each island's port reaches the documents beneath it. */
  mainRepo?: Repo | null;
  /** The documents as the face behind one wiki's island reads them, asked at each mount; a mount waits for the answer. Unsaid, every island reads the main Repo's. */
  docsOf?: (wikiId: string) => IslandDocs | Promise<IslandDocs>;
  /** Held disk-write capability — bag → mirror configs this pool MAY project. */
  diskMirrorGrant?: DiskMirrorGrant;
  /** This hearth's short name under the worn face (`hearthName`), read at each mount; null where no face stands lit. */
  hearth?: () => string | null;
  /** Called when an island OUTSIDE any session emits a verse-event reaction, a camera frame, a control
   *  result or a host-door ask. */
  onWorkerEvent?: (wikiId: string, msg: IslandMsg_Event) => void;
  /** What this vessel knows of a document, for each wiki island's reach. A pool with a `mainRepo` names it. */
  docBooks?: VesselDocBooks;
  /**
   * Called when a SESSION's island emits a verse-event reaction, a camera frame, a control result or a
   * host-door ask, with the key parts that island stands under. A session island's event never reaches `onWorkerEvent`: that door's callers place vessel verbs
   * from an event's payload, and a session acts through a gate bound to its own facets. Absent, a surface
   * island's events drop.
   */
  onSurfaceEvent?: (surface: IslandKeyParts, msg: IslandMsg_Event) => void;
  /**
   * R3/R4 — resolve ONE mount's own `spec.recipe` into the CIDs its manifest should carry (the
   * fixed boot-set floor UNION this wiki's verified, byte-checked offering selection). REQUIRED:
   * no flat vessel-wide `pluginCids` floor stands on either platform — each vessel supplies `islandPluginReader`
   * (`island-plugins`), and the constructor refuses to build a pool with neither, so
   * no blanket-list path can survive by omission. Called once per activation, BEFORE the worker
   * spawns; a refusal here throws, so a wiki whose recipe names an unresolvable, colliding, or
   * byte-missing offering never reads as an empty or successful mount — it fails the activation
   * outright, exactly like any other mount failure (counted in the same OTP intensity ledger).
   */
  /**
   * The floor manifest each mount's `@floor` read-face stands on, asked PER RECIPE: the host reads the recipe's slug ->
   * realm -> Nexus (`floor-pin` `recipeFloorNexusOf`) and that Nexus's accept, afresh at every activation, so the mount after
   * an accept stands on the accepted floor and one mount's read-face and plugin set read one Nexus. Absent, or answering
   * null, the island mounts its genesis floor. Both hosts bind the same pick.
   */
  floorCid?: (recipe: WikiRecipe) => string | null | Promise<string | null>;
  /** `island` names the mount by its whole id, so one hat's wiki loads what that hat approved. */
  resolvePluginCids: (recipe: WikiRecipe, island: string) => Promise<
    | { readonly ok: true; readonly pluginCids: readonly string[]; readonly aside?: readonly string[] }
    | { readonly ok: false; readonly error: string }
  >;
  /**
   * Called when the island's `ea` declaration lands — the island speaks
   * "sovereignty, breath, life" and the vessel RESPONDS (never a synthetic
   * vessel-side lifecycle event; the breath is the event). The durable
   * mailbox drains on ea: parked verbs deliver-to-identity the moment the
   * identity breathes again.
   */
  onEa?: (wikiId: string) => void;
  /**
   * THE READY WORD'S SIBLING: an island outside any session that faulted before its ea. The vessel hears the wiki and the
   * fault's words on the road `onEa` takes, so whoever waits on that engine (a page, a node vessel's seat) reads why none stands.
   */
  onIslandFault?: (wikiId: string, error: string) => void;
  /**
   * Read content by address from the vessel's own content store. A session island holds no store: its
   * scoped view decides each content read, and this reader then answers it. Absent, a surface's island
   * draws `content-store-absent` for every address.
   */
  readContent?: (cid: string) => Uint8Array | null | Promise<Uint8Array | null>;
  /**
   * THE FOUNDING RECORD (the vessel's genesis island document): the blobs every wiki island serves, and the genesis floor
   * its seed witness names. Present, each wiki mount runs the floor shadow read (`floor-shadow`) once per boot and floor:
   * the floor it stands on beside the record's own folds. The read never moves serving. Absent, no shadow read runs.
   */
  foundingRecord?: () => LarDoc | null | undefined;
  /** The blob tiddlers the image's own genesis seed ships: the shadow read checks a floor's plugins against these (a followed
   *  floor offers the image's bytes, which the founding record lacks); absent or null, against the founding record's. */
  imageSeedBlobs?: () => LarDoc["blobs"] | null | undefined;
  /** Where the shadow tally rests between boots; absent, the tally lives for this pool alone. */
  floorShadow?: FloorShadowStore;
  /** Mount failures tolerated per wiki in a tiddler before the cap trips. */
  maxMountFailures?: number;
}

// The intensity cap (MaxR/MaxT) bounds restart storms on a deterministically failing mount, by count.
const MAX_MOUNT_FAILURES          = 3;

/** Whether two specs mount one island: the engine, the grants and the designated mirrors read alike. */
const sameMount = (a: WikiMountSpec | undefined, b: WikiMountSpec): boolean => {
  const read = (s: WikiMountSpec): string => JSON.stringify([s.coreHash, Object.entries(s.grants).filter(([, v]) => v != null).sort(([x], [y]) => (x < y ? -1 : 1)), [...(s.recipe.mirrorBags ?? [])].sort()]);
  return a !== undefined && read(a) === read(b);
};

/** What moved between two specs, by name alone (an address never reaches a log): each grant gained, lost or changed, the engine, the mirrors. */
const specMoved = (a: WikiMountSpec | undefined, b: WikiMountSpec): string => {
  if (a === undefined) return "no spec stood";
  const was = a.grants as unknown as Record<string, unknown>, now = b.grants as unknown as Record<string, unknown>;
  const words = [...new Set([...Object.keys(was), ...Object.keys(now)])].sort().flatMap((k) =>
    JSON.stringify(was[k] ?? null) === JSON.stringify(now[k] ?? null) ? [] : [`${k} ${was[k] == null ? "gained" : now[k] == null ? "lost" : "changed"}`]);
  const mirrors = (s: WikiMountSpec): string => [...(s.recipe.mirrorBags ?? [])].sort().join(" ");
  return [...words, ...(a.coreHash === b.coreHash ? [] : ["engine changed"]), ...(mirrors(a) === mirrors(b) ? [] : ["mirrors changed"])].join(", ");
};
/** What a standing wiki takes in place: its slot layers, the catalog of a face that lights after it woke, and whom that face signs as. */
const GAINABLE = ["workingUrl", "personalUrl", "faceCatalogUrl", "userId"] as const;
/** What `next` adds to a mount it otherwise equals, or null where anything else moved (another face's catalog mounts again). */
const layersGained = (stood: WikiMountSpec | undefined, next: WikiMountSpec): Partial<IslandGrants> | null => {
  if (stood === undefined) return null;
  const gained = Object.fromEntries(GAINABLE.filter((slot) => next.grants[slot] && !stood.grants[slot]).map((slot) => [slot, next.grants[slot]!]));
  return Object.keys(gained).length > 0 && sameMount({ ...stood, grants: { ...stood.grants, ...gained } }, next) ? gained : null;
};

/** What the asker of a move brings: its own road for waking the wiki, whether anyone holds it, and a call for a move that waits on a parked call. */
export interface MoveBy {
  readonly wake?: () => Promise<unknown>;
  readonly held?: () => boolean;
  readonly onParked?: () => void;
}

/** One wiki-scope job as a caller places it. */
type WikiVerbPlacement = Omit<Parameters<typeof mkWikiPlaceVerb>[0], "requestId"> & {
  /** The call only listens and changes nothing: a move tells it so, and it answers at once. */
  readonly held?: boolean;
  /** The call changes nothing in its wiki. Unsaid, the pool reads it as a write. */
  readonly reads?: boolean;
};

/** What a caller hears of a call whose wiki stopped before it answered: a read changed nothing, a write may already stand. */
const unanswered = (wikiId: string, why: string, { verb, reads, title }: { readonly verb: string; readonly reads: boolean; readonly title: string | null }): VerbRefusal => reads
  ? new VerbRefusal("read-unanswered", `read-unanswered: wiki "${wikiId}" stopped (${why}) before ${verb} answered. Nothing changed; ask again`)
  : new VerbRefusal("write-unanswered", `write-unanswered: wiki "${wikiId}" stopped (${why}) before ${verb} answered, and its words may already stand. Read before you ask again: ${title === null ? `\`lares get recipe=${wikiId}\`` : `\`lares get recipe=${wikiId} title='${title}'\` shows "${title}"`}`);

/** One call parked on an island. */
interface PendingWikiVerb {
  /** The island the call went to: a lease that drops rejects every call still parked on it. */
  key:     string;
  verb:    string;
  /** What the caller hears where the island never answers: whether the call only read, and the title it named. */
  reads:   boolean;
  title:   string | null;
  resolve: (r: Record<string, unknown>) => void;
  reject:  (e: Error) => void;
  /** A call that only listens hears its wiki move. */
  moves?:  () => void;
}

/** The name an island's thread wears: its wiki's word (`herm`, `<key-id>@daemon`), the last segment of its id. */
const threadNameOf = (wikiId: string): string => wikiId.slice(wikiId.lastIndexOf("/") + 1);

export class VesselIslandPoolCore {
  private readonly _slots = new Map<string, Slot>();
  /** The one teardown handshake in flight per island; a call that arrives while it waits reads it. */
  private readonly _ending = new Map<string, Promise<IslandEnd>>();
  // Single-flight activation latch — one in-flight mount Promise per grain. The
  // single-owner gate: concurrent references to one cold grain fold into ONE
  // activation, so no stream ever spawns two sovereign workers (no safe epsilon).
  private readonly _activating = new Map<string, Promise<void>>();
  // Retained mount spec per grain — the reactivation source. A cold slot drops its
  // worker + ports, but its spec (recipe/grants/coreHash + pinned) stays here, so a
  // later REFERENCE re-mounts it byte-for-byte (Orleans activation-on-reference: the
  // grain identity outlives its physical activation). `ensureWiki` reads this.
  private readonly _mountSpecs = new Map<string, { spec: WikiMountSpec; pinned: boolean }>();
  /** The documents each island's grants name, as its reach reads them (`wiki-island-reach`). */
  private readonly _grantDocs = new Map<string, Set<string>>();
  /** The spec each wiki island booted on, so a spec that moves reads against what stands and not against what is kept. */
  private readonly _bootSpecs = new Map<string, WikiMountSpec>();
  /** The wikis whose seat moved under a standing island, each until its new island stands or fails: a call placed meanwhile waits on it. */
  private readonly _moves = new Map<string, Promise<void>>();
  /** Each moving wiki whose held calls already spoke. */
  private readonly _holdSpoken = new Set<string>();
  /** How many calls each move holds for the new island. */
  private readonly _heldCalls = new Map<string, number>();
  /** The ports whose island left, each until its holder hears why. */
  private readonly _portsLeft = new Map<string, Array<{ binding: string; portId: string }>>();
  private readonly _specListeners = new Set<(wikiId: string) => void>();
  /** The core hash and resolved plugin CIDs each wiki island last booted with. */
  private readonly _bootInputs = new Map<string, { coreCid: string; pluginCids: readonly string[] }>();
  private readonly _host:           VesselIslandHost;
  private readonly _slotGrants = new WeakMap<VesselWorkerHandle, { grants: IslandGrants; view: SessionDocumentView | null; docs: IslandDocs | null }>();
  private readonly _mainRepo:       Repo | null;
  private readonly _docBooks: VesselDocBooks | null;
  private readonly _docsOf: NonNullable<VesselIslandPoolCoreOptions["docsOf"]>;
  private readonly _diskMirrorGrant: DiskMirrorGrant;
  private readonly _hearth: () => string | null;
  private readonly _onWorkerEvent:  ((wikiId: string, msg: IslandMsg_Event) => void) | null;
  private readonly _onSurfaceEvent: ((surface: IslandKeyParts, msg: IslandMsg_Event) => void) | null;
  private readonly _resolvePluginCids: VesselIslandPoolCoreOptions["resolvePluginCids"];
  private readonly _floorCid: VesselIslandPoolCoreOptions["floorCid"];
  private readonly _onEa:           ((wikiId: string) => void) | null;
  private readonly _onIslandFault:  ((wikiId: string, error: string) => void) | null;
  private readonly _readContent:    VesselIslandPoolCoreOptions["readContent"] | null;
  private readonly _foundingRecord: VesselIslandPoolCoreOptions["foundingRecord"] | null;
  private readonly _imageSeedBlobs: VesselIslandPoolCoreOptions["imageSeedBlobs"] | null;
  private readonly _floorShadow:    FloorShadowStore | null;
  /** The floors this pool's boot already shadow-read: one reading per boot and floor, however many wikis mount. */
  private readonly _shadowRead = new Set<string>();
  private _shadowTally: FloorShadowTally | null = null;
  private _shadowChain: Promise<void> = Promise.resolve();
  private readonly _portsHeldListeners = new Set<(key: string, held: boolean) => void>();
  private readonly _portDoor: ReturnType<typeof makePortDoor>;
  private readonly _onPortMessage: VesselIslandPoolCoreOptions["onPortMessage"];
  private readonly _onPortDrop: VesselIslandPoolCoreOptions["onPortDrop"];
  /** THE WAITS A PERSON MAY END (sol-deep A11): each island whose mount or teardown stands waiting on its own word, with the
   *  supervisor's abort for that wait. An island wedged alive gives no word, so only the person's `endIsland` ends these. */
  private readonly _islandWaits = new Map<string, { readonly waitsOn: string; readonly abort: (why: Error) => void }>();
  /** WHAT A WAKING ISLAND STILL LACKS: each document it asked for that no linked device holds now, by its ask. The mount waits on,
   *  since a device may bring the words later; whoever asks meanwhile hears so at once (`onLack`). */
  private readonly _lacks = new Map<string, Map<string, { readonly slot: string; readonly why: () => string | null }>>();
  private readonly _lackListeners = new Set<(wikiId: string) => void>();
  /** What keeps a waking wiki from its documents, one sentence each, read afresh at each look: its home's own reason where one stands, else that no linked device holds it. */
  private _lacking(wikiId: string): string[] {
    return [...new Set([...this._lacks.get(wikiId)?.values() ?? []].map(({ slot, why }) => { const own = why(); return own === null ? `no device linked to this one now holds ${slot}` : `${slot}: ${own}`; }))];
  }
  /** Hear why a waking wiki lacks a document: at once where it lacks one already, else when it next does. Answers the stop. */
  onLack(wikiId: string, hear: (why: string) => void): () => void {
    const say = (of: string): void => { const why = of === wikiId ? this._lacking(wikiId)[0] : undefined; if (why !== undefined) hear(why); };
    this._lackListeners.add(say); say(wikiId);
    return () => { this._lackListeners.delete(say); };
  }
  /** Hear each move of the waits above or of the calls parked on an island: the wait board's road re-reads on it. */
  private readonly _waitsListeners = new Set<() => void>();
  private _waitsMoved(): void { for (const l of [...this._waitsListeners]) { try { l(); } catch (err) { console.error("[vessel-pool] a waits listener failed", err); } } }
  private readonly _pendingWikiVerbs = new Map<string, PendingWikiVerb>();
  // THE SESSION FENCES. A session that ended mounts nothing again, and a session that switched mounts nothing
  // under a generation it left. Ids and floors alone: no face, no surface, nothing a reader could list.
  private readonly _endedSessions = new Set<string>();
  private readonly _generationFloor = new Map<string, number>();
  // The key parts of each surface activation in flight, so a session's end reaches a mount that has not landed.
  private readonly _activatingSurfaces = new Map<string, { readonly parts: IslandKeyParts; view: SessionDocumentView | null }>();
  // THE WARM BODIES (`prewarmWiki`): a wiki island spawned ahead of its mount, loading its bundle and engine while the
  // vessel still waits on the bindings its manifest names. The mount adopts it; nothing else reads it.
  private readonly _warm = new Map<string, { readonly worker: VesselWorkerHandle; readonly ready: Promise<void> }>();
  // True from `disposeAll` on, for good: a mount that lands meanwhile or later (the herm's own wake runs unawaited) takes no slot.
  private _disposing = false;
  /** Each island still waking: a closing pool ends these waits, since a waking island may wait on a document only a standing vessel serves. */
  private readonly _wakes = new Set<AbortController>();
  // OTP intensity bookkeeping — per-wiki consecutive failure COUNT (no clock window); a clean mount or the operator's remount clears it.
  private readonly _mountFailures = new Map<string, { readonly n: number; readonly why: string }>();
  private readonly _maxMountFailures:     number;

  constructor(opts: VesselIslandPoolCoreOptions) {
    // M6 — no silent ignore. `resolvePluginCids` is REQUIRED in the type above; this runtime
    // guard catches a caller that reaches the constructor from plain JS (no compiler to stop it)
    // and refuses BY NAME rather than mounting every island against an absent resolver.
    if (!opts.resolvePluginCids) {
      throw new Error(
        "[vessel-pool] resolvePluginCids is required — every mount resolves its OWN recipe's " +
        "plugin selection; no flat vessel-wide pluginCids floor stands on any platform",
      );
    }
    this._host            = opts.host;
    this._mainRepo        = opts.mainRepo ?? null;
    this._diskMirrorGrant = opts.diskMirrorGrant ?? [];
    this._hearth          = opts.hearth ?? (() => null);
    this._onWorkerEvent   = opts.onWorkerEvent ?? null;
    if (opts.mainRepo && !opts.docBooks) throw new Error("[vessel-pool] docBooks is required beside mainRepo: without it every wiki island would reach every document");
    this._docBooks        = opts.docBooks ?? null;
    this._docsOf          = opts.docsOf ?? (() => docsBeneath(this._mainRepo!));
    this._onSurfaceEvent  = opts.onSurfaceEvent ?? null;
    this._resolvePluginCids = opts.resolvePluginCids;
    this._floorCid = opts.floorCid;
    this._onEa            = opts.onEa ?? null;
    this._onIslandFault   = opts.onIslandFault ?? null;
    this._readContent     = opts.readContent ?? null;
    this._foundingRecord  = opts.foundingRecord ?? null;
    this._imageSeedBlobs  = opts.imageSeedBlobs ?? null;
    this._floorShadow     = opts.floorShadow ?? null;
    this._portDoor = makePortDoor({ ...(opts.portPolicy ? { policy: opts.portPolicy } : {}),
      onHeld: (scope, held) => { for (const hear of this._portsHeldListeners) hear(scope, held); },
      post: (scope, msg) => {
        const slot = this._slots.get(scope);
        if (slot?.temperature === "wela" && !slot.closing) slot.worker.post(msg);
      } });
    this._onPortMessage = opts.onPortMessage;
    this._onPortDrop = opts.onPortDrop;
    this._maxMountFailures     = opts.maxMountFailures ?? MAX_MOUNT_FAILURES;
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  /** Ask every live wiki to start a best-effort drain; this does not acknowledge durability. */
  requestWikiDrains(): void {
    for (const slot of this._slots.values()) {
      if (slot.temperature !== "wela" || slot.closing) continue;
      try { slot.worker.post({ type: "wiki:request-drain" }); } catch { /* A departing worker must not block its peers. */ }
    }
  }

  /**
   * Spawn a wiki island's body AHEAD of its mount. The body's boot needs its manifest, and the manifest needs the slot
   * bindings the daemon answers; the spawn, the bundle and the engine need none of them. So a vessel that knows which wiki
   * it will mount spawns the body here, beside the daemon's own boot, and the mount for that wiki adopts it and posts the
   * manifest the moment its bindings stand. One body per wiki: a second call, a live slot or a mount in flight spawns
   * nothing. A mount that refuses (a plugin selection, a fence) or a pool that closes terminates the body unadopted.
   */
  prewarmWiki(wikiId: string): void {
    if (typeof wikiId !== "string" || wikiId.startsWith(SURFACE_KEY_PREFIX)) return;
    if (this._disposing || this._warm.has(wikiId) || this._activating.has(wikiId) || this._slots.get(wikiId)?.temperature === "wela") return;
    const worker = this._host.spawnWorker({ name: threadNameOf(wikiId) });
    this._wireWorkerListeners(wikiId, worker, null, { settled: false, settling: false, epoch: 0 }, null);
    // The browser body says `ready` once its engine loads; the listener stands from the spawn, so no word goes unheard.
    const ready = this._host.awaitReady
      ? awaitIslandMsg<IslandMsg_Ready>({
          expectedType: "ready",
          rejectOnTypes: ["fault"],
          subscribe:      (h) => worker.listen(h),
          subscribeError: (h) => {
            const offError = worker.onError(h);
            const offExit = worker.onExit?.((why) => h(new Error(why)));
            return () => { offError(); offExit?.(); };
          },
        }).then(() => undefined)
      : Promise.resolve();
    // An adopting mount reads a failed body's word; a body nobody adopts keeps its failure from going unhandled.
    ready.catch(() => {});
    this._warm.set(wikiId, { worker, ready });
  }

  /** Take the warm body spawned for `wikiId`, if one stands; the caller owns it from here. */
  private _takeWarm(wikiId: string): { readonly worker: VesselWorkerHandle; readonly ready: Promise<void> } | null {
    const warm = this._warm.get(wikiId) ?? null;
    this._warm.delete(wikiId);
    return warm;
  }

  /** Mount a wiki as a live (`wela`) island. `opts.pinned` exempts from LRU.
   *  Single-flight per grain: concurrent activations of one wikiId fold into ONE. */
  async mountWiki(wikiId: string, spec: WikiMountSpec, opts: { pinned?: boolean } = {}): Promise<"mounted" | "stood"> {
    // The wiki door never reaches a session's island: an id spelled as a surface key refuses.
    if (typeof wikiId === "string" && wikiId.startsWith(SURFACE_KEY_PREFIX)) throw new SurfaceMountError("wiki-id-reads-as-surface-key");
    // A pool that closes admits no mount: one that entered now could land after the close returned.
    if (this._disposing) throw new SurfaceMountError("pool-closing");
    // AN ISLAND ON ITS WAY DOWN STANDS FOR NO MOUNT. Its slot reads live until the teardown handshake ends,
    // so a mount that trusted the slot would answer success for an island that then leaves. The mount waits
    // for the one handshake in flight, by its own answer and no clock, and then enters afresh: it mounts a
    // new island, folds into another mount that waited beside it, or refuses where the pool closes.
    const ending = this._ending.get(wikiId);
    if (ending) {
      await ending;
      return this.mountWiki(wikiId, spec, opts);
    }
    // Already live — done.
    const existing = this._slots.get(wikiId);
    if (existing && existing.temperature === "wela") {
      if (opts.pinned) this._pin(wikiId);
      return "stood";
    }
    // Single-flight activation latch: an activation for this grain already runs →
    // FOLD into it. One sovereign body per stream, never two workers for one wikiId
    // (the single-owner law; the strong-consistency Orleans grain-directory, not the
    // eventual-consistency default). A cold→wela activation runs exactly once;
    // concurrent references await the ONE in-flight mount and share its outcome.
    const inFlight = this._activating.get(wikiId);
    if (inFlight) {
      await inFlight;
      if (opts.pinned) this._pin(wikiId);
      return "stood";
    }
    // Retain the spec BEFORE the mount can fail — so a later reference re-mounts the
    // grain identically whether this activation lands or not (the spec is the grain's
    // durable identity; the worker is just its current body).
    this._keepSpec(wikiId, { spec, pinned: opts.pinned ?? false });
    const activation = this._activate(wikiId, {
      wikiUri: wikiId, coreHash: spec.coreHash, recipe: spec.recipe, grants: spec.grants,
      // R3/R4 — PLUGINS LOAD BY THIS WIKI'S OWN RECIPE, on every platform.
      pluginCids: () => this._resolvePluginCids(spec.recipe, wikiId),
      surface: null, ...(spec.hat ? { hat: spec.hat } : {}),
    }, opts);
    this._activating.set(wikiId, activation);
    this._bootSpecs.set(wikiId, spec);
    try {
      await activation;
    } finally {
      this._activating.delete(wikiId);
    }
    return "mounted";
  }

  /**
   * THE KEPT SPEC MOVES (a seat, a share, a layer minted since): the wiki's next mount reads `spec`, and an island standing
   * on other grants goes down and mounts again on these. Where the wiki only gains layers, its island takes them and stands on.
   * The calls already parked on one that leaves answer first (one that only listens answers at once), a call placed from
   * then on waits for the new island, and the teardown settles every write the leaving one owes before it leaves. A wiki this pool
   * never learned keeps nothing. Where no new island stands, this throws and names the wiki down; a pinned or held wiki gets a
   * second mount first.
   */
  async replaceSpec(wikiId: string, spec: WikiMountSpec, by: MoveBy = {}): Promise<"unknown" | "kept" | "same" | "joined" | "remounted"> {
    const kept = this._mountSpecs.get(wikiId);
    if (!kept) return "unknown";
    this._mountSpecs.set(wikiId, { spec, pinned: kept.pinned });
    for (let move = this._moves.get(wikiId); move; move = this._moves.get(wikiId)) await move;
    await this._activating.get(wikiId)?.catch(() => {});
    await this._ending.get(wikiId);
    if (!this.has(wikiId)) return "kept";
    if (sameMount(this._bootSpecs.get(wikiId), spec)) return "same";
    let settled!: () => void;
    this._moves.set(wikiId, new Promise<void>((resolve) => { settled = resolve; }));
    try {
      const gained = layersGained(this._bootSpecs.get(wikiId), spec);
      if (gained && await this._joinLayers(wikiId, spec, gained)) return "joined";
      console.info(`[vessel-pool] ${wikiId}: mounts again (${specMoved(this._bootSpecs.get(wikiId), spec)})`);
      this._tellHeld(wikiId);
      if (this._parkedOn(wikiId)) by.onParked?.();
      await this._callsAnswered(wikiId);
      // Another act took the island down while the move waited (a cooling): the next reference mounts it on the moved spec, and
      // only a pinned or held wiki, or a call held here, brings it back now.
      if (!this.has(wikiId) || this._ending.has(wikiId)) {
        await this._ending.get(wikiId);
        if (!kept.pinned && !by.held?.() && !this._heldCalls.has(wikiId)) return "kept";
      } else {
        const end = await this.unmountWiki(wikiId, "island-remounted");
        if (!end.acked) console.warn(`[vessel-pool] ${wikiId}: the island left for its moved seat without settling every write; its own words above name what stayed unsaved`);
      }
      await this._standAgain(wikiId, kept.pinned, by);
      return "remounted";
    } finally {
      this._moves.delete(wikiId);
      this._holdSpoken.delete(wikiId);
      this._tellPortsGone(wikiId, this.has(wikiId) ? "island-remounted" : "island-down");
      settled();
    }
  }

  /**
   * THE STANDING ISLAND TAKES THE LAYERS ITS WIKI GAINED: its grants widen first, then it lays them in. Its pages open their ports
   * again and its held calls answer, since each reads under a grant that never named the new layers. Answers false where the
   * island took none, and the wiki remounts.
   */
  private async _joinLayers(wikiId: string, spec: WikiMountSpec, gained: Partial<IslandGrants>): Promise<boolean> {
    const slot = this._slots.get(wikiId);
    if (slot?.temperature !== "wela" || slot.surface) return false;
    this._slotGrants.set(slot.worker, { grants: spec.grants, view: null, docs: this._slotGrants.get(slot.worker)?.docs ?? null });
    // Its reach widens to the layers it gains before the island asks for them.
    for (const id of grantDocsOf(gained)) this._grantDocs.get(wikiId)?.add(id);
    const urls = Object.fromEntries(GAINABLE.flatMap((slot) => (gained[slot] ? [[slot, gained[slot]]] : [])));
    try { await this._parked({ key: wikiId, verb: "the layers' join", reads: false, title: null }, (requestId) => slot.worker.post({ type: "wiki:stand-again", requestId, gained: urls })); }
    catch (err) {
      console.warn(`[vessel-pool] ${wikiId}: its island took no new layer (${err instanceof Error ? err.message : String(err)}), so the wiki mounts again`);
      return false;
    }
    this._bootSpecs.set(wikiId, spec);
    this._releasePorts(wikiId);
    for (const { portId } of this._portsLeft.get(wikiId) ?? []) slot.worker.post(mkPortGone({ portId, reason: "island-remounted" }));
    this._tellHeld(wikiId);
    return true;
  }
  private _tellHeld(wikiId: string): void {
    for (const pending of this._pendingWikiVerbs.values()) if (pending.key === wikiId) pending.moves?.();
  }

  /**
   * Mount the wiki's new island after its old one left: once, and once more for a pinned or held wiki. A pinned wiki stands
   * outside the collector, so the pool mounts it; every other one wakes by the caller's own road. A failure names the wiki
   * down and spends none of its mount tries: the seat moved, and no reference failed.
   */
  private async _standAgain(wikiId: string, pinned: boolean, by: MoveBy): Promise<void> {
    const failures = this._mountFailures.get(wikiId);
    let why: unknown;
    for (let mount = 0; mount < (pinned || by.held?.() ? 2 : 1) && !this._disposing; mount++) {
      try {
        if (pinned || !by.wake) await this.ensureWiki(wikiId); else await by.wake();
        return;
      } catch (err) { why = err; }
    }
    if (failures) this._mountFailures.set(wikiId, failures); else this._mountFailures.delete(wikiId);
    const words = why instanceof Error ? why.message : "the pool closes";
    throw new Error(`${pinned ? "this pinned wiki stands down" : "the wiki stands down"}: its old island left for a moved seat and no new one mounted (${words}); the next reference mounts it on the moved seat`);
  }

  /** Each holder whose port left with this island hears so by name. A move holds the word until the new island stands or fails. */
  private _tellPortsGone(wikiId: string, reason: PortGoneReason): void {
    if (this._moves.has(wikiId)) return;
    const left = this._portsLeft.get(wikiId) ?? [];
    this._portsLeft.delete(wikiId);
    for (const { binding, portId } of left) {
      try { this._onPortMessage?.(binding, wikiId, mkPortGone({ portId, reason })); }
      catch (err) { console.error(`[vessel-pool] ${wikiId}: a port's holder did not hear its island leave`, err); }
    }
  }
  /** Drop every lease of this island and keep who held them until `_tellPortsGone`. */
  private _releasePorts(wikiId: string): void {
    const left = this._portDoor.releaseScope(wikiId);
    if (left.length > 0) this._portsLeft.set(wikiId, [...this._portsLeft.get(wikiId) ?? [], ...left]);
  }

  /** Hears each island whose first page port opens (`true`) and whose last one leaves (`false`); answers its unsubscribe. */
  onPortsHeld(listener: (key: string, held: boolean) => void): () => void {
    this._portsHeldListeners.add(listener);
    return () => { this._portsHeldListeners.delete(listener); };
  }

  /** A wiki that stood before its pinned mount asked takes the pin, on its island and on its kept spec. */
  private _pin(wikiId: string): void {
    const slot = this._slots.get(wikiId), kept = this._mountSpecs.get(wikiId);
    if (slot?.temperature === "wela") slot.pinned = true;
    if (kept) kept.pinned = true;
  }

  /** Hears each wiki whose spec this pool first keeps; answers its unsubscribe. */
  onSpecKept(listener: (wikiId: string) => void): () => void {
    this._specListeners.add(listener);
    return () => { this._specListeners.delete(listener); };
  }
  private _keepSpec(wikiId: string, kept: { spec: WikiMountSpec; pinned: boolean }): void {
    const first = !this._mountSpecs.has(wikiId);
    this._mountSpecs.set(wikiId, kept);
    if (first) for (const hear of [...this._specListeners]) hear(wikiId);
  }

  /** The wiki leaves this vessel: its kept spec drops, and a standing island settles its writes and goes down. */
  async forgetSpec(wikiId: string): Promise<void> {
    this._mountSpecs.delete(wikiId);
    await this._activating.get(wikiId)?.catch(() => {});
    await this.unmountWiki(wikiId, "wiki-retired");
  }

  /** The spec a wiki's next mount reads, or null for a wiki this pool never learned. */
  keptSpec(wikiId: string): WikiMountSpec | null { return this._mountSpecs.get(wikiId)?.spec ?? null; }
  /** Every wiki this pool keeps a spec for. */
  keptWikis(): string[] { return [...this._mountSpecs.keys()]; }

  /** Resolves once no call stands parked on the island, or the island leaves. */
  private _callsAnswered(wikiId: string): Promise<void> {
    if (!this._parkedOn(wikiId)) return Promise.resolve();
    return new Promise((resolve) => {
      const off = this.onWaitsMoved(() => { if (!this._parkedOn(wikiId)) { off(); resolve(); } });
    });
  }
  private _parkedOn(wikiId: string): boolean {
    return this.has(wikiId) && [...this._pendingWikiVerbs.values()].some((p) => p.key === wikiId);
  }

  /**
   * Mount one SESSION surface as its own island and return the island's key.
   *
   * The key carries all seven parts, so two sessions that wear one face take two islands, and a mount
   * repeated with the same key opens one (single-flight, like every activation). The recipe arrives resolved:
   * the island lays the documents it names and resolves nothing, so a recipe written after this mount reaches
   * the next mount (a new revision, a new key, a new island) and never this one. The island's port attaches
   * through a scoped document view opened over exactly the recipe's documents, and the island holds no
   * durable store.
   */
  async mountSurface(mount: SurfaceMount, opts: { pinned?: boolean } = {}): Promise<string> {
    const parts = islandKeyPartsOf(mount);
    const key = islandKey(parts);
    if (this._disposing) throw new SurfaceMountError("pool-closing");
    const fenced = this._fenceOf(parts);
    if (fenced) throw new SurfaceMountError(fenced);
    // An island on its way down stands for no mount (see `mountWiki`): wait for its handshake, then enter
    // afresh, where the fences and the closing read again.
    const ending = this._ending.get(key);
    if (ending) {
      await ending;
      return this.mountSurface(mount, opts);
    }
    const existing = this._slots.get(key);
    if (existing && existing.temperature === "wela") return key;
    const inFlight = this._activating.get(key);
    if (inFlight) { await inFlight; return key; }
    const floor = mount.recipe.slots.find((slot) => slot.slot === FLOOR_BAG)?.document;
    if (!floor) throw new SurfaceMountError("surface-recipe-floor-absent");
    const { pluginCids, aside } = mount.recipe;
    this._activatingSurfaces.set(key, { parts, view: null });
    const activation = this._activate(key, {
      wikiUri: mount.recipe.wikiId, coreHash: mount.recipe.coreHash, recipe: mount.recipe.recipe,
      grants: { islandUrl: floor, ...(mount.userId ? { userId: mount.userId } : {}) },
      // The one resolver already selected and byte-checked the plugins; the pool resolves nothing again.
      pluginCids: async () => ({ ok: true, pluginCids, aside }),
      surface: { parts, mount },
    }, opts);
    this._activating.set(key, activation);
    try {
      await activation;
    } finally {
      this._activating.delete(key);
      this._activatingSurfaces.delete(key);
    }
    return key;
  }

  /**
   * The live island a placement may reach, or the refusal's name. An island on its way down takes none. A
   * surface island takes a placement only from the session its own key carries, at that generation; an
   * island outside any session takes none that names a session.
   */
  private _placeable(key: string, session: PlacingSession | undefined): IslandSlot | string {
    const slot = this._slots.get(key);
    if (!slot || slot.temperature === "anu") return slot?.failed === undefined ? "no live island" : `no live island (it ended before its close answered: ${slot.failed})`;
    if (slot.closing) return "the island tears down";
    const parts = slot.surface?.parts ?? null;
    if (parts === null) return session === undefined ? slot : "no session holds this island";
    if (session === undefined || session.sessionId !== parts.sessionId || session.generation !== parts.generation) {
      return "the placing session holds no such surface";
    }
    return slot;
  }

  /** The fence a surface's key stands behind, by name, or null when its session still mounts. */
  private _fenceOf(parts: IslandKeyParts): "session-ended" | "generation-fenced" | null {
    if (this._endedSessions.has(parts.sessionId)) return "session-ended";
    const floor = this._generationFloor.get(parts.sessionId);
    return floor !== undefined && parts.generation < floor ? "generation-fenced" : null;
  }

  /**
   * CLOSE a session in good order: every surface it holds tears down, and each island first waits until the
   * owner holds what it wrote (`view:settle`), since a session island keeps no store. From this call on the
   * session mounts nothing: a mount still in flight refuses when it lands. Returns each ended key with whether
   * its island acked the teardown.
   */
  async closeSession(sessionId: string): Promise<IslandEnd[]> {
    this._endedSessions.add(sessionId);
    this._generationFloor.delete(sessionId);
    return this._endSurfaces((parts) => parts.sessionId === sessionId);
  }

  /**
   * FENCE a session: its scoped views close AT ONCE, before any island hears of the teardown, and then its
   * surfaces dispose. A write still on its way from a fenced island never lands; an effect in flight resolves
   * through its own receipt. With `beforeGeneration` the fence falls on every earlier generation alone, which
   * is the switch's third step; without it the whole session ends, as an observed revocation ends it.
   */
  async fenceSession(sessionId: string, beforeGeneration?: number): Promise<IslandEnd[]> {
    if (beforeGeneration === undefined) {
      this._endedSessions.add(sessionId);
      this._generationFloor.delete(sessionId);
    } else if (!this._endedSessions.has(sessionId)) {
      this._generationFloor.set(sessionId, Math.max(this._generationFloor.get(sessionId) ?? 0, beforeGeneration));
    }
    const fenced = (parts: IslandKeyParts): boolean =>
      parts.sessionId === sessionId && (beforeGeneration === undefined || parts.generation < beforeGeneration);
    for (const slot of this._slots.values()) {
      if (slot.temperature === "wela" && slot.surface && fenced(slot.surface.parts)) slot.surface.view.close();
    }
    // A surface still mounting already holds an attached view and no slot: the fence closes that view too.
    for (const landing of this._activatingSurfaces.values()) {
      if (fenced(landing.parts)) landing.view?.close();
    }
    return this._endSurfaces(fenced);
  }

  /** Tear down every live surface the predicate names, after any matching activation in flight has settled. */
  private async _endSurfaces(names: (parts: IslandKeyParts) => boolean): Promise<IslandEnd[]> {
    // A mount in flight lands behind the fence and refuses itself; wait for it so no island outlives this call.
    const landing: Promise<unknown>[] = [];
    for (const [key, entry] of this._activatingSurfaces) {
      const activation = this._activating.get(key);
      if (activation && names(entry.parts)) landing.push(activation.catch(() => undefined));
    }
    await Promise.all(landing);
    const ending: string[] = [];
    for (const [key, slot] of this._slots) {
      if (slot.temperature === "wela" && slot.surface && names(slot.surface.parts)) ending.push(key);
    }
    return Promise.all(ending.map((key) => this.unmountWiki(key)));
  }

  /** The key parts a live surface island stands under, or null for any other key. */
  surfaceOf(key: string): IslandKeyParts | null {
    const slot = this._slots.get(key);
    return slot?.temperature === "wela" ? slot.surface?.parts ?? null : null;
  }

  /**
   * Activation-on-REFERENCE — ensure a grain is live, mounting it from its retained
   * spec if cold/absent (Orleans: a reference activates the grain; the resolver need
   * not know whether it already runs). Idempotent + single-flight (folds through
   * mountWiki), so a cold→wela activation preserves single-owner under concurrent
   * references. Returns true when the grain is live after the call.
   *
   * A grain never mounted here (no retained spec) needs its spec resolved by the
   * CALLER first (the resolver's spec-resolution shore) — `ensureWiki` re-mounts a
   * KNOWN grain; it does not invent a spec. Absent a retained spec it returns false
   * (the caller resolves the spec, then calls `mountWiki`).
   */
  async ensureWiki(wikiId: string): Promise<boolean> {
    // An island on its way down stands for no reference, and the spec reads past its teardown: one that moved meanwhile never
    // mounts as it stood before.
    for (let ending = this._ending.get(wikiId); ending; ending = this._ending.get(wikiId)) await ending;
    if (this.has(wikiId)) {
      return true;
    }
    const retained = this._mountSpecs.get(wikiId);
    if (!retained) return false;
    await this.mountWiki(wikiId, retained.spec, { pinned: retained.pinned });
    return this.has(wikiId);
  }

  /**
   * A wiki's island goes down and stands again, so it reads its plugins afresh. A mount under way settles first: it read its set before
   * this ask, and joining it would answer for an island that never heard the change. `cold` where no island of it stood, so nothing
   * here ran a set of plugins; `down` where the island left and none stands in its place.
   */
  async remountWiki(wikiId: string, why: PortGoneReason = "island-reloading"): Promise<"stood" | "cold" | "down"> {
    await this._activating.get(wikiId)?.catch(() => {});
    if (!this.has(wikiId)) return "cold";
    await this.unmountWiki(wikiId, why);
    return await this.ensureWiki(wikiId) ? "stood" : "down";
  }

  /** The floor shadow tally as this pool last folded it; null before any wiki mounted with a founding record. */
  floorShadowTally(): FloorShadowTally | null { return this._shadowTally; }

  /** Read one floor beside the founding record, once per boot and floor; fold, keep and print. Never throws. The readings run
   *  one after another on one chain, so the store's load and save never race; a mount fires this and does not wait. */
  private _shadowReadFloor(pinned: string | null, coreHash: string | null): Promise<void> {
    const founding = this._foundingRecord;
    if (!founding) return Promise.resolve();
    let record: LarDoc | null | undefined;
    try { record = founding(); } catch { record = null; }
    const manifestCid = pinned ?? genesisFloorCidOf(record);
    const key = manifestCid ?? "";
    if (this._shadowRead.has(key)) return this._shadowChain;
    this._shadowRead.add(key);
    this._shadowChain = this._shadowChain.then(async () => {
      try {
        let imageBlobs: LarDoc["blobs"] | null | undefined;
        try { imageBlobs = this._imageSeedBlobs?.(); } catch { imageBlobs = null; }
        const reading = await readFloorShadow({ manifestCid, readBytes: this._readContent ?? null, islandBlobs: record?.blobs, imageBlobs, coreSha256: coreHash });
        const prior = this._floorShadow ? readFloorShadowTally(await this._floorShadow.load()) : this._shadowTally;
        const tally = foldFloorShadowTally(prior, reading);
        this._shadowTally = tally;
        if (this._floorShadow) await this._floorShadow.save(tally);
        if (floorShadowExplained(reading, genesisFloorCidOf(record))) console.info(floorShadowExplainedLine(reading));
        else if (reading.verdict === "mismatch") console.warn(floorShadowReadingLine(reading));
        else console.info(floorShadowReadingLine(reading));
        console.info(floorShadowLine(tally));
      } catch (err) {
        console.info(`[floor shadow] the tally could not be kept: ${err instanceof Error ? err.message : String(err)}`);
      }
    });
    return this._shadowChain;
  }

  private _failuresOf(wikiId: string): number { return this._mountFailures.get(wikiId)?.n ?? 0; }
  /** One more failed mount, and why: the cap's own refusal names the last one, or nobody could tell what to mend. */
  private _countMountFailure(wikiId: string, why: unknown): void { this._mountFailures.set(wikiId, { n: this._failuresOf(wikiId) + 1, why: why instanceof Error ? why.message : String(why) }); }

  /** The operator's remount: forget one grain's failure count so its next mount tries afresh. The cap clears on this
   *  or on a clean mount, never on elapsed time. */
  forgetMountFailures(wikiId: string): void { this._mountFailures.delete(wikiId); }

  /** The activation body proper — intensity gate → LRU evict → spawn → `ea`
   *  handshake → live slot. Runs under mountWiki's single-flight latch, so exactly
   *  one activation runs per grain at a time (single-owner preserved). */
  private async _activate(wikiId: string, plan: ActivationPlan, opts: { pinned?: boolean }): Promise<void> {
    const pinned = opts.pinned ?? false;
    // Intensity gate (MaxR/MaxT): a wiki that keeps failing its mount inside
    // in a tiddler fails FAST and NAMED — never another full silence budget per
    // attempt, never a restart storm. Success or the operator's remount clears.
    if (this._failuresOf(wikiId) >= this._maxMountFailures) {
      throw new Error(
        `[vessel-pool] mount intensity cap for ${wikiId} — ` +
        `${this._failuresOf(wikiId)} failures in a tiddler; ` +
        `the last: ${this._mountFailures.get(wikiId)?.why}; the operator's remount clears it (forgetMountFailures)`,
      );
    }

    // No self-eviction here: the ONE residency collector (BagStowage +
    // per-grain-type dials) owns reachability + the wiki cap. It evicts the LRU wiki
    // through onEvict → unmountWiki as it drives activation, so the pool stays a pure
    // mount mechanism — one authority, no second collector. `pinned` still rides the
    // slot below (the collector reads pin-exemption on its own side).

    // R3/R4 — PLUGINS LOAD BY THIS WIKI'S OWN RECIPE, on every platform. They resolve BEFORE any
    // port opens or a cold worker spawns, so a refused selection (unknown offering, cid-mismatch, a
    // duplicate or boot-set-collision claim, missing or corrupt bytes) fails the activation outright,
    // counted in the SAME intensity ledger as any other mount failure, never a silent empty success;
    // a body spawned ahead (`prewarmWiki`) leaves terminated, unadopted. `resolvePluginCids` stands
    // required (constructor-enforced), so no mount falls through to a flat, unresolved floor.
    const warm = plan.surface ? null : this._takeWarm(wikiId);
    const resolved = await plan.pluginCids().catch((err: unknown) => { warm?.worker.terminate(); throw err; });
    if (!resolved.ok) {
      warm?.worker.terminate();
      this._countMountFailure(wikiId, resolved.error);
      throw new Error(`[vessel-pool] ${wikiId} plugin resolution refused: ${resolved.error}`);
    }
    const pluginCids = resolved.pluginCids;
    // THE FLOOR THIS MOUNT STANDS ON: a session's recipe names the floor its view admits (its first floor CID, the manifest's
    // own); every other island reads its own recipe's accept afresh, so the mount after an accept stands on that floor.
    const floorCid = plan.surface ? (plan.surface.mount.recipe.floorCids[0] ?? null)
      : ((await Promise.resolve(this._floorCid?.(plan.recipe)).catch((err: unknown) => { warm?.worker.terminate(); throw err; })) ?? null);
    // The mirror of a wiki island reads the plugin list the island booted with, never a second resolution that an offering change could move.
    if (!plan.surface && plan.coreHash) this._bootInputs.set(wikiId, { coreCid: plan.coreHash, pluginCids });
    // THE FLOOR SHADOW READ (backlog-awakens 3a): the floor this wiki stands on, beside the founding record it serves. It
    // only reads and records; the manifest below still carries the same floor and the island serves as before. NEVER ON THE
    // BOOT PATH: serving never waits on its answer, so a content reader or tally store that hangs stalls no mount.
    if (!plan.surface) void this._shadowReadFloor(floorCid, plan.coreHash);

    // THE ISLAND READS AS ITS FACE DOES: what that face keeps at another person's Nexus answers from its own copy there.
    const docs = this._mainRepo ? await Promise.resolve(this._docsOf(plan.surface?.mount.recipe.wikiId ?? wikiId)).catch((err: unknown) => { warm?.worker.terminate(); throw err; }) : null;

    // THE FENCE READS BEFORE ANY VIEW ATTACHES. A session that ended or switched while the plugins resolved,
    // or a pool that began to close, opens no channel at all.
    const fencedEarly = this._disposing ? "pool-closing" : plan.surface ? this._fenceOf(plan.surface.parts) : null;
    if (fencedEarly) { warm?.worker.terminate(); throw new SurfaceMountError(fencedEarly); }

    // THE SESSION'S SCOPED VIEW OPENS BEFORE ANY PORT EXISTS: malformed facets fail the activation, counted
    // in the same ledger, and no worker spawns for a view that cannot stand.
    let view: SessionDocumentView | null = null;
    const standing: SurfaceStanding = { settled: false, settling: false, epoch: 0 };
    if (plan.surface) {
      try {
        view = new SessionDocumentView({
          profile: plan.surface.parts.capabilityProfile,
          facets:  facetsOfSurfaceRecipe(plan.surface.mount.recipe),
          ...(plan.surface.mount.referencesContent ? { referencesContent: plan.surface.mount.referencesContent } : {}),
        });
      } catch (err) {
        this._countMountFailure(wikiId, err);
        throw err;
      }
      // The fence reaches this view from here on, though no slot holds it yet.
      const landing = this._activatingSurfaces.get(wikiId);
      if (landing) landing.view = view;
    }

    const { mainPort, docsPort } = this._host.newDocsChannel();
    // Every pool island renders one wiki: a session's port reaches what its view states, any other what its mount names
    // (`wiki-island-reach`), so another wiki's layers, the daemon document and a face's planes stay out of both.
    let endService = (): void => {};
    if (docs) {
      // Every face's daemon wiki lays bags of the same names, the worn face's among them, so each names the documents its own face owns.
      const granted = new Set(grantDocsOf(plan.grants, plan.recipe.wikiSlug !== DAEMON_WIKI_SLUG));
      this._grantDocs.set(wikiId, granted);
      const mount = { slug: plan.recipe.wikiSlug, bags: expandRecipe(plan.recipe), granted, ...(plan.hat || wikiId === DAEMON_WIKI_SLUG ? { own: granted } : {}) };
      endService = serveIsland(docs, mainPort, view ? view.reach : wikiIslandReach(mount, this._docBooks!));
      void view?.whenClosed().then(endService);
    }

    // A session's island spawns without the vessel's own doors: its view answers what it may ask. A warm body already
    // stands wired as a wiki island (no view, no session).
    const worker = warm?.worker ?? plan.surface?.mount.body ?? this._host.spawnWorker(plan.surface ? { session: true, name: "session" } : { name: threadNameOf(wikiId) });
    this._slotGrants.set(worker, { grants: plan.grants, view, docs });
    if (!warm) this._wireWorkerListeners(wikiId, worker, view, standing, plan.surface?.parts ?? null);

    // Disk-mirror = designation ∩ grant: the recipe (synced) DESIGNATES bags;
    // this pool's held grant names which it MAY write. A browser pool's empty
    // grant → never mirrors. The unforgeable authority lives in the grant.
    // Authority ∩ designation, with per-wiki-slug leaves filled from the recipe
    // (e.g. working → wikis/{slug}). See resolveDiskMirrors.
    //
    // EVERY ISLAND THIS POOL SPAWNS HOLDS AN EPHEMERAL REPLICA: no storage rides its manifest, on any platform. The
    // vessel's Repo rests every document once (single-owner law), and the island relays through it. A session island
    // carries no disk mirror either.
    const diskMirrors = plan.surface ? [] : plan.hat ? (plan.hat.diskMirrors ?? []) : resolveDiskMirrors(this._diskMirrorGrant, plan.recipe.mirrorBags, plan.recipe.wikiSlug);

    const manifestMsg = mkManifest(
      plan.wikiUri, docsPort, plan.recipe, plan.grants, plan.coreHash,
      {
        ...(diskMirrors.length ? { diskMirrors } : {}),
        ...(pluginCids.length ? { pluginCids } : {}),
        ...(resolved.aside?.length ? { aside: resolved.aside } : {}),
        ...(floorCid ? { floorCid } : {}),
        hearth: plan.hat ? plan.hat.hearth : this._hearth(),
        ...(plan.surface && view ? { view: true, resolved: resolvedSlotsOf(plan.surface.mount.recipe), ...(plan.surface.mount.recipe.nexus ? { nexus: plan.surface.mount.recipe.nexus } : {}) } : {}),
      },
    );

    try {
      // NO CLOCK DECIDES A MOUNT DEAD (causal-island law): the mount ends on the island's own word (`ready`, `ea`), its
      // `fault`, or the worker's error or exit. A mounting island still loading keeps the mount waiting.
      const failed = (h: (err: Error) => void): (() => void) => {
        const offError = worker.onError(h);
        const offExit = worker.onExit?.((why) => h(new Error(why)));
        return () => { offError(); offExit?.(); };
      };
      // A WEDGED MOUNT ENDS BY THE PERSON'S WORD (`endIsland`): the supervisor holds the wait's signal outside the worker.
      const wake = new AbortController();
      this._wakes.add(wake);
      if (this._disposing) wake.abort(new SurfaceMountError("pool-closing"));
      this._islandWaits.set(wikiId, { waitsOn: "its wake (ready, then ea)", abort: (why) => wake.abort(why) });
      this._waitsMoved();
      try {
        // Browser ES-module workers signal "ready" (WASM loaded) before manifest; a warm body heard its own from the spawn.
        if (warm) {
          const ended = new Promise<never>((_, reject) => { wake.signal.addEventListener("abort", () => reject(wake.signal.reason), { once: true }); });
          ended.catch(() => {});
          await Promise.race([warm.ready, ended]);
        } else if (this._host.awaitReady) {
          await awaitIslandMsg<IslandMsg_Ready>({
            expectedType: "ready",
            rejectOnTypes: ["fault"],
            subscribe:      (h) => worker.listen(h),
            subscribeError: failed,
            signal:         wake.signal,
          });
        }

        await awaitIslandMsg<IslandMsg_Ea>({
          expectedType:    "ea",
          rejectOnTypes:   ["fault"],
          subscribe:      (h) => worker.listen(h),
          subscribeError: failed,
          send: () => worker.post(manifestMsg, [docsPort]),
          signal:         wake.signal,
        });
      } finally {
        this._wakes.delete(wake);
        this._islandWaits.delete(wikiId);
        this._lacks.delete(wikiId);
        this._waitsMoved();
      }
    } catch (err) {
      // A failed mount cleans up after itself: the spawned worker dies, the
      // sync port closes, the failure lands in the intensity ledger. Without
      // the terminate, every ea timeout stranded a live worker thread.
      worker.terminate();
      view?.close();
      endService(); mainPort.close();
      this._countMountFailure(wikiId, err);
      // The island never breathed: the vessel hears why on the ready word's road. A listener's own throw never masks the fault.
      if (!plan.surface && !this._disposing) { try { this._onIslandFault?.(wikiId, err instanceof Error ? err.message : String(err)); } catch (heard) { console.error(`[vessel-pool] ${wikiId}: the fault's listener threw`, heard); } }
      throw err;
    }

    // THE FENCE READS AGAIN WHERE THE MOUNT LANDS. A session that ended, or switched, while this island booted
    // takes no slot: the island and its view go down, and the mount refuses by the fence's name.
    const fenced = this._disposing ? "pool-closing" : plan.surface ? this._fenceOf(plan.surface.parts) : null;
    if (fenced) {
      view?.close();
      endService(); mainPort.close();
      worker.terminate();
      throw new SurfaceMountError(fenced);
    }

    this._mountFailures.delete(wikiId);   // a clean mount clears the ledger
    this._slots.set(wikiId, {
      temperature: "wela", pinned, wikiId, worker, mainPort, endService, closing: false,
      surface: plan.surface && view ? { parts: plan.surface.parts, view, standing } : null,
    });
    // The breath of an island outside any session drains that wiki's mailbox. A session's island answers to
    // the caller that mounted it, which holds this mount's own promise; no wiki-keyed mailbox reads its key.
    if (!plan.surface) this._onEa?.(wikiId);   // the island breathed; respond
  }

  /** Unmount a live island via teardown handshake; slot goes cold (`anu`). Returns whether
   *  the island ACKED its own teardown, or this door CUT it after the island's fault or exit
   *  (H3/M4) — never silently folded into "torn down", so a caller's own shutdown report
   *  can name the cut honestly. */
  /**
   * THE TEARDOWN HANDSHAKE RUNS ONCE PER ISLAND. `disposeAll` and `unmountWiki` can both reach one island
   * while its handshake stands waiting. Every call that arrives then reads the one handshake in flight: a
   * call that sent its own `teardown` would wait on its own ack, and where the first call ended on its
   * bound and terminated the worker, the second would wait out a second bound for an ack no island stood
   * to give.
   */
  /** `why` names the reason each port's holder hears. */
  unmountWiki(wikiId: string, why: PortGoneReason = "island-down"): Promise<IslandEnd> {
    const inFlight = this._ending.get(wikiId);
    if (inFlight) return inFlight;
    const slot = this._slots.get(wikiId);
    if (!slot || slot.temperature === "anu") return Promise.resolve({ wikiId, acked: true });
    const ending = this._unmountOnce(wikiId, slot).finally(() => { this._ending.delete(wikiId); this._tellPortsGone(wikiId, why); });
    this._ending.set(wikiId, ending);
    return ending;
  }

  private async _unmountOnce(wikiId: string, slot: Extract<Slot, { temperature: "wela" }>): Promise<IslandEnd> {
    const workerSlot = slot;
    // The island takes no placement from here on: a verb placed after its settle would write past what
    // `settled` vouches for.
    workerSlot.closing = true;
    // ONLY A SETTLE THIS TEARDOWN DRAWS COUNTS. An island that settled earlier and wrote again leaves here
    // unsettled unless it asks afresh, so `settled` never vouches for a write the owner may lack.
    if (workerSlot.surface) {
      const standing = workerSlot.surface.standing;
      standing.epoch++;                                    // an ask that began before this teardown counts for nothing
      standing.settled = false;
      standing.settling = false;                           // and holds no place the teardown's own ask needs
    }
    let acked = true;
    // A teardown the island never acks ends by the person's word (`endIsland`): unacked, its owed writes read unsaved.
    const ack = new AbortController();
    this._islandWaits.set(wikiId, { waitsOn: "its teardown ack", abort: (why) => ack.abort(why) });
    this._waitsMoved();
    try {
      await awaitIslandMsg<IslandMsg_TeardownAck>({
        signal: ack.signal,
        expectedType: "teardown:ack",
        // The island answers its teardown either way: an ack, or a fault by name (`teardown-fault: …`) that ends the
        // handshake at once, unacked. Another fault crossing meanwhile (a late slot fault) ends nothing: the flush still runs.
        rejectOn:       isTeardownFault,
        subscribe:      (h) => workerSlot.worker.listen(h),
        // An island that left without an ack answers nothing further, so its exit ends the handshake as a fault does.
        subscribeError: (h) => {
          const offError = workerSlot.worker.onError(h), offExit = workerSlot.worker.onExit?.((why) => h(new Error(why)));
          return () => { offError(); offExit?.(); };
        },
        send: () => workerSlot.worker.post(mkTeardown()),
      });
    } catch (err) {
      acked = false;
      console.warn(`[vessel-pool] ${wikiId}: teardown handshake failed — ${err}; terminating anyway`);
    } finally {
      this._islandWaits.delete(wikiId);
      this._waitsMoved();
    }

    // The ports leave after the handshake: a write that settled in it reaches its page first.
    this._releasePorts(wikiId);
    // The scoped view closes with its island: its port's service ends and every gate refuses from here on.
    workerSlot.surface?.view.close();
    workerSlot.endService(); workerSlot.mainPort.close();
    workerSlot.worker.terminate();
    // A session's island never cools for a later reference to wake: its lease drops with it.
    if (workerSlot.surface) this._slots.delete(wikiId);
    else this._slots.set(wikiId, { temperature: "anu", wikiId, ...(acked ? {} : { failed: "its close went unanswered" }) });
    // Every call still parked on this island rejects by name: no caller waits out a lease that dropped.
    for (const [requestId, pending] of [...this._pendingWikiVerbs]) {
      if (pending.key !== wikiId) continue;
      this._pendingWikiVerbs.delete(requestId);
      pending.reject(unanswered(wikiId, "its island went down", pending));
    }
    this._waitsMoved();
    return workerSlot.surface ? { wikiId, acked, settled: workerSlot.surface.standing.settled } : { wikiId, acked };
  }

  /** Teardown all live islands. Returns which acked their own teardown and which this door
   *  CUT after a fault or exit — H3/M4: `Promise.allSettled` alone made every cut island
   *  read identically to an acked one, which is exactly how `main.ts` could claim "every
   *  teardown receipt landed" moments after logging a handshake timeout. */
  async disposeAll(): Promise<{ acked: readonly string[]; cut: readonly string[] }> {
    // A mount still in flight would land after this returned and stand with nobody to dispose it. The pool
    // marks itself closing, so each such mount refuses where it lands, and waits for every one of them. An island still waking
    // took no write yet, so its wait ends here by name: left alone, it can wait on the very vessel that waits on it.
    this._disposing = true;
    for (const wake of this._wakes) wake.abort(new SurfaceMountError("pool-closing"));
    // A body spawned ahead that no mount adopted leaves with the pool.
    for (const warm of this._warm.values()) warm.worker.terminate();
    this._warm.clear();
    const teardowns: Promise<IslandEnd>[] = [];
    await Promise.allSettled([...this._activating.values()]);
    for (const slot of this._slots.values()) {
      if (slot.temperature === "wela") teardowns.push(this.unmountWiki(slot.wikiId, "vessel-closing"));
    }
    const settled = await Promise.allSettled(teardowns);
    this._slots.clear();
    const acked: string[] = [];
    const cut: string[] = [];
    for (const s of settled) {
      if (s.status === "fulfilled") (s.value.acked ? acked : cut).push(s.value.wikiId);
      // unmountWiki never rejects (it catches its own handshake failure) — a rejection here
      // would be a harness fault; name it as cut-unnamed rather than silently dropping it.
    }
    return { acked, cut };
  }

  // ── Wiki-scope job dispatch ──────────────────────────────────────────────────

  /**
   * Place a wiki-scope job into a live island and await the result. While the wiki's seat moves, the job waits for the new island.
   *
   * THE LAW OF THE HOLD: a call placed from inside a wiki call must not wait on that wiki's move, for the move waits on the
   * outer call. No road places one today, and nothing here detects one: the first call a move holds behind a parked
   * one says so by name, and a person ends the wait with `endIsland`.
   */
  placeWikiVerb(
    wikiId: string,
    opts: WikiVerbPlacement,
    session?: PlacingSession,
    /** The caller leaves: the island ends the verb where it holds one, and the verb's own answer still settles this. */
    signal?: AbortSignal,
  ): Promise<Record<string, unknown>> {
    const move = this._moves.get(wikiId);
    if (!move) return this._placeVerbNow(wikiId, opts, session, signal);
    this._heldCalls.set(wikiId, (this._heldCalls.get(wikiId) ?? 0) + 1);
    const parked = [...this._pendingWikiVerbs.values()].filter((p) => p.key === wikiId).map((p) => p.verb);
    if (parked.length > 0 && !this._holdSpoken.has(wikiId)) {
      this._holdSpoken.add(wikiId);
      console.warn(`[vessel-pool] ${wikiId}: "${opts.verb}" (asked by ${opts.requestedBy}) held for the new island, behind ${parked.map((v) => `"${v}"`).join(", ")} still parked on the old one; if that call waits on this one neither ends, and endIsland frees both`);
    }
    this._waitsMoved();
    return move.then(() => {
      const others = this._heldCalls.get(wikiId)! - 1;
      if (others > 0) this._heldCalls.set(wikiId, others); else this._heldCalls.delete(wikiId);
      this._waitsMoved();
      return this._placeVerbNow(wikiId, opts, session, signal);
    });
  }

  private _placeVerbNow(wikiId: string, opts: WikiVerbPlacement, session: PlacingSession | undefined, signal?: AbortSignal): Promise<Record<string, unknown>> {
    if (signal?.aborted) return Promise.reject(new Error(`[vessel-pool] "${opts.verb}" for ${wikiId} left with its caller`));
    const slot = this._placeable(wikiId, session);
    if (typeof slot === "string") return Promise.reject(new Error(`[vessel-pool] ${slot} for ${wikiId}`));
    const worker = slot.worker;
    return this._parked({ key: wikiId, verb: opts.verb, reads: opts.reads === true, title: typeof opts.args["title"] === "string" ? opts.args["title"] : null }, (requestId, pending) => {
      if (opts.held) pending.moves = () => worker.post(mkDaemonWithdrawVerb(requestId, true));
      worker.post(mkWikiPlaceVerb({ ...opts, requestId }));
      signal?.addEventListener("abort", () => { if (this._pendingWikiVerbs.has(requestId)) worker.post(mkDaemonWithdrawVerb(requestId)); }, { once: true });
    });
  }

  /** Park one call on its island and post it. It ends on the island's answer, its unmount (a lease that dropped), or its exit or error
   *  (`_failParkedVerbs`); no timer answers for a call running long on a live island. */
  private _parked(call: Omit<PendingWikiVerb, "resolve" | "reject">, post: (requestId: string, pending: PendingWikiVerb) => void): Promise<Record<string, unknown>> {
    const requestId = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const pending: PendingWikiVerb = { ...call, resolve, reject };
      this._pendingWikiVerbs.set(requestId, pending);
      this._waitsMoved();
      post(requestId, pending);
    });
  }

  /**
   * WHAT EACH ISLAND STANDS WAITING ON, in words (sol-deep A11): its wake, its teardown ack, or the calls parked on it. An island
   * wedged alive ends none of these on its own; a supervisor shows them and hands the person `endIsland`.
   */
  islandWaits(): Array<{ readonly wikiId: string; readonly waitsOn: string }> {
    const out = new Map<string, string[]>();
    for (const [wikiId, wait] of this._islandWaits) out.set(wikiId, [wait.waitsOn]);
    for (const pending of this._pendingWikiVerbs.values()) {
      const parts = out.get(pending.key) ?? [];
      const parked = parts.findIndex((p) => p.endsWith("parked on it"));
      const count = parked >= 0 ? Number(parts[parked]!.split(" ")[0]) + 1 : 1;
      const words = `${count} call${count === 1 ? "" : "s"} parked on it`;
      if (parked >= 0) parts[parked] = words; else parts.push(words);
      out.set(pending.key, parts);
    }
    for (const [wikiId, count] of this._heldCalls) out.set(wikiId, [...out.get(wikiId) ?? [], `${count} call${count === 1 ? "" : "s"} held for its new island`]);
    return [...out].map(([wikiId, parts]) => ({ wikiId, waitsOn: parts.join("; ") }));
  }

  /**
   * THE PERSON ENDS AN ISLAND'S WAIT (clockless pattern P): a mount waiting on its wake refuses by `why` and its worker dies; a
   * teardown waiting on its ack ends unacked; a live island holding parked calls goes down through its teardown, which this
   * end cuts at once, so each parked call rejects by name. An answer the island sends afterward finds no listener. Answers
   * whether this island stood waiting on anything.
   */
  endIsland(wikiId: string, why: string): boolean {
    const reason = new Error(`[vessel-pool] ${wikiId}: ${why}`);
    const wait = this._islandWaits.get(wikiId);
    if (wait) { wait.abort(reason); return true; }
    const slot = this._slots.get(wikiId);
    if (slot?.temperature !== "wela" || ![...this._pendingWikiVerbs.values()].some((p) => p.key === wikiId)) return false;
    void this.unmountWiki(wikiId);
    this._islandWaits.get(wikiId)?.abort(reason);
    return true;
  }

  /**
   * THE POOL'S ROAD ON THE WAIT BOARD: each island that waits stands as `wiki/<wikiId>`, and the board's end door reaches
   * `endIsland` by the person's word. `onWaitsMoved` hears each move, so the board re-reads as the waits stand and settle.
   */
  waitRoad(): EndableWait[] {
    return this.islandWaits().map(({ wikiId, waitsOn }) => ({
      wait: `wiki/${wikiId}`,
      waitsOn,
      blocker: this._lacking(wikiId).join("; ") || null,
      ends: "its wait ends by name; owed writes rest unsaved (never flushed)",
      end: (why: string) => ({ stood: this.endIsland(wikiId, why) }),
    }));
  }

  /** Hears each move of the islands' waits; answers its unsubscribe. */
  onWaitsMoved(listener: () => void): () => void {
    this._waitsListeners.add(listener);
    return () => { this._waitsListeners.delete(listener); };
  }

  /** The island went away on its own (exit or error): every call parked on it rejects by name. */
  private _failParkedVerbs(wikiId: string, why: string): void {
    for (const [requestId, pending] of [...this._pendingWikiVerbs]) {
      if (pending.key !== wikiId) continue;
      this._pendingWikiVerbs.delete(requestId);
      pending.reject(unanswered(wikiId, why, pending));
    }
    this._waitsMoved();
  }

  placePort(key: string, binding: string, msg: unknown, session?: PlacingSession): PortPlacement {
    const slot = this._placeable(key, session);
    if (typeof slot === "string") return { ok: false, reason: slot };
    return this._portDoor.place(key, binding, msg);
  }

  closePortBinding(binding: string): void { this._portDoor.closeBinding(binding); }

  /** Post one sensorium read-signal INTO a live island — the daemon's supervision read ridden
   *  over the worker wire. FAILS LOUD when the designation names no live island (the confused-deputy
   *  ward at the mechanism: the designation carries the authority; nothing falls back to a default
   *  island). Fire-and-forget on the wire — the island answers on its `sensorium:frame` event, which
   *  routes back through onWorkerEvent, correlated by `requestId`. */
  placeSensoriumSignal(
    wikiId: string,
    msg: { signal: SensoriumSignalType; requestId: string; args?: Record<string, unknown> },
    session?: PlacingSession,
  ): void {
    const slot = this._placeable(wikiId, session);
    if (typeof slot === "string") {
      throw new Error(
        `[vessel-pool] sensorium signal refused — ${slot} for ${wikiId} ` +
        `(the designation must name a supervised, live island; no ambient fallback)`,
      );
    }
    slot.worker.post(mkSensoriumSignal(msg));
  }

  // ── Accessors ────────────────────────────────────────────────────────────────

  tier(wikiId: string): ResidencyTemperature | null {
    return this._slots.get(wikiId)?.temperature ?? null;
  }

  isPinned(wikiId: string): boolean {
    const slot = this._slots.get(wikiId);
    return slot?.temperature === "wela" ? slot.pinned : false;
  }

  /**
   * The engine inputs a mounted wiki's mirror reads: the core hash and plugin CIDs its island last booted with, the same two its manifest carried. Null when the wiki has no retained mount, no core
   * hash (pre-CAS), or a recipe whose plugins refuse: the mirror never guesses an input.
   */
  async mountInputsOf(wikiId: string): Promise<{ readonly coreCid: string; readonly pluginCids: readonly string[] } | null> {
    return this._bootInputs.get(wikiId) ?? null;
  }

  /** Whether an island stands to take a call; one on its way down takes none. */
  has(wikiId: string): boolean {
    const slot = this._slots.get(wikiId);
    return slot?.temperature === "wela" && !slot.closing;
  }

  stats(): { pinned: number; wela: number; anu: number } {
    let pinned = 0, wela = 0, anu = 0;
    for (const s of this._slots.values()) {
      if (s.temperature === "anu") anu++;
      else if (s.pinned)           pinned++;
      else                         wela++;
    }
    return { pinned, wela, anu };
  }

  /** The islands OUTSIDE any session, for the residency collector and a status read. A session's island
   *  never appears: a list of surface keys would name which sessions, and which faces, one vessel wears
   *  together, and the owner keeps no such roster. `stats()` counts them and names none. */
  inspect(): Array<{ wikiId: string; temperature: ResidencyTemperature; pinned: boolean; failed?: string }> {
    return [...this._slots.values()].filter((s) => s.temperature === "anu" || !s.surface).map((s) =>
      s.temperature === "wela"
        ? { wikiId: s.wikiId, temperature: s.temperature, pinned: s.pinned }
        : { wikiId: s.wikiId, temperature: s.temperature, pinned: false, ...(s.failed === undefined ? {} : { failed: s.failed }) },
    );
  }

  /** Whether the wiki rests: it went down and answered its close, so the house holds its words. A close under way answers once it ends. */
  async rests(wikiId: string): Promise<boolean> {
    await this._ending.get(wikiId);
    const slot = this._slots.get(wikiId);
    return slot?.temperature === "anu" && slot.failed === undefined;
  }

  get size(): number { return this._slots.size; }

  /** Whether a retained mount spec exists for this grain — true when the pool has
   *  mounted it at least once OR a resolver taught it one (so `ensureWiki` can
   *  activate it). The activation cap reads this to distinguish a reactivatable grain
   *  from a never-opened one (which needs the caller's `resolveWikiSpec`). */
  knowsSpec(wikiId: string): boolean {
    return this._mountSpecs.has(wikiId);
  }

  /** The mirror bags a known grain's own recipe designates (`WikiRecipe.mirrorBags`), or null for a grain this pool never learned. */
  mirrorBagsOf(wikiId: string): readonly string[] | null {
    const held = this._mountSpecs.get(wikiId);
    if (!held) return null;
    // A hat's folders come with its light, and no recipe designates them.
    return held.spec.hat ? (held.spec.hat.diskMirrors ?? []).map((grant) => grant.bagId) : [...(held.spec.recipe.mirrorBags ?? [])];
  }

  /** TEACH the pool a grain's mount spec WITHOUT mounting it — the resolver's shore
   *  for a never-opened wiki (resolveWikiSpec). Once taught, `ensureWiki` (and so
   *  the collector's onHydrate) can activate it exactly like a reactivated grain,
   *  through the single-flight latch. A no-op once the grain is already known, so a
   *  resolve never clobbers a live grain's retained spec. */
  registerSpec(wikiId: string, spec: WikiMountSpec, opts: { pinned?: boolean } = {}): void {
    if (this._mountSpecs.has(wikiId)) return;
    this._keepSpec(wikiId, { spec, pinned: opts.pinned ?? false });
  }

  // ── Private ───────────────────────────────────────────────────────────────────

  /**
   * One settle ask: true once this Repo's replica holds every head the island named, for every document the
   * session may write, and those documents rest in the owner's store. A document the session may only read
   * counts for nothing here: the view never took the island's change to it. A view that closed, or closes
   * while this waits, answers false at once.
   */
  private async _answerSettle(ask: IslandMsg_ViewSettle, view: SessionDocumentView | null, docs: IslandDocs | null): Promise<boolean> {
    if (!view || view.closed || !docs) return false;
    if (typeof ask.heads !== "object" || ask.heads === null) return false;
    const written: DocHandle<unknown>[] = [];
    const closed = view.whenClosed().then(() => false);
    // THE OWNER WALKS ITS OWN LIST, never the island's: only a document the session may write gets read off
    // the ask, so what the island names beyond that costs nothing, whatever its size.
    for (const url of view.writableDocuments()) {
      if (!Object.hasOwn(ask.heads, url)) continue;
      const heads = ask.heads[url];
      if (!Array.isArray(heads) || heads.length > SETTLE_MAX_HEADS || !heads.every((h) => typeof h === "string" && HEAD_HASH.test(h))) return false;
      if (heads.length === 0) continue;
      let handle: DocHandle<unknown>;
      try { handle = await docs.repoOf(url).find(url as AutomergeUrl); } catch { return false; }
      const holds = (): boolean => { try { return hasHeads(handle.doc() as Parameters<typeof hasHeads>[0], heads); } catch { return false; } };
      if (!holds()) {
        let stop = (): void => {};
        const arrived = new Promise<boolean>((resolve) => {
          const onChange = (): void => { if (holds()) resolve(true); };
          handle.on("heads-changed", onChange);
          stop = () => { handle.off("heads-changed", onChange); };
        });
        const reached = await Promise.race([arrived, closed]);
        stop();
        if (!reached) return false;
      }
      written.push(handle);
    }
    if (view.closed) return false;
    try { for (const handle of written) await docs.repoOf(handle.url).flush([handle.documentId]); } catch { return false; }
    return !view.closed;
  }

  /** One content ask: the view decides first, and only an address it passes ever reaches the store. */
  private async _answerContent(
    ask: IslandMsg_ViewContent, view: SessionDocumentView | null,
  ): Promise<{ bytes: Uint8Array | null; refusal?: string }> {
    if (!view) return { bytes: null, refusal: "view-absent" };
    const verdict = view.content(ask.cid);
    if (!verdict.ok) return { bytes: null, refusal: verdict.refusal };
    if (!this._readContent) return { bytes: null, refusal: "content-store-absent" };
    let bytes: Uint8Array | null = null;
    try { bytes = await this._readContent(ask.cid); } catch { bytes = null; }
    // The view may close while the store reads: a closed view answers nothing.
    if (view.closed) return { bytes: null, refusal: "view-closed" };
    // CONTENT ANSWERS TO ITS ADDRESS. Bytes that fail to recompute to the address they were asked under never
    // leave, and read exactly as bytes the store never held.
    return bytes instanceof Uint8Array && verifyCidBytes(bytes, ask.cid) ? { bytes } : { bytes: null, refusal: "content-absent" };
  }


  private _wireWorkerListeners(
    wikiId: string, worker: VesselWorkerHandle, view: SessionDocumentView | null, standing: SurfaceStanding, surface: IslandKeyParts | null,
  ): void {
    /** Each slot this island asked for, until its question ends. */
    const asked = new Map<string, { readonly slot: string; readonly why: () => string | null }>();
    const slots = this._mainRepo ? slotSourceAnswers({ findWithProgress: ((url: AutomergeUrl) => (this._slotGrants.get(worker)?.docs?.repoOf(url) ?? this._mainRepo!).findWithProgress(url)) as Repo["findWithProgress"] }, {
      privateSource: url => {
        const grants = this._slotGrants.get(worker)?.grants;
        return !!grants && [grants.catalogUrl].includes(url);
      },
      permits: url => {
        const held = this._slotGrants.get(worker);
        if (!held) return false;
        // An island under a session's view asks for what that view names. A house island reads its library bags off the catalog, so
        // its grants never list them; the share verdict judges their bytes (`wiki-island-reach`), and this answers how each stands.
        return held.view ? held.view.fetch(url).ok : true;
      },
      post: answer => {
        const lack = asked.get(answer.askId), lacks = this._lacks.get(wikiId);
        if (answer.verdict !== "pending") { asked.delete(answer.askId); if (lacks?.delete(answer.askId)) this._waitsMoved(); }
        else if (lack !== undefined && this._islandWaits.has(wikiId)) {
          this._lacks.set(wikiId, (lacks ?? new Map()).set(answer.askId, lack));
          for (const hear of [...this._lackListeners]) hear(wikiId);
          this._waitsMoved();
        }
        worker.post(answer);
      },
    }) : null;
    worker.onExit?.(() => slots?.close());
    worker.onError(() => slots?.close());

    worker.listen((raw: unknown) => {
      if (!isIslandToVesselMsg(raw)) return;
      if (raw.type === "slot:ask") { const ask = raw as SlotAsk; asked.set(ask.askId, { slot: ask.slot, why: () => this._slotGrants.get(worker)?.docs?.why?.(ask.docUrl) ?? null }); slots?.ask(ask); return; }
      if (isPortKind(raw.type)) {
        const msg = raw as PortIslandToVesselMsg;
        const holder = this._portDoor.holderOf(wikiId, msg.portId);
        if (holder && this._onPortMessage) this._onPortMessage(holder, wikiId, msg);
        else this._onPortDrop?.(wikiId, msg.type, "no-port-lease");
        return;
      }
      // THE VIEW'S TWO ASKED GATES. A catalog name and a content address answer from the island's own view;
      // an island that stands under no view draws the refusal `view-absent`, never another island's answer.
      if (raw.type === "view:catalog") {
        const ask = raw as IslandMsg_ViewCatalog;
        if (typeof ask.requestId !== "string") return;
        const answer = view ? view.catalog(ask.name) : null;
        worker.post({
          type: "view:catalog-result", requestId: ask.requestId,
          documentUrl: answer?.ok ? answer.documentUrl : null,
          ...(answer?.ok ? {} : { refusal: answer ? answer.refusal : "view-absent" }),
        });
        return;
      }
      // ONE VIEW SETTLE WAITS PER ISLAND AT A TIME (`standing.settling`): a second ask while one waits answers false at once, so a
      // session island cannot stack waiters on the owner by asking for heads that never arrive. RECEIPT asks below hold no such cap:
      // they run concurrently by ruling (L29), one answer per owed write, bounded by the island's owed titles, each ending on its
      // heads, its stall rounds, the peer's leave, or the round's close.
      if (raw.type === "view:settle") {
        const ask = raw as IslandMsg_ViewSettle;
        if (typeof ask.requestId !== "string") return;
        const answer = (settled: boolean): void => {
          try { worker.post({ type: "view:settled", requestId: ask.requestId, settled }); }
          catch { /* the island went away: nothing to answer */ }
        };
        if (standing.settling) { answer(false); return; }
        // The owner keeps the outcome: an island that goes down unsettled ends with `settled: false`, whatever
        // it acks. An answer lands in the standing only within the epoch its ask began in.
        const epoch = standing.epoch;
        standing.settling = true;
        standing.settled = false;
        const land = (settled: boolean): void => {
          if (standing.epoch === epoch) { standing.settling = false; standing.settled = settled; }
          answer(settled);
        };
        void this._answerSettle(ask, view, this._slotGrants.get(worker)?.docs ?? null).then(land, () => land(false));
        return;
      }
      if (raw.type === "view:content") {
        const ask = raw as IslandMsg_ViewContent;
        if (typeof ask.requestId !== "string") return;
        void this._answerContent(ask, view).then((answer) => {
          try { worker.post({ type: "view:content-result", requestId: ask.requestId, ...answer }); }
          catch { /* the island went away: nothing to answer */ }
        });
        return;
      }
      if (raw.type === "event") {
        // A SESSION ISLAND'S EVENT TAKES ITS OWN DOOR. The wiki door's consumers place vessel verbs from an
        // event's payload; a session's island reaches no such consumer.
        const msg = raw as IslandMsg_Event;
        if (surface) this._onSurfaceEvent?.(surface, msg);
        else if (this._onWorkerEvent) this._onWorkerEvent(wikiId, msg);
        return;
      }
      if (raw.type === "wiki:verb-result") {
        const result = raw as WikiMsg_VerbResult;
        const pending = this._pendingWikiVerbs.get(result.requestId);
        if (pending) {
          this._pendingWikiVerbs.delete(result.requestId);
          this._waitsMoved();
          // A REFUSAL BY NAME crosses whole: the outcome reads its reason (`dispatchVerb`), never a bare error's prose.
          if (result.error) pending.reject(result.refusal !== undefined ? new VerbRefusal(result.refusal, result.error) : new Error(result.error));
          else              pending.resolve(result.result ?? {});
        }
        return;
      }
      if (raw.type === "fault") {
        console.error(`[vessel-pool] island fault for ${wikiId}: ${(raw as { error: string }).error}`);
      }
    });
    // AN EXIT OR ERROR SPEAKS FOR ITS OWN ISLAND ALONE: a worker's exit can arrive after its successor stands under the same id.
    // A closing island's own teardown rejects its calls and tells its ports.
    const serves = (): boolean => { const slot = this._slots.get(wikiId); return slot?.temperature === "wela" && slot.worker === worker && !slot.closing; };
    worker.onExit?.((why) => {
      if (!serves()) return;
      this._failParkedVerbs(wikiId, why);
      this._releasePorts(wikiId);
      this._tellPortsGone(wikiId, "island-failed");
      // A dead island answers nothing, so the wiki reads cold and its next reference mounts it.
      if (!surface && !this._activating.has(wikiId)) this._slots.set(wikiId, { temperature: "anu", wikiId, failed: why });
    });
    worker.onError((err) => {
      if (serves()) {
        this._failParkedVerbs(wikiId, `error: ${err.message}`);
        this._releasePorts(wikiId);
        this._tellPortsGone(wikiId, "island-failed");
      }
      // A SESSION ISLAND THAT ERRED LEAVES THE HOUSE (road `P26`): its scoped view closes, so its leg's arrival unseats and
      // no gone island reads as standing in the arrival table.
      const erred = this._slots.get(wikiId);
      if (erred && erred.temperature === "wela" && erred.surface) { try { erred.surface.view.close(); } catch { /* already closed */ } }
      console.error(`[vessel-pool] island error for ${wikiId}:`, err);
    });
  }
}
