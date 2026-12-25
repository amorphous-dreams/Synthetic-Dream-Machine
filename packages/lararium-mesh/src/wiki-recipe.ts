/**
 * wiki-recipe — one-model recipe spec for every wiki.
 *
 * Slot order = cascade order. Top of stack wins (TW5 cascade law). The live
 * "above the fold" layers are PER-WIKI (each rooted at the wiki's own identity),
 * never global singletons — the address names the wiki (see wikiSlotUri):
 *
 *   wikis/{slug}/temp     — volatile, in-memory, $:/temp/* lives here
 *   wikis/{slug}/draft    — "Draft of …" tiddlers, CRDT, high-churn (unsaved)
 *   wikis/{slug}/personal — operator cross-device viewing state (the FACE layout's
 *                            $:/lares/story/face + $:/lares/history/face, $:/state/folded/*,
 *                            $:/state/tab-*), CRDT; TW5's $:/StoryList rests in temp. The doc a
 *                            slot binds to is keyed per (PersonaGroup × recipe-
 *                            fingerprint) by the vessel resolver; the slot URI carries
 *                            the address, the resolver hands over the per-fingerprint doc.
 *   wikis/{slug}/working  — the SAVED live write layer, CRDT; normal edits route here
 *   bags/{slug}           — the wiki's CANON bag (read-only from the wiki), published
 *                            to only by a promotion (a residency MOVE, or the offering door
 *                            for house canon; shore-law)
 *   libraryBags[]          — optional content libraries, CRDT; each lays its flags from
 *                            `slotLayerFlags`, which writes every slot but the floor
 *                            (THE CANON FLOOR BY PLACE names no house-canon library: `canonFloorOf`)
 *   oracle                 — the floor's read-face, READ-ONLY, under every recipe: one pinned
 *                            history-free snapshot per PUBLIC house-canon bag, named by a manifest CID
 *                            (`floor-manifest.ts`), over the live seed tiddlers (engine core, plugins, grammar,
 *                            bag-oracle). THE CANON FLOOR BY PLACE (`canonFloorOf`) picks the system canon's
 *                            snapshots: `lararium`, under every wiki
 *   tw5-docs · tw5-dev     — the herm/hearth wiki alone, beneath the oracle: TiddlyWiki5's native docs, read-only
 *
 * `bags/lararium` NAMES TWO THINGS, AND THE STACK KEEPS THEM APART. The STATIC floor: a snapshot cut from the
 * canon carriers and addressed by CID, which every wiki reads through `oracle` and no hand writes (an edit
 * aimed there copies up into the wiki's working layer). The LIVE canon: one document in the Kahu realm,
 * which the `lararium` wiki's own stack composes as its canon slot on a vessel the Kahu cabal admitted, and
 * which a hand in that cabal alone writes (a promotion; the seed's INGEST). The lararium wiki-recipe = oracle floor + its own live
 * canon; a vessel outside the cabal holds no live document and reads the floor.
 * A HOUSEHOLD'S RECIPES READ LIVE CANON (operator ruling 2026-11-28, disk as replica, fork 5): where the house canon follows a
 * checkout (`houseCanonIsHousehold`), every wiki composes the live house-canon documents its place admits (`householdCanonOf`)
 * just above the oracle, and the oracle lays the house's own floor beneath them (cut from the checkout at each boot,
 * `checkout-floor.ts`): each live document carries only what someone changed, and a read falls through it to the floor.
 * The memetic-wikitext plugin rides the oracle island (CID-frozen), so it is universal.
 *
 * Above-stack projections defer (separate concern). When they land they will
 * subscribe to nalu events, not participate in the cascade.
 *
 * Schema: lar:///ha.ka.ba/lares/api/lararium/wiki-recipe
 */

import { BENCH_RECIPE } from "./config-defaults.js";
import { LARES_LARARIUM_FORGE_PLUGIN_URI } from "./lar-uris.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import { CROSSROADS_WIKI_SLUG, HERM_WIKI_SLUG, FLOOR_DOC_URI, LARARIUM_DOC_URI, CROSSROADS_DOC_URI, KAHUA_DOC_URI, LIBRARY_DOC_URI, bagUri, wikiUri } from "./lar-uris.js";
import { bagStackFromRec } from "./bag-stack-from-rec.js";
import { requireLarDid, type LarDid } from "./lar-did.js";
import { TW5_DOCS_SLUG, TW5_DEV_SLUG } from "./tw5-docs-name.js";
import { houseCanonIsHousehold } from "./house-canon.js";
import { readQualifiedLar } from "./realm-prefix.js";

/** A slot URI in the lar:///ha.ka.ba/{bags,wikis}/@<name> namespace. */
export type SlotUri = string;

/**
 * The live "above the fold" layers a wiki #has — each rooted at the wiki's
 * IDENTITY (`wikis/{slug}`), never its canon bag. The binding is per-wiki
 * (PersonaGroup × recipe-fingerprint); the URI now names the wiki too, so which
 * wiki a layer belongs to reads from its address.
 *
 *   wikis/{slug}/temp     — volatile, in-memory, $:/temp/* lives here
 *   wikis/{slug}/draft    — "Draft of …" tiddlers, CRDT, high-churn (unsaved)
 *   wikis/{slug}/working  — the SAVED live write layer, CRDT; normal edits route
 *                            here, canon publishes on a promotion MOVE (shore-law)
 *   wikis/{slug}/personal — operator cross-device viewing state ($:/lares/story/face,
 *                            $:/state/folded/*), CRDT
 */
export type WikiSlotKind = "temp" | "draft" | "working" | "personal";

/** Mint a per-wiki live slot URI (`wikis/{slug}/{kind}`). The one source both
 *  `expandRecipe` (island cascade) and `recipeHostFacets` (host projection) walk,
 *  so host and island name identical layers. */
