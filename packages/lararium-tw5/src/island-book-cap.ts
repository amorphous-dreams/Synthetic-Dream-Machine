/**
 * island-book-cap — THE ISLAND BOOK'S DERIVED LABELS AND ITS RING, laid in every wiki beside the triad grant
 * (lar:///ha.ka.ba/lares/api/pono/lar-uri#/islands).
 *
 * Apart from `triad-grant-cap.ts`, which kilo's VM module reads for its seats and so stays a leaf: this cap reads the recipe planes
 * through the catalog accessor, which no VM module may bundle.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/triad-grant-cap
 */
import type { IslandCap } from "./island-caps.js";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { PLACE_WIKIS, recipeRecordStands, type RecipePlane } from "@lararium/mesh/recipe-planes";
import { ownEntry, plainRecordOrNull, type StoredTiddlers } from "@lararium/mesh/stored-value";
import { ISLAND_LABELS_FILTER, derivedIslandLabels, islandRingRecord } from "@lararium/mesh/spirit-summons";
import type { IslandGroup } from "@lararium/mesh/island";
import { handedWikisOf, type HandedWiki } from "@lararium/mesh/handed-wiki";
import { makeCatalogAccessor } from "./catalog-accessor.js";
import { CATALOG_SLUG } from "./catalog-wiki.js";
/**
 * THE BOOK'S DERIVED LABELS AND ITS RING (lar:///ha.ka.ba/lares/api/pono/papalohe#/delivery): each island derives, from the recipe
 * planes it already reads (the floor's and the catalog's, `recipeUri(<plane>, <slug>)`), one label record per wiki slug no standing
 * label claims (`derivedIslandLabels`: `worn/<slug>`), and, where the worn face's PersonaGroup reads verified through its KEL (the
 * group the vessel's identity ring holds, `wornFace`), the ring record (`ISLAND_RING_TITLE`). It lays both into TiddlyWiki's
 * shadow layer as one volatile plugin (`ISLAND_BOOK_PLUGIN`): the wiki VM's book and a Node seat's book through the door read the
 * same records, no store holds them, and a record a hand authors under the same title overrides its shadow. A moved recipe plane or
 * a moved face lays the book again.
 */
export const ISLAND_BOOK_PLUGIN = "$:/temp/lares/island-book";

/** The wiki slugs one recipe plane's document stands a recipe for; the floor's always hold the wikis the place holds (`PLACE_WIKIS`). */
export function recipeSlugsOf(tiddlers: Readonly<StoredTiddlers> | null | undefined, plane: RecipePlane): string[] {
  const prefix = recipeUri(plane, "");
  const out: string[] = plane === "floor" ? [...PLACE_WIKIS] : [];
  for (const title of Object.keys(tiddlers ?? {})) {
    if (!title.startsWith(prefix)) continue;
    const slug = title.slice(prefix.length);
    if (slug === "" || slug.includes("/") || out.includes(slug)) continue;
    if (recipeRecordStands(plainRecordOrNull(ownEntry(tiddlers, title)))) out.push(slug);
  }
  return out;
}

/** The wiki surface the book's laying reads: the labels standing, and which of them this cap laid. */
interface BookWiki {
  filterTiddlers(filter: string): string[];
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  getShadowSource?(title: string): string | null;
  tiddlerExists?(title: string): boolean;
}

/** The label records a hand or a canon laid, this cap's own left out. */
function standingLabels(wiki: BookWiki): Record<string, unknown>[] {
  const ours = (title: string): boolean => wiki.getShadowSource?.(title) === ISLAND_BOOK_PLUGIN && wiki.tiddlerExists?.(title) !== true;
  return wiki.filterTiddlers(ISLAND_LABELS_FILTER).filter((t) => !ours(t)).map((t) => wiki.getTiddler(t)?.fields ?? { title: t });
}

/** The wikis one face's catalog names: every slug, those another face handed over, and what that face's book calls its own (`wordsOfWikis`). */
export interface FaceWikis { readonly slugs: readonly string[]; readonly handed: readonly HandedWiki[]; readonly words?: ReadonlyMap<string, string> }

/**
 * THE LABEL RECORDS ONE ASKER'S BOOK READS. The records laid in this engine speak for the face it wears; a lit sibling that asks
 * brings its own catalog's wikis (`theirs`), since its `notes` and the worn face's name two wikis.
 * The place's own wikis stand in every house by code (`PLACE_WIKIS`), so each asker's book names them, whatever its catalog holds.
 */
