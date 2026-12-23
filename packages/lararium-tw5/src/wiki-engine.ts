/**
 * wiki-engine — EVERY WIKI ITS ENGINE: a registered wiki the worn face reaches (one it hosts, or one shared to it) answers the
 * tiddler door (`tiddler-verbs`) through its OWN TiddlyWiki engine, never the daemon wiki's. The engine is the one per-face
 * engine machinery (`face-engine`: `composeFaceEngine` over the one recipe model, adaptor and bridge, held in the one pool),
 * laid over that wiki's own recipe AS THE FACE SEES IT:
 *
 *   · the wiki's recipe record (`recipeOf`: the vessel's own composition first, the oracle's system default after);
 *   · its instance slots through THE ONE slot-doc resolver (`slotStore`): the shared working layer, and the face's own
 *     personal and draft layers, each where it stands (a read mints nothing);
 *   · its canon and libraries by reference (`held`, a document the island already holds; else `reach`, the realm plane and
 *     the registry planes), each a store this composition alone replays, over the bag's floor (`floorCanon`) beneath, which
 *     follows each live swap of the island's floor (`floorSwapped`);
 *   · the face's write layer (`writeSlot`): `working` where it holds a writer's seat in the wiki's working layer, `personal`
 *     where it holds none, none where no layer takes a write.
 *
 * The TW5 docs library (`tw5-docs`) composes apart from every recipe: its one layer, the packed tw5.com edition read-only, for
 * every face, on its first ask (`tw5-docs-library`).
 *
 * A wiki no recipe names, or one none of whose layers stands for the face, composes nothing: the door refuses
 * `wiki-unreached` by name. A WRITE mints the face's write layer where none stood (the meme door's own mint) and recomposes,
 * so a read never mints. The engine boots from the island's own core and the plugin set the vessel resolves for this wiki's recipe,
 * the set a mount of the wiki loads (`boot`), so it reads through the same grammar and module gate, and the daemon wiki's code wards stand unchanged (its seed pass stays gated; a named wiki's
 * landed StartupActions ride inert, `island-recipe`).
 *
 * Isomorphic: no process, no disk. The vessel hands the doors in; the pool closes a cold engine.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/wiki-surface-scout
 */
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import {
  DAEMON_WIKI_SLUG,
  HERM_WIKI_SLUG,
  KAHUA_BAG,
  FLOOR_BAG,
  canonFloorOf,
  expandRecipe,
  recipeFloorStack,
  recipeFromRecord,
  wikiCanonOf,
  wikiSlotKindOf,
  type WikiRecipe,
  type WikiSlotKind,
  isHermWiki,
} from "@lararium/mesh/wiki-recipe";
import { type DocHandle } from "@lararium/mesh/automerge";
import { type FaceActorDoor } from "@lararium/mesh/automerge-doc-store";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type LarTiddlerRecord, type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { floorHold, type FloorBag } from "@lararium/mesh/floor-bag";
import { MemoryTiddlerStore } from "./memory-store.js";
import { composeFaceEngine, enginePool, type FaceBoot, type FaceEngine, type FaceEngineSource } from "./face-engine.js";
import type { RecipeReadyBinding } from "./island-recipe.js";
import { isTw5Docs, isTw5DocsLibraryBag, tw5DocsStore, tw5LibraryBag, tw5LibraryRecipe, tw5LibraryStackStore } from "./tw5-docs-library.js";
import { CATALOG_RECIPE, CATALOG_SLUG, catalogReadFace } from "./catalog-wiki.js";
import { CATALOG_DOC_URI } from "@lararium/mesh/lar-uris";
import { hearRunsWhileNamed, landWaves, openWaveChannel, type RunWiki } from "./wave-shore.js";

