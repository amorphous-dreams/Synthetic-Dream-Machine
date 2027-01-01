/**
 * surface-recipe — the one function that resolves a session's effective recipe when a surface mounts.
 *
 * A grant decides what a face CAN read; a recipe decides what a session DOES mount. This function joins the
 * two at one moment, the surface mount, and returns absolute ids and a revision. Node and browser share it;
 * neither platform resolves a recipe of its own. The owner then opens the session's scoped document view over
 * exactly the documents this function names, and the island pool keys the island by its revision.
 *
 * The invariants:
 *   · ABSOLUTE IDS LEAVE, NAMES STAY. Every slot leaves with the document it resolved to. A mounted island
 *     lays those documents and resolves nothing afterwards, so it never hot-swaps: a recipe write reaches
 *     the NEXT mount, through this function, and never a live one.
 *   · A RECIPE NARROWS A VIEW AND NEVER WIDENS A GRANT. A recipe that names a bag the face may not read
 *     refuses the mount by that bag's name. Nothing mounts a bag by leaving the grant unasked.
 *   · THE REVISION NAMES THE RESOLVED RECIPE. It digests the slots with their documents, the engine core and
 *     the plugin selection. Two mounts share a revision exactly when they would lay the same island.
 *   · ONE DOCUMENT STANDS IN ONE LAYER. A recipe whose slots, or whose face planes, name one document under
 *     two layers refuses: the looser layer's write bound would answer for the stricter one.
 *   · A REFUSAL NAMES ITS CAUSE. An unknown wiki, a torn record, an unreadable bag, an unresolved floor, a
 *     refused plugin selection and an unknown profile each answer by name, and none reads as an empty or
 *     narrower recipe.
 *   · THE WORKING LAYER'S ADDRESS ARRIVES AS AN INPUT. This function asks the face for each live slot's
 *     document and derives none (lar:///ha.ka.ba/lares/api/pono/session-contract#/the-working-layer).
 *
 * Pure but for the plugin inputs' byte reads: no Repo, no key, no signer, no timer, no clock.
 *
 * Canon: lar:///ha.ka.ba/lares/api/pono/session-contract#/the-effective-recipe
 */
import { documentIdIn } from "./automerge-repo.js";
import { personaKelBoardDocUrl, whoBoardDocUrl } from "./deterministic-doc.js";
import { nexusOfCrossroads } from "./who-face.js";
import { tiddlerText } from "./base-doc.js";
import { plainRecordOrNull, type StoredLarRecord } from "./stored-value.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import { bootSetIds, bootSetPluginCids, verifyCasBytesAsync, type CasBlobLike } from "./cas.js";
import { canonicalJsonBytes, sha256HexBytesSync } from "./crypto.js";
import { GENESIS_FLOOR_TIDDLER, floorBlobCids, readFloorIndex, readFloorManifest, type FloorIndex } from "./floor-manifest.js";
import { floorRequiredBlobIds, readFloorOffering, resolveFloorOffering } from "./floor-offering.js";
import { ENGINE_CORE_ID } from "./base-doc.js";
import { computeEngineCid } from "./genesis-doc.js";
import { isFloorCanonAddress } from "./house-canon-doc.js";
import { wikiUri } from "./lar-uris.js";
import { selectPluginBlobs, selectedPluginCids, type OfferingLookup } from "./plugin-offering-selector.js";
import { effectiveRecipe, type RecipePlane } from "./recipe-planes.js";
import { isCapabilityProfile, type CapabilityProfile } from "./session-contract.js";
import type { DocumentFacet, FacetLayer, SessionDocumentFacets } from "./session-document-view.js";
import {
  CROSSROADS_BAG, CROSSROADS_WIKI_SLUG, FLOOR_BAG, expandRecipe, recipeFromRecord, wikiBagUri, wikiCanonOf, wikiSlotKindOf,
  type SlotUri, type WikiRecipe, type WikiSlotKind,
  unnamedFloorPlugins,
} from "./wiki-recipe.js";

/** The live slots that hold a document. `temp` holds none: it stays in the island's memory. */
export type LiveSlotKind = Exclude<WikiSlotKind, "temp">;