export const bookRecordsFor = (wiki: BookWiki | undefined, theirs: FaceWikis | null): Record<string, unknown>[] => {
  if (typeof wiki?.filterTiddlers !== "function") return [];   // an engine still booting holds no label
  if (theirs === null) return wiki.filterTiddlers(ISLAND_LABELS_FILTER).map((t) => wiki.getTiddler(t)?.fields ?? {});
  const standing = standingLabels(wiki);
  return [...standing, ...derivedIslandLabels([...PLACE_WIKIS, ...theirs.slugs], standing, theirs.handed, null, theirs.words)];
};

/**
 * The records one laying lays: a label per slug no standing label claims, and the ring record where a group stands. In a wiki another
 * face handed over (`here`), the words read as its maker wrote them.
 */
export function islandBookShadows(wiki: BookWiki, slugs: Iterable<string>, group: IslandGroup | null, handed: readonly HandedWiki[] = [], here?: string, words?: ReadonlyMap<string, string>): Record<string, string>[] {
  return [...derivedIslandLabels(slugs, standingLabels(wiki), handed, handed.find((h) => h.slug === here)?.maker ?? null, words), ...(group ? [islandRingRecord(group)] : [])];
}

/** The wikis a vessel named to a standing engine, with the words its reader calls them, and the laying that hears them (`nameWikis`). */
const namedTo = new WeakMap<object, { wikis: FaceWikis; lay?: () => void }>();

/**
 * THE VESSEL NAMES A PAGE'S WIKIS: a page opens no catalog, so its book derives a label for each wiki the vessel's own push names
 * (`page-panels`, the switcher's list). Said before the book lays or after, the book reads the newest list.
 */
export function nameWikis(engine: object, wikis: FaceWikis): void {
  const held = namedTo.get(engine);
  if (held) { held.wikis = wikis; held.lay?.(); } else namedTo.set(engine, { wikis });
}

/** Lay the island book's derived labels and ring into this island; withdraw them at teardown. */
export function hasIslandBook(): IslandCap {
  return {
    name: "island-book",
    async onEa(ctx) {
      const engine = ctx.tw5 as unknown as { ready?: boolean; $tw?: { wiki?: BookWiki }; setShadowTiddlers?: (plugin: string, records: ReadonlyArray<Record<string, string>>) => void };
      if (!engine?.ready || typeof engine.setShadowTiddlers !== "function" || !engine.$tw?.wiki) return;
      const wiki = engine.$tw.wiki;
      const openCatalog = async () => (ctx.catalogUrl ? makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl).handle().catch(() => null) : null);
      const floor = ctx.floorUrl ? makeCatalogAccessor(ctx.repo, ctx.floorUrl) : null;
      let catHandle = await openCatalog();
      const sysHandle = floor ? await floor.handle().catch(() => null) : null;
      let laid = "";
      const named: { wikis: FaceWikis; lay?: () => void } = namedTo.get(engine) ?? { wikis: { slugs: [], handed: [] } };
      namedTo.set(engine, named);
      const lay = (): void => {
        const slugs = [
          ...(catHandle ? [CATALOG_SLUG] : []),
          ...recipeSlugsOf(sysHandle?.doc()?.tiddlers, "floor"),
          ...recipeSlugsOf(catHandle?.doc()?.tiddlers, "catalog"),
          ...named.wikis.slugs,
        ];
        const face = ctx.wornFace?.() ?? null;
        const group: IslandGroup | null = face && /^[0-9A-Za-z][0-9A-Za-z_-]{0,127}$/.test(face.group) ? { kind: "persona-group", id: face.group } : null;
        const records = islandBookShadows(wiki, new Set(slugs), group, [...handedWikisOf(catHandle?.doc()), ...named.wikis.handed], ctx.recipe?.wikiSlug, named.wikis.words);
        const said = JSON.stringify(records);
        if (said === laid) return;
        laid = said;
        engine.setShadowTiddlers!(ISLAND_BOOK_PLUGIN, records);
      };
      lay();
      named.lay = lay;
      const onChange = (): void => lay();
      catHandle?.on("change", onChange);
      sysHandle?.on("change", onChange);
      const offFace = ctx.wornFaceWatch?.(onChange) ?? (() => {});
      // A face's catalog that joins a standing island serves the book once it opens, so the book never stands empty between.
      const offCatalog = ctx.faceCatalogWatch?.(async () => {
        const joined = await openCatalog();
        if (!joined) return;
        catHandle?.off("change", onChange);
        catHandle = joined;
        catHandle.on("change", onChange);
        lay();
      }) ?? (() => {});
      return () => {
        catHandle?.off("change", onChange);
        sysHandle?.off("change", onChange);
        offFace();
        offCatalog();
        delete named.lay;
        if (laid !== "") engine.setShadowTiddlers!(ISLAND_BOOK_PLUGIN, []);
      };
    },
  };
}
