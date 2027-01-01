/**
 * wiki-directory — EVERY WIKI THE LIT FACES REACH, ONE CARD EACH (lar:///ha.ka.ba/memory/forge/design/one-ask-visits-every-wiki).
 *
 * A wiki's card rests at `<realm>:lar:///ha.ka.ba/wikis/<slug>` and tells ABOUT the wiki: its realm, its name, the lit faces seated
 * there and its recipe's own fields. `<realm>:lar://<slug>/` goes IN. The house derives the cards from the recipes and the seats as
 * they stand at the ask, lays them as shadows under a `$:/temp/` plugin, and no store holds one; a write to one refuses.
 *
 * This module holds the one builder of a card and the pure readings of a visit. The island hands in the roads (`WikiDirectory`);
 * the filter door walks them (`tiddler-verbs.ts`).
 */
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { reachAskingWho, readRealm, readWho, startingWord, type AddressFoldContext } from "@lararium/mesh/address-fold";
import { readSlot } from "@lararium/mesh/names-at-the-shore";
import type { WikiGrantCards } from "@lararium/mesh/island-protocol";
import { WIKI_CARD_TAG, wikiCardOf, wikiCardTitle } from "@lararium/mesh/lar-uris";
import { stringifyList } from "@lararium/mesh/field-form";
import { readQualifiedLar } from "@lararium/mesh/realm-prefix";

/** The `$:/temp/` plugin the cards stand under. */
export const WIKI_CARDS_PLUGIN = "$:/temp/lares/wiki-cards";
/** The daemon wiki's slug; its realm reads as the face that wears it. */
const DAEMON_SLUG = "daemon";

/**
 * THE STARTING PLACE WEARS ITS REALM'S OWN NAME, so a realm's name in the wiki slot opens it. Null where the word names no such realm.
 * A wiki that wears the word itself answers ahead of this.
 */
export function ownNamed(slug: string, owner: string | null, reach: AddressFoldContext): { readonly owner: string; readonly slug: string } | null {
  const realm = readRealm(slug, reach), held = (reach.realms ?? []).filter((word) => word.maker !== true);
  if (realm.found !== "one" || (owner !== null && realm.thing !== owner) || held.some((word) => word.owner === realm.thing && word.slug === slug)) return null;
  const start = startingWord(realm.thing, reach);
  return held.some((word) => word.owner === realm.thing && word.slug === start) ? { owner: realm.thing, slug: start } : null;
}

/** One wiki the lit faces reach. `E` names what a road answers: an engine and the standing it reads under. */
export interface ReachedWiki<E> {
  readonly realm: string;
  /** The word a person reads for the wiki. */
  readonly slug: string;
  /** The slug the first seated face runs it under, where that differs from the word. */
  readonly runs?: string;
  /** The address that goes in, as this reader speaks it. */
  readonly place: string;
  /** The lit faces seated here by pet name, the asking face first where it holds a seat. */
  readonly faces: readonly string[];
  /** The recipe record's own fields, where this reader holds the recipe. */
  readonly recipe?: Readonly<Record<string, unknown>>;
  /** Open the wiki from `face`'s seat; null where that face reaches no layer of it. */
  readonly open: (face: string) => Promise<E | null>;
}

/** What one ask reaches: the wikis, the faces that stand locked, and what the house could not read. */
export interface WikiDirectory<E> {
  readonly wikis: readonly ReachedWiki<E>[];
  readonly locked: readonly string[];
  readonly unread: readonly { readonly wiki: string; readonly reason: string }[];
  /** How the asking face spells an address (`addressOf`). */
  readonly reach: AddressFoldContext;
  /** The asking face, by the name the cards seat it under. */
  readonly asker: string;
  /** Whether a face still stands lit: asked again once its words are read, so a face that locked meanwhile answers nothing. */
  readonly stands: (face: string) => boolean;
}

/** THE ONE BUILDER OF A WIKI'S CARD. */
export function wikiCard(wiki: Omit<ReachedWiki<unknown>, "open">): Record<string, string> {
  const recipe: Record<string, string> = {};
  for (const [name, value] of Object.entries(wiki.recipe ?? {})) {
    if (typeof value === "string") recipe[name] = value;
    else if (Array.isArray(value) && value.every((v): v is string => typeof v === "string")) recipe[name] = stringifyList(value);
  }
  return {
    ...recipe,
    title: wikiCardTitle(wiki.realm, wiki.slug), tags: WIKI_CARD_TAG, type: "text/vnd.tiddlywiki",
    realm: wiki.realm, wiki: wiki.slug, face: stringifyList([...wiki.faces]), place: wiki.place,
    caption: recipe["caption"] ?? `${wiki.slug}, in the realm ${wiki.realm}`,
    text: recipe["text"] ?? `The wiki \`${wiki.slug}\` of the realm \`${wiki.realm}\`. Go in: \`${wiki.place}\``,
  };
}

/**
 * The wiki a title names: a card, or a place address typed by hand (`lar://notes/`, `forge:lar://notes/`, `engineer:lar:///`,
 * `lar://engineer@notes/`). Null where it names none in reach, or two that share the word. Each slot reads by the one rule
 * (`names-at-the-shore`); a title no realm narrows takes the asking face's wiki first.
 */