export function wikiSlotUri(slug: string, kind: WikiSlotKind): SlotUri {
  return `${wikiUri(slug)}/${kind}`;
}

export const LARARIUM_BAG = LARARIUM_DOC_URI;
/** oracle — the runtime system island; the universal floor of every recipe. */
export const FLOOR_BAG   = FLOOR_DOC_URI;
/** crossroads — the Nexus's public document: the catalog names it here, and the crossroads wiki's working layer reads it (`isPlaceWiki`). No recipe mounts it as a library. */
export const CROSSROADS_BAG = CROSSROADS_DOC_URI;
/** kahua — the face's lift-only fleet stage; a library bag a recipe mounts read-only, so a hand write aimed at it
 *  copies UP into the default writable and only a signed lift lands in it. */
export const KAHUA_BAG = KAHUA_DOC_URI;
/** library — the library realm's canon bag (its shelves' index carriers and the oracle readings), poured from
 *  `realms/library/bags/library/`. Only the library realm's own `library` wiki stacks it, as that wiki's canon; no face
 *  recipe and no other wiki composes it (the operator's ruling, 2026-12-17). */
export const LIBRARY_BAG = LIBRARY_DOC_URI;

/** The SYSTEM bags — the oracle floor's own document rides the genesis grant, and the live `lararium`
 *  document rests in the Kahu realm (its standing registration names it); neither takes a catalog registry tiddler.
 *  Every other bag resolves from the catalog. The one spelling the island kernel, recipe-watch and the slot-doc
 *  resolver read. */
export const SYSTEM_BAGS: ReadonlySet<string> = new Set([FLOOR_BAG, LARARIUM_BAG]);

/** Build a wiki's CANON BAG URI from a slug (`bags/{slug}`) — the published,
 *  promotion-target content plane, read-only from the wiki. MUST agree with the
 *  doc consts (DAEMON_BAG_ID etc), which the daemon's composite mount and its
 *  event-store put both key on. */
export function wikiBagUri(slug: string): SlotUri {
  return bagUri(slug) as SlotUri;
}

/** The per-wiki draft layer (`wikis/{slug}/draft`) — above the fold, the live
 *  edit plane, never the canon bag. */
export function wikiDraftBagUri(slug: string): SlotUri {
  return wikiSlotUri(slug, "draft");
}

/** The catalog registry key of a wiki's draft FLOOR doc (`wikis/{slug}/drafts/{did}`) — the doc the
 *  draft slot binds to while this vessel holds no seat in a PersonaGroup ("a private device so far",
 *  `resolveSlotDoc`). ONE spelling for the resolver and every reader. The DID carries the one
 *  spelling (`didFromVerifyingKey`); any other refuses loud, so no host keys a floor under a name the
 *  others cannot find. */
export function wikiDraftDocKey(slug: string, placeDid: LarDid): SlotUri {
  return `${wikiUri(slug)}/drafts/${encodeURIComponent(requireLarDid(placeDid, "wikiDraftDocKey"))}`;
}

/** Who reaches a slot's doc — the `face-reach` field every binding record carries: `face` when the
 *  doc delegates to the PersonaGroup (fleet-synced), `vessel-only` when it rides the vessel's own
 *  key alone (the floor — a private device so far). */
export type SlotReach = "face" | "vessel-only";

/** The ports the ONE slot-doc law resolves through. Each site supplies what it holds; the law stays. */
export interface SlotDocPorts {
  /** Whether the face this vessel pins holds a SEAT the vessel can delegate to. */
  readonly seated: () => Promise<boolean>;
  /** The PersonaGroup × recipe-fingerprint binding — minted and delegated on absent. */
  readonly faceDoc: () => Promise<string>;
  /** The device floor — the doc keyed by this vessel's DID; minted on absent, delegated to nobody. */
  readonly floorDoc: () => Promise<string>;
}

/**
 * THE ONE SLOT-DOC LAW. One doc reaches the fleet WHEN the vessel holds a seated PersonaGroup cap;
 * ELSE the slot falls to the device floor — and says so. It never refuses for want of a group: the
 * cap-stack falls to the floor, never reds. A seat that lands later resolves the face doc from then
 * on; the floor stays what it was, a private device's own.
 */
// The working kind of every wiki but the daemon's rests in its realm working layer (cabal-realm#/the-working-layer).
export async function resolveSlotDoc(ports: SlotDocPorts): Promise<{ url: string; reach: SlotReach }> {
  const seated = await ports.seated().catch(() => false);
  if (seated) return { url: await ports.faceDoc(), reach: "face" };
  return { url: await ports.floorDoc(), reach: "vessel-only" };
}

/** The instance-slot kind a URI names for `slug`, or null when it names none (a canon or library bag). */
export function wikiSlotKindOf(slug: string, uri: string): WikiSlotKind | null {
  for (const kind of WIKI_SLOT_KINDS) if (uri === wikiSlotUri(slug, kind)) return kind;
  return null;
}

/**
 * The host-side facets of a wiki, projected from its slug — the SAME minters
 * `expandRecipe` walks, so the VM-free host composite and the island cascade name
 * identical bags. This REPLACES the bespoke `planActiveWikiSlot`: one slug, one
 * set of slot minters, every context (node vessel, browser vessel, future) flows
 * through it (the isomorphic core — a wiki recipe is a nameless-entity #has-cap-stack).
 * The draft slot's DOC is no facet of the slug: the daemon's slot-doc resolver names it
 * (`resolveSlotDoc`), and the host mount reads through that resolver.
 */
