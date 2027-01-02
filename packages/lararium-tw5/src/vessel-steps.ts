/**
 * vessel-steps — shared cascade steps for the vessel boot.
 *
 * Pair 3/5 collapses the two vessel factories (open-node-vessel ⇆
 * open-browser-vessel) NOT into one monolithic core but into a CASCADE of
 * composable steps each factory sequences — the vessel IS a recipe. Genuinely
 * divergent stations (node WS relay office, browser IDB batching / genesis,
 * the node verb-registry) stay platform steps; only the shared spine extracts
 * here, by subtraction.
 *
 * Office divergence rides IN as composition, never as a branch: e.g. the social
 * plane's seed policy (a node relay FINDS-never-seeds; a browser keeper may
 * SEED) arrives as the caller's `resolveHandle`, not an `if (platform)`.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/vessel-steps
 */

import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import {
  computeRecipeFingerprint,
  wikiBagUri,
  wikiSlotUri,
  type WikiRecipe,
  type WikiMountSpec,
  hatOfWikiId, isHermWiki, recipeFromRecord, type HatLayers, type SlotUri,
} from "@lararium/mesh/wiki-recipe";
import { LARARIUM_DOC_URI } from "@lararium/mesh/lar-uris";
import { type DocHandle, type AutomergeUrl } from "@lararium/mesh/automerge";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import { type IslandGrants } from "@lararium/mesh/island-protocol";
import { ownEntry } from "@lararium/mesh/stored-value";
import { litFaceCatalogOf } from "@lararium/mesh/catalog-view";
import { isFloorCanonAddress } from "@lararium/mesh/house-canon-doc";
import { type VerbTable } from "./verb-dispatcher.js";
import { VERB_SURFACE } from "./verb-surface.js";
import { ddateVerb } from "./ddate-verb.js";
import { effectiveRecipe } from "./recipe-planes.js";

/** Resolve one bag's doc handle. Encodes the platform/office seed policy
 *  (node relay → throw on miss; browser keeper → create blank). */
export type ResolveBagHandle = (
  url: AutomergeUrl,
  bag: string,
) => Promise<DocHandle<LarDoc>>;

// ── Layer-role vocabulary ─────────────────────────────────────────────────────
// A vessel composite IS a cascade of typed layer-roles. These name the shared
// config intent so it cannot drift across factories; handle RESOLUTION (genesis
// sourcing etc.) stays a platform concern, passed in as the resolved handle.

/**
 * Canon layer (the lararium and lares bags): writable so residency actions can land
 * tiddlers, but `defaultWritable:false` so unbagged TW5 saves keep routing to
 * the wiki — only an explicit `record.bag === bagId` write lands here.
 */
export function addSubstrateLayer(composite: CompositeStore, bagId: string, handle: DocHandle<LarDoc>): void {
  composite.addLayer({
    bagId,
    store:           new AutomergeDocStore(handle, bagId),
    writable:        true,
    defaultWritable: false,
  });
}

/** Read-only layer (catalog registry, corpus bags): synced for reads, never written. */
export function addReadOnlyLayer(composite: CompositeStore, bagId: string, handle: DocHandle<LarDoc>): void {
  composite.addLayer({ bagId, store: new AutomergeDocStore(handle, bagId), writable: false });
}

/**
 * Seed the base verbs every vessel answers, regardless of platform or office.
 * Office-specific powers (node's residency/wiki reactors, etc.) compose ON TOP
 * by registering further verbs — the base set stays shared.
 */
export function seedVesselDefaults(registry: VerbTable): void {
  // echo — universal protocol smoke verb.
  if (!registry.has("echo")) {
    registry.register("echo", async (args) => ({ echoed: args }));
  }
  // ddate — the Discordian calendar through the house's own core; the caller names today's date (the clock seam).
  if (!registry.has("ddate")) {
    registry.register("ddate", ddateVerb, {
      summary: "Read the Discordian date through the house's own calendar: `format` (ddate(1) codes: %A %a %B %b %d %e %E %H %N %n %t %Y %. %X %{ %}) and a date (`day`, `month`, `year`, together), or `today` ({year, month, day}) when none rides. Answers {text, entropy, gregorian, yold, tibs, season, dayOfSeason, weekday, holyday}.",
      surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent],
    });
  }
}