/** The vessel's recipe records, read off its own replicas of the two registry planes. */
export interface VesselRecipePlanes {
  /** One plane's record at a title, straight off the plane's document, or nothing. */
  read(plane: RecipePlane, title: string): StoredLarRecord | null | undefined;
  /** The oracle floor's own document. */
  readonly floorDocument: string;
}

/** The session's verified face, as the resolver reads it. */
export interface SurfaceFace {
  /** The absolute id of the plane the face stands in. The island pool keys on it. */
  readonly facePlaneId: string;
  /** The face's own planes, each under its absolute name. */
  readonly planes: readonly { readonly name: string; readonly document: string }[];
  /** The document of one live slot of one wiki under this face, or null when the face holds none. */
  slotDocument(wikiId: string, kind: LiveSlotKind): string | null;
}

/** What the plugin selection reads: the fixed floor's blobs, the offering board, and the local content store. */
export interface SurfacePluginInputs {
  readonly coreHash:    string | null;
  readonly islandBlobs: Record<string, CasBlobLike> | undefined;
  readonly lookup:      OfferingLookup;
  readBytes(cid: string): Uint8Array | null | Promise<Uint8Array | null>;
  promoted?: (wikiSlug: string) => Promise<readonly string[]>;
  /** The digests set aside for this wiki: its boot holds them back as data. */
  aside?: (wikiSlug: string) => Promise<readonly string[]>;
  /** Promoted digests whose bytes failed the local store check: dropped from the union and named here. */
  onPromotedVoided?: (wikiSlug: string, digests: readonly string[]) => void;
  /** THE FLIP (3c): the floor manifest this mount stands on (the vessel's pin, else the genesis floor the founding record names).
   *  Absent or null, no floor stands named and the founding record's own boot set serves. */
  readonly floorCid?: string | null;
  /** A named floor that did not serve (unresolved, or its engine moved): the island's set served instead, and this names why. */
  onFloorFallback?: (wikiSlug: string, reading: FloorMountReading) => void;
}

/** Where a mount's plugin set came from: the floor it stands on, or the founding record's own boot set and why. */
export type FloorMountReading =
  | { readonly source: "floor"; readonly manifest: string }
  | { readonly source: "island"; readonly manifest: string | null; readonly why: string };

/**
 * THE FLIP (3c, follow-lei S1): the plugin set a mount loads beside the core, off the floor it stands on. The floor's plugins
 * offering resolves (verified, every id a mount needs present, every blob re-hashed; the snapshots stay the island's to read).
 * The engine rides the core the boot serves (`islandBlobs`' core: the founding record's, or a household's followed engine the
 * host lays over it, `servedEngineCore`) under a mount check: that core must fold to the floor's `engine`, else the island's set
 * serves and the reading names `engine-moved`. A floor that does not
 * resolve serves the island's set and names why (fork F3, default (a)). Never throws.
 */
