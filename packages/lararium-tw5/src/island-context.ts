/**
 * island-context — shared IslandContext and IslandBehavior types.
 *
 * These types hold identical structure on all platforms (Node worker_threads,
 * browser Web Workers, future WASM/UE5 runtimes). The sovereign island kernel
 * on each platform constructs and passes this context; behaviors depend only
 * on this contract, never on platform-specific APIs.
 *
 * Lives in @lararium/tw5 because TW5Engine is the only non-mesh import —
 * placing it here avoids a circular dependency while keeping it isomorphic.
 *
 * Island Sovereignty Law §9: no sovereign VM and no key on a surface. Every
 * sovereign TW5Engine lives inside a Worker. Behaviors therefore always receive
 * this context from within a Worker — never from a main-thread caller.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/island-context
 */

import type { DocHandle } from "@lararium/mesh/automerge";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { IslandToVesselMsg } from "@lararium/mesh/island-protocol";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { FloorBag } from "@lararium/mesh/floor-bag";
import type { Repo } from "@lararium/mesh/automerge";
import type { SecretHomeStore } from "@lararium/mesh/secret-home";
import type { WikiRecipe } from "@lararium/mesh/wiki-recipe";
import type { TW5Engine }                        from "./tw5-vm.js";
import type { RecipeReadyBinding }              from "./island-recipe.js";
import type { ReceiptCapability }                        from "./receipt.js";

