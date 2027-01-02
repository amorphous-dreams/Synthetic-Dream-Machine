/**
 * reached-wikis — WHAT ONE ASK REACHES (lar:///ha.ka.ba/memory/forge/design/one-ask-visits-every-wiki): every wiki the lit faces reach,
 * in every realm, once each, with the standing road that opens it.
 *
 * A wiki's seat answers who may speak for it: the faces whose own hive a realm's key Document seats in its working layer. A wiki no
 * working layer binds yet reads through the worn face's recipe alone. Each lit face's daemon wiki stands under that face's own realm.
 * A lit sibling's own catalog stays shut here (its sealed half opens on the visit), so a sibling's wikis list off the vessel's working
 * layer ledger, which binds every slug a face of this vessel ever stood.
 */
import { effectiveRecipeOf, makeCatalogAccessor, RECIPE_PLANES, recipeSlugsOf, type ReachedWiki, type WikiDirectory } from "@lararium/tw5";
import { calledOf } from "@lararium/mesh/handed-wiki";
import type { RealmWord } from "@lararium/mesh/island";
import { spokenName } from "@lararium/mesh/names-at-the-shore";
import { isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { ownEntry, plainRecord, storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { sharedWikiSlugs } from "@lararium/mesh/wiki-stores";
import type { BindingContext, FaceBindings } from "./face-bindings.js";
import { sharedLayers } from "./layer-standing.js";
import { mintedWiki } from "./share-apply.js";
import type { AddressFoldContext } from "@lararium/mesh/address-fold";
import { DAEMON_WIKI_SLUG, isPlaceWiki } from "@lararium/mesh/wiki-recipe";

/** A face by its ordinal; null where this vessel wears none. */
type Face = number | null;

export interface ReachedWikisPorts<E> {
  /** The face whose session placed the call. */
  readonly caller: Face;
  /** The worn face, whose recipes this island reads. */
  readonly worn: Face;
  /** Every other face standing lit beside the worn one. */
  readonly siblings: readonly number[];
  /** The house's pet names as the caller sees them; a face no label names answers to `h<N>`. */
  readonly names: AddressFoldContext;
  /** Each wiki the worn face's recipe planes stand, with its record's fields. */
  readonly recipes: () => Promise<ReadonlyMap<string, Readonly<Record<string, unknown>>>>;
  /** The record a lit face's own catalog keeps for a wiki, for its card alone: it opens nothing, since a seat decides who reads. */
  readonly recordOf?: (face: Face, slug: string) => Readonly<Record<string, unknown>> | undefined;
  /** Each wiki the lit faces' catalogs name, by its id. */
  readonly bound: () => Promise<readonly string[]>;
  /** Whether a face's own hive holds a seat in a bound wiki. */
  readonly seated: (face: Face, slug: string) => Promise<boolean>;
  /** The realm that holds a wiki, where the house labels one. */
  readonly realmOf: (slug: string) => string | null;
  /** The words the house's realm labels say, so a realm's blank slot, its id and its earlier names read as the address fold reads them. */
  readonly realms?: readonly RealmWord[];
  /** The word a person reads for a wiki's id: its maker's own, or the name published to its readers. Absent, the id. */
  readonly wordOf?: (id: string) => string;
  /** The address the caller speaks for one of its own wikis, by the slug it runs under. */
  readonly spell?: (slug: string) => string | null;
  /** The standing road into a face's wiki; `slug` null names its daemon wiki. */
  readonly open: (face: Face, slug: string | null, visited: string | undefined) => Promise<E | null>;
  readonly stands: (face: Face) => boolean;
}

const WORD = /^[a-z][a-z0-9-]*$/;

/** Take the census: the wikis in reach, the faces that stand locked, and each wiki whose seats could not be read. */
export async function reachedWikis<E>(ports: ReachedWikisPorts<E>): Promise<WikiDirectory<E>> {
  const { caller, worn } = ports;
  const others = [...new Set<Face>([worn, ...ports.siblings])].filter((face) => face !== null && face !== caller);
  const labels = new Map<Face, string>(Object.entries(ports.names.visits?.lit ?? {}).map(([name, face]) => [face, name]));
  const own = Object.keys(ports.names.faces ?? {})[0];
  if (own !== undefined) labels.set(caller, own);
  // An unlabelled asker's own wiki reads `lar:///`, since no realm word folds back to it.
  const named = own !== undefined && WORD.test(own);
  const nameOf = (face: Face): string => { const said = labels.get(face); return said !== undefined && WORD.test(said) ? said : face === null ? "unworn" : `h${face}`; };
  const faceOf = new Map<string, Face>([caller, ...others].map((face) => [nameOf(face), face]));

  const wordOf = ports.wordOf ?? ((id: string) => id);
  const opener = (id: string | null) => (name: string): Promise<E | null> => {
    const face = faceOf.get(name) ?? null;
    return ports.open(face, id === null ? null : id, face === caller ? undefined : name);
  };
  const wikis: ReachedWiki<E>[] = [caller, ...others].map((face) => ({
    realm: nameOf(face), slug: DAEMON_WIKI_SLUG, place: face === caller && !named ? "lar:///" : `${nameOf(face)}:lar:///`, faces: [nameOf(face)], open: opener(null),
  }));

  const recipes = new Map([...await ports.recipes()].map(([slug, fields]) => [slug, fields] as const));
  const bound = new Set(await ports.bound());
  const unread: { wiki: string; reason: string }[] = [];
  for (const slug of [...new Set([...recipes.keys(), ...bound])].sort()) {
    if (slug === DAEMON_WIKI_SLUG) continue;
    // A wiki the place holds stands once, shared with every face, so whoever asks reads it as their own.
    const seated: Face[] = isPlaceWiki(slug) ? [caller] : [];
    if (seated.length === 0 && bound.has(slug)) {
      for (const face of [caller, ...others]) {
        try { if (await ports.seated(face, slug)) seated.push(face); }
        catch (fault) { unread.push({ wiki: `lar://${wordOf(slug)}/`, reason: `no read of the seat of ${nameOf(face)} landed: ${fault instanceof Error ? fault.message : String(fault)}` }); }
      }
    }
    // A wiki the house's own floor names, which no face made, opens to whoever asks as their own.
    if (seated.length === 0 && recipes.has(slug)) seated.push(worn ?? caller);
    if (seated.length === 0) continue;
    const faces = seated.map(nameOf), recipe = recipes.get(slug) ?? ports.recordOf?.(seated[0]!, slug), word = wordOf(slug), runs = slug;
    wikis.push({
      realm: ports.realmOf(slug) ?? word, slug: word, faces, open: opener(slug), ...(runs === word ? {} : { runs }),
      place: seated[0] === caller ? ports.spell?.(runs) ?? `lar://${word}/` : `${faces[0]}:lar://${runs}/`,
      ...(recipe !== undefined ? { recipe } : {}),
    });
  }
  const visits = { self: caller, dark: ports.names.visits?.dark ?? [], lit: Object.fromEntries(others.flatMap((face) => (face === null ? [] : [[nameOf(face), face]]))), ...(ports.names.visits?.whoOf ? { whoOf: ports.names.visits.whoOf } : {}) };
  return {
    wikis, unread, locked: visits.dark,
    asker: nameOf(caller),
    reach: { faces: named ? { [own]: "default" } : {}, visits, ...(ports.realms ? { realms: ports.realms } : {}) },
    stands: (name) => ports.stands(faceOf.get(name) ?? null),
  };
}

/** The wikis a face made, off its own catalog: the word its maker keeps for each, and the id everyone holds it by. */
function madeWikis({ catalog, words }: { readonly catalog: LarDoc; readonly words?: ReadonlyMap<string, string> }): readonly { readonly slug: string; readonly space: string }[] {
  return recipeSlugsOf(catalog.tiddlers, "catalog")
    .filter((slug) => mintedWiki(catalog, slug) && !isHouseCanonBag(bagUri(slug)) && !isPlaceWiki(slug)).map((space) => ({ slug: words?.get(space) ?? space, space }));
}

/**
 * WHO MADE EACH WIKI, off the lit faces' own catalogs, by the pet names this vessel holds for them: a browser and a house on disk read it
 * alike, and no folder has a say. A face with no pet name here, or one whose catalog opens on no read, names nobody.
 */
export async function makersOf(ctx: BindingContext, bindings: Pick<FaceBindings, "wikisOfFace">, faces: Iterable<number>, petNameOf: (face: number) => string | null): Promise<readonly RealmWord[]> {
  const out: RealmWord[] = [];
  for (const face of new Set(faces)) {
    const owner = petNameOf(face), held = owner === null ? null : await bindings.wikisOfFace(ctx, face).catch(() => null);
    if (owner !== null && held !== null) for (const made of madeWikis(held)) out.push({ owner: spokenName(owner), ...made, maker: true });
  }
  return out;
}

/** What a census reads of the house it stands in. */
export interface CensusPorts {
  readonly ctx: BindingContext;
  readonly bindings: Pick<FaceBindings, "catalogOfFace" | "litFaceOf" | "wikisOfFace" | "doorOf">;
  readonly worn: Face;
  readonly siblings: readonly number[];
  readonly realms: readonly RealmWord[];
}

/** The wikis and the seats a census counts, read off the lit faces' own catalogs and hives, with no engine. */
export async function censusOf({ ctx, bindings: { catalogOfFace, litFaceOf, wikisOfFace, doorOf }, worn, siblings, realms }: CensusPorts): Promise<Pick<ReachedWikisPorts<never>, "recipes" | "recordOf" | "bound" | "wordOf" | "seated" | "realmOf" | "realms">> {
  // EACH LIT FACE'S OWN CATALOG says which wikis it minted and which another face shared with it; its own hive says which shares open.
  const catalogs = new Map<number, LarDoc | null>();
  for (const face of [...(worn === null ? [] : [worn]), ...siblings]) catalogs.set(face, (await catalogOfFace(ctx, litFaceOf(ctx, face)).catch(() => null))?.doc() ?? null);
  const shelves = new Map<number, NonNullable<Awaited<ReturnType<typeof wikisOfFace>>>>();
  for (const face of catalogs.keys()) { const held = await wikisOfFace(ctx, face).catch(() => null); if (held) shelves.set(face, held); }
  const handedAll = new Map([...shelves.values()].flatMap((shelf) => shelf.handed.map((one) => [one.slug, one] as const)));
  const madeWords = new Map([...shelves.values()].flatMap((shelf) => madeWikis(shelf).map(({ slug, space }) => [space, slug] as const)));
  const wordOf = (id: string): string => { const one = handedAll.get(id); return madeWords.get(id) ?? (one === undefined ? id : calledOf(one)); };
  return {
    realms,
    recipes: async () => {
      const planes = { catalog: ctx.catalogUrl ? makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl) : null, floor: ctx.floorUrl ? makeCatalogAccessor(ctx.repo, ctx.floorUrl) : null };
      const slugs = new Set<string>();
      for (const plane of RECIPE_PLANES) for (const slug of recipeSlugsOf((await planes[plane]?.handle().catch(() => null))?.doc()?.tiddlers, plane)) slugs.add(slug);
      const out = new Map<string, Readonly<Record<string, unknown>>>();
      for (const slug of slugs) { const recipe = await effectiveRecipeOf(slug, planes); if (recipe !== null) out.set(slug, recipe.record.tiddler); }
      return out;
    },
    recordOf: (face, slug) => {
      const held = face === null ? undefined : ownEntry(catalogs.get(face)?.tiddlers, recipeUri("catalog", slug)) as StoredLarRecord | undefined;
      return held === undefined || storedDeleted(held) ? undefined : plainRecord(held).tiddler;
    },
    bound: async () => [...new Set([...catalogs.values()].flatMap((catalog) => [...sharedWikiSlugs(catalog), ...recipeSlugsOf(catalog?.tiddlers, "catalog")]))],
    wordOf,
    seated: async (face, slug) => {
      if (face === null || !catalogs.has(face)) return false;
      const catalog = catalogs.get(face);
      return mintedWiki(catalog, slug) || (await sharedLayers({ catalog, hive: () => doorOf(litFaceOf(ctx, face).key) }, slug)).length > 0;
    },
    realmOf: (id) => (realms.find((label) => label.maker !== true && (label.space ?? label.slug) === id) ?? realms.find((label) => label.space === id))?.owner ?? null,
  };
}