export async function floorMountSet(args: {
  readonly floorCid: string | null | undefined;
  readonly islandBlobs: Record<string, CasBlobLike> | undefined;
  readBytes(cid: string): Uint8Array | null | Promise<Uint8Array | null>;
}): Promise<{ readonly reading: FloorMountReading; readonly cids: readonly string[]; readonly ids: ReadonlySet<string>; readonly optional: readonly { id: string; sha256: string }[] }>  {
  const island = (manifest: string | null, why: string) => ({ reading: { source: "island" as const, manifest, why }, cids: bootSetPluginCids(args.islandBlobs), ids: bootSetIds(args.islandBlobs), optional: Object.values(args.islandBlobs ?? {}).filter((b) => (b as { kind?: string }).kind === "recipe-plugin" && typeof b.id === "string" && typeof b.sha256 === "string").map((b) => ({ id: b.id as string, sha256: b.sha256 as string })) });
  const cid = args.floorCid;
  if (typeof cid !== "string" || cid.length === 0) return island(null, "no floor named");
  try {
    const bytes = await args.readBytes(cid);
    if (!bytes) return island(cid, `floor-absent: manifest bytes absent: ${cid}`);
    if (sha256HexBytesSync(bytes) !== cid) return island(cid, `floor-manifest-malformed: manifest bytes differ from their CID: ${cid}`);
    const opened = readFloorManifest(bytes);
    if ("refusal" in opened) return island(cid, `${opened.refusal}: ${opened.reason}`);
    const core = Object.values(args.islandBlobs ?? {}).find((b) => b?.id === ENGINE_CORE_ID)?.sha256;
    const engine = typeof core === "string" ? computeEngineCid(core) : null;
    if (engine !== opened.manifest.engine) {
      return island(cid, `engine-moved: the floor names engine ${opened.manifest.engine}, the core this boot serves folds to ${engine ?? "(no core)"}`);
    }
    const entries = Object.values(args.islandBlobs ?? {}).filter((b): b is CasBlobLike & { id: string } => typeof b?.id === "string")
      .map((b) => { const kind = (b as { readonly kind?: unknown }).kind; return { id: b.id, ...(typeof kind === "string" ? { kind } : {}) }; });
    const offered = await resolveFloorOffering(opened.manifest, async (c) => args.readBytes(c), { required: floorRequiredBlobIds(Object.fromEntries(entries.map((r) => [r.id, r]))) });
    if ("refusal" in offered) return island(cid, `${offered.refusal}: ${offered.reason}`);
    const blobs = offered.offering.blobs;
    return { reading: { source: "floor", manifest: cid }, cids: blobs.filter((b) => b.kind !== "recipe-plugin").map((b) => b.sha256), optional: blobs.filter((b) => b.kind === "recipe-plugin"), ids: new Set([ENGINE_CORE_ID, ...bootSetIds(args.islandBlobs), ...blobs.map((b) => b.id)]) };
  } catch (error) {
    return island(cid, `floor-absent: ${String(error)}`);
  }
}

export interface SurfaceRecipeInput {
  readonly wikiSlug: string;
  readonly recipe?: WikiRecipe;
  readonly planes:   VesselRecipePlanes;
  readonly face:     SurfaceFace;
  /** May this face read the bag? The grant's answer; the recipe never widens it. */
  mayRead(bag: SlotUri): boolean;
  readonly plugins:  SurfacePluginInputs;
  readonly profile:  CapabilityProfile;
  /** The floor manifest the recipe's accept names (`floor-pin` `floorCidToMount`); absent or null, the genesis floor. */
  readonly floorCid?: string | null;
}

/** One slot of the cascade with the document it resolved to. `temp` and an unregistered library carry null. */
export interface SurfaceSlot {
  readonly slot:     SlotUri;
  readonly layer:    FacetLayer | "temp";
  readonly document: string | null;
}

/** A session's effective recipe: what one surface mount lays. */
export interface SurfaceRecipe {
  readonly wikiId:      string;
  readonly wikiSlug:    string;
  readonly facePlaneId: string;
  readonly profile:     CapabilityProfile;
  /** The slot structure the island lays. */
  readonly recipe:      WikiRecipe;
  /** The cascade, top first, each slot with its absolute id. */
  readonly slots:       readonly SurfaceSlot[];
  /** The face's own planes. */
  readonly planes:      readonly DocumentFacet[];
  /** Library bags the recipe names that no plane resolves yet. They join the revision, so the mount after
   *  one resolves reads as a new recipe. */
  readonly unresolved:  readonly SlotUri[];
  readonly coreHash:    string | null;
  readonly pluginCids:  readonly string[];
  /** The digests set aside for this wiki: its boot holds them back wherever they rest. */
  readonly aside:       readonly string[];
  readonly floorCids:   readonly string[];
  readonly missingFloorPlugins: readonly string[];
  /** The Nexus whose public boards the crossroads reads; absent for every other wiki, and where the vessel names none. */
  readonly nexus?:      string;
  readonly revision:    string;
}

export const SURFACE_RECIPE_REFUSALS = [
  "profile-unknown", "face-malformed", "wiki-unknown", "recipe-malformed", "bag-unreadable", "floor-unresolved", "document-malformed",
  "document-in-two-layers", "plugins-refused",
] as const;
export type SurfaceRecipeRefusal = (typeof SURFACE_RECIPE_REFUSALS)[number];

