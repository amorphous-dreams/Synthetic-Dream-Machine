/**
 * reached-wikis — WHAT ONE ASK REACHES (lar:///ha.ka.ba/memory/forge/design/one-ask-visits-every-wiki): every wiki the lit faces reach,
 * in every realm, once each, with the standing road that opens it.
 *
 * A wiki's seat answers who may speak for it: the faces whose own hive a realm's key Document seats in its working layer. A wiki no
 * working layer binds yet reads through the worn face's recipe alone. Each lit face's daemon wiki stands under that face's own realm.
 * A lit sibling's own catalog stays shut here (its sealed half opens on the visit), so a sibling's wikis list off the vessel's working
 * layer ledger, which binds every slug a face of this vessel ever stood.
 */
import type { ReachedWiki, WikiDirectory } from "@lararium/tw5";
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
  /** Each slug the vessel's ledger binds to a working layer. */
  readonly bound: () => Promise<readonly string[]>;
  /** Whether a face's own hive holds a seat in a bound wiki. */
  readonly seated: (face: Face, slug: string) => Promise<boolean>;
  /** The realm that holds a wiki, where the house labels one. */
  readonly realmOf: (slug: string) => string | null;
  /** The standing road into a face's wiki; `slug` null names its daemon wiki. */
  readonly open: (face: Face, slug: string | null, visited: string | undefined) => Promise<E | null>;
  readonly stands: (face: Face) => boolean;
}

const WORD = /^[a-z][a-z0-9-]*$/;

/** Take the census: the wikis in reach, the faces that stand locked, and each wiki whose seats could not be read. */
export async function reachedWikis<E>(ports: ReachedWikisPorts<E>): Promise<WikiDirectory<E>> {
  const { caller, worn } = ports;
  const others = [...new Set<Face>([worn, ...ports.siblings])].filter((face) => face !== caller);
  const labels = new Map<Face, string>(Object.entries(ports.names.visits?.lit ?? {}).map(([name, face]) => [face, name]));
  const own = Object.keys(ports.names.faces ?? {})[0];
  if (own !== undefined) labels.set(caller, own);
  // An unlabelled asker's own wiki reads `lar:///`, since no realm word folds back to it.
  const named = own !== undefined && WORD.test(own);
  const nameOf = (face: Face): string => { const said = labels.get(face); return said !== undefined && WORD.test(said) ? said : face === null ? "unworn" : `h${face}`; };
  const faceOf = new Map<string, Face>([caller, ...others].map((face) => [nameOf(face), face]));

  const opener = (slug: string | null) => (name: string): Promise<E | null> => {
    const face = faceOf.get(name) ?? null;
    return ports.open(face, slug, face === caller ? undefined : name);
  };
  const wikis: ReachedWiki<E>[] = [caller, ...others].map((face) => ({
    realm: nameOf(face), slug: DAEMON_WIKI_SLUG, place: face === caller && !named ? "lar:///" : `${nameOf(face)}:lar:///`, faces: [nameOf(face)], open: opener(null),
  }));

  const recipes = await ports.recipes();
  const bound = new Set(await ports.bound());
  const unread: { wiki: string; reason: string }[] = [];
  for (const slug of [...new Set([...recipes.keys(), ...bound])].sort()) {
    if (slug === DAEMON_WIKI_SLUG) continue;
    // A wiki the place holds stands once, shared with every face, so whoever asks reads it as their own.
    const seated: Face[] = isPlaceWiki(slug) ? [caller] : [];
    if (seated.length === 0 && bound.has(slug)) {
      for (const face of [caller, ...others]) {
        try { if (await ports.seated(face, slug)) seated.push(face); }
        catch (fault) { unread.push({ wiki: `lar://${slug}/`, reason: `no read of the seat of ${nameOf(face)} landed: ${fault instanceof Error ? fault.message : String(fault)}` }); }
      }
    }
    if (seated.length === 0 && recipes.has(slug)) seated.push(worn);
    if (seated.length === 0) continue;
    const faces = seated.map(nameOf), recipe = recipes.get(slug);
    wikis.push({
      realm: ports.realmOf(slug) ?? slug, slug, faces, open: opener(slug),
      place: seated[0] === caller ? `lar://${slug}/` : `${faces[0]}:lar://${slug}/`,
      ...(recipe !== undefined ? { recipe } : {}),
    });
  }
  const visits = { self: caller, dark: ports.names.visits?.dark ?? [], lit: Object.fromEntries(others.flatMap((face) => (face === null ? [] : [[nameOf(face), face]]))) };
  return {
    wikis, unread, locked: visits.dark,
    asker: nameOf(caller),
    reach: { faces: named ? { [own]: "default" } : {}, visits },
    stands: (name) => ports.stands(faceOf.get(name) ?? null),
  };
}