// ── Primary wiki mount — the isomorphic keystone step ─────────────────────────

/** Any vessel island pool: one isomorphic mount signature (pair 1 cc24f3b9).
 *  `opts.pinned` is a node residency capability; a pool without residency
 *  ignores it (composition by capability, never a per-platform branch). */
export interface PrimaryMountPool {
  /** Answers `stood` where the wiki stood already, on whatever layers its own first mount named. */
  mountWiki(id: string, spec: WikiMountSpec, opts?: { pinned?: boolean }): Promise<"mounted" | "stood">;
  /** Move a standing wiki onto another spec: it joins the layers it gained, or mounts again. The same spec moves nothing. */
  replaceSpec(id: string, spec: WikiMountSpec): Promise<unknown>;
  /** The spec a standing wiki mounted from, or null. */
  keptSpec(id: string): WikiMountSpec | null;
  /** Spawn the island body for `id` ahead of its mount, so it loads beside the daemon's boot; the mount adopts it. A pool
   *  that holds no such capability boots its body at mount. */
  prewarmWiki?(id: string): void;
}

/** Any daemon vessel that can resolve the operator's personal/working
 *  binding — island-side, where keyhive lives. Both vessels expose this (pair 2). */
export interface BindingResolver {
  resolveBinding(
    fingerprint: string,
    recipeTrace: { wikiDocId: string; libraryBagDocIds: readonly string[] },
    wikiSlug: string,
  ): Promise<SlotBindings>;
}

/** A wiki's instance slots as the daemon answered them: a null names a layer that stands nowhere for this face. */
export interface SlotBindings { personalUrl: string | null; workingUrl: string | null; writeSlot?: "personal"; /** Whom the seated face signs as there (`userIdOf`). */ userId?: string; hat?: HatLayers }

export interface PrimaryMountInputs {
  activeWikiId: string;
  /** The recipe the wiki's RECORD names (`recipeFromRecord`), whole: its libraries lay at boot exactly where recipe-watch keeps
   *  them live, and the pool resolves its plugin fields. A torn plugin field rides as its own fault and refuses this wiki's
   *  plugin resolution alone. */
  recipe:       WikiRecipe;
  coreHash:     string | null;
  /** lararium island doc url. */
  islandUrl:    string;
  /** The primary wiki's canon address: its document url, or a house canon bag's floor address (`floorCanonAddress`) where
   *  the vessel holds no live document for it. The slot bindings key on it; the island's `wikiUrl` grant carries it only
   *  where it names a document. */
  wikiUrl:      string;
  /** The canon the worn face reads its own daemon wiki by, which no catalog names. Absent, `wikiUrl` alone names canon. */
  faceCanon?:   { readonly bag: string; readonly url: string };
  /** catalog registry doc url — the island's ACCESS grant (recipe-watch + library
   *  resolution live island-side; without this the island cannot watch its recipe). */
  catalogUrl:   string;
  /** THE WORK FLOOR'S JUDGE: the vessel asks this island to judge the floor ledger (`IslandGrants.floorJudge`). Absent: no grant. */
  floorJudge?: true;
}

/** The recipe record a wiki stands on: the vessel's own composition (catalog) shadowing a system
 *  wiki's default (oracle) — the SAME two planes recipe-watch reads, through the same reader. */
export function recipeRecordOf(
  planes: { islandHandle: DocHandle<LarDoc>; catalogHandle: DocHandle<LarDoc> },
  slug: string,
): LarTiddlerRecord | null {
  return effectiveRecipe(slug, (plane, title) =>
    ownEntry((plane === "floor" ? planes.islandHandle : planes.catalogHandle).doc()?.tiddlers, title),
  )?.record ?? null;
}

/** Canonical disk-mirror DESIGNATION (system canon). A pool's held grant decides
 *  whether it actually mirrors (node holds a disk grant; browser's empty grant
 *  ignores). The per-wiki temp, working and personal layers and own canon append at mount (slug-scoped). */
const PRIMARY_MIRROR_BAGS: readonly string[] = [LARARIUM_DOC_URI];