/** The doors a named wiki's engine composes through: the meme door's own reaches, the island's held documents, and the boot. */
export interface WikiEngineDeps {
  /** A wiki's recipe record by slug, or null when no plane holds one. */
  readonly recipeOf: (slug: string) => Promise<LarTiddlerRecord | null>;
  /** A wiki's instance slot as a store over the doc THE ONE slot-doc resolver names; `mint` mints on absent. */
  readonly slotStore: (slug: string, kind: WikiSlotKind, bag: string, opts: { mint: boolean }) => Promise<LarTiddlerStore | null>;
  /** The layer this face's saves of the wiki land in: `working`, `personal`, or null where none takes a write. */
  readonly writeSlot?: (slug: string) => Promise<"working" | "personal" | null>;
  /** A document the island already holds by slot (the oracle, a library it mounts), or null. */
  readonly held?: (slot: string) => DocHandle<LarDoc> | null;
  /** A registered bag's own store, presented as `bag` (the realm plane first, then the registry planes). */
  readonly reach?: (key: string, bag: string) => Promise<LarTiddlerStore | null>;
  /** A house canon bag's floor bag, where the floor this island mounted carries one (`IslandContext.floorCanon`). */
  readonly floorCanon?: (bag: string) => FloorBag | null;
  /** Hear each live swap of the island's floor (`IslandContext.floorSwapped`); `floorCanon` answers the new floor by then. */
  readonly floorSwapped?: (fn: () => void) => () => void;
  /** The asking face's catalog as a store, for `lar://catalog/` (`catalog-wiki`); absent where the island holds none. */
  readonly catalog?: () => Promise<LarTiddlerStore | null>;
  /** A fresh engine over wave zero, booted with the plugin set the recipe it takes loads, whatever wiki the island itself serves. */
  readonly boot: (recipe: WikiRecipe) => FaceBoot;
  /** The island Repo's actor door. */
  readonly wear?: FaceActorDoor;
  /** This hearth's short name (`hearthName`), for the drafts the shore stands. */
  readonly hearth?: string;
  /** The island's receipt asker: the engine's puts rest once the vessel's store answers for their documents (`face-engine`). */
  readonly askReceipt?: (documentIds: readonly string[]) => Promise<void>;
}

/** A named wiki's engine source: the face engine's source, and the bag a read gates on where no write layer stands. */
export interface WikiEngineSource extends FaceEngineSource {
  /** The wiki's canon bag: the door's read gate where the face holds no write layer of the wiki. */
  readonly gate: string;
  /** The seat this source stood on: the face's write slot kind when the source composed (null: no write layer). */
  readonly seat?: "working" | "personal" | null;
  /** Arm the engine's floor to follow each live swap of the island's floor; answers the stop its close runs. */
  readonly floorFollow?: () => () => void;
}

/** A named wiki's engine: the face engine, its read gate, and the layer a write lands in (null: none stands yet). */
export interface WikiEngine extends FaceEngine {
  readonly gate: string;
  readonly writeLayer: string | null;
  /** The write slot kind this engine composed over; a seat that moved since makes the engine stale. */
  readonly seat: "working" | "personal" | null;
}

const INSTANCE: ReadonlySet<WikiSlotKind> = new Set(["draft", "working", "personal"]);
/** The config tiddler the recipe seeds with the bag a `lar:` save lands in (`island-recipe`). */
const CURRENT_WIKI_BAG = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";

/**
 * Compose a named wiki's engine source as the face sees it, or null where no recipe names the wiki or none of its layers
 * stands for the face. `mint` mints the face's write layer first (a write asked for it).
 */