export interface IslandContext {
  wikiUri:   string;
  composite: CompositeStore;
  tw5:       TW5Engine;
  handles:   Map<string, DocHandle<LarDoc>>;
  post:      (msg: IslandToVesselMsg) => void;
  /** This hearth's short name under the worn face, as the manifest carried it (`hearthName`). */
  hearth?:   string;
  /** Request a best-effort drain; no persistence acknowledgement follows. */
  requestDrain?: () => void;
  /**
   * Where a hand's save of `title` would land through this island's adaptor (the cascade's save bag, a title living in a
   * higher layer staying there), asked as a probe that raises nothing; null where no layer this composition mounts takes
   * it. Absent where the island stands no adaptor.
   */
  saveBagOf?: (title: string, fields?: Readonly<Record<string, unknown>>) => string | null;
  /**
   * Lay each bound document this wiki's recipe names and no layer holds yet: the start's own procedure, run again. `over` names the
   * recipe as its live record reads now. Running it over what already stands changes nothing.
   */
  standLayers?: (arrived: readonly RecipeReadyBinding[], over?: WikiRecipe) => Promise<void>;
  /** Run the start's procedure again over widened grants: the layers they name, and the catalog of a face that lit since. Absent where no kernel stands the island. */
  standAgain?: (widened?: { readonly workingUrl?: string; readonly personalUrl?: string; readonly faceCatalogUrl?: string; readonly userId?: string }) => Promise<void>;
  /** Name whom this engine signs as (`$:/status/UserName`, in memory alone), once the seat that decides it stands. */
  signAs?: (userId: string) => Promise<void>;
  /** Where a hand's delete of `title` would land: the layer its record rests in. Stands beside `saveBagOf`. */
  deleteBagOf?: (title: string) => string | null;
  /** Settles once this island's shore landing queue stands drained (no wave queued, none draining). Absent where the island stands no adaptor. */
  landingIdle?: () => Promise<void>;
  /** The titles whose latest state no durable receipt covers yet. Absent where the island stands no adaptor. */
  owedTitles?: () => string[];
  /** Hear each write rest or refuse; answers the hand that stops hearing. Stands beside `owedTitles`. */
  onRested?: (hear: () => void) => () => void;
  /** Wait until these titles rest or a store refuses one; neither answer rejects. */
  titlesRested?: (titles: readonly string[]) => Promise<unknown>;
  /**
   * The island-side Automerge Repo. Island behaviors that mint docs (e.g. the
   * daemon island's personal/working binding resolver) create them here; the docs
   * sync to the host relay via the manifest docsPort. Isomorphic-vessel Stage 1.
   */
  repo:      Repo;
  /**
   * The `catalog` registry doc URL (null if the island carries no catalog slot).
   * The isomorphic base for catalog-driven reach: a worker behavior builds
   * `makeCatalogAccessor(ctx.repo, ctx.catalogUrl)` to reach ANY registered bag
   * on demand — access≠load (the catalog is NOT a render layer). Carried in the
   * manifest's `grants.catalogUrl`; the kernel lifts it here.
   */
  catalogUrl: string | null;
  /** The Nexus whose public boards this mount may read, where a session's mount named one and carries no catalog. */
  nexus?: string;
  /** The lit face's own catalog laid over `catalogUrl` (`grants.faceCatalogUrl`); null at the floor. */
  faceCatalogUrl?: string | null;
  /** Hear a face's catalog join this standing island (it woke before the face lit); `faceCatalogUrl` already names it. Answers the unsubscribe. */
  faceCatalogWatch?: (fn: () => Promise<void>) => () => void;
  /**
   * Settles once the kernel has sent this island's ea. A behavior hangs here whatever work its ea never needs: every cap's `onEa`
   * runs on this one thread, so work begun earlier holds the ea back even where nothing awaits it. Never await it inside `onEa`.
   * Absent where no kernel drives the behavior: such work then starts at once.
   */
  eaSent?: Promise<void>;
  /** The place's own daemon document where the worn face brings another one (`IslandGrants.placeDaemonUrl`); the floor's registry rests there. */
  placeDaemonUrl?: string | null;
  /** The face this island wears (its group and its grant), read live; null or absent, the island wears none. */
  wornFace?: () => import("./live-face.js").WornFace | null;
  /** Wakes each reader of the worn face when its lineage moves under the running island (`liveFace`). */
  wornFaceWatch?: (fn: () => void) => () => void;
  /**
   * The oracle runtime system-island doc URL (= `grants.islandUrl`). The
   * **system** oracle plane: system bags (the oracle,
   * lararium and lares docs) + the system wiki-recipes resolve from here, the way
   * user bags resolve from the catalog registry. recipe-watch reads a system wiki's recipe
   * via `recipeUri("floor", slug)` and resolves system bags from this doc.
   */
  floorUrl: string | null;
  /**
   * The engine this island actually booted. `sha256` is its identity: the hash the
   * kernel computed over the core bytes it eval'd (never the blob entry's self-claim).
   * `version` is the blob entry's display label; nothing compares it. The engine-watch
   * reads the live `lararium` doc's core sha against `sha256` to see a different engine
   * waiting (alert-only; reboot adopts).
   */
  engine: { sha256: string; version: string };
  /**
   * The WikiRecipe this island mounted from (the manifest's slot structure).
   * The recipe-watch reads `wikiSlug` to find its own `catalog` recipe record
   * and reconcile composition changes live.
   */
  recipe: WikiRecipe;
  /**
   * Resolve immutable bytes by content-address (hex sha256) from the platform CAS —
   * the fs-less island's shore onto the process-shared byte plane. The kernel already
   * pulls engine/plugin bytes by CID at boot through the host callback of the same
   * name; this lifts it to behaviors so a residency handler (INGEST/LOAD) can resolve
   * a carrier body a verb rode BY REFERENCE, never inline. Absent on a memory-storage
   * island (no CAS dir). The resolver returns bytes only; the caller re-verifies
   * `cid == hash(bytes)` — content-addressed trust, never host trust.
   */
  resolveByCid?: (cid: string) => Promise<Uint8Array | null>;
  /**
   * The boot set this island's engine stood up from: the engine blob's CID and each plugin blob's CID, in boot order. An engine a face stands of its own boots from these same bytes.
   */
  bootSet?: { readonly engineCid: string; readonly pluginCids: readonly string[] };
  /** The island's half of the vessel's receipt capability: a save act's result and the coherence fold wait on it. Absent where no vessel issues one. */
  receipt?: ReceiptCapability;
  /**
   * True when this island mounted from a RESOLVED recipe (a session surface): every slot arrived with its
   * absolute id, the island reaches no catalog, and its composition never changes while it stands. A recipe
   * write reaches the next mount (session-contract#/the-effective-recipe), so no watch reconciles this one.
   */
  resolvedMount?: boolean;
  /**
   * Resolve a catalog name through the session's scoped document view: the document, or null when the view
   * refuses. Present only on a session island, which holds no catalog document of its own.
   */
  viewCatalog?: (name: string) => Promise<string | null>;
  /** The vessel's concrete disk mirror grants intersected with this recipe; absent for older/test contexts. */
  diskMirrors?: readonly { readonly bagId: string; readonly mirrorRoot: string; readonly scope: string; readonly tempLayer?: boolean }[];
  /**
   * The daemon island's ANSWER store (`answerStore`, granted by `grants.answers`): its verbs' verdict records and effect
   * index, in memory alone. Never a recipe layer and never mirrored; absent on every wiki island.
   */
  answers?: CompositeStore;
  /** The floor's rest key as the vessel granted it (`IslandGrants.floorKey`): the floor registry's gate. Absent: none stands. */
  floorKey?: "stands" | "vessel-locked" | "floor-unkeyed";
  /** The work floor's judge role as the vessel granted it (`IslandGrants.floorJudge`): `hasFloorJudge` lends it to the wiki's
   *  floor module. Absent: this island judges no floor ask. */
  floorJudge?: true;
  /**
   * A HOUSE CANON BAG'S FLOOR BAG, as the floor this island mounted carries it: that one slug's bag, by bag uri. Null
   * for a bag the floor carries no snapshot of (a tier under `public`, a bag outside house canon). The floor's blobs rest public
   * by CID, so a read door answers from here with no cap asked where the hand holds no read on the live document.
   */
  floorCanon?: (bag: string) => FloorBag | null;
  /** The floor this island stands on now, by its manifest's CID; it follows each live swap. Absent where the island mounts no floor. */
  floorNow?: () => string;
  /**
   * THE ISLAND FOLLOWS ITS FLOOR TIDDLER (floor-design §4, §14 Q2, §18 G7): on each change event of the floor document this island
   * syncs, it reads the entry its recipe slug names (`floorMountOf`) and mounts that floor beneath its composition live, every
   * record verified by CID off the island's CID shore; adoption then reads every moved title. A floor naming other engine or
   * plugin code, or one that cannot open, keeps the standing floor and reaches `refused` once per floor. Answers the unsubscribe.
   * Absent where the island mounts no floor.
   */
  floorFollow?: (refused: (floor: string, why: string) => void) => () => void;
  /** Hear each live floor swap that moved a title, after `floorCanon` answers the new floor (an engine this island composes
   *  re-reads its floor there). Absent where the island mounts no floor. */
  floorSwapped?: (fn: () => void) => () => void;
  /** THE VESSEL'S SECRET HOME, on the daemon island alone (`islandSecretHome`): never composed into a recipe, a composite
   *  or a mirror. Absent on every wiki island and on a daemon whose vessel named no home. */
  secretStore?: SecretHomeStore;
  /**
   * THE VESSEL'S FIXED-TITLE STATE (`vessel-state`: the secret home as a store): the lease slots, the device daemon pointers and
   * the share entries, on the daemon island alone. Never a recipe layer and never mirrored; absent on every wiki island and on a
   * daemon whose vessel opened no secret home (a locked or faceless floor).
   */
  vesselState?: CompositeStore;
}

