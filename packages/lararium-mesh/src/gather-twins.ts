/**
 * gather-twins: two things one holder made apart under one word gather into a third of their own.
 *
 *   phone: camp (id a)  ─┐
 *                        ├─>  camp (an id both devices compute from a and b)
 *   laptop: camp (id b) ─┘
 *
 * THE THIRD ID GROWS FROM THE TWO, so every device that holds both pages names the same third thing, met or unmet, and its layers join as
 * one document. Neither first camp takes a word of the other. A device may gather before it hears that one of them was shared, and a guest
 * goes on reading the camp they came to, alone, until the holder says the two hold one space (`joinByWord`).
 *
 * A MATCHING WORD RAISES THE QUESTION AND THE HOLDER ANSWERS IT. Camps nobody else reads gather by themselves, since nobody new sees
 * anything. Where somebody else reads one, only the holder's word joins them, and then each guest of either reads the one.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { base32Encode, sha256BytesSync, utf8Bytes } from "./crypto.js";
import { answersFor, JOINED_BY_HOLDER, linksOf, livingLink, nameThing, readWord, wordKey, type HolderLink, type PageToSave, type PlaceBook } from "./place-book.js";
import { realmsWorn, tagsOfAll } from "./stands-in.js";
import { thingId } from "./thing-id.js";

/** One gathering: the third thing's id, the ids it gathers, and the pages that say so. */
export interface Gathering { readonly into: string; readonly from: readonly string[]; readonly pages: readonly PageToSave[] }

/** The thing that gathers `ids` under one finder, whichever device asks and in whatever order it met them. */
export function gatheredThing(ids: readonly string[], foundBy: string): { readonly id: string; readonly seed: string; readonly foundBy: string } {
  const seed = base32Encode(sha256BytesSync(utf8Bytes(JSON.stringify(["gathered", ...[...ids].sort()]))).slice(0, 16));
  return { id: thingId(seed, foundBy), seed, foundBy };
}

/**
 * Settle each word one holder gave twice at a making. A thing renamed onto a word began as something else and stands apart, and
 * so does a realm, since people joined each one apart. Two made in two realms stand apart as well: each was made somewhere on purpose. A circle
 * of people joins, since it opens nothing: a share names each person, never their circle. WHOEVER LETS A SHARE FOLLOW A CIRCLE SETTLES THIS
 * FIRST, or a meeting would seat somebody nobody chose. `own` says
 * which finders stand as this holder's own face (`ownFace`), since two devices may each have begun one and one private name finds both.
 * `apart` names what gathers with nothing: one that somebody else reads, one a person put away, one whose entries have not come.
 */
export function settleTwins(book: PlaceBook, own: (foundBy: string) => boolean, apart: (id: string) => boolean = () => false): readonly Gathering[] {
  const wishes = new Map<string, (HolderLink & { readonly foundBy: string; readonly madeAs: string })[]>(), links = linksOf(book);
  for (const link of links) {
    const { names, foundBy, madeAs, word, id } = link;
    if (names === "face" || names === "realm" || foundBy === undefined || madeAs === undefined || wordKey(word) !== wordKey(madeAs) || livingLink(links, id) !== link || apart(id)) continue;
    const wish = JSON.stringify([names, wordKey(madeAs), own(foundBy) || foundBy, realmsWorn(link)]);
    wishes.set(wish, [...(wishes.get(wish) ?? []), { ...link, foundBy, madeAs }]);
  }
  return [...wishes.values()].filter((twins) => twins.length > 1).map((twins) => {
    const from = twins.map(({ id }) => id).sort(), third = gatheredThing(from, twins.map(({ foundBy }) => foundBy).sort()[0]!), first = twins.find(({ id }) => id === from[0])!;
    return { into: third.id, from, pages: [{ ...nameThing({ ...third, word: first.madeAs, names: first.names }), ...tagsOfAll(twins) }, ...twins.map(({ title, fields }) => ({ ...fields as Record<string, string>, title, "joined-to": third.id }))] };
  });
}

/** The holder says that every wiki of theirs under this word holds one space: the pages that say so, by the same third id on every device. */
export function joinByWord(book: PlaceBook, word: string, own: (foundBy: string) => boolean): Gathering | { readonly refusal: "no-such-name" | "already-one" } {
  const wearing = readWord(linksOf(book), "wiki", word).filter((link) => link.names === "wiki" && link.foundBy !== undefined && own(link.foundBy));
  if (wearing.length < 2) return { refusal: wearing.length === 0 ? "no-such-name" : "already-one" };
  const from = wearing.map(({ id }) => id).sort(), third = gatheredThing(from, wearing.map(({ foundBy }) => foundBy!).sort()[0]!);
  return { into: third.id, from, pages: [{ ...nameThing({ ...third, word: wearing[0]!.word, names: "wiki" }), ...tagsOfAll(wearing) }, ...wearing.map(({ title, fields }) => ({ ...fields as Record<string, string>, title, "joined-to": third.id, "joined-by": JOINED_BY_HOLDER }))] };
}

/** Each wiki its holder joined to another, with the one it goes on as. A hop the holder never said ends the road there. */
export function oneSpaceOf(links: readonly HolderLink[]): ReadonlyMap<string, string> {
  const on = new Map(links.flatMap((link) => answersFor(link, "wiki") && link.oneSpace && links.some((other) => other.id === link.joinedTo) ? [[link.id, link.joinedTo!] as const] : []));
  return new Map([...on.keys()].flatMap((id) => {
    const met = new Set([id]);
    let at = id;
    for (let next = on.get(at); next !== undefined && !met.has(next); next = on.get(at)) { met.add(next); at = next; }
    return at === id ? [] : [[id, at] as const];
  }));
}