export type SurfaceRecipeVerdict =
  | { readonly ok: true;  readonly recipe: SurfaceRecipe }
  | { readonly ok: false; readonly refusal: SurfaceRecipeRefusal; readonly detail: string };

const refused = (refusal: SurfaceRecipeRefusal, detail: string): SurfaceRecipeVerdict => Object.freeze({ ok: false, refusal, detail });

export type WikiRecipeDerivation =
  | { readonly ok: true; readonly recipe: WikiRecipe; readonly source: "record" | "floor" }
  | { readonly ok: false; readonly cause: "no-such-bag" | "record-unparsable"; readonly detail: string };

/** Derive one standing record or the floor; every wiki names a resolving canon bag. */
export function deriveWikiRecipe(input: { slug: string; record: LarTiddlerRecord | null | undefined; canonUrl: string | null }): WikiRecipeDerivation {
  if (!input.canonUrl) return { ok: false, cause: "no-such-bag", detail: wikiBagUri(input.slug) };
  if (!input.record || input.record.meta?.deleted === true) {
    const floorPlugins = unnamedFloorPlugins(input.slug);
    return { ok: true, recipe: { wikiSlug: input.slug, ...(floorPlugins.length ? { floorPlugins } : {}) }, source: "floor" };
  }
  if (typeof input.record.tiddler["bag-stack"] !== "string") {
    return { ok: false, cause: "record-unparsable", detail: `torn bag-stack: ${input.slug}` };
  }
  try {
    const recipe = recipeFromRecord(input.record, input.slug);
    return { ok: true, recipe, source: "record" };
  } catch (error) {
    return { ok: false, cause: "record-unparsable", detail: String(error) };
  }
}

/** Name the wiki that owns a slot or canon bag URI. */
export function wikiSlugOfBag(bagUri: string): string | null {
  const match = /^lar:\/\/\/ha\.ka\.ba\/(?:wikis\/([^/]+)\/(?:temp|personal|working)|bags\/([^/]+))$/.exec(bagUri);
  return match?.[1] ?? match?.[2] ?? null;
}

/**
 * The plugin CIDs one recipe selects: the fixed floor's own, then the recipe's verified offerings whose bytes
 * the local content store holds whole. The one selection both platforms run.
 * A promoted hook adds the wiki’s promoted digests that pass the local byte check; one that fails drops out and is named.
 */