export interface WikiHostFacets {
  readonly wikiSlug: string;
  /** IDENTITY — `wikis/{slug}`, the catalog registry key for the wiki itself. */
  readonly wikiKey: string;
  /** CANON — `bags/{slug}`, the write/canon content doc the host resolves + registers. */
  readonly wikiBagId: string;
  /** The per-wiki draft layer bagId (`wikis/{slug}/draft`). */
  readonly draftBagId: string;
  /** The per-wiki working layer bagId (`wikis/{slug}/working`) — the default writable. */
  readonly workingBagId: string;
}

/** Project a wiki's host-side facets from its slug. */
export function recipeHostFacets(wikiSlug: string): WikiHostFacets {
  return {
    wikiSlug,
    wikiKey:      wikiUri(wikiSlug),
    wikiBagId:    canonBagOf(wikiSlug),
    draftBagId:   wikiSlotUri(wikiSlug, "draft"),
    workingBagId: wikiSlotUri(wikiSlug, "working"),
  };
}

/**
 * Extract the slug from a lar URI of the form `lar:///ha.ka.ba/bags/<slug>`.
 * Falls back to the input string for malformed inputs (callers can detect
 * by comparing input === slugFromUri(input) — true means malformed).
 */
export function slugFromUri(uri: string): string {
  // IT READS WHAT `wikiUri` AND `bagUri` MINT. Both spell the kind-plane segment — `wikis/slug`,
  // `bags/slug` — so a pattern demanding a bare `@` at the root matches nothing either one produces, and
  // every real address falls through to the malformed arm below and returns whole where a caller expects a
  // bare slug. The segment is optional here because a wiki id also travels as the bare slug itself.
  const match = /^lar:\/\/\/ha\.ka\.ba\/(?:bags\/|wikis\/)?@([^/]+)/.exec(uri);
  return match ? match[1]! : uri;
}

/**
 * WikiRecipe — the one shape that fits every wiki under the sun.
 *
 *   daemon:      { wikiSlug: "daemon" }
 *   sdmRecipe:   { wikiSlug: "synthetic-dream-machine",
 *                  libraryBags: ["lar:///ha.ka.ba/bags/sdm", "lar:///ha.ka.ba/bags/ftls"] }
 */
export interface WikiRecipe {
  /** Identity slug; expands to lar:///ha.ka.ba/bags/<wikiSlug>. */
  readonly wikiSlug: string;
  /**
   * Canon content bag URIs, ordered top→bottom within the canon slot —
   * libraryBags[0] wins ties over libraryBags[1]. Read-only from this wiki.
   */
  readonly libraryBags?: readonly SlotUri[];
  /**
   * THE WIKI'S CANON, where it is not `bags/<wikiSlug>`: the daemon wiki's canon follows the worn face
   * (`daemonFaceCanonBag`), so its recipe names that bag here, and the daemon document beneath (`bags/daemon`) keeps no
   * canon role. Absent: the canon reads `wikiBagUri(wikiSlug)`.
   */
  readonly canonBag?: SlotUri;
  /**
   * Canon bag URIs this wiki DESIGNATES for local disk projection (write-back).
   * A synced, platform-neutral *wish* (the shape half of disk-mirroring). The
   * island materializes a mirror for a designated bag IFF it also holds the
   * disk-write capability — a node pool's construction grant (`diskMirrorGrant`);
   * a browser leaf holds none and silently ignores the designation. The list
   * alone grants nothing: the unforgeable authority lives in the held grant,
   * never in this recipe (a plaintext flag any peer could write must not confer
   * authority — OCAP "don't separate designation from authority").
   */
  readonly mirrorBags?: readonly SlotUri[];

  /**
   * THE RECIPE'S PLUGIN LIST — an ORDERED list of whole signed plugin-offering CIDs
   * (`pluginOfferingCid`, from `./plugin-offering.js`). "A recipe selects ordered whole signed
   * offerings, never subsets" (the ki-handoff ruling): mount resolves each CID through the
   * Crossroads board, verifies it (signature + `pluginsCid` fold), and passes only the resulting
   * blob set to the island — through `selectPluginBlobs` (`./plugin-offering-selector.js`), never
   * by reading a half-trusted list straight off the record.
   *
   * ORDER IS MEANINGFUL: first offering's blobs win a plugin-id collision inside the selection
   * (the selector refuses a collision instead — see that module's docblock — so order names
   * precedence for everything EXCEPT the one case the selector already fails closed on).
   *
   * Absent or empty = no optional plugins load. This list never NAMES the Lararium boot set
   * (engine core, memetic-wikitext grammar, boot shadows) — a blob id inside the fixed floor
   * refuses the WHOLE selection as `boot-set-collision` (M3), so no recipe can shadow it. The
   * floor's OWN computation stays independent of any recipe (it travels through `coreHash` plus
   * a fixed-blob derivation off the island doc); a per-island resolver then folds that floor
   * together with THIS recipe's verified selection into the one `pluginCids` the manifest
   * carries (see `island-protocol.ts`'s `IslandMsg_Manifest.pluginCids` docblock) — the recipe
   * never SOURCES the floor, even though the wire field ends up carrying both.
   */
  readonly floorPlugins?: readonly string[];
  readonly floorPluginsFault?: string;
  readonly pluginOfferings?: readonly string[];
  /**
   * M2 — a `plugin-offerings` field this record cannot honestly parse (a bare number, an array
   * carrying a non-string entry, or any other shape `parsePluginOfferings` refuses) names its OWN
   * refusal here instead of THROWING `recipeFromRecord` itself. A throw there bricks every caller
   * equally — the vessel's primary mount at boot, the grain swap, and the meme read's bag-cascade
   * walk — even though a torn plugin field belongs to THIS wiki's plugin resolution alone, never
   * to its bag reads or to the vessel as a whole.
   *
   * Present → the resolver (`node-plugin-resolution.ts`'s `resolveNodeIslandPluginCids`) refuses
   * THIS wiki's mount by name (`malformed-offerings-field`), and nothing else in the cascade
   * notices: `expandRecipe` and the meme read's walk read the library bags exactly as they would with
   * no fault at all. Absent = this record's `plugin-offerings` field parsed cleanly (whether it
   * named offerings or none).
   */
  readonly pluginOfferingsFault?: string;
}

