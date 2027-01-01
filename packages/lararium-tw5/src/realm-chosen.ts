/**
 * realm-chosen: the realm a person picks for the wiki they make (`stands-in`), read off the act's own arguments, so the page, the terminal
 * and the pour all choose by one road.
 *
 * `realm` names one that stands, by this face's word for it or by its id. `new-realm` makes one where none of that word stands. A making that names
 * neither answers null, and its wiki's page names no realm until somebody picks one.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { spellsId, wordKey } from "@lararium/mesh/place-book";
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

export async function realmChosen(book: RealmBook, args: Record<string, unknown>): Promise<RealmChosen | null> {
  const asked = stringArg(args, "realm"), fresh = stringArg(args, "new-realm");
  if (asked && fresh) throw new VerbRefusal("realm-chosen-twice", `realm-chosen-twice: a wiki stands in one realm, and this making names "${asked}" and a new "${fresh}".`);
  const word = asked || fresh;
  if (!word) return null;
  // The house's own realms hold what the house puts there. A wiki made in the herm would reach every device of its face, so none gets made there.
  if (houseWiki(word)) throw new VerbRefusal("realm-word-kept", `realm-word-kept: the house keeps the realm "${word}" for itself, and a wiki a person makes stands in another.`);
  const realms = await book.realms(), held = [...realms].filter(([id, called]) => spellsId(word) ? id === word : wordKey(called) === wordKey(word));
  if (held.length === 1) return { id: held[0]![0], word: held[0]![1] };
  if (held.length > 1) throw new VerbRefusal("several", `several: this face calls ${held.length} realms "${word}", and only their ids tell them apart: ${held.map(([id]) => id).join(", ")}.`);
  if (asked) throw new VerbRefusal("realm-unnamed", `realm-unnamed: this face knows no realm "${word}". The ones it knows: ${[...realms.values()].sort().join(", ") || "none yet"}.`);
  if ([...(await book.words()).values()].some((called) => wordKey(called) === wordKey(word))) throw new VerbRefusal("realm-word-worn", `realm-word-worn: a wiki of this face already goes by "${word}", and the new realm's home wiki would too. Another word keeps them apart.`);
  const made = await book.make(word, "realm");
  if ("shut" in made) throw new VerbRefusal(made.shut, `${made.shut}: this face's book of names cannot make the realm "${word}", so nothing got made.`);
  return { id: made.id, word };
}

/**
 * The same choice where a FOLDER names the realm (`realm-or-none`, the pour): files on disk always get their wiki, so a realm that cannot be picked
 * or made answers why, and the wiki begins with none. A person's own line refuses instead.
 */
export async function realmOrNone(book: RealmBook, args: Record<string, unknown>): Promise<{ readonly realm: RealmChosen | null; readonly unmet?: string }> {
  try { return { realm: await realmChosen(book, args) }; }
  catch (error) {
    if (stringArg(args, "realm-or-none") === "" || !(error instanceof VerbRefusal)) throw error;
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