/**
 * buildWikiMountSpec — the reusable resolver: per-wiki inputs → a WikiMountSpec
 * plus the sovereign binding urls. Generalized OUT of mountPrimaryWiki so the SAME
 * fingerprint → resolveBinding → IslandGrants → WikiRecipe machinery serves BOTH
 * boot's pinned primary AND activation-on-reference of ANY wiki (resolveWikiSpec,
 * the true multi-wiki swap). No side effects (no mount, no catalog write) — a pure
 * resolve; the caller mounts (boot pins; a reference activates unpinned).
 */
/**
 * Resolve a wiki's instance-slot docs through the daemon's resolver — the ONE call every
 * site makes (the host wiki mount, the island mount spec), so host and island bind one doc per slot.
 * personal + working bind TOGETHER per recipe-fingerprint (Q11). The fingerprint covers
 * wikiDocId + libraryBags only (the lararium bag excluded per Q4); the live wiki carries
 * no libraryBags in its trace, so it keys on the wiki doc url alone.
 */
export async function resolveSlotDocs(
  binding: BindingResolver,
  wiki: { wikiSlug: string; wikiUrl: string },
): Promise<SlotBindings> {
  const recipeTrace = { wikiDocId: wiki.wikiUrl, libraryBagDocIds: [] as readonly string[] };
  const fingerprint = await computeRecipeFingerprint(recipeTrace);
  return binding.resolveBinding(fingerprint, recipeTrace, wiki.wikiSlug);
}

export async function buildWikiMountSpec(
  binding: BindingResolver,
  inputs:  PrimaryMountInputs,
): Promise<{ spec: WikiMountSpec; personalUrl: string | null; workingUrl: string | null }> {
  const { wikiSlug } = inputs.recipe;
  // AN UNSEATED HAT'S WIKI asks under its own id: the daemon names its layers, and for a wiki beside its daemon wiki the record, the canon
  // and the catalog that hat reads it by.
  const ofHat = hatOfWikiId(inputs.activeWikiId) !== null;
  const { personalUrl, workingUrl, writeSlot, userId, hat } = await resolveSlotDocs(binding, { wikiSlug: ofHat ? inputs.activeWikiId : wikiSlug, wikiUrl: inputs.wikiUrl });
  if (ofHat && !hat) throw new Error(`hat-not-lit: ${inputs.activeWikiId}: the daemon names no layers for this hat`);

  // Typed structural grants — no slot dictionary. Library bags never ride the
  // mount: the island resolves them from the catalog registry itself (boot = first reconcile),
  // so the live composition path and the boot path can never diverge.
  // The lit face's own catalog rides beside the floor's (sealed-store#/owed, U1): the face this vessel stands lit over its
  // floor catalog, none at the floor. The herm names none either: it serves every face alike, so no face's turn moves its spec.
  const named = hat?.named ?? null, wikiUrl = named?.wikiUrl ?? inputs.wikiUrl;
  const faceCatalogUrl = named?.catalogUrl ?? (isHermWiki(wikiSlug) ? null : litFaceCatalogOf(inputs.catalogUrl));
  const grants: IslandGrants = {
    islandUrl:  inputs.islandUrl,
    catalogUrl: inputs.catalogUrl,
    ...(faceCatalogUrl ? { faceCatalogUrl } : {}),
    ...(isFloorCanonAddress(wikiUrl) ? {} : { wikiUrl }),
    ...(personalUrl     ? { personalUrl } : {}),
    ...(workingUrl      ? { workingUrl  } : {}),
    // A face that holds no writer's seat in the wiki's working layer writes its own `personal` slot (cabal-realm#/the-working-layer).
    ...(writeSlot       ? { writeSlot   } : {}),
    ...(userId          ? { userId      } : {}),
    ...(hat?.canonUrl   ? { canonUrl: hat.canonUrl } : inputs.faceCanon ? { canonUrl: inputs.faceCanon.url } : {}),
    ...(inputs.floorJudge ? { floorJudge: true as const } : {}),
  };
  // Designate the wiki's OWN canon (@{slug}) for disk projection alongside the
  // primaries. The pool's self-canon grant authorizes a minted user wiki to
  // bags/{slug}; for the system wiki (lararium) the slug-bag already
  // sits in PRIMARY via a literal grant, so resolveDiskMirrors skips the dup.
  // The temp slot rides the designation too; its grant yields only for a slug the operator's consent entry names.
  const recipe: WikiRecipe = {
    ...(named ? recipeFromRecord(named.record, wikiSlug) : inputs.recipe),
    ...(hat?.canonBag ? { canonBag: hat.canonBag as SlotUri } : inputs.faceCanon ? { canonBag: inputs.faceCanon.bag as SlotUri } : {}),
    // THE DAEMON DOCUMENT STAYS THE VESSEL'S OWN: a daemon wiki that mounts beside the daemon island gets no grant on it, for good.
    ...(!named && (hat?.canonBag || inputs.faceCanon) && isFloorCanonAddress(wikiUrl) ? { withheld: [wikiBagUri(wikiSlug)] } : {}),
    // The personal slot rides the designation too: it holds the face's own overlay over the working layer, and its grant roots
    // per face (`faceFolder`); plaintext survives for it as for every other layer that holds content.
    // ONE FOLDER ANSWERS A WORKING LAYER, and a seated writer's wear writes it: a face that holds no writer's seat (seated `read`,
    // or seated nowhere) designates no working mirror, so its mount writes nothing into the workspace's folder.
    mirrorBags: [...PRIMARY_MIRROR_BAGS, wikiSlotUri(wikiSlug, "temp"), ...(writeSlot === "personal" ? [] : [wikiSlotUri(wikiSlug, "working")]), wikiSlotUri(wikiSlug, "personal"), wikiBagUri(wikiSlug)],
  };

  return { spec: { coreHash: inputs.coreHash, recipe, grants, canonUrl: wikiUrl, ...(hat ? { hat: { hearth: hat.hearth, ...(hat.unseated ? { unseated: true as const } : {}), ...(named?.seatSlug ? { seatSlug: named.seatSlug } : {}), ...(hat.diskMirrors ? { diskMirrors: hat.diskMirrors } : {}) } } : {}) }, personalUrl, workingUrl };
}

