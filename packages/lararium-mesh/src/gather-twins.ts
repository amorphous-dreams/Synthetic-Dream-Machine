/**
 * gather-twins: two things one holder made apart under one word gather into a third of their own.
 *
 *   phone: camp (id a)  ─┐
 *                        ├─>  camp (an id both devices compute from a and b)
 *   laptop: camp (id b) ─┘
 *
 * THE THIRD ID GROWS FROM THE TWO, so every device that holds both pages names the same third thing, met or unmet, and its layers join as
 * one document. Neither first camp takes a word of the other. A device may gather before it hears that one of them was shared, and a guest
 * goes on reading the camp they came to, alone.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { base32Encode, sha256BytesSync, utf8Bytes } from "./crypto.js";
import { linksOf, livingLink, nameThing, type HolderLink, type PageToSave, type PlaceBook } from "./place-book.js";
import { thingId } from "./thing-id.js";

/** One gathering: the third thing's id, the ids it gathers, and the pages that say so. */
export interface Gathering { readonly into: string; readonly from: readonly string[]; readonly pages: readonly PageToSave[] }

/** The thing that gathers `ids` in one circle, whichever device asks and in whatever order it met them. */
export function gatheredThing(ids: readonly string[], circle: string): { readonly id: string; readonly seed: string; readonly circle: string } {
  const seed = base32Encode(sha256BytesSync(utf8Bytes(JSON.stringify(["gathered", ...[...ids].sort()]))).slice(0, 16));
  return { id: thingId(seed, circle), seed, circle };
}

/**
 * Settle each word one holder gave twice at a making. A thing renamed onto a word began as something else and stands apart. `own` says
 * which circles stand as this holder's own (`ownCircle`), since two devices may each have begun one and one private name finds both.
 * `apart` names what gathers with nothing: one that somebody else reads, one a person put away, one whose entries have not come.
 */
export function settleTwins(book: PlaceBook, own: (circle: string) => boolean, apart: (id: string) => boolean = () => false): readonly Gathering[] {
  const wishes = new Map<string, (HolderLink & { readonly circle: string; readonly madeAs: string })[]>(), links = linksOf(book);
  for (const link of links) {
    const { names, circle, madeAs, word, id } = link;
    if (names === "circle" || circle === undefined || madeAs === undefined || word !== madeAs || livingLink(links, id) !== link || apart(id)) continue;
    const wish = JSON.stringify([names, madeAs.toLowerCase(), own(circle) || circle]);
    wishes.set(wish, [...(wishes.get(wish) ?? []), { ...link, circle, madeAs }]);
  }
  return [...wishes.values()].filter((twins) => twins.length > 1).map((twins) => {
    const from = twins.map(({ id }) => id).sort(), third = gatheredThing(from, twins.map(({ circle }) => circle).sort()[0]!), first = twins.find(({ id }) => id === from[0])!;
    return { into: third.id, from, pages: [nameThing({ ...third, word: first.madeAs, names: first.names }), ...twins.map(({ title, fields }) => ({ ...fields as Record<string, string>, title, "joined-to": third.id }))] };
  });
}