export async function composeWikiEngineSource(deps: WikiEngineDeps, slug: string, need: { readonly mint: boolean }): Promise<WikiEngineSource | null> {
  if (slug === DAEMON_WIKI_SLUG) return null;
  // THE TW5 DOCS LIBRARIES: every face reaches each, on its one read-only layer, and no write layer ever stands (`tw5-docs-library`).
  if (isTw5Docs(slug)) {
    const bag = tw5LibraryBag(slug);
    const recipe = tw5LibraryRecipe(slug);
    return { boot: deps.boot(recipe), recipe, ready: [{ slot: bag, store: await tw5DocsStore(bag) }], gate: bag };
  }
  // THE CATALOG: one read-only layer over the entries the face's catalog holds, live, and no write layer (`catalog-wiki`).
  if (slug === CATALOG_SLUG) {
    const store = (await deps.catalog?.()) ?? null;
    return store && { boot: deps.boot(CATALOG_RECIPE), recipe: CATALOG_RECIPE, ready: [{ slot: CATALOG_DOC_URI, store: catalogReadFace(store) }], gate: CATALOG_DOC_URI };
  }
  const record = await deps.recipeOf(slug);
  if (record === null) return null;
  const recipe = recipeFromRecord(record, slug);
  const write = (await deps.writeSlot?.(slug)) ?? null;
  const ready: RecipeReadyBinding[] = [];
  const floorBags: FloorBag[] = [];
  // Every canon slot the floor answers for, in recipe order: a swap re-reads each off the island's new floor.
  const floorSlots: string[] = [];
  let reached = 0;
  const houseLaw = new Set<string>(canonFloorOf(slug)), ownCanon = wikiCanonOf(recipe), composed = new Set<string>(expandRecipe(recipe));
  // THE HOUSE FLOOR REACHES EVERY WIKI (the-floor, `recipeFloorStack`): the stack the wiki reads, the canon floor by place
  // unfolded above the oracle, so `lararium` lays under a wiki whose recipe composes no live `lararium` document.
  for (const slot of recipeFloorStack(recipe)) {
    const kind = wikiSlotKindOf(slug, slot);
    if (kind === "temp" || slot === KAHUA_BAG || slot === DAEMON_BAG_ID) continue;
    // A TW5 docs bag the recipe stacks (the herm/hearth wiki's foreign floor) rides code, read-only, and counts as no reach.
    if (isTw5DocsLibraryBag(slot)) { ready.push({ slot, store: await tw5LibraryStackStore(slot) }); continue; }
    if (kind !== null && INSTANCE.has(kind)) {
      const store = await deps.slotStore(slug, kind, slot, { mint: need.mint && (kind === write || (kind === "personal" && isHermWiki(slug))) });
      if (store) { ready.push({ slot, store }); reached++; }
      continue;
    }
    if (slot === FLOOR_BAG) {
      const oracle = deps.held?.(slot) ?? null;
      if (oracle) ready.push({ slot, handle: oracle });
      continue;
    }
    // THE FLOOR STANDS BENEATH THE LIVE CANON DOCUMENT (floor-design §1): the bag's floor snapshot lays under the oracle, and
    // the live document, held by the island or reached by the face, holds only what someone changed above it. A face that
    // holds no read on the live document reads the floor alone.
    // A slot the floor by place unfolds (no live document in the recipe) lays its floor alone.
    const handle = composed.has(slot) ? deps.held?.(slot) ?? null : null;
    const live = handle || !composed.has(slot) ? null : (await deps.reach?.(slot, slot).catch(() => null)) ?? null;
    const floor = deps.floorCanon?.(slot) ?? null;
    if (deps.floorCanon) floorSlots.push(slot);
    // A FACE ENGINE READS ITS FLOOR WHOLE: its readers (a cross-face meme read, a filter) read text synchronously and install no
    // lazy resolver, so each bag opens every envelope before the engine lays it.
    if (floor) { await floor.openAll(); floorBags.push(floor); }
    if (handle) ready.push({ slot, handle });
    else if (live) ready.push({ slot, store: live });
    // The house's law alone reaches no wiki: a slot the canon floor by place lays counts only as the wiki's own canon.
    if ((handle || live || floor) && (!houseLaw.has(slot) || slot === ownCanon)) reached++;
  }
  if (reached === 0) return null;
  // The floor tiddlers lay through the oracle's read face: an oracle the island holds no document of stands on an empty store.
  if (floorBags.length > 0 && !ready.some((r) => r.slot === FLOOR_BAG)) ready.push({ slot: FLOOR_BAG, store: new MemoryTiddlerStore() });
  // THE ENGINE'S FLOOR FOLLOWS THE ISLAND'S (floor-design §4, §14 Q2): the island's floor swap (a moved checkout re-cut, an
  // accept) reaches this engine on the same event, no clock. The new bags open whole before the hold swaps, so a reader
  // never meets a skinny record; the read face then speaks each moved title to the engine.
  const hold = floorHold(floorBags);
  const floorCanon = deps.floorCanon, swapped = deps.floorSwapped;
  const floorFollow = floorCanon && swapped && floorBags.length > 0 ? () => {
    let turn = Promise.resolve();
    return swapped(() => {
      turn = turn.then(async () => {
        const next = floorSlots.map((slot) => floorCanon(slot)).filter((bag): bag is FloorBag => bag !== null);
        for (const bag of next) await bag.openAll();
        hold.swap(next);
      }).catch((error: unknown) => { console.warn(`[floor] the ${slug} engine keeps its floor: ${error instanceof Error ? error.message : String(error)}`); });
    });
  } : undefined;
  return {
    boot: deps.boot(recipe), recipe, ready, gate: wikiCanonOf(recipe),
    ...(floorBags.length > 0 ? { floorBags: hold } : {}),
    ...(floorFollow ? { floorFollow } : {}),
    ...(write === "personal" ? { writeSlot: "personal" as const } : {}),
    ...(deps.wear ? { wear: deps.wear } : {}),
    ...(deps.hearth ? { hearth: deps.hearth } : {}),
    ...(deps.askReceipt ? { askReceipt: deps.askReceipt } : {}),
    seat: write,
  };
}

