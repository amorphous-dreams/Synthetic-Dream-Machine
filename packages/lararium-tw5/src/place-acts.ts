/**
 * place-acts: making a whole place, and turning one, by the address a person names it with. `put` and `rename` reach these where their
 * title names a whole place (`garden:lar:///`, `garden:lar://notes/`), from the terminal, the MCP seat and a page's button alike.
 *
 * THE REALM LEADS. A place whose wiki goes unsaid means the realm itself: making it founds the realm with its home wiki standing in it. A wiki
 * gets made in a realm that stands, and an address with no realm in front makes nothing and hears every whole line it could say.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { wordKey } from "@lararium/mesh/place-book";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { houseWiki } from "@lararium/mesh/wiki-by-word";
import { realmChosen, type RealmBook } from "./realm-chosen.js";

/** What an address names: its words as typed, "" where blank, and the id standing there, or null. `beside` lists what other faces made under that word. */
export interface Place { readonly realm: string; readonly wiki: string; readonly id: string | null; readonly beside?: readonly string[] }
/** The book a place's acts read and write. */
export interface PlaceActs extends RealmBook {
  turn(id: string, to: { readonly word?: string; readonly realm?: string }): Promise<{ readonly id: string; readonly moved: boolean } | { readonly refusal: string }>;
}
type Made = Readonly<Record<string, unknown>>;

/** A place's address, as a person types it. */
export const placeSaid = (realm: string, wiki: string): string => `${realm}${realm === "" ? "" : ":"}lar://${wiki}/`;
const atHome = ({ realm, wiki }: Place): boolean => wiki === "" || (realm !== "" && wordKey(wiki) === wordKey(realm));
const makingLine = (realm: string, wiki = ""): string => `put title=${placeSaid(realm, wiki)} create=true`;

async function unsaid(book: RealmBook, { wiki }: Place, line: (realm: string) => string): Promise<never> {
  const realms = [...(await book.realms()).values()].sort(), lines = [...realms.map(line), makingLine(wiki)];
  throw new VerbRefusal("realm-unchosen", `realm-unchosen: lar://${wiki}/ names no realm, and a wiki stands in the one its maker picks, so nothing moved. Say one: ${lines.join(" | ")}`);
}
/** The realm a wiki's place names; a word no realm wears refuses and offers the line that founds it. */
async function realmThere(book: RealmBook, { realm, wiki }: Place): Promise<{ readonly id: string; readonly word: string }> {
  try { return (await realmChosen(book, { realm, slug: wiki }))!; }
  catch (error) {
    if (!(error instanceof VerbRefusal) || error.reason !== "realm-unnamed") throw error;
    throw new VerbRefusal("realm-unnamed", `${error.message} To found it first: ${makingLine(realm)}`);
  }
}

/**
 * Make a place, once. `init` runs the one act that stands a wiki, and founds the realm where the place reads as its home. Asked of a place that
 * stands, that act finishes a making cut short or answers `already-exists`, and makes nothing beside it. `decision` speaks as every write's
 * does (`put`, `renamed`, `noop`), so a terminal holding the line knows that it landed and never sends it again.
 */
export async function makePlace(book: PlaceActs, at: Place, init: (args: Record<string, unknown>) => Promise<Made>): Promise<Made> {
  if (at.realm === "") return at.wiki === "" ? Promise.reject(new VerbRefusal("place-unsaid", "place-unsaid: lar:/// names the place you stand in, which stands already, so nothing got made.")) : unsaid(book, at, (realm) => makingLine(realm, at.wiki));
  const home = atHome(at);
  if (!home) await realmThere(book, at);
  const made = await init({ slug: home ? at.realm : at.wiki, realm: at.realm });
  const fresh = made["status"] !== "already-exists", beside = at.beside ?? [];
  // One person may wear every face here, so a second wiki of one word gets made as asked and says where the first one stands.
  return { ...made, decision: fresh ? "put" : "noop", place: placeSaid(at.realm, home ? "" : at.wiki), ...(fresh && beside.length > 0 ? { note: `${beside.join(" and ")} ${beside.length > 1 ? "go" : "goes"} by this word too; yours stands beside ${beside.length > 1 ? "them" : "it"}` } : {}) };
}

/** Turn a place to the one `to` names: a realm takes a new word; a wiki moves to another realm, takes a new word, or both at once. */
export async function turnPlace(book: PlaceActs, from: Place, to: Place): Promise<Made> {
  const [was, now] = [placeSaid(from.realm, from.wiki), placeSaid(to.realm, to.wiki)];
  if (from.id === null) throw new VerbRefusal("no-such-place", `no-such-place: nothing of this face stands at ${was}, so nothing moved.`);
  if (to.realm === "") return unsaid(book, to, (realm) => `rename title=${was} to=${placeSaid(realm, to.wiki)}`);
  for (const word of [from.realm, from.wiki, to.realm, to.wiki]) if (word !== "" && houseWiki(word)) throw new VerbRefusal("realm-word-kept", `realm-word-kept: the house keeps "${word}" for itself, so nothing moved.`);
  // A realm's home goes by the realm's own id, so the id tells a realm from a wiki however the address spelled it.
  const realm = (await book.realms()).has(from.id);
  if (realm !== atHome(to)) throw new VerbRefusal("place-kinds-crossed", `place-kinds-crossed: ${was} names ${realm ? "a realm" : "a wiki"} and ${now} names ${realm ? "a wiki" : "a realm"}; neither turns into the other, so nothing moved.`);
  if (to.id !== null && to.id !== from.id) throw new VerbRefusal("exists", `exists: ${now} stands already, as ${to.id}, so nothing moved.`);
  const turned = await book.turn(from.id, realm ? { word: to.realm } : { word: to.wiki, realm: (await realmThere(book, to)).id });
  if ("refusal" in turned) throw new VerbRefusal(turned.refusal, `${turned.refusal}: this face's book of names could not turn ${was}, so nothing moved.`);
  return { id: turned.id, from: was, place: now, status: turned.moved ? "moved" : "unmoved", decision: turned.moved ? "renamed" : "noop" };
}