/**
 * Caller-supplied behavior module — the domain-specific half of the OTP
 * gen_island pair. The sovereign island kernel owns lifecycle plumbing;
 * behaviors own what distinguishes one island type from another.
 *
 * Under the one-recipe model, write routing happens via the in-wiki cascade
 * (`lar:///ha.ka.ba/lararium/config/bag-paths`) — daemon and wiki behaviors
 * share the same recipe shape; their differences live in `onEa` / `onSignal`.
 *
 * - `onEa`     — called after CompositeStore + IslandAdaptor wired, before ea.
 * - `onSignal` — called for every non-lifecycle message. Return true if handled.
 * - `onHooAnu` — called before drain loop stops.
 */
/**
 * THE WRITABLE OUTCOME. The `lararium-writable` startup marker settles by NAME: `standing` once the working route stands, `no-route` with
 * the reason where none can (a faceless daemon). The marker never hangs on a missing route; promoted modules run either way, and a write
 * made against `no-route` meets the refuse-by-name floor.
 */
export type WritableOutcome = { readonly state: "standing" } | { readonly state: "no-route"; readonly reason: string };

/**
 * THE COMPOSED CONTEXT: the island's context as the kernel holds it once its composition lays, BEFORE the engine boots. It carries
 * every document, store and grant the composition stood (the composite, the Repo, the handles, the catalog, the secret home and the
 * vessel state) and no engine: `tw5`, the shore's drain and save probe, and the receipt stand only at the writable marker. The kernel
 * fills that same object in at the marker, so a behavior that keys a memory on the composed context reads it again from the whole one.
 */
export type ComposedIslandContext = Omit<IslandContext, "tw5" | "requestDrain" | "saveBagOf" | "deleteBagOf" | "standAgain" | "landingIdle" | "receipt">;

export interface IslandBehavior {
  /**
   * Runs once the composition lays, BEFORE the engine boots: a behavior starts here whatever reads no engine (the daemon's keyhive
   * and its face's seat), so a wait on it ends on that work, never on the engine's boot. The kernel never awaits it; a behavior
   * settles what it started through its own later hooks. Absent: nothing starts before the engine.
   */
  onComposed?(ctx: ComposedIslandContext): void;
  /**
   * Claims a signal that met the island after its composition laid and before its whole context stood, answered over the composed
   * context alone (a slot binding the daemon answers from its keyhive and seat). Returns true if claimed; every unclaimed signal
   * waits for the whole context, as before.
   */
  onComposedSignal?(type: string, raw: unknown, ctx: ComposedIslandContext): boolean;
  /** Runs INSIDE the `lararium-writable` marker, after the recipe, bridge and drained seed and before any promoted module: stand the working route (authority, archive, working-only attachment, pointer landed). Absent: the route stands as the recipe left it. */
  onWritable?(ctx: IslandContext): Promise<WritableOutcome>;
  onEa(ctx: IslandContext): void | Promise<void>;
  onSignal(type: string, raw: unknown, ctx: IslandContext): boolean;
  onHooAnu(ctx: IslandContext): void | Promise<void>;
}

/** The daemon island's fixed-title state, or a refusal by name: a daemon island whose vessel opened no secret home (a locked or
 *  faceless floor) reads and writes no lease slot, device pointer or share entry. */
export function vesselStateOf(ctx: Pick<IslandContext, "vesselState">): CompositeStore {
  if (!ctx.vesselState) throw new Error("secret-home-unavailable: the daemon island carries no vessel state; the vessel opens its secret home with its face, and a locked or faceless floor holds none");
  return ctx.vesselState;
}

/** The daemon island's answer store, or a refusal by name: an island granted no answer store answers no verb. */
export function answersOf(ctx: Pick<IslandContext, "answers">): CompositeStore {
  if (!ctx.answers) throw new Error("answers-ungranted: this island carries no answer store; the daemon VM grants it (`grants.answers`) to the daemon island alone");
  return ctx.answers;
}