/**
 * Compose a named wiki's engine from its source. The herm's engine also lands the roads' waves, so the door reads the
 * wave board (`lares get title=lar://herm/ filter=[prefix[$:/state/lares/wave/]]`): the herm island's own records stay in its VM.
 * The herm's engine sends its benches' run facts; every other engine hears them while its kilo pointer names the talos pass
 * (the forge's, `wave-shore.ts`).
 */
export async function composeWikiEngine(source: WikiEngineSource): Promise<WikiEngine> {
  const engine = await composeFaceEngine(source);
  const wiki = engine.tw5.$tw.wiki as { getTiddlerText?: (title: string, fallback?: string) => string };
  const writeLayer = wiki.getTiddlerText?.(CURRENT_WIKI_BAG, "") || null;
  const unfollow = source.floorFollow?.() ?? (() => {});
  const composed = { ...engine, gate: source.gate, writeLayer, seat: source.seat ?? null, close: () => { unfollow(); return engine.close(); } };
  const slug = source.recipe.wikiSlug;
  const run = engine.tw5.$tw.wiki as unknown as RunWiki;
  const leave = slug === HERM_WIKI_SLUG ? landWaves(run, openWaveChannel()) : hearRunsWhileNamed(run);
  return { ...composed, close: () => { leave(); return composed.close(); } };
}

/** One engine per named wiki, under the island's worn face. */
export interface WikiEngines {
  /** The wiki's engine, or null where the face reaches no such wiki. `write` mints the face's write layer first where none stands. */
  of(slug: string, need: { readonly write: boolean }): Promise<WikiEngine | null>;
  /** Close and forget the wiki's engine. */
  drop(slug: string): Promise<void>;
  /** Close every engine. */
  dropAll(): Promise<void>;
}

/** The engines of every named wiki the face reaches, each composed on its first ask and closed by its lifecycle (`drop`, `dropAll`, a moved seat). */
export function wikiEngines(
  sourceOf: (slug: string, need: { readonly mint: boolean }) => Promise<WikiEngineSource | null>,
  /** `seatOf` reads the face's write slot kind as it stands: an engine composed over another seat closes and composes afresh on
   *  the ask that finds the seat moved, so every write lands through the slot that stands. */
  opts: { readonly seatOf?: (slug: string) => Promise<"working" | "personal" | null> } = {},
): WikiEngines {
  const minting = new Set<string>();
  const pool = enginePool<string, WikiEngine>(async (slug) => {
    const source = await sourceOf(slug, { mint: minting.has(slug) });
    return source ? composeWikiEngine(source) : null;
  });
  return {
    of: async (slug, need) => {
      let engine = await pool.of(slug);
      if (engine !== null && opts.seatOf && !isTw5Docs(slug) && slug !== CATALOG_SLUG) {
        const seat = await opts.seatOf(slug);
        if (seat !== engine.seat) { await pool.drop(slug); engine = await pool.of(slug); }
      }
      if (!need.write || engine === null || engine.writeLayer !== null) return engine;
      // A WRITE WHERE NO WRITE LAYER STANDS: mint the face's own layer of the wiki, then recompose over it.
      await pool.drop(slug);
      minting.add(slug);
      try { return await pool.of(slug); } finally { minting.delete(slug); }
    },
    drop: (slug) => pool.drop(slug),
    dropAll: () => pool.dropAll(),
  };
}