// ── Heads comparison helpers ────────────────────────────────────────────────

/**
 * Set-semantic equality for Automerge Heads.
 *
 * **Why set-semantics:** Automerge `Heads` is a
 * mathematical *set* of change hashes — the DAG frontier — but the API
 * returns it as a string[]. Order is not contractually deterministic across
 * save/load or across implementations. Prior Automerge bugs traced to
 * order-sensitive heads comparison causing sync loops. Always compare as
 * sorted arrays or sets. See:
 *   - https://github.com/automerge/automerge/releases (heads-arg correctness fix)
 *   - https://github.com/automerge/beelay/blob/main/docs/protocol.md (sorted-then-hashed)
 */
export function headsEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  // Sort once then compare; cheap for typical frontier size (1–3 entries).
  const sa = [...a].sort();
  const sb = [...b].sort();
  for (let i = 0; i < sa.length; i++) {
    if (sa[i] !== sb[i]) return false;
  }
  return true;
}

/**
 * Full expanded slot order — top of array = highest priority (first wins).
 * Iterating bottom→top (reverse) gives the addLayer order for CompositeStore.
 */
export function expandRecipe(r: WikiRecipe): readonly SlotUri[] {
  const slug = r.wikiSlug;
  // Deduped: when the wiki's OWN canon bag coincides with a structural slot (the
  // lararium-as-wiki quine — slug "lararium" → wikiBagUri = LARARIUM_BAG), the slot
  // lays ONCE, at its highest-priority position.
  return [...new Set<SlotUri>([
    wikiSlotUri(slug, "temp"),
    wikiSlotUri(slug, "draft"),
    wikiSlotUri(slug, "personal"),
    // working = the live write layer (normal edits route here via the
    // current-wiki-bag cascade); the wiki's own bags/{slug} canon rides BELOW as
    // the read-only library member, published to only by a promotion MOVE
    // (wiki-layer-ontology#shore-law). Working (live) and canon stay distinct layers.
    wikiSlotUri(slug, "working"),
    wikiCanonOf(r),
    ...(r.libraryBags ?? []),
    // A wiki whose canon follows its face keeps its own bag beneath the libraries, below every canon: the daemon
    // document, the vessel's own state, in no canon role.
    ...(r.canonBag !== undefined ? [wikiBagUri(slug)] : []),
    // A HOUSEHOLD READS ITS CANON LIVE: the house-canon documents this wiki's place admits, above the oracle (a bag the stack
    // already composes keeps its higher seat). A slot the vessel holds no document for resolves nothing and lays no layer.
    ...householdCanonOf(slug),
    // oracle = the universal floor (engine + grammar + bag-oracle, and the house-canon bags its
    // read-face lays by index CID). The LIVE lararium document never stands as the floor — it rides its own
    // wiki's stack as that wiki's canon. Which bags the read-face lays follows THE CANON FLOOR BY PLACE
    // (`placedFloorOf`, `floorBagsFor`): `lararium` under every wiki; TiddlyWiki5's own docs beneath it under the herm and the
    // hearth wiki alone.
    FLOOR_BAG,
  ])];
}

// ── THE CANON FLOOR BY PLACE ────────────────────────────────────────────────

/**
 * THE HERM/HEARTH WIKI: the wiki the place signs (a herm-stone, or the hearth a lararium builds upon it), where the daemon face
 * lives and every companion takes the worn face as its closest context (ruling 2026-11-26-the-place-signs-the-hearth-wiki). On a
 * lararium it reads as the hearth wiki, on a herm as the herm wiki; on both it stands as the daemon wiki's slug, the one seam a
 * place-named slug swaps in at.
 */
export function isHearthWiki(slug: string): boolean {
  return slug === DAEMON_WIKI_SLUG;
}

/** TiddlyWiki5's own native docs as bags: the tw5.com edition and the dev edition, each a wiki folder read whole. */
export const TW5_DOCS_BAG: SlotUri = bagUri(TW5_DOCS_SLUG) as SlotUri;
export const TW5_DEV_BAG:  SlotUri = bagUri(TW5_DEV_SLUG) as SlotUri;

/**
 * THE CANON FLOOR BY PLACE — ONE TABLE BOTH VESSELS READ (ruling 2026-11-26-canon-floor-by-place; one canon bag since
 * lar:///ha.ka.ba/memory/rulings/one-canon-bag). Each tiddler lists, top first, the house-canon bags a wiki's floor stacks
 * beneath its own canon and libraries, and the foreign docs bags beneath every house layer:
 *
 *   · `every`  — every wiki stacks `lararium`: the house's law, its page templates and its help pages reach every wiki.
 *   · `hearth` — the herm, which stands under every other wiki, and the daemon wiki each lay `lararium`,
 *                and beneath it TiddlyWiki5's native docs (`tw5-docs`, `tw5-dev`), read-only, never written.
 *
 * No other wiki stacks the TW5 docs by default; a hand that wants them names them on its own recipe
 * (`lares wiki add-bag`). The oracle read-face lays exactly the bags this table admits (`floorAdmits`, read by
 * `floorBagsFor` in `floor-manifest.ts`); a recipe record never names these tiddlers (`structuralSlots`).
 */