export async function resolveRecipePluginCids(
  recipe: Pick<WikiRecipe, "wikiSlug" | "pluginOfferings" | "pluginOfferingsFault" | "floorPlugins" | "floorPluginsFault">,
  inputs: Pick<SurfacePluginInputs, "islandBlobs" | "lookup" | "readBytes" | "promoted" | "aside" | "onPromotedVoided" | "floorCid" | "onFloorFallback">,
): Promise<{ readonly ok: true; readonly pluginCids: readonly string[]; readonly aside: readonly string[]; readonly floor: FloorMountReading; readonly missingFloorPlugins: readonly string[] } | { readonly ok: false; readonly error: string }> {
  if (recipe.floorPluginsFault) return { ok: false, error: `${recipe.wikiSlug}: malformed-floor-plugins-field: ${recipe.floorPluginsFault}` };
  if (recipe.pluginOfferingsFault) {
    return { ok: false, error: `${recipe.wikiSlug}: malformed-offerings-field: ${recipe.pluginOfferingsFault}` };
  }
  // THE FLIP: the floor this mount stands on supplies the set; the founding record's boot set serves only where none resolves.
  const mounted = await floorMountSet({ floorCid: inputs.floorCid, islandBlobs: inputs.islandBlobs, readBytes: (cid) => inputs.readBytes(cid) });
  if (mounted.reading.source === "island" && mounted.reading.manifest !== null) inputs.onFloorFallback?.(recipe.wikiSlug, mounted.reading);
  const floorCids = mounted.cids;
  const selection = await selectPluginBlobs(recipe.pluginOfferings ?? [], inputs.lookup, mounted.ids);
  if (!selection.ok) return { ok: false, error: `${recipe.wikiSlug}: offering selection ${JSON.stringify(selection.failure)}` };
  const selectedCids = selectedPluginCids(selection.blobs);
  const bytes = await verifyCasBytesAsync(selectedCids, async (cid) => inputs.readBytes(cid), (b) => sha256HexBytesSync(b));
  if (!bytes.ok) return { ok: false, error: `${recipe.wikiSlug}: ${JSON.stringify(bytes.failure)}` };
  const promoted = [...new Set(await inputs.promoted?.(recipe.wikiSlug) ?? [])];
  // A promoted digest stands or falls alone: one whose bytes fail the local check drops out of the union and is named, so a bad
  // promoted blob never takes the floor and the selected plugins down with it.
  const sound: string[] = [], voided: string[] = [];
  for (const cid of promoted) {
    const checked = await verifyCasBytesAsync([cid], async (c) => inputs.readBytes(c), (b) => sha256HexBytesSync(b));
    (checked.ok ? sound : voided).push(cid);
  }
  if (voided.length > 0) inputs.onPromotedVoided?.(recipe.wikiSlug, voided);
  // EVERY ENGINE OF A WIKI MOUNTS THE SAME FLOOR SET: the selection itself adds the plugins every wiki takes (`unnamedFloorPlugins`),
  // so a caller that hands a bare `{ wikiSlug }` (each vessel's daemon island) and a record that names its own list both carry them.
  const wanted = [...new Set([...unnamedFloorPlugins(recipe.wikiSlug), ...(recipe.floorPlugins ?? [])])];
  const chosen = mounted.optional.filter((b) => wanted.includes(b.id));
  const missingFloorPlugins = wanted.filter((id) => !chosen.some((b) => b.id === id));
  // A floor plugin the recipe names and no floor offers leaves whatever it runs silent, so every engine of the wiki names it.
  if (missingFloorPlugins.length > 0) console.warn(`[plugins] ${recipe.wikiSlug}: loads without ${missingFloorPlugins.join(", ")}: the floor offers no such plugin`);
  return { ok: true, pluginCids: [...new Set([...floorCids, ...chosen.map((b) => b.sha256), ...selectedCids, ...sound])], aside: await inputs.aside?.(recipe.wikiSlug) ?? [], floor: mounted.reading, missingFloorPlugins };
}

