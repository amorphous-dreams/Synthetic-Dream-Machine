/**
 * island-recipe — one-model assembly for sovereign islands.
 *
 * Canonical assembly:
 *   1) `expandRecipe(recipe)` → ordered slot URIs (top of array = highest priority)
 *   2) addLayer for each slot in cascade order (bottom-up): oracle floor first, temp last
 *   3) temp uses memory, oracle wraps its seed store with the floor read-face, and other slots use AutomergeDocStore
 *   4) IslandAdaptor projection registers, names each seed title's bag (`standFromSeed`) and stands one entry per synced title (`start`)
 *   5) the records that wait for boot (boot-set ground, the boot's gap) enter the shore landing queue; its checkpoint resolves
 *      when that queue empties
 *
 * WAVE ZERO splits the assembly at the engine: `layIslandComposition` (steps 1-3) stands before TiddlyWiki boots, the seed's
 * records join the engine's boot store through the nalu form (`island-seed.ts`), and `mountIslandShore` (steps 4-5)
 * runs once the engine stands. No layer replays at mount: the seed alone teaches the shore what already stands.
 *
 * Node and browser sovereign workers both call this helper so recipe behavior
 * stays one shape across platforms.
 */

import { CompositeStore } from "@lararium/mesh/composite-store";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import {
  defaultWritableSlot,
  expandRecipe,
  isHermWiki,
  recipeLayerIndex,
  slotLayerFlags,
  wikiSlotKindOf,
  wikiSlotUri,
  FLOOR_BAG,
  type WikiRecipe,
  type SlotUri,
} from "@lararium/mesh/wiki-recipe";
import { floorHold, floorReadFace, type FloorBag, type FloorHold } from "@lararium/mesh/floor-bag";
import { standArriving } from "./floor-arriving.js";
import { armFloorAdoption, floorOverlayStore } from "@lararium/mesh/floor-overlay";
import { bagUri, LARARIUM_DOC_URI } from "@lararium/mesh/lar-uris";
import { watchEditsUnderCanon } from "@lararium/mesh/canon-under-edit";
import { workingLayerOfCanon } from "@lararium/mesh/override-base";
import { tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { type DocHandle } from "@lararium/mesh/automerge";
import { type LarTiddlerChange, type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { IslandAdaptor, enterWhole, type ShoreCustody, type ShoreReceipt, type TitlesRested, type FileReader, type WholeAct } from "./island-adaptor.js";
import { MemoryTiddlerStore } from "./memory-store.js";
import type { TW5Engine } from "./tw5-vm.js";
import { bootDefinesCode, type IslandSeed } from "./island-seed.js";
import { runJoinedCode, type JoinedCodeTw } from "./joined-code.js";

/**
 * One slot's binding: a CRDT handle the recipe wraps in its own store, or a store already standing over that slot's document
 * (a named wiki's layer reached by reference, or its floor snapshot), which the recipe lays as it stands. A store handed here
 * belongs to this composition alone: the seed reads it into this engine.
 */
export type RecipeReadyBinding =
  | { /** Slot URI from the expanded recipe. */ slot: SlotUri; handle: DocHandle<LarDoc> }
  | { /** Slot URI from the expanded recipe. */ slot: SlotUri; store: LarTiddlerStore };

export interface LayIslandCompositionInput {
  composite: CompositeStore;
  recipe: WikiRecipe;
  /** Resolved CRDT handles (or stores) keyed by slot URI. temp has no entry. */
  ready: readonly RecipeReadyBinding[];
  /**
   * The floor's bags beneath the live oracle seed, in order (`floorBagsFor`): each opens a record by CID on its first full read.
   * A `FloorHold` swaps live (the house's floor moved): every read face, overlay and adoption pass reads the bags it holds now.
   */
  floorBags?: readonly FloorBag[] | FloorHold;
  /** The face holds no writer's seat in the wiki's working layer: its `personal` slot takes the default write (cabal-realm#/the-working-layer). */
  writeSlot?: "personal";
  /** This hearth's short name (`hearthName`), for the drafts the shore stands. */
  hearth?: string;
  /** The key of the face this engine wears (`trailKeyOf`), which a draft's title carries. */
  faceKey?: string;
  /**
   * A VIEW THAT TAKES NO WRITE (a cross-face view, `face-engine`): every slot lays read-only, the engine's own temp layer
   * included, and each store the composite hands out refuses a put, a tombstone and a removal (`readOnlyStore`), so no save
   * and no caller holding a store moves a byte. The write-layer pointer still names the working slot, which the read gate
   * reads as the bag the view answers for.
   */
  readOnly?: true;
}

/** The refusal a view's store answers a write with. */
const VIEW_READS = "cross-face-view-reads";

/** A store that reads as `store` reads and refuses every write: a put, a tombstone, a family write and a removal. */
function readOnlyStore(store: LarTiddlerStore, slot: string): LarTiddlerStore {
  const refuse = (): Promise<never> => Promise.reject(Object.assign(new Error(`${VIEW_READS}: ${slot} lays in a cross-face view, which reads alone and takes no write`), { reason: VIEW_READS }));
  const writes = new Set<PropertyKey>(["put", "tombstone", "writeFamily", "remove"]);
  return new Proxy(store, {
    get(target, prop) {
      if (writes.has(prop)) return typeof Reflect.get(target, prop) === "function" ? refuse : undefined;
      const value = Reflect.get(target, prop, target) as unknown;
      return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(target) : value;
    },
  });
}

/**
 * Whether a layer beneath `slot` would answer `title` once that slot's entry leaves: a mounted lower layer holding it (a live
 * record or a hide), or a lower layer standing unread (`unknownBeneath`), which may hold any title.
 */
function exposedBeneath(composite: CompositeStore, slot: string, title: string): boolean {
  if (composite.unknownBeneath(slot)) return true;
  return heldIn(composite, 0, slot, title);
}

/** Whether a mounted layer from `from` up to `slot` holds `title`; one that reads nothing at once counts as holding it. */
function heldIn(composite: CompositeStore, from: number, slot: string, title: string): boolean {
  const at = composite.layerIndexOf(slot);
  return composite.layerIds.slice(from, Math.max(at, from)).some((bagId) => {
    const read = composite.storeForBag(bagId) as (LarTiddlerStore & { readNow?: (t: string) => { record: unknown } }) | null;
    return read?.readNow ? read.readNow(title).record !== null : true;
  });
}

/**
 * A composition laid and not yet mounted on an engine: the layers stand in the composite, and each one's store waits for the
 * shore that will mount over it (`mountIslandShore`).
 */
export interface LaidComposition {
  readonly composite: CompositeStore;
  readonly recipe: WikiRecipe;
  readonly stores: ReadonlyArray<{ slot: SlotUri; store: LarTiddlerStore }>;
  readonly tempStore: MemoryTiddlerStore | null;
  /** Lay what `arrived` binds and no layer holds yet, each at its place in the recipe (`over`, where the live
   *  record moved past the one this wiki woke on); answers the stores it laid. Running it again changes nothing. */
  readonly stand: (arrived: readonly RecipeReadyBinding[], over?: WikiRecipe) => Promise<readonly LarTiddlerStore[]>;
  /** The slot the wiki's unrouted saves land in, "" where the composer handed no binding for it. */
  readonly writeLayer: string;
  /** This hearth's short name (`hearthName`), for the drafts the shore stands. */
  readonly hearth?: string;
  readonly faceKey?: string;
}

/**
 * Lay the composition: no engine needed, so it stands before TiddlyWiki boots and wave zero reads it there.
 *
 * Cascade layering: walks `expandRecipe()` in reverse so the lowest-priority
 * slot (oracle, the floor) registers first via `addLayer`. CompositeStore's
 * "first wins" read order matches the slot array's top-first orientation.
 */
export function layIslandComposition(input: LayIslandCompositionInput): LaidComposition {
  const { composite, recipe, ready, floorBags, writeSlot, readOnly } = input;
  const slug           = recipe.wikiSlug;
  const tempSlot       = wikiSlotUri(slug, "temp");
  const flagsOf = (slot: SlotUri): { writable: boolean; defaultWritable: boolean } =>
    readOnly ? { writable: false, defaultWritable: false } : slotLayerFlags(slot, slug, writeSlot);
  /** The store a layer lays: a view's refuses every write. */
  const laid = (store: LarTiddlerStore, slot: SlotUri): LarTiddlerStore => (readOnly ? readOnlyStore(store, slot) : store);
  const stores: Array<{ slot: SlotUri; store: LarTiddlerStore }> = [];
  const hold: FloorHold = floorBags === undefined ? floorHold([]) : Array.isArray(floorBags) ? floorHold(floorBags as readonly FloorBag[]) : floorBags as FloorHold;
  const floorBagFor = (title: string): FloorBag | null => hold.bags().find((bag) => bag.has(title)) ?? null;
  // A page still travelling answers no write its base, so a save over it captures none and meets canon as a draft once it arrives.
  // Adoption reads the index, which names that page already; while a bag's own index travels, any title no index names may stand in it.
  const floorBagNaming = (title: string): FloorBag | null =>
    hold.bags().find((bag) => bag.cidOf(title) !== null) ?? hold.bags().find((bag) => bag.arriving?.titles.length === 0) ?? null;
  // An island laid with no floor overlays nothing; one laid over a floor keeps its overlays through every swap.
  const floored = hold.bags().length > 0;
  const overlaysFloor = (slot: SlotUri): boolean =>
    floored && slot.startsWith(bagUri("")) && slot !== FLOOR_BAG;

  /** Lay one slot's store with everything it carries: its overlay, its adoption, its meeting with canon, at its place `at`. */
  function lay(slot: SlotUri, bound: RecipeReadyBinding, at: number): { readonly store: LarTiddlerStore; readonly landed: Promise<void> } {
    const base: LarTiddlerStore = "store" in bound ? bound.store : new AutomergeDocStore(bound.handle, slot);
    // A CANON BAG'S LIVE DOCUMENT WRITES AS AN OVERLAY OVER THE FLOOR (`floorOverlayStore`): each entry names its floor base, and
    // a write equal to its floor record clears the entry, so the floor answers beneath.
    const store = slot === FLOOR_BAG ? floorReadFace({ bags: hold, base })
      : overlaysFloor(slot) ? floorOverlayStore(base, floorBagFor) : base;
    // THE FLOOR TAKES BACK WHAT IT NOW CARRIES (`armFloorAdoption`, floor-design §18 G7): where this island holds write reach
    // into the overlay, an entry the mounted floor carries whole retracts at attach and as the document changes; a tombstone
    // retracts only once the floor drops its title and no layer beneath would surface it.
    // An entry canon moved under merges three ways against its base envelope (read by CID through the floor's CAS); a field
    // conflict stands the live words as a draft in the bag's main wiki working layer, which only the island composing that
    // wiki (its canon names this bag) reaches: elsewhere the conflicting entry waits for that island.
    if (overlaysFloor(slot) && !readOnly && "handle" in bound) {
      armFloorAdoption(base, {
        bagFor: floorBagNaming,
        exposedBelow: (title) => exposedBeneath(composite, slot, title),
        floorMoved: (fn) => hold.subscribe(fn),
      });
    }
    // A WORKING COPY LEAVES ONCE CANON SAYS THE SAME (`canon-under-edit.ts`): the herm's working layer lies over the house's canon.
    if (floored && !readOnly && "handle" in bound && slot === workingLayerOfCanon(LARARIUM_DOC_URI)) {
      watchEditsUnderCanon(base, {
        bagFor: floorBagNaming,
        heldBetween: (title) => heldIn(composite, composite.layerIndexOf(FLOOR_BAG) + 1, slot, title),
        canonMoved: (fn) => hold.subscribe(fn),
      }, (error) => { console.error(`[canon] a copy canon now carries stays in ${slot}: ${error instanceof Error ? error.message : String(error)}`); });
    }
    // Oracle takes no writes; other CRDT slots accept writes through the in-wiki bag-paths cascade
    // (lar:///ha.ka.ba/lararium/config/bag-paths). A ceremony that names its own slot writes the
    // slot's store directly, carrying the bag on the put option — never a field on the record. The
    // default (an unbagged write or tombstone) is the working slot; without its handle no default
    // writable stands. The ONE law `slotLayerFlags` spells for the host mount and this island alike.
    return { store, landed: composite.addLayer({ bagId: slot, store: laid(store, slot), ...flagsOf(slot) }, at) };
  }

  /**
   * THE ONE PROCEDURE THAT STANDS A WIKI'S LAYERS (lar:///ha.ka.ba/memory/rulings/a-wiki-starts-in-one-procedure): walk the recipe
   * bottom-up and lay every slot `arrived` binds that stands unlaid. The first run lays the whole stack before the engine boots;
   * a lit face, a widened grant and an opened key run it again. A run that binds nothing new changes nothing.
   */
  let tempStore: MemoryTiddlerStore | null = null;
  const stand = (arrived: readonly RecipeReadyBinding[], over: WikiRecipe = recipe): Promise<readonly LarTiddlerStore[]> => {
    const slots = expandRecipe(over);
    const bound = new Map(arrived.map((r) => [r.slot, r]));
    const landed: Promise<void>[] = [];
    const fresh: LarTiddlerStore[] = [];
    for (let i = slots.length - 1; i >= 0; i--) {
      const slot = slots[i]!;
      if (composite.hasBag(slot)) continue;
      const at = recipeLayerIndex(composite, over, slot);
      if (slot === tempSlot) {
        tempStore = new MemoryTiddlerStore();
        landed.push(composite.addLayer({ bagId: slot, store: laid(tempStore, slot), ...flagsOf(slot) }, at));
        stores.push({ slot, store: tempStore });
        standArriving(tempStore, hold);
        continue;
      }
      const binding = bound.get(slot);
      if (!binding) continue; // no document answers this slot yet
      const layer = lay(slot, binding, at);
      landed.push(layer.landed);
      stores.push({ slot, store: layer.store });
      fresh.push(layer.store);
    }
    // THE SLOTS THE COMPOSER SKIPPED STAND UNREAD. A slot of the recipe the composer handed no binding for (a bag this face does
    // not reach, a library the island does not hold, the daemon document a sibling's engine leaves out) may hold
    // any title, and another face's composition of the same recipe reads it: a delete above it raises a kāpae, never a plain
    // retract (recipe-layer-model#/the-delete). An instance slot with no binding holds no record yet, and temp lives here alone.
    composite.markUnreached(slots, slots.filter((slot) => slot !== tempSlot && !composite.hasBag(slot) && wikiSlotKindOf(slug, slot) === null));
    return Promise.all(landed).then(() => fresh);
  };
  void stand(ready);

  return {
    composite, recipe, stores, tempStore, stand,
    // A face that holds no writer's seat in the working layer routes its saves to its own `personal` slot, where that slot stands.
    get writeLayer() { const slot = defaultWritableSlot(slug, writeSlot); return stores.some((s) => s.slot === slot) ? slot : ""; },
    ...(input.hearth ? { hearth: input.hearth } : {}),
    ...(input.faceKey ? { faceKey: input.faceKey } : {}),
  };
}

/**
 * THE LAYER A PLAIN SAVE LANDS IN: where the composition writes, on the herm as on every wiki. A view laid read-only (a visit to another
 * face) writes nowhere and still answers the layer its composition names (`named`): a read gates on that name, and a write meets the
 * read-only layer's own refusal.
 */
export function saveLayerOf(composite: CompositeStore, named = ""): string {
  return composite.defaultWritableBagId() || named;
}

/**
 * THE POINTERS THE BAG-PATHS CASCADE READS, named from the layers that stand now. The mount seeds them, and a layer that joins a
 * running island names them again, both together: a herm whose working layer joins late takes its own records from that moment.
 * The second pointer takes the herm's own records (`lar:///ha.ka.ba/herm/…`): the working layer the place holds under every face, where
 * the wiki writes it. Only the herm names one; where none mounts (a shut floor) a herm record refuses by name with its cure, and no
 * face's `personal` layer stands in for it.
 */
export function layerPointersOf(slug: string, laid: Pick<LaidComposition, "composite" | "writeLayer">): Record<string, string> {
  const { composite } = laid, working = wikiSlotUri(slug, "working");
  return {
    "lar:///ha.ka.ba/lararium/config/current-wiki-bag":  saveLayerOf(composite, laid.writeLayer),
    "lar:///ha.ka.ba/lararium/config/current-wiki-herm": isHermWiki(slug) && composite.defaultWritableBagId() === working ? working : "",
  };
}

/**
 * Resolves once the wiki reads the layer it saves in as its write-layer pointer. A layer that joins stands in the composite first and
 * its name lands through the shore's queue after, so a write routed between the two refuses as unrouted: a hand's, and a rescued
 * draft's alike. The wait rides the wiki's own change event, never a timer. Where no layer takes a save there is nothing to wait for.
 */
export function saveLayerNamed({ composite, recipe, tw5 }: { readonly composite: CompositeStore; readonly recipe: Pick<WikiRecipe, "wikiSlug">; readonly tw5: Pick<TW5Engine, "$tw"> }): Promise<void> {
  const pointer = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
  if (composite.defaultWritableBagId() === null || !composite.hasWritableBag(wikiSlotUri(recipe.wikiSlug, "temp"))) return Promise.resolve();
  const wiki = tw5.$tw.wiki as unknown as {
    getTiddlerText(title: string, fallback?: string): string | undefined;
    addEventListener(event: string, hear: (changes: Record<string, unknown>) => void): void;
    removeEventListener(event: string, hear: (changes: Record<string, unknown>) => void): void;
  };
  const named = (): boolean => wiki.getTiddlerText(pointer, "") === composite.defaultWritableBagId();
  if (named()) return Promise.resolve();
  return new Promise((resolve) => {
    const hear = (changes: Record<string, unknown>): void => {
      if (!(pointer in changes) || !named()) return;
      wiki.removeEventListener("change", hear);
      resolve();
    };
    wiki.addEventListener("change", hear);
  });
}

/**
 * EVERY LATER LAYER TAKES THE START'S OWN PROCEDURE (lar:///ha.ka.ba/memory/rulings/a-wiki-starts-in-one-procedure): `laid.stand`
 * walks the recipe again and lays what stands unlaid, so nothing a layer carries hangs on when it came. The pointers then name
 * the layer that takes the saves now. `handles` names each laid document for the island's readers.
 */
export function standLayersOf(laid: LaidComposition, handles: Map<string, DocHandle<LarDoc>>) {
  return async (arrived: readonly RecipeReadyBinding[], over?: WikiRecipe): Promise<void> => {
    const { composite, tempStore } = laid;
    for (const bound of arrived) if ("handle" in bound && !composite.hasBag(bound.slot)) handles.set(bound.slot, bound.handle);
    for (const store of await laid.stand(arrived, over)) (store as LarTiddlerStore & { markSyncComplete?: () => void }).markSyncComplete?.();
    for (const [title, text] of Object.entries(layerPointersOf(laid.recipe.wikiSlug, laid))) {
      if ((tiddlerText(await tempStore?.get(title) ?? null) ?? "") !== text) await tempStore?.put({ tiddler: { title, text } }, { kind: "canon-hydrate", receipt: "layers-stand" });
    }
    await readLostWords(laid);
  };
}

/** TiddlyWiki's own word for who writes here, holding the worn face's key: the core stamps each author and names each draft from it
 *  (lar:///ha.ka.ba/memory/rulings/zookos-triangle-wherever-tw5-wants-a-username). It rests in memory alone. */
export const USER_NAME = "$:/status/UserName";

/** Each composition whose shore reads drafts: its engine, and the layers it asked. */
const askedLayers = new WeakMap<LaidComposition, { readonly tw5: TW5Engine; readonly asked: WeakSet<LarTiddlerStore> }>();

/**
 * A WIKI THAT OPENS ASKS EACH LAYER IT WRITES WHAT ITS HISTORY LOST (`AutomergeDocStore.surfaceLost`), on every vessel alike and whether or
 * not a folder mirrors the layer. Each answer lands beside its page, and the layer remembers the ones a hand closed; a layer that joins later
 * gets asked as it joins. A wiki that writes no layer asks nothing. THE ASK WAITS FOR A PLACE TO LAND THE ANSWER (`saveLayerNamed`): each
 * layer gets asked once an opening, so an answer with no layer to land in would leave its words unheard until the next.
 */
async function readLostWords(laid: LaidComposition): Promise<void> {
  const { composite, recipe } = laid, reads = askedLayers.get(laid);
  if (!reads || composite.defaultWritableBagId() === null) return;
  await saveLayerNamed({ composite, recipe, tw5: reads.tw5 });
  const { asked } = reads;
  for (const bagId of composite.layerIds) {
    const store = composite.writableStoreForBag(bagId) as (LarTiddlerStore & { surfaceLost?: () => void }) | null;
    if (!store?.surfaceLost || asked.has(store)) continue;
    asked.add(store);
    try { store.surfaceLost(); } catch (error) { console.warn(`[island-recipe] ${bagId} answered nothing of what its history lost: ${error instanceof Error ? error.message : String(error)}`); }
  }
}

/**
 * Mount the shore on a booted engine over a laid composition: the adaptor registers and stands one entry per synced title, each
 * seed title's naming its bag (`standFromSeed`, then `start`: TW5's `Syncer.readTiddlerInfo`), the slot pointers seed, the records that wait for boot land through the
 * shore's queue, and the seed checkpoint arms. `seed`, where the engine booted over wave zero, carries what the boot store
 * took; the changes the composition told during the boot (`IslandSeed.release`) land afresh.
 */
export function mountIslandShore(tw5: TW5Engine, laid: LaidComposition, seed: Pick<IslandSeed, "release" | "titles" | "stands" | "waves" | "layerHeads" | "held"> & { readonly warded?: boolean }): {
  adaptor: IslandAdaptor;
  stores: Array<{ slot: SlotUri; store: LarTiddlerStore }>;
} {
  const { composite, recipe, tempStore } = laid;
  const stores = [...laid.stores];
  const slug = recipe.wikiSlug;
  // The titles TW5's own startup pass already ran over the preloads: these never run again.
  const STARTUP_ACTIONS = "[all[shadows+tiddlers]tag[$:/tags/StartupAction]!has[draft.of]]";
  const ranAtBoot = new Set<string>(tw5.$tw.wiki.filterTiddlers(STARTUP_ACTIONS));

  const adaptor = new IslandAdaptor(tw5, composite, recipe.wikiSlug, laid.hearth);
  adaptor.installLandingQueue();
  // The books stand before the shore hears anything: a change heard after this lands over the entries, never under them. The seed
  // names its titles' bags; `start` stands every other synced title the boot pass left as landed with no bag, so a boot write
  // to a title no layer holds reads as foam when TW5 tells it, and no hold waits on any checkpoint.
  adaptor.standFromSeed(seed);
  adaptor.start();
  // THE BOOT'S GAP closes here: the seed stops hearing as the shore starts, and hands back what the composition told meanwhile.
  const gap = seed.release();

  // Per-wiki cascade reference — the default `lar:///ha.ka.ba/lararium/config/bag-paths`
  // reads this value via `{lar:///ha.ka.ba/lararium/config/current-wiki-bag}` to
  // resolve `lar:` writes to the wiki's live WRITE LAYER: the per-wiki working slot
  // (`wikis/{slug}/working`, the saved live layer projecting to disk wikis/{slug}); its
  // bags/{slug} canon rides below, published only by a residency MOVE
  // (wiki-layer-ontology#shore-law). A recipe without a working binding has no default
  // writable and seeds an empty write-layer pointer; the daemon attach mounts the slot.
  // Volatile (lives in the per-wiki temp), shadows no writable fallback. The bag-paths cascade reads
  // these to route by prefix to the wiki's OWN per-wiki live layers — the address tells
  // the truth (no global slot names).
  //
  // Pointer and boot-wave seeds share the shore queue. A `then{pointer}` rule dereferences against `$tw.wiki`, and the
  // temp store emits each put when it lands — to every registered projection. The adaptor carries the
  // pointers into the wiki ahead of the seed checkpoint;
  // an empty write-layer pointer makes unrouted saves raise the alert-rail refusal.
  if (tempStore) {
    const configSeed: Record<string, string> = {
      ...layerPointersOf(slug, laid),
      "lar:///ha.ka.ba/lararium/config/current-wiki-temp":     wikiSlotUri(slug, "temp"),
      "lar:///ha.ka.ba/lararium/config/current-wiki-personal": wikiSlotUri(slug, "personal"),
      ...(laid.faceKey ? { [USER_NAME]: laid.faceKey } : {}),
    };
    for (const [title, text] of Object.entries(configSeed)) {
      void tempStore.put({ tiddler: { title, text } }, { kind: "canon-hydrate", receipt: "recipe-boot" });
    }
  }

  // NO LAYER REPLAYS AT MOUNT. MemeProvider's subscribe-then-replay pattern (meme-provider.ts) taught a projection a document's
  // existing state by one replay envelope per record, then `markSyncComplete`: a projection hears only changes. Before wave zero
  // the wiki booted empty, and that replay WAS its load. Wave zero made the load a TW5 preload, and the replay stayed only to fill
  // the shore's books by re-landing every title TW5 already held, painting the seed back over the boot pass's writes on the way.
  // The seed read now stands those books (`standFromSeed`), so each store only flushes its debounces and announces its sync. A
  // layer added after mount (recipe-watch, the face canon after ea) lands its visible delta through the composite
  // (`CompositeStore.addLayer`): only the titles whose topmost record it moves reach the wiki.
  for (const { store } of stores) (store as LarTiddlerStore & { markSyncComplete?: () => void }).markSyncComplete?.();

  // THE RECORDS THAT WAIT FOR BOOT land as waves: boot-set ground the boot store never took, and THE BOOT'S GAP, every change the
  // composition told while the engine booted over wave zero (a record that left every layer leaves the wiki; one that arrived
  // lands).
  const landWaves = (waves: readonly LarTiddlerChange[]): void => { for (const change of waves) adaptor.onUriChanged(change); };
  landWaves([...seed.waves, ...gap]);
  const standing = Promise.resolve();

  // STARTUP ACTIONS RUN, as TiddlyWiki runs them. TW5's own startup pass ran `$:/tags/StartupAction` over the preloads at boot; a
  // startup record that reached the wiki after boot (landed by the seed's waves, or a floor plugin's shadow laid after boot) runs
  // here once the seed stands, the way it would have run had it stood in the boot store. On the herm, the one warded wiki, a
  // StartupAction the ward held back (`IslandSeed.held`) stands as data and never runs: only a promoted digest the boot set carries runs.
  //
  // A LOAD MOVES NOTHING (lar:///ha.ka.ba/lares/api/pono/nalu, wave zero): TiddlyWiki booted holding the seed, and no `change` tells
  // it. Every observer reads what stands at its own start; the modules that owe work to a standing record read it by a direct call
  // once every startup module stands (`standing-readers.ts`).
  const checkpoint = standing.then(() => adaptor.armSeedCheckpoint()).then(() => {
    const tw = tw5.$tw as unknown as { wiki: { filterTiddlers(f: string): string[]; getTiddlerText(t: string): string | undefined }; rootWidget: { invokeActionString(actions: string, triggeringWidget: unknown, event: unknown, variables: Record<string, string>): void } };
    for (const title of tw.wiki.filterTiddlers(STARTUP_ACTIONS)) {
      if (ranAtBoot.has(title) || seed.held.has(title)) continue;
      tw.rootWidget.invokeActionString(tw.wiki.getTiddlerText(title) ?? "", tw.rootWidget, undefined, {});
    }
    askedLayers.set(laid, { tw5, asked: new WeakSet() });
    return readLostWords(laid);
  });
  seedCheckpoints.set(tw5, checkpoint);
  seatShore(tw5, adaptor);

  // A LAYER THAT JOINS AFTER BOOT RUNS ITS CODE AS IT JOINS (`runJoinedCode`): a join's code records, once the shore lands them
  // past the seed checkpoint, define and run through TW5's own late road. The herm (`seed.warded`) runs none: its code waits on
  // a hand's promotion and boots in the promoted set.
  if (seed.warded !== true) {
    const joined = new Set<string>();
    let owed = false;
    composite.subscribe((change) => {
      if (!change.joined || !change.record || !bootDefinesCode(change.record)) return;
      joined.add(change.title);
      if (owed) return;
      owed = true;
      void checkpoint.then(() => adaptor.landingIdle()).then(() => {
        owed = false;
        const titles = [...joined];
        joined.clear();
        runJoinedCode(tw5.$tw as unknown as JoinedCodeTw, titles);
      }).catch((error: unknown) => console.warn(`[joined-code] ${slug}: ${error instanceof Error ? error.message : String(error)}`));
    });
  }

  return { adaptor, stores };
}

/**
 * THE HYDRATION CHECKPOINT. Resolves once the seed wave the shore armed stands in the wiki —
 * the corpus and the slot pointers both. The kernel awaits it between the recipe and `behavior.onEa`, so
 * behavior arms over a wiki the seed reached and its first write finds every slot named. It orders the kernel alone: the
 * shore takes hands from its start. An engine no recipe was
 * built over holds no checkpoint, and asking for one refuses by name: a seed nobody queued must never
 * read as a seed that landed. `breathe` hears each slice the shore's queue lands while the seed drains: the kernel hands
 * its progress tick, so the vessel's watchdog (which bounds the mount on PROGRESS) reads a long drain as moving and still
 * reads a drain that lands nothing as stalled.
 */
export function seedDrained(tw5: TW5Engine, breathe?: () => void): Promise<void> {
  const checkpoint = seedCheckpoints.get(tw5);
  if (!checkpoint) throw new Error("island-recipe: no seed checkpoint stands for this engine — lay, seed, boot and mount before awaiting `seedDrained`");
  if (!breathe) return checkpoint;
  // THE DRAIN BREATHES AS IT WORKS: each slice the shore lands tells `breathe` until the checkpoint settles either way.
  const stop = adaptors.get(tw5)?.onSliceLanded(() => breathe()) ?? (() => {});
  return checkpoint.finally(stop);
}

const seedCheckpoints = new WeakMap<TW5Engine, Promise<void>>();
/** The shore each engine's recipe mounted, so a behavior the island composes reads what the shore landed. */
const adaptors = new WeakMap<TW5Engine, IslandAdaptor>();

/** Seat a shore over its engine: the doors that tag a write's face and act, stamp receipts, or seat custody reach it here. */
export function seatShore(tw5: TW5Engine, adaptor: IslandAdaptor): void {
  adaptors.set(tw5, adaptor);
}

/**
 * True where the engine's shore has landed, in the wiki, every change of `bag`'s document up to the heads
 * `named`. An engine whose recipe mounted no shore answers false.
 */
export function wikiLandedCovers(tw5: TW5Engine, bag: string, named: readonly string[]): boolean {
  return adaptors.get(tw5)?.landedCovers(bag, named) ?? false;
}

/** The heads of `bag`'s document the engine's shore has landed in the wiki, or null where a wave stays owed or no shore stands. */
export function wikiLandedHeads(tw5: TW5Engine, bag: string): readonly string[] | null {
  return adaptors.get(tw5)?.landedHeadsOf(bag) ?? null;
}

/** Each request's fence over an engine: it hears a title right before that request's hand moves it, and a throw leaves the wiki as it stood. */
const fences = new WeakMap<object, Map<string, (title: string) => void>>();

/** Stand a fence before every hand one request lands in this engine (`wikiWearsNext`, the last step before each). Answers the leave. */
export function wikiFencesRequest(tw5: object, requestId: string, fence: (title: string) => void): () => void {
  const held = fences.get(tw5) ?? new Map<string, (title: string) => void>();
  fences.set(tw5, held.set(requestId, fence));
  return () => { held.delete(requestId); };
}

/**
 * Name the face the next hand of `title` wears on the shore mounted over this engine (`IslandAdaptor.wearNext`): a tool
 * door that lands a record through `wiki.addTiddler` calls this first, so the record lands under the face's actor. An
 * engine whose recipe mounted no shore takes nothing.
 */
export function wikiWearsNext(tw5: object, title: string, face: string | null | undefined, act?: string): void {
  if (act !== undefined) fences.get(tw5)?.get(act.slice(act.lastIndexOf("#") + 1))?.(title);
  adaptors.get(tw5 as TW5Engine)?.wearNext(title, face, act);
}

/**
 * One act over several titles of one layer enters the wiki and lands as one change (`IslandAdaptor.landWhole`). An engine whose recipe
 * mounted no shore takes the act in its own memory alone.
 */
export async function wikiLandsWhole(tw5: object, act: WholeAct): Promise<void> {
  act.fence?.look();
  const shore = adaptors.get(tw5 as TW5Engine);
  if (shore) return shore.landWhole(act);
  enterWhole(tw5 as TW5Engine, act);
  act.fence?.took([...act.puts.map((put) => put["title"]!), ...act.leaves]);
}

/** True where a shore stands over this engine: what enters its wiki reaches a layer. */
export function wikiHasShore(tw5: object): boolean {
  return adaptors.has(tw5 as TW5Engine);
}

/** True where a hand of `title` still waits on its save in the shore over this engine (`IslandAdaptor.unsentHand`). */
export function wikiHoldsHand(tw5: object, title: string): boolean {
  return adaptors.get(tw5 as TW5Engine)?.unsentHand(title) ?? false;
}

/** Let the waiting hands of `titles` leave through the shore over this engine (`IslandAdaptor.handsLeave`). */
export function wikiHandsLeave(tw5: object, titles: readonly string[]): Promise<void> {
  return adaptors.get(tw5 as TW5Engine)?.handsLeave(titles) ?? Promise.resolve();
}

/** Resolves once the shore over this engine has landed, in the wiki, every store change it heard (`IslandAdaptor.landingIdle`). */
export function wikiLandsWaves(tw5: object): Promise<void> {
  return adaptors.get(tw5 as TW5Engine)?.landingIdle() ?? Promise.resolve();
}

/**
 * Name the heads the next hand of `title` builds on, on the shore mounted over this engine (`IslandAdaptor.landAt`): a door that lands a
 * write a caller read at older heads calls this before its `addTiddler` or `deleteTiddler`, so the store takes the write at those heads
 * and merges it beside whatever landed since.
 */
export function wikiLandsAt(tw5: object, title: string, bag: string, heads: readonly string[]): void {
  adaptors.get(tw5 as TW5Engine)?.landAt(title, bag, heads);
}

/**
 * An act asks the shore over this engine for the receipts its writes leave (`IslandAdaptor.collectReceipts`), for its own answer;
 * `done()` drains the owed writes and answers them. An engine whose recipe mounted no shore answers none.
 */
export function wikiCollectReceipts(tw5: object, act: string): { done(): Promise<ShoreReceipt[]> } {
  return adaptors.get(tw5 as TW5Engine)?.collectReceipts(act) ?? { done: async () => [] };
}

/**
 * A put asks the shore over this engine whether its titles rest on disk (`IslandAdaptor.titlesRested`): the answer comes once
 * each title's drain settles on a durable receipt, or names why not. An engine whose recipe mounted no shore holds the record
 * in its own memory alone, and answers so.
 */
export function wikiTitlesRested(tw5: object, titles: readonly string[]): Promise<TitlesRested> {
  return adaptors.get(tw5 as TW5Engine)?.titlesRested(titles) ?? Promise.resolve({ rested: false, code: "unrouted", why: "no shore stands over this engine: the record stands in engine memory alone" });
}

/** A vessel that mounts a disk projector seats its file reader here, so a put's rest names the file it left (or the reason none stands). */
export function wikiSeatsFileReader(tw5: object, read: FileReader | null): void {
  adaptors.get(tw5 as TW5Engine)?.seatFileReader(read);
}

/** True where an act asked this engine's shore for its receipts: a door computes a receipt's digests only then. */
export function wikiCollectsAct(tw5: object, act: string): boolean {
  return adaptors.get(tw5 as TW5Engine)?.collects(act) ?? false;
}

/** A write an act moved past the shore (a bag's own store, a layer's one change) joins that act's receipts, where it asked. */
export function wikiStampsReceipt(tw5: object, receipt: Parameters<IslandAdaptor["stampDoorWrite"]>[0]): void {
  adaptors.get(tw5 as TW5Engine)?.stampDoorWrite(receipt);
}

/** Name the face the engine wears: each receipt with no door-named face names it. */
export function wikiWearsFace(tw5: object, face: string | null): void {
  const adaptor = adaptors.get(tw5 as TW5Engine);
  if (adaptor) adaptor.wornFace = face;
}

/** Seat the face-against-face custody at this engine's shore (null takes it down): a write into another face's layer rides as a votum. */
export function bindShoreCustody(tw5: object, custody: ShoreCustody | null): void {
  const adaptor = adaptors.get(tw5 as TW5Engine);
  if (adaptor) adaptor.caps = { ...adaptor.caps, custody };
}

/** Ask the shore mounted over this engine to take an inbound act boundary. */
export function wikiHandBoundary(tw5: TW5Engine): void {
  void adaptors.get(tw5)?.boundary().catch(() => {});
}

/**
 * The boundary an act closes on: the hands it made land with it. The act's owner applies it to the wiki after the cap
 * that called this returns (the turn the signal rides), and the wiki raises its change on the next tick; the bridge marks
 * each hand inside that dispatch. So this waits out the turn, then the wiki's dispatch, then takes the boundary.
 */
export function wikiHandBoundaryAfterAct(tw5: TW5Engine): void {
  const adaptor = adaptors.get(tw5);
  if (!adaptor) return;
  queueMicrotask(() => {
    void adaptor.awaitWikiDispatch().then(() => adaptor.boundary()).catch(() => {});
  });
}