export const CANON_FLOOR: {
  readonly every:  { readonly canon: readonly SlotUri[]; readonly foreign: readonly SlotUri[] };
  readonly hearth: { readonly canon: readonly SlotUri[]; readonly foreign: readonly SlotUri[] };
} = {
  every:  { canon: [LARARIUM_BAG], foreign: [] },
  hearth: { canon: [LARARIUM_BAG], foreign: [TW5_DOCS_BAG, TW5_DEV_BAG] },
};

const floorEntryOf = (slug: string) => (isHearthWiki(slug) || isHermWiki(slug) ? CANON_FLOOR.hearth : CANON_FLOOR.every);

/** The live house-canon bags a household's `slug` composes above its oracle (its place's tiddler, `canonFloorOf`); none off a checkout. */
export function householdCanonOf(slug: string): readonly SlotUri[] {
  return houseCanonIsHousehold() ? canonFloorOf(slug) : [];
}

/** The house-canon bags `slug`'s floor stacks, top first. */
export function canonFloorOf(slug: string): readonly SlotUri[] {
  return floorEntryOf(slug).canon;
}

/** The foreign docs bags `slug`'s floor stacks beneath its canon (TiddlyWiki5's native docs), top first. */
export function foreignDocsOf(slug: string): readonly SlotUri[] {
  return floorEntryOf(slug).foreign;
}

/** Every bag the table places on `slug`'s floor, top first: the house canon, then the foreign docs. Read-only and public, all of it. */
export function placedFloorOf(slug: string): readonly SlotUri[] {
  return [...canonFloorOf(slug), ...foreignDocsOf(slug)];
}

/** Whether `slug`'s floor lays the placed bag `bag`: the table's tiddler alone. */
export function floorAdmits(slug: string, bag: string): boolean {
  return placedFloorOf(slug).includes(bag);
}

/**
 * THE STACK AS THE WIKI READS IT, top first: `expandRecipe` with the oracle floor unfolded into the bags its
 * read-face lays for this wiki (`placedFloorOf`; a bag the stack already composes live keeps its higher seat), so one list shows
 * every canon a wiki stacks. Both vessels derive it from this one table; a plain wiki reads `lararium`, and the
 * herm/hearth wiki reads `lararium`, then TiddlyWiki5's native docs beneath it.
 */
export function recipeFloorStack(r: WikiRecipe): readonly SlotUri[] {
  const laid = expandRecipe(r);
  const live = new Set(laid);
  return laid.flatMap((slot) => (slot === FLOOR_BAG ? [...placedFloorOf(r.wikiSlug).filter((bag) => !live.has(bag)), FLOOR_BAG] : [slot]));
}

/**
 * WHERE A SLOT MOUNTED LATE SEATS: the composite index (`addLayer`'s `at`, lowest priority = 0) that lays `slot` just above
 * the nearest slot beneath it in the recipe's order that the composite already mounts, else at the foot. A layer that mounts
 * after the boot (the daemon's working and edit slots, the face canon after ea) reads its place off the recipe, never off one
 * neighbour that may not stand yet: an index read off an absent neighbour seats the slot beneath every library (the kahua
 * stage then shadows each working edit of a lifted title).
 */
export function recipeLayerIndex(composite: { layerIndexOf(bagId: string): number }, recipe: WikiRecipe, slot: SlotUri): number {
  const order = expandRecipe(recipe);
  const from = order.indexOf(slot);
  for (const below of from < 0 ? [] : order.slice(from + 1)) {
    const index = composite.layerIndexOf(below);
    if (index >= 0) return index + 1;
  }
  return 0;
}

/** The bag a recipe reads as its wiki's canon: `canonBag` where it names one, else the slug's own (`canonBagOf`). */
export function wikiCanonOf(r: Pick<WikiRecipe, "wikiSlug" | "canonBag">): SlotUri {
  return r.canonBag ?? canonBagOf(r.wikiSlug);
}

/**
 * The canon bag a slug names: `bags/<slug>`. A wiki the place holds keeps no canon under its own slug: it reads the house's canon, so
 * it names the top of the floor its place stacks (`canonFloorOf`).
 */
function canonBagOf(slug: string): SlotUri {
  return isPlaceWiki(slug) ? canonFloorOf(slug)[0]! : wikiBagUri(slug);
}

const FACE_RELATION = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/**
 * THE DAEMON WIKI'S CANON FOR ONE FACE: `bags/daemon-<F>`, F the relation the face's verified founding record pins (a BAG
 * identity: its disk folder takes the face's pet name, `faces/<pet name>/bags/daemon`). Minted at the face's first worn stand and named in
 * that face's own catalog; the daemon document (`bags/daemon`) keeps no canon role.
 */
export const DAEMON_WIKI_SLUG = "daemon";

/** The herm/hearth wiki's slug (`isHearthWiki`): the daemon wiki's, until a place-named slug swaps in. */
export const HEARTH_WIKI_SLUG: string = DAEMON_WIKI_SLUG;

export { CROSSROADS_WIKI_SLUG, HERM_WIKI_SLUG } from "./lar-uris.js";

/** Whether `slug` names the herm wiki alone ({@link HERM_WIKI_SLUG}): its canon floor, its early door, its first wake. */
export function isHermWiki(slug: string): boolean {
  return slug === HERM_WIKI_SLUG;
}

/**
 * Whether the PLACE holds `slug`'s working layer, under every face and under none: the herm ({@link HERM_WIKI_SLUG}) and the
 * crossroads ({@link CROSSROADS_WIKI_SLUG}). Both rest in the herm realm; no realm seat gates either.
 */
export function isPlaceWiki(slug: string): boolean {
  return isHermWiki(slug) || slug === CROSSROADS_WIKI_SLUG;
}

