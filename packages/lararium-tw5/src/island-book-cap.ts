/**
 * island-book-cap — THE ISLAND BOOK'S DERIVED LABELS AND ITS RING, laid in every wiki beside the triad grant
 * (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/island.book.wires-what-stands).
 *
 * Apart from `triad-grant-cap.ts`, which kilo's VM module reads for its seats and so stays a leaf: this cap reads the recipe planes
 * through the catalog accessor, which no VM module may bundle.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/triad-grant-cap
 */
import type { IslandCap } from "./island-caps.js";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { recipeRecordStands, type RecipePlane } from "@lararium/mesh/recipe-planes";
import { ownEntry, plainRecordOrNull } from "@lararium/mesh/stored-value";
import { ISLAND_LABELS_FILTER, derivedIslandLabels, islandRingRecord } from "@lararium/mesh/spirit-summons";
import type { IslandGroup } from "@lararium/mesh/island";
import { makeCatalogAccessor } from "./catalog-accessor.js";
/**
 * THE BOOK'S DERIVED LABELS AND ITS RING (lar:///ha.ka.ba/lares/api/pono/papalohe#/delivery): each island derives, from the recipe
 * planes it already reads (the floor's and the catalog's, `recipeUri(<plane>, <slug>)`), one label record per wiki slug no standing
 * label claims (`derivedIslandLabels`: `worn/<slug>`), and, where the worn face's PersonaGroup reads verified through its KEL (the
 * group the vessel's identity ring holds, `kahuaFace`), the ring record (`ISLAND_RING_TITLE`). It lays both into TiddlyWiki's
 * shadow layer as one volatile plugin (`ISLAND_BOOK_PLUGIN`): the wiki VM's book and a Node seat's book through the door read the
 * same records, no store holds them, and a record a hand authors under the same title overrides its shadow. A moved recipe plane or
 * a moved face lays the book again.
 */
export const ISLAND_BOOK_PLUGIN = "$:/temp/lares/island-book";

/** The wiki slugs one recipe plane's document stands a recipe for. */
export function recipeSlugsOf(tiddlers: Readonly<Record<string, unknown>> | undefined, plane: RecipePlane): string[] {
  const prefix = recipeUri(plane, "");
  const out: string[] = [];
  for (const title of Object.keys(tiddlers ?? {})) {
    if (!title.startsWith(prefix)) continue;
    const slug = title.slice(prefix.length);
    if (slug === "" || slug.includes("/")) continue;
    if (recipeRecordStands(plainRecordOrNull(ownEntry(tiddlers as never, title)))) out.push(slug);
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

/** The records one laying lays: a label per slug no standing label claims, and the ring record where a group stands. */
export function islandBookShadows(wiki: BookWiki, slugs: Iterable<string>, group: IslandGroup | null): Record<string, string>[] {
  const ours = (title: string): boolean => wiki.getShadowSource?.(title) === ISLAND_BOOK_PLUGIN && wiki.tiddlerExists?.(title) !== true;
  const standing = wiki.filterTiddlers(ISLAND_LABELS_FILTER).filter((t) => !ours(t)).map((t) => wiki.getTiddler(t)?.fields ?? { title: t });
  return [...derivedIslandLabels(slugs, standing), ...(group ? [islandRingRecord(group)] : [])];
}

/** Lay the island book's derived labels and ring into this island; withdraw them at teardown. */
export function hasIslandBook(): IslandCap {
  return {
    name: "island-book",
    async onEa(ctx) {
      const engine = ctx.tw5 as unknown as { ready?: boolean; $tw?: { wiki?: BookWiki }; setShadowTiddlers?: (plugin: string, records: ReadonlyArray<Record<string, string>>) => void };
      if (!engine?.ready || typeof engine.setShadowTiddlers !== "function" || !engine.$tw?.wiki) return;
      const wiki = engine.$tw.wiki;
      const catalog = ctx.catalogUrl ? makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl) : null;
      const floor = ctx.floorUrl ? makeCatalogAccessor(ctx.repo, ctx.floorUrl) : null;
      const catHandle = catalog ? await catalog.handle().catch(() => null) : null;
      const sysHandle = floor ? await floor.handle().catch(() => null) : null;
      let laid = "";
      const lay = (): void => {
        const slugs = [
          ...recipeSlugsOf(sysHandle?.doc()?.tiddlers as Record<string, unknown> | undefined, "floor"),
          ...recipeSlugsOf(catHandle?.doc()?.tiddlers as Record<string, unknown> | undefined, "catalog"),
        ];
        const face = ctx.kahuaFace?.() ?? null;
        const group: IslandGroup | null = face && /^[0-9A-Za-z][0-9A-Za-z_-]{0,127}$/.test(face.group) ? { kind: "persona-group", id: face.group } : null;
        const records = islandBookShadows(wiki, slugs, group);
        const said = JSON.stringify(records);
        if (said === laid) return;
        laid = said;
        engine.setShadowTiddlers!(ISLAND_BOOK_PLUGIN, records);
      };
      lay();
      const onChange = (): void => lay();
      catHandle?.on("change", onChange);
      sysHandle?.on("change", onChange);
      const offFace = ctx.kahuaFaceWatch?.(onChange) ?? (() => {});
      return () => {
        catHandle?.off("change", onChange);
        sysHandle?.off("change", onChange);
        offFace();
        if (laid !== "") engine.setShadowTiddlers!(ISLAND_BOOK_PLUGIN, []);
      };
    },
  };
}
