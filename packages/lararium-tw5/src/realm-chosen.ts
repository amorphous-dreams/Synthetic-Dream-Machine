/**
 * realm-chosen: the realm a person picks for the wiki they make (`stands-in`), read off the act's own arguments, so the page, the terminal
 * and the pour all choose by one road.
 *
 * `realm` names it, by this face's word for it or by its id, and `slug` the wiki made there. A realm leads, and making its HOME founds it: the
 * place whose wiki goes unsaid or wears the realm's own word. A wiki of any other word asks for a realm that stands, so a typing slip founds
 * none. A making that names no realm answers null, and its wiki's page names none until somebody picks one.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { idsCalled, spellsId, wordKey } from "@lararium/mesh/place-book";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { houseWiki, type WikiMaking } from "@lararium/mesh/wiki-by-word";
import { stringArg } from "./handler-args.js";

/** What a making asks of its face's book. */
export interface RealmBook {
  make(word: string, names?: "wiki" | "bag" | "realm", realm?: string): Promise<WikiMaking>;
  words(): Promise<ReadonlyMap<string, string>>;
  realms(): Promise<ReadonlyMap<string, string>>;
  standing(): Promise<ReadonlyMap<string, readonly string[]>>;
  stand(id: string, realm: string): Promise<{ readonly realm: string } | { readonly refusal: string }>;
}
/** A realm by its id, and by what its holder calls it. */
export interface RealmChosen { readonly id: string; readonly word: string }

/** `marked`: the wiki a folder's mark names. A realm gets founded around a wiki this book names or makes, so no word leads to an empty place. */
export async function realmChosen(book: RealmBook, args: Record<string, unknown>, marked = ""): Promise<RealmChosen | null> {
  const word = stringArg(args, "realm"), wiki = stringArg(args, "slug"), home = !wiki || wordKey(wiki) === wordKey(word);
  if (!word) return null;
  // The house's own realms hold what the house puts there. A wiki made in the herm would reach every device of its face, so none gets made there.
  if (houseWiki(word)) throw new VerbRefusal("realm-word-kept", `realm-word-kept: the house keeps the realm "${word}" for itself, and a wiki a person makes stands in another.`);
  const realms = await book.realms(), held = spellsId(word) ? [word].filter((id) => realms.has(id)) : idsCalled(realms, word);
  if (held.length === 1) return { id: held[0]!, word: realms.get(held[0]!)! };
  if (held.length > 1) throw new VerbRefusal("several", `several: this face calls ${held.length} realms "${word}", and only their ids tell them apart: ${held.join(", ")}.`);
  if (!home || spellsId(word)) throw new VerbRefusal("realm-unnamed", `realm-unnamed: this face knows no realm "${word}". The ones it knows: ${[...realms.values()].sort().join(", ") || "none yet"}.`);
  const words = await book.words();
  if (spellsId(marked) && !words.has(marked)) throw new VerbRefusal("no-such-name", `no-such-name: the folder's mark names a wiki this face's book of names holds no page for, so no realm "${word}" gets founded around it.`);
  if (idsCalled(words, word).length > 0) throw new VerbRefusal("realm-word-worn", `realm-word-worn: a wiki of this face already goes by "${word}", and the new realm's home wiki would too. Another word keeps them apart.`);
  const made = await book.make(word, "realm");
  if ("shut" in made) throw new VerbRefusal(made.shut, `${made.shut}: this face's book of names cannot make the realm "${word}", so nothing got made.`);
  return { id: made.id, word };
}

/**
 * The same choice where a FOLDER names the realm (`realm-or-none`, the pour): files on disk always get their wiki, so a realm that cannot be picked
 * or made answers why, and the wiki begins with none. A person's own line refuses instead.
 */
export async function realmOrNone(book: RealmBook, args: Record<string, unknown>): Promise<{ readonly realm: RealmChosen | null; readonly unmet?: string }> {
  // A realm's folder on disk names the realm by itself, so the pour asks for the realm alone, and one nobody founded yet gets founded.
  const poured = stringArg(args, "realm-or-none") !== "";
  try { return { realm: await (poured ? realmChosen(book, { realm: args["realm"] }, stringArg(args, "slug")) : realmChosen(book, args)) }; }
  catch (error) {
    if (!poured || !(error instanceof VerbRefusal)) throw error;
    return { realm: null, unmet: error.message };
  }
}

/**
 * Stand a wiki that already has its page in the realm its maker picked: where its page names none it takes this one. Where the page names another,
 * nothing moves, and the words of the realms it stands in come back. `move`: a person says to move it, which also settles two moves made apart.
 */
export async function standWhereUnsaid(book: RealmBook, id: string, chosen: RealmChosen, move = false): Promise<readonly string[]> {
  const at = id === chosen.id ? [chosen.id] : (await book.standing()).get(id) ?? [];
  if (at.length === 0 || (move && id !== chosen.id)) { return "refusal" in await book.stand(id, chosen.id) ? [] : [chosen.word]; }
  const realms = await book.realms();
  return at.map((realm) => realms.get(realm) ?? realm);
}