export function daemonFaceCanonBag(faceRelation: string): SlotUri {
  if (!FACE_RELATION.test(faceRelation)) throw new Error(`daemon face canon: invalid relation ${JSON.stringify(faceRelation)}`);
  return bagUri(`daemon-${faceRelation}`);
}

/**
 * The daemon-face stack over a recipe (lamplighter S6 T3: "kahua" names the one fleet-syncing layer, never the stack):
 * the face's kahua bag leads the library bags, so the layers read TOP-DOWN as the
 * wiki's private slots (working on top), its own bag, the kahua bag, any other library, then the oracle floor
 * (the house-canon snapshots, read by CID). A recipe already carrying the kahua bag returns as it stands. A device whose face holds no
 * registered kahua bag mounts the stack without that layer: the slot resolver skips an unregistered library bag.
 */
export function daemonRecipe(r: WikiRecipe): WikiRecipe {
  if ((r.libraryBags ?? []).includes(KAHUA_BAG)) return r;
  return { ...r, libraryBags: [KAHUA_BAG, ...(r.libraryBags ?? [])] };
}

/**
 * The default writable: the working slot, or the face's own `personal` slot where the face holds no writer's seat in the
 * wiki's working layer (`writeSlot`, cabal-realm#/the-working-layer). An absent handle leaves no default writable.
 */
export function defaultWritableSlot(slug: string, writeSlot?: "personal"): SlotUri {
  return wikiSlotUri(slug, writeSlot ?? "working");
}

/**
 * The layer flags a slot registers with. Every slot mounts writable except the oracle floor and the kahua bag (lift-only): the floor stands as
 * the system island every vessel shares, so a wiki mounts it read-only and an edit aimed at it copies
 * UP into the wiki's default writable (Law 4) — the floor's one writer is the node home, by handle.
 * `defaultWritable` marks `defaultWritableSlot` alone; every other layer registers `false` so the
 * last-registered temp store never takes the office. A face that holds no writer's seat in the wiki's working layer
 * (`writeSlot: "personal"`) mounts the working layer it may read as a layer that takes no write, and its `personal` slot
 * takes the office. The live house canon a household lays at a wiki's foot (`householdCanonOf`) mounts read-only beneath every
 * wiki but its own and the hearth wiki.
 */
export function slotLayerFlags(slot: SlotUri, slug: string, writeSlot?: "personal"): { writable: boolean; defaultWritable: boolean } {
  const readOnlyBench = writeSlot === "personal" && slot === wikiSlotUri(slug, "working");
  // THE HOUSE CANON AT A WIKI'S FOOT READS ONLY (the elyncia realm ruling, 2026-12-04: "a read-only lares Canon bag/layer at the
  // bottom"): beneath any wiki but its own and the hearth wiki, which keeps the household's edit road, an edit copies up.
  const houseFloor = canonFloorOf(slug).includes(slot) && slot !== wikiBagUri(slug) && !isHearthWiki(slug);
  return { writable: slot !== FLOOR_BAG && slot !== KAHUA_BAG && !readOnlyBench && !houseFloor, defaultWritable: slot === defaultWritableSlot(slug, writeSlot) };
}

/** The four INSTANCE slots — minted per (PersonaGroup × fingerprint) by the resolver, threaded
 *  through the manifest as grants, never named in a recipe record. */
export const WIKI_SLOT_KINDS: readonly WikiSlotKind[] = ["temp", "draft", "personal", "working"];

/**
 * The slots the recipe model owns STRUCTURALLY for a wiki — the four instance slots, the wiki's own
 * canon bag, and the oracle floor. Everything else in a cascade counts as a LIBRARY bag: the set a
 * recipe record's `bag-stack` names and a live reconcile diffs. The one spelling `recipeFromRecord`,
 * `recipeRecordFields` and recipe-watch all read.
 */
export function structuralSlots(slug: string): ReadonlySet<SlotUri> {
  return new Set<SlotUri>([...WIKI_SLOT_KINDS.map((k) => wikiSlotUri(slug, k)), wikiBagUri(slug), ...householdCanonOf(slug), FLOOR_BAG, ...foreignDocsOf(slug)]);
}

/**
 * The mount struct a recipe RECORD describes: its `bag-stack` (bottom→top) minus the structural
 * slots, read top-first as `libraryBags`. `expandRecipe(recipeFromRecord(rec, slug))` lays exactly
 * the bags the record names, in the record's order, with the instance slots above.
 */
export function recipeFromRecord(rec: LarTiddlerRecord, slug: string): WikiRecipe {
  const structural = structuralSlots(slug);
  const libraryBags = bagStackFromRec(rec).filter((uri) => !structural.has(uri)).reverse();
  // M2 — a torn plugin-offerings field names ITS OWN fault rather than throwing out of this
  // function: the bag-stack walk above (and every other field this record carries) stays
  // unaffected by a plugin-offerings parse failure. `parsePluginOfferings` keeps throwing (its own
  // contract, unit-tested directly); this is the ONE catch boundary between that throw and every
  // caller who must never brick over a plugin fault alone.
  let pluginOfferings: readonly string[] = [];
  let pluginOfferingsFault: string | undefined;
  try {
    pluginOfferings = parsePluginOfferings(rec.tiddler["plugin-offerings"]);
  } catch (err) {
    pluginOfferingsFault = err instanceof Error ? err.message : String(err);
  }
  let floorPlugins: string[] = [];
  let floorPluginsFault: string | undefined;
  try { floorPlugins = parseFloorPlugins(rec.tiddler["floor-plugins"]); } catch (err) { floorPluginsFault = String(err); }
  if (rec.tiddler["floor-plugins"] === undefined) floorPlugins = [...unnamedFloorPlugins(slug)];
  return {
    wikiSlug: slug,
    ...(floorPlugins.length ? { floorPlugins } : {}),
    ...(floorPluginsFault ? { floorPluginsFault } : {}),
    ...(libraryBags.length > 0 ? { libraryBags } : {}),
    ...(pluginOfferings.length > 0 ? { pluginOfferings } : {}),
    ...(pluginOfferingsFault !== undefined ? { pluginOfferingsFault } : {}),
  };
}