/**
 * A KEPT SPEC READS ITS SEAT AGAIN: the same wiki, engine, recipe and canon, over the slot grants the daemon answers now. A
 * spec that names no canon address holds no slot to read again and returns as it stands.
 */
export async function rebindWikiSpec(binding: BindingResolver, kept: WikiMountSpec, activeWikiId: string): Promise<WikiMountSpec> {
  const wikiUrl = kept.canonUrl;
  if (!wikiUrl || !kept.grants.catalogUrl) return kept;
  return (await buildWikiMountSpec(binding, {
    activeWikiId, recipe: kept.recipe, coreHash: kept.coreHash, islandUrl: kept.grants.islandUrl, wikiUrl, catalogUrl: kept.grants.catalogUrl,
    ...(kept.grants.floorJudge ? { floorJudge: true as const } : {}),
  })).spec;
}

/**
 * Mount the primary wiki island — the isomorphic keystone both vessels run.
 *
 * Every keeper, on every platform, binds its sovereign personal/working slots
 * (resolved island-side per recipe-fingerprint) and mounts a pinned primary.
 * Persona/office divergence lives only in DATA + held capability: mirrorBags is
 * a universal designation a pool's disk-grant may or may not honor; pinned is a
 * residency capability a pool may or may not implement. No per-platform branch.
 */
export async function mountPrimaryWiki(
  pool:    PrimaryMountPool,
  binding: BindingResolver,
  inputs:  PrimaryMountInputs,
): Promise<{ personalUrl: string | null; workingUrl: string | null }> {
  console.info(`[mount] binding ${inputs.activeWikiId}`);
  const { spec, personalUrl, workingUrl } = await buildWikiMountSpec(binding, inputs);
  console.info(`[mount] binding ready ${inputs.activeWikiId}; awaiting ea`);
  // The herm stands before the daemon answers, on a new house with no shared layer: it takes the layers this binding minted, and
  // holds the engine, recipe and grants it mounted from.
  if (await pool.mountWiki(inputs.activeWikiId, spec, { pinned: true }) === "stood") {
    const kept = pool.keptSpec(inputs.activeWikiId);
    await pool.replaceSpec(inputs.activeWikiId, kept ? await rebindWikiSpec(binding, kept, inputs.activeWikiId) : spec);
  }
  console.info(`[mount] ea ${inputs.activeWikiId}`);
  return { personalUrl, workingUrl };
}