/** Resolve a session's effective recipe for one surface mount. */
export async function resolveSurfaceRecipe(input: SurfaceRecipeInput): Promise<SurfaceRecipeVerdict> {
  if (!isCapabilityProfile(input.profile)) return refused("profile-unknown", String(input.profile));
  const slug = input.wikiSlug;
  const wikiId = wikiUri(slug);
  const { planes, face } = input;
  if (typeof face?.facePlaneId !== "string" || face.facePlaneId.length === 0 || !Array.isArray(face.planes)) {
    return refused("face-malformed", "facePlaneId");
  }

  // The record the wiki stands on: the vessel's own composition shadows a system wiki's default.
  const standing = effectiveRecipe(slug, (plane, title) => planes.read(plane, title));
  // A record that stands names its stack as a list string. A `bag-stack` torn away, or one that fails to read
  // as that string, would lay the recipe with its bags missing; it refuses, and never reads as a narrower recipe.

  // A name resolves on the plane that owns it: the oracle seed on its own plane, and each vessel document pointer in the catalog.
  const documentOf = (bag: SlotUri): string | null => {
    if (bag === FLOOR_BAG) return planes.floorDocument;
    const plane: RecipePlane = "catalog";
    return tiddlerText(planes.read(plane, bag));
  };

  const canon = wikiCanonOf(input.recipe ?? { wikiSlug: slug });
  const derived = deriveWikiRecipe({ slug, record: standing?.record, canonUrl: documentOf(canon) });
  if (!derived.ok) return refused(derived.cause === "no-such-bag" ? "wiki-unknown" : "recipe-malformed", derived.detail);
  const recipe = input.recipe ?? derived.recipe;

  const slots: SurfaceSlot[] = [];
  const unresolved: SlotUri[] = [];
  const layerOf = new Map<string, FacetLayer>();           // document id → the one layer it stands in
  const lay = (slot: SlotUri, layer: FacetLayer, document: string | null): SurfaceRecipeVerdict | null => {
    // A CANON THE FLOOR CARRIES names no document: its pages lay from the floor, and the view opens nothing for it.
    if (document === null || isFloorCanonAddress(document)) { slots.push({ slot, layer, document: null }); return null; }
    const documentId = documentIdIn(document);
    if (documentId === null) return refused("document-malformed", slot);
    const held = layerOf.get(documentId);
    if (held !== undefined && held !== layer) return refused("document-in-two-layers", slot);
    layerOf.set(documentId, layer);
    slots.push({ slot, layer, document: `automerge:${documentId}` });
    return null;
  };

  for (const slot of expandRecipe(recipe)) {
    const kind = wikiSlotKindOf(slug, slot);
    let fault: SurfaceRecipeVerdict | null;
    if (kind === "temp") { slots.push({ slot, layer: "temp", document: null }); continue; }
    if (kind !== null) {
      fault = lay(slot, kind, face.slotDocument(wikiId, kind));
    } else if (slot === FLOOR_BAG) {
      if (documentIdIn(planes.floorDocument) === null) return refused("floor-unresolved", slot);
      fault = lay(slot, "floor", planes.floorDocument);
    } else {
      // A bag: the wiki's own canon, or a library the recipe composes. The grant answers before anything resolves.
      if (!input.mayRead(slot)) return refused("bag-unreadable", slot);
      const document = documentOf(slot);
      if (document === null && slot !== canon) unresolved.push(slot);
      fault = lay(slot, slot === canon ? "canon" : "library", document);
    }
    if (fault) return fault;
  }

  // THE CROSSROADS READS THE NEXUS'S TWO PUBLIC BOARDS (who claims which word, and whose keys signed it). No recipe lays them as pages:
  // they join the session's view to be read, so this island needs no catalog to find them.
  const nexus = slug === CROSSROADS_WIKI_SLUG ? nexusOfCrossroads(planes.read("catalog", CROSSROADS_BAG)) : null;
  if (nexus !== null) for (const board of [whoBoardDocUrl(nexus), personaKelBoardDocUrl(nexus)]) {
    const fault = lay(board, "library", board);
    if (fault) return fault;
  }

  const facePlanes: DocumentFacet[] = [];
  for (const plane of face.planes) {
    const documentId = documentIdIn(plane.document);
    if (documentId === null || typeof plane.name !== "string" || plane.name.length === 0) return refused("document-malformed", String(plane.name));
    const held = layerOf.get(documentId);
    if (held !== undefined && held !== "plane") return refused("document-in-two-layers", plane.name);
    layerOf.set(documentId, "plane");
    facePlanes.push(Object.freeze({ name: plane.name, document: `automerge:${documentId}`, layer: "plane" as const }));
  }

  // The seed's floor witness admits the manifest, each house-canon record index it keys, its plugins offering record and each blob
  // the offering carries to the session's content view; the same floor supplies the plugin set the mount loads (the flip).
  const floorCid = input.floorCid ?? plainRecordOrNull(planes.read("floor", GENESIS_FLOOR_TIDDLER))?.tiddler.cid;
  const plugins = await resolveRecipePluginCids(recipe, { ...input.plugins, floorCid: typeof floorCid === "string" ? floorCid : null });
  if (!plugins.ok) return refused("plugins-refused", plugins.error);

  const floorCids: string[] = [];
  if (typeof floorCid === "string" && floorCid.length > 0) {
    let bytes: Uint8Array | null;
    try { bytes = await input.plugins.readBytes(floorCid); }
    catch (error) { return refused("floor-unresolved", `${GENESIS_FLOOR_TIDDLER}: ${String(error)}`); }
    if (!bytes) return refused("floor-unresolved", `${GENESIS_FLOOR_TIDDLER}: manifest bytes absent: ${floorCid}`);
    if (sha256HexBytesSync(bytes) !== floorCid) {
      return refused("floor-unresolved", `${GENESIS_FLOOR_TIDDLER}: manifest bytes differ from CID: ${floorCid}`);
    }
    const opened = readFloorManifest(bytes);
    if ("refusal" in opened) return refused("floor-unresolved", `${GENESIS_FLOOR_TIDDLER}: ${opened.refusal}: ${opened.reason}`);
    let offeringBytes: Uint8Array | null;
    try { offeringBytes = await input.plugins.readBytes(opened.manifest.plugins); }
    catch (error) { return refused("floor-unresolved", `${GENESIS_FLOOR_TIDDLER}: plugins offering: ${String(error)}`); }
    if (!offeringBytes) return refused("floor-unresolved", `${GENESIS_FLOOR_TIDDLER}: plugins offering bytes absent: ${opened.manifest.plugins}`);
    const offering = readFloorOffering(offeringBytes, opened.manifest.plugins);
    if ("refusal" in offering) return refused("floor-unresolved", `${GENESIS_FLOOR_TIDDLER}: ${offering.refusal}: ${offering.reason}`);
    // THE VIEW ADMITS THE FLOOR WHOLE: an island's mount opens every record by the envelope CID its index names, through this
    // session's content door. So the recipe names every record index's envelopes beside the manifest, indexes and plugin blobs;
    // an envelope the view never admitted refuses the mount `floor-envelope-pending`.
    const indexes: Record<string, FloorIndex> = {};
    for (const [slug, indexCid] of Object.entries(opened.manifest.records)) {
      let indexBytes: Uint8Array | null;
      try { indexBytes = await input.plugins.readBytes(indexCid); }
      catch (error) { return refused("floor-unresolved", `${GENESIS_FLOOR_TIDDLER}: ${slug} index: ${String(error)}`); }
      if (!indexBytes) return refused("floor-unresolved", `${GENESIS_FLOOR_TIDDLER}: ${slug} index bytes absent: ${indexCid}`);
      const index = readFloorIndex(indexBytes, indexCid);
      if ("refusal" in index) return refused("floor-unresolved", `${GENESIS_FLOOR_TIDDLER}: ${slug}: ${index.refusal}: ${index.reason}`);
      indexes[slug] = index.index;
    }
    floorCids.push(...floorBlobCids(floorCid, opened.manifest, offering.offering, indexes));
  }

  const coreHash = input.plugins.coreHash;
  const revision = sha256HexBytesSync(canonicalJsonBytes({
    slots: slots.map((s) => [s.slot, s.layer, s.document]),
    planes: facePlanes.map((p) => [p.name, p.document]),
    unresolved, coreHash, pluginCids: plugins.pluginCids, floorCids, ...(plugins.aside.length > 0 ? { aside: plugins.aside } : {}),
  }));
  return Object.freeze({
    ok: true,
    recipe: Object.freeze({
      wikiId, wikiSlug: slug, facePlaneId: face.facePlaneId, profile: input.profile, recipe,
      slots: Object.freeze(slots.map((s) => Object.freeze(s))),
      planes: Object.freeze(facePlanes), unresolved: Object.freeze(unresolved),
      ...(nexus === null ? {} : { nexus }),
      coreHash, pluginCids: Object.freeze([...plugins.pluginCids]), aside: Object.freeze([...plugins.aside]), floorCids: Object.freeze(floorCids), missingFloorPlugins: Object.freeze([...plugins.missingFloorPlugins]), revision,
    }),
  });
}

/** The documents and content a surface's scoped view opens: exactly what its recipe resolved. */
export function facetsOfSurfaceRecipe(recipe: SurfaceRecipe): SessionDocumentFacets {
  const documents: DocumentFacet[] = [];
  for (const slot of recipe.slots) {
    if (slot.document === null || slot.layer === "temp") continue;
    documents.push({ name: slot.slot, document: slot.document, layer: slot.layer });
  }
  documents.push(...recipe.planes);
  return { documents, content: [...(recipe.coreHash ? [recipe.coreHash] : []), ...recipe.pluginCids, ...recipe.floorCids] };
}

/** The absolute id of every slot that holds a document, by slot name: what an island's manifest carries. */
export function resolvedSlotsOf(recipe: SurfaceRecipe): Record<SlotUri, string> {
  const resolved: Record<SlotUri, string> = {};
  for (const slot of recipe.slots) if (slot.document !== null) resolved[slot.slot] = slot.document;
  return resolved;
}