/**
 * Parse a `plugin-offerings` tiddler field — a TW5 list string (space-separated; no spaces
 * appear in a `sha256:`-prefixed CID so no `[[...]]` quoting) or a JS/JSON array, exactly the
 * `bag-stack` convention (`bag-stack-from-rec.ts`). ORDER IS PRESERVED (no reverse): unlike
 * `bag-stack`, this list carries no cascade-vs-storage inversion — the record's order IS the
 * recipe's order.
 *
 * FAIL-CLOSED (M4): returns [] ONLY for an absent field (null/undefined — "this record names no
 * offerings"). Any OTHER shape the field cannot honestly carry THROWS rather than silently
 * normalizing into an empty or trimmed list — a non-string array entry, or a field that is
 * neither a string nor an array, is a torn record, never an empty recipe. REFINEMENT 7:
 * "an absent offering never reads as an empty or successful recipe" extends here to the FIELD
 * itself — a malformed field must never read as an empty one either.
 */
/**
 * The shelf plugins the glass affordances stand on (windows, graph, relink, command palette), by plugin title. Every wiki on every
 * vessel takes all six (the operator, 2026-12-24: "No pages only plugins, all plugins selected for this alpha dev load in all
 * wikis on all vessels").
 */
export const SHELF_FLOOR_PLUGINS: readonly string[] = [
  "$:/plugins/flibbles/graph",
  "$:/plugins/flibbles/relink",
  "$:/plugins/flibbles/vis-network",
  "$:/plugins/S_Wilson/Mentat_Mark_3",
  "$:/plugins/S_Wilson/Volantis_Mark_3",
  // The command palette waits off this set while the browser worker cure lands: its widget needs a real document, and a
  // herm worker that draws it against the fake one never reaches ea (lar:///ha.ka.ba/kina/a-page-widget-sinks-a-worker-island).
];

/** The floor plugins every recipe of a wiki takes, whatever its record names: the shelf six, and for the forge wiki its own plugin ahead of them. */
export const unnamedFloorPlugins = (slug: string): readonly string[] =>
  slug === BENCH_RECIPE ? [LARES_LARARIUM_FORGE_PLUGIN_URI, ...SHELF_FLOOR_PLUGINS] : SHELF_FLOOR_PLUGINS;

function parseFloorPlugins(raw: unknown): string[] {
  if (typeof raw !== "string") return parsePluginOfferings(raw);
  return Array.from(raw.matchAll(/\[\[([^\]]*)\]\]|([^\s]+)/g), (match) => match[1] ?? match[2]!);
}

export function parsePluginOfferings(raw: unknown): string[] {
  if (raw === undefined || raw === null) return [];
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed.length ? trimmed.split(/\s+/) : [];
  }
  if (Array.isArray(raw)) {
    return raw.map((entry, i) => {
      if (typeof entry !== "string") {
        throw new Error(`plugin-offerings[${i}] is a ${typeof entry}, not a string — a malformed entry refuses rather than being silently dropped`);
      }
      return entry;
    });
  }
  throw new Error(`plugin-offerings field is a ${typeof raw}, neither a list string nor an array — a malformed field refuses rather than reading as an empty recipe`);
}

/**
 * The record fields a minter writes for a recipe — the inverse of `recipeFromRecord`. `bag-stack`
 * is the expanded cascade bottom-up minus the instance slots (the oracle floor, the libraries, the
 * wiki's own canon); `writable-bag` names the working slot, the ONE default writable the mount lays.
 * The catalog registry never rides a bag-stack: it is an ACCESS grant, never a layer. `plugin-offerings`
 * carries the ordered CID list verbatim — present only when the recipe names at least one offering, so
 * an unadorned recipe round-trips with no stray empty field.
 */
export function recipeRecordFields(
  r: WikiRecipe,
): { label: string; "bag-stack": string; "writable-bag": string; "plugin-offerings"?: string; "floor-plugins"?: string } {
  const instance = new Set<SlotUri>(WIKI_SLOT_KINDS.map((k) => wikiSlotUri(r.wikiSlug, k)));
  const stack = [...expandRecipe(r)].reverse().filter((uri) => !instance.has(uri));
  return {
    label: r.wikiSlug,
    "bag-stack": stack.join(" "),
    "writable-bag": wikiSlotUri(r.wikiSlug, "working"),
    ...(r.floorPlugins?.length ? { "floor-plugins": r.floorPlugins.map((title) => /\s/.test(title) ? `[[${title}]]` : title).join(" ") } : {}),
    ...(r.pluginOfferings?.length ? { "plugin-offerings": r.pluginOfferings.join(" ") } : {}),
  };
}

// Write routing happens via the in-wiki `lar:///ha.ka.ba/lararium/config/bag-paths` cascade
// (IslandAdaptor._routeBag walks it). The cascade evaluates filter expressions
// against the saving tiddler — first non-empty result is the target slot URI.
// Operator-configurable at runtime; per-wiki overlays compose via the recipe
// cascade. See: lar:///ha.ka.ba/lares/api/lararium/bag-paths-cascade

// ── Recipe fingerprint ──────────────────────────────────────────────────────

import { sha256Hex, canonicalJsonBytes, defaultCryptoProvider, type DigestProvider } from "./crypto.js";