export function wikiNamed<E>(title: string, { wikis, asker: own, reach }: Pick<WikiDirectory<E>, "wikis" | "asker" | "reach">): { readonly wiki: ReachedWiki<E>; readonly seat: string | null } | null {
  const pick = (word: string, held: (wiki: ReachedWiki<E>) => boolean): ReachedWiki<E> | undefined => {
    const all = wikis.filter(held), nearest = [(w: ReachedWiki<E>) => w.realm === own, (w: ReachedWiki<E>) => w.faces.includes(own), () => true];
    for (const near of nearest) {
      const got = readSlot(word, { here: null, things: all.filter(near).map((w) => ({ thing: w, petname: w.slug })), holds: (id) => all.find((w) => w.runs === id) ?? null, idOf: (w) => w.runs ?? null });
      if (got.found === "one") return got.thing;
      if (got.found === "several") return undefined;
    }
    return undefined;
  };
  // An address a card printed goes in where that card says, whatever other wiki shares its word.
  const printed = wikis.find((w) => w.place === title.trim());
  if (printed !== undefined) return { wiki: printed, seat: null };
  const card = wikiCardOf(title);
  if (card !== null) {
    const wiki = pick(card.slug, (w) => card.realm === null || w.realm === card.realm);
    return wiki ? { wiki, seat: null } : null;
  }
  const read = readQualifiedLar(title.trim());
  if (!read.ok || read.lar.grant !== null || read.lar.root !== "" || read.lar.fragment) return null;
  const { slug } = read.lar, realm = readRealm(read.lar.owner, reach), named = readWho(read.lar.who, slug ?? DAEMON_SLUG, reach);
  const owner = realm.found === "one" ? realm.thing : read.lar.owner, who = named.found === "one" ? named.thing : read.lar.who;
  const seat = who ?? (owner !== null && wikis.some((w) => w.slug === DAEMON_SLUG && w.realm === owner) ? owner : null);
  const daemonOf = (face: string | null) => pick(DAEMON_SLUG, (w) => face === null || w.realm === face);
  const within = (w: ReachedWiki<E>): boolean => owner === null || w.realm === owner || w.faces.includes(owner);
  const wiki = slug === "default" || (slug === null && (owner === null || seat === owner)) ? daemonOf(seat ?? own)
    : pick(slug ?? startingWord(owner!, reach), within) ?? pick(slug === null ? "" : ownNamed(slug, owner, reach)?.slug ?? "", within);
  return wiki === undefined || (seat !== null && !wiki.faces.includes(seat)) ? null : { wiki, seat };
}

/** `wikiNamed` for a title whose who slot may hold an id: where this thread holds no face, the house gets asked one id at a time. */
export async function wikiAsked<E>(title: string, directory: Pick<WikiDirectory<E>, "wikis" | "asker" | "reach">): Promise<ReturnType<typeof wikiNamed<E>>> {
  const reach = await reachAskingWho(directory.reach, (asking) => wikiNamed(title, { ...directory, reach: asking }));
  return wikiNamed(title, { ...directory, reach });
}

/** What a census hands a wiki's own thread to fold names over: the names alone, since no function crosses. */
export const reachSent = ({ visits, ...reach }: AddressFoldContext): NonNullable<WikiGrantCards["reach"]> =>
  ({ ...reach, ...(visits === undefined ? {} : { visits: { self: visits.self, lit: visits.lit, dark: visits.dark } }) });

/** The face a visit asks from: the first the filter named that holds a seat, else the asking face, else the first lit face seated. */
export const seatFor = (wiki: Pick<ReachedWiki<unknown>, "faces">, named: readonly string[]): string =>
  named.find((face) => wiki.faces.includes(face)) ?? wiki.faces[0]!;

/** What stands in reach, in one line, for a refusal to name. */
function inReach(directory: WikiDirectory<unknown>): string {
  const said = (values: Iterable<string>): string => [...new Set(values)].sort().join(", ") || "none";
  const { wikis, locked } = directory;
  return `realms in reach: ${said(wikis.map((w) => w.realm))}; wikis: ${said(wikis.map((w) => w.slug))}; faces: ${said(wikis.flatMap((w) => [...w.faces]))}${locked.length > 0 ? `; locked: ${said(locked)}` : ""}`;
}

/** NO WIKI ANSWERS TO THE LIST, so nothing got searched: a typing slip never reads as "nothing found". */
export const noWikis = (head: string, directory: WikiDirectory<unknown>): VerbRefusal =>
  new VerbRefusal("visit-no-wikis", `visit-no-wikis: ${head === "" ? "no list of wikis stands before :visit" : `${head} lists no wiki`}, so nothing got searched; ${inReach(directory)}`);

/** A title in the list that names no wiki in reach. */
export const notAWiki = (title: string, directory: WikiDirectory<unknown>): VerbRefusal =>
  new VerbRefusal("visit-names-no-wiki", `visit-names-no-wiki: ${JSON.stringify(title.slice(0, 200))} names no wiki in reach, and nothing got searched; ${inReach(directory)}`);