/**
 * Recipe-fingerprint input — the canonical bag-doc-id set that names "the
 * same recipe" for purposes of cross-device personal binding.
 *
 * Fingerprint algorithm (personal-slot): only the wiki bag
 * doc-id and the libraryBags doc-ids participate. The lararium bag's
 * doc-id does NOT participate — switching personality or system bag does
 * not fork operator view state across devices.
 */
export interface RecipeFingerprintInput {
  /** The wiki canon bag's Automerge doc URL (grants.wikiUrl = bags/{slug}). */
  readonly wikiDocId: string;
  /** Library bag doc URLs in any order — sorted internally before hashing. */
  readonly libraryBagDocIds: readonly string[];
}

/**
 * Compute the recipe-fingerprint for `personal` / `draft` binding.
 *
 * SHA-256 hex over canonical JSON of `{ wikiDocId, libraryBagDocIds: sorted }`.
 * Two devices share an `personal` binding iff their `(PersonaGroup ×
 * fingerprint)` pairs match. The vessel stores `personal` doc URLs keyed by
 * this fingerprint.
 *
 * Sort-stability: the doc-ids get sorted before hashing so caller ordering
 * does not change the fingerprint. `canonicalJson` sorts object keys for
 * further stability.
 *
 * @see lar:///ha.ka.ba/lararium/api/personal-slot#/questions Q4
 */
export async function computeRecipeFingerprint(
  input: RecipeFingerprintInput,
  provider: DigestProvider = defaultCryptoProvider,
): Promise<string> {
  const canonical = {
    wikiDocId:        input.wikiDocId,
    libraryBagDocIds: [...input.libraryBagDocIds].sort(),
  };
  return sha256Hex(canonicalJsonBytes(canonical), provider);
}

// ── WikiMountSpec — the isomorphic wiki-island mount spec ──────────────────
//
// One shape both vessel pools take (node VesselIslandPool + browser
// BrowserVesselIslandPool). Divergence rides in the DATA (the recipe's
// `mirrorBags` designation) and in the island's held CAPABILITIES (a node
// pool's `diskMirrorGrant`), never in the method's shape. The caller hands
// typed structural grants; the island resolves library bags from the catalog registry
// itself and reads TW5 core + plugins from the lararium CRDT doc after sync.
/** A HAT'S OWN DAEMON WIKI AS AN ISLAND: every hat holds a wiki named `daemon`, so an unworn hat's id leads with who sits there, as a `lar:`
 *  address does (`<who>@<wiki>`). The who names the face's key-id (`hearthName` of its atom key), which stays when its pet name changes. */
const HAT_WIKI = /^([^@/:\s]+)@daemon$/;
export const hatWikiId = (keyId: string): string => `${keyId}@daemon`;
/** The key-id of the hat a wiki id names, or null: a shared wiki's id is its bare slug whichever face asks. */
export const hatOfWikiId = (wikiId: string): string | null => HAT_WIKI.exec(wikiId)?.[1] ?? null;

/** What a hat's mount carries of its own, where every other mount reads the worn face's: its folder grants, and the name its drafts wear. */
export interface HatMount {
  /** The folders this hat's island writes, where the vessel holds a disk. Absent: it writes none. */
  readonly diskMirrors?: readonly { bagId: string; mirrorRoot: string; scope: string; titlePaths?: boolean; tempLayer?: boolean }[];
  readonly hearth: string | null;
}

/** What the daemon names of a lit hat beside its slot layers: its daemon canon, and what its mount carries. */
export interface HatLayers extends HatMount {
  readonly canonBag?: string;
  readonly canonUrl?: string;
}

export interface WikiMountSpec {
  /** SHA-256 hex of the TW5 core blob. null = pre-CAS; island resolves bytes from the mesh. */
  coreHash: string | null;
  /** WikiRecipe slot structure (wikiSlug + optional libraryBags + mirrorBags). */
  recipe: WikiRecipe;
  /** Typed structural capabilities (engine doc, own bag, personal/draft, catalog registry access). */
  grants: import("./island-protocol.js").IslandGrants;
  /** The canon address the slot bindings key on: a document url, or a house canon bag's floor address (which no grant names). */
  canonUrl?: string;
  /** `standing`: a read woke this wiki, so its slot grants name only the layers that already stood. Absent: a person's opening
   *  or a write asked for it, and every layer the face may hold was minted. */
  slots?: "standing";
  /** An unworn hat's own daemon wiki: the mount reads this hat's grants, and its island receives this hat's slot documents alone. */
  hat?: HatMount;
}

/** Words that ask past the herm's early door: a face, a seat's ordinal, or another's standing. */
export const HERM_EARLY_BARS = ["face", "ordinal", "as"] as const;

/** Whether a filter or a text asks the directory of wikis, which the daemon alone holds: it lists their cards, or visits each. */
export const asksTheDirectory = (words: unknown): boolean => typeof words === "string" && (words.includes("wikis") || words.includes(":visit"));

/**
 * WHAT THE HERM'S EARLY DOOR TAKES (lar:///front.asks-the.herm-first): a `get` at a herm address, a page or a filter, that names none of
 * {@link HERM_EARLY_BARS} and asks no directory. The door and the terminal that knocks on it read this one test.
 */
export function hermTakes(verb: unknown, params: Readonly<Record<string, unknown>>): boolean {
  if (verb !== "get" || HERM_EARLY_BARS.some((word) => params[word] !== undefined) || asksTheDirectory(params["filter"])) return false;
  const title = params["title"];
  const read = typeof title === "string" ? readQualifiedLar(title) : null;
  if (!read?.ok || read.lar.who !== null) return false;
  const { owner, slug } = read.lar;
  return owner === null ? slug === HERM_WIKI_SLUG : owner === HERM_WIKI_SLUG && (slug === null || slug === HERM_WIKI_SLUG);
}
